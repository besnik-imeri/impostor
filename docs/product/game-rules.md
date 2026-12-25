# Game Rules

## Product Shape

Impostor is an in-person social deduction game supported by a mobile-first web app. The app is responsible for logistics: room creation, private role reveal, secret word reveal, timer, accusations, suspicions, scoring, and leaderboard. Conversation and turn-taking happen physically around the group.

The landing page lives at `/` and carries product copy, mode explanation, and the primary play calls to action. The focused game shell lives at `/play`. Room invite URLs and QR codes use `/play?room=CODE`, while legacy `/?room=CODE` URLs remain supported and route into the join flow.

## Players

- Supported players: 3-12.
- Each room has one host.
- Every player chooses a room-scoped nickname, avatar, and color.
- There are no global accounts in MVP.

## Avatars

The game uses 12 arcade characters in `apps/web/public/arcade/characters`.

- New profiles select canonical arcade IDs such as `pixel-panda`, `neon-ninja`, and `retro-rex`.
- Avatar IDs are sent as the existing `avatar` string on player payloads.
- The selected portrait appears in lobby, round actions, leaderboard, and results.
- Legacy `boy-1`–`boy-12` and `girl-1`–`girl-12` profiles remain compatible; their assets live in `apps/web/public/avatars`.

## Room Setup

The host configures:

- Mode: Accusation or Suspicion.
- Category.
- Max players.
- Number of rounds.
- Round duration.

Defaults:

- 6 max players.
- 3 rounds.
- 120 seconds.
- 1 impostor.

## Round Start

When the host starts a round, the server randomly selects:

- One impostor.
- One secret word from the category.
- One starting speaker.

The impostor may be the starting speaker. The app only indicates the starting speaker; it does not track turns after that.

Private reveal:

- Non-impostors see the secret word.
- The impostor sees `IMPOSTOR`.

## Accusation Mode

Any valid non-impostor accusation immediately ends the round. The impostor cannot accuse in this mode.

Scoring:

- Correct accuser: `+2`.
- Other non-impostors when correct: `+1`.
- Wrong accuser: `-2`.
- Wrongfully accused player: `-1`.
- Impostor accused: `-2`.
- Timer expires or someone else is accused: impostor `+3`.

## Suspicion Mode

Suspicion mode adds one non-retractable suspicion per player during the round. Accusations still resolve the round immediately.
The impostor may mark another player as suspicious, but the impostor cannot accuse.
Once you confirm, everyone in the room sees who you suspect. These guesses stay visible through the results and clear when the next round starts.

Scoring:

- Correct accuser: `+2`.
- Other non-impostors when correct: `0`.
- Wrong accuser: `-2`.
- Wrongfully accused player: `-1`.
- Non-impostor suspecting impostor: `+1`.
- Non-impostor suspecting wrong player: `-1` per wrong suspicion.
- Impostor accused: `-2`.
- Timer expires or someone else is accused: impostor `+3`.
- Impostor suspected: `-1` per player suspecting.
- Impostor's own suspicions have no point penalty.

## Timer Expiry

When the timer expires, the round resolves immediately as `Impostor got away`. There is no forced accusation phase.

In Suspicion mode, suspicion scoring still applies before the leaderboard is shown.

At exactly the server deadline, expiry takes precedence over an accusation or a
departure. The client clock is presentation only. Reconnecting does not restart
the timer, change roles, or repeat previously attempted actions.

## Connections and Departures

- All roster members must be connected before a round can start; lobby starts also require everyone to be ready.
- A temporary disconnection keeps the player's seat and scores. The current round continues.
- A new controlling tab replaces the old connection; the replaced tab stops retrying.
- After 30 seconds of detected host absence, the connected player who joined earliest becomes host (ties use player ID). A returning former host remains a player.
- Intentional leave or host removal cancels an unfinished round without points, returns to a fresh lobby, resets round progress/readiness, and retains earned scores.
- An intentionally departing host transfers immediately. If no connected successor exists, the room ends.
- Rooms and sessions last at most 24 hours. Ending or expiring a room closes its connections.

## Leaderboard

The leaderboard is shown after each resolved round. During lobby and active round play it is tucked behind a player-controlled button.

After any resolved round, the host may return the room to the lobby for a new setup instead of continuing to the next configured round. Existing players stay in the room, ready states reset, and cumulative scores remain visible.

## End Of Game

After the configured number of rounds, the game is finished. The player with the highest cumulative score wins.
The host can return the same room to the lobby for another game. Existing players stay in the room, ready states reset, and cumulative scores remain visible.
