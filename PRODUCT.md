# Impostor

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users and purpose

Friends playing social deduction together in person. One host creates a private room;
3–12 people use their own browsers to join, receive private information, and record
their decisions. Conversation happens around the group. A first-time group must be
able to understand, join, finish, and restart a game without assistance.

## Capabilities and constraints

- English-language Accusation and Suspicion modes; one impostor.
- Room-scoped nicknames and arcade characters, with no accounts or matchmaking.
- The shared domain package owns rules, scoring, and public/private snapshots.
- Scores accumulate for the lifetime of a room, including rematches.
- Temporary disconnection preserves a seat; intentional departure is a real removal.
- A departure during an unfinished round cancels it without awarding points and
  returns the group to a fresh lobby with earned scores retained.
- Host authority transfers after 30 seconds of detected absence to the earliest
  joined connected player. An intentional host departure transfers immediately.
- Dark presentation only. Responsive mobile web, with a useful desktop layout.
- Cloudflare Pages, Workers, and isolated SQLite Durable Objects; no additional paid
  services or AI-generated word content are part of this release.
- Public launch capacity target: 20 simultaneous rooms of 12 players for 30 minutes.

## Success and evidence

Release requires automated gameplay/recovery/privacy checks, reference-aligned
browser captures, capacity qualification, and two physical-device group sessions.
A build, HTTP 200, historical CI run, or emulated viewport alone is insufficient.
The first 24 hours of live operation is a separate observed acceptance gate.

## Brand commitments

Impostor: “Bluff. Detect. Survive.” Preserve the supplied clean wordmark, arcade
cabinet, and character artwork. Marketing illustrations must be identified as
previews; never invent live rooms, players, scores, or unimplemented capabilities.

## Accessibility and inclusion

Support touch and keyboard operation, visible focus, understandable errors,
screen-reader status announcements, reduced motion, readable contrast, and 200%
zoom. Roles are hidden until deliberately revealed and hidden again on background.

## Operating defaults

Use same-origin `/api/*`, signed HttpOnly cookies, short-lived room storage, and
privacy-conscious logs. Local browsers use `https://impostor.localhost` through
Caddy, with fixed `127.0.0.1:3400` and `127.0.0.1:3401` upstreams.
