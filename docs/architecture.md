# Architecture

## Goals

- Keep the MVP free or very low cost.
- Keep game state authoritative on the server.
- Make private role data impossible to leak through public snapshots.
- Share game rules across client and server.
- Support a future path to higher traffic without a rewrite.

## System Overview

```mermaid
flowchart LR
  Player["Player Browser"] --> Web["Cloudflare Pages React App"]
  Host["Host Browser"] --> Web
  Web --> Worker["Cloudflare Worker API"]
  Worker --> Room["Room Durable Object"]
  Room --> Storage["Durable Object SQLite Storage"]
```

## Packages

### `packages/domain`

The domain package is the source of truth for:

- Room config limits and defaults.
- Word categories.
- Player creation validation.
- Ready checks.
- Round start selection.
- Suspicion and accusation validation.
- Timer-expiry resolution.
- Scoring.
- Public and private snapshots.

No UI or Worker code should reimplement scoring.

### `apps/worker`

The Worker exposes:

- `POST /api/rooms`
- `POST /api/rooms/:code/join`
- `GET /api/rooms/:code/socket`
- `GET /api/rooms/:code/session`
- `GET /api/health`

Each active room is owned by one Durable Object instance named by room code. The Durable Object is the only writer for room state.

Create and join responses set a room-scoped HttpOnly session cookie. Browser WebSocket upgrades authenticate with that cookie; room tokens are not returned in the JSON response or sent in WebSocket query strings.

### `apps/web`

The web app is a mobile-first React SPA. It renders:

- Host setup.
- Join setup.
- Lobby readiness.
- Private reveal.
- Round timer.
- Suspicion and accusation actions.
- Results.
- Leaderboard.

## Realtime Protocol

Client commands:

- `player.ready.set`
- `host.game.start`
- `host.game.reset`
- `host.room.config.update`
- `player.suspect.create`
- `player.accuse.create`
- `host.player.kick`
- `host.room.cancel`
- `client.heartbeat`
- `player.room.leave`

Server events:

- `room.snapshot`
- `private.snapshot`
- `phase.changed`
- `player.joined`
- `heartbeat.ack`
- `round.resolved`
- `game.finished`
- `command.rejected`
- `command.accepted`
- `session.ended`
- `room.notice`

The shared event type reserves `player.left`. On departure or removal, peers
receive an updated `room.snapshot` and the departing socket receives
`session.ended`. Heartbeats receive `heartbeat.ack` with the server time.

Version 2 sockets identify their protocol using `?v=2`. Non-heartbeat commands
carry a request ID; suspicion and accusation also carry the unique current round
ID. Private snapshots carry the matching round ID. The client never displays an
unmatched private snapshot or automatically replays an action after reconnect.
The cookie-authenticated session endpoint distinguishes recoverable connectivity
failure from an expired, removed, missing, or ended room session.

Room mutations are serialized. Advancing overdue time precedes actions and resume
snapshots; the single Durable Object alarm tracks the earliest round, presence,
host-transfer, session, or cleanup deadline. Host authority comes from current room
membership, never a token's historical host flag. Storage uses additive JSON
versioning inside the existing SQLite table, without destructive SQL migration.

Runtime validation, origin enforcement, byte caps, ingress throttles, per-player
command limits, and fail-closed production signing protect public entrypoints.
Each environment has separate rate counters and staging uses separate room storage.
Heartbeat leases update liveness without fan-out of full room/private snapshots.

## Privacy Boundary

During a round, the public snapshot omits the secret word and impostor identity.
Each socket receives a private snapshot with that player's role and visible word.
The public round includes locked suspicions with both player IDs and the time of
each choice. Every seated client receives the same list.
Resolution reveals the word and impostor to the room.

## Persistence

Room state is stored as JSON in Durable Object SQLite storage. The current design keeps persistence intentionally short-lived:

- Active game recovery during room lifetime.
- Idle cleanup with a hard limit of 24 hours from room creation.
- No long-term player history.

## Scaling Path

The MVP scales by room because each room maps to one Durable Object. If the game grows, the next scaling steps are:

- Add analytics with a privacy-preserving free tier or self-hosted option.
- Move curated word management into versioned content files or a CMS only when non-developer editing is needed.
- Add account identity only when repeat-player features justify the cost and privacy tradeoff.
- Add regional routing and observability once traffic requires it.
