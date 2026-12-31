# Impostor design contract

## Authority and surface roles

This is completion of the supplied arcade direction, approved on 2026-10-19.

- `/` is a Persuade surface. Its composition follows
  `impostor_arcade_experiment/impostor_arcade_files/landing-page-reference.png`.
- `/play` is an Operate surface. Its hierarchy and density follow the dark frames
  in `impostor_arcade_experiment/impostor_game_mobile_ui-goal.png`.
- The old light board is historical. Light mode and its control are outside launch.
- Product behavior and real content take precedence over illustrative UI in a board.

## Shared language

Use the current clean `wordmark-hq.webp`, supplied cabinet and character artwork,
near-black/navy surfaces, pink primary actions, cyan secondary actions, violet
supporting accents, and yellow timing emphasis. Status must also have text/icons.
Share semantic tokens for ink, surfaces, borders, spacing, focus, danger, success,
pending, disabled, and selection rather than maintaining competing palettes.

Landing display typography remains Press Start 2P with Space Mono supporting copy.
The playable app uses Rajdhani headings and Inter functional text, self-hosted.
Pixel icons belong to the landing; gameplay controls use consistent Lucide icons.
Retain arcade expression around the task, while protecting legibility and focus.

## Components and states

Use common button, field, mode picker, panel, player row, status banner, dialog,
wordmark, and avatar treatments. Every interactive control needs visible default,
focus, hover where relevant, selected, disabled, pending, and rejection states.
Confirm accusation, irreversible suspicion, removal, room ending, and consequential
departure. Explain the actual consequence in the confirmation.

The hidden role screen must present equivalent public action controls for both
roles. Do not leak the impostor through role-dependent disabled states or helper
text outside the deliberate private reveal. The server enforces accusation
eligibility after confirmation; rejection copy guides a private role check.

## Flow and responsive rules

- Host and Join are the entry actions; settings remain discoverable without
  dominating the first mobile screen.
- Lobby: real room code, readable QR, share feedback, roster, connection/readiness,
  host actions, and an explicit reason when starting is unavailable.
- Round: timer, private reveal control, starting speaker, and distinctly labeled
  Accuse/Suspect actions take precedence over repeat instructions.
- Results: outcome, score reasons, totals, next round, and fresh setup are coherent.
- Connection loss disables server actions and explains automatic recovery. Terminal
  states explain removal, replacement, expiry, or closure and offer a useful exit.
- Use actual viewport width and safe areas. Remove simulated device chrome/fake
  status time and nested page scrolling. Collapse desktop navigation on small screens.
- Touch controls are at least 44 CSS pixels. Supporting text is readable without
  zoom; verify 320/390/768/1440px, 200% zoom, focus, contrast, and reduced motion.

## Accepted departures from reference illustrations

No public matchmaking, global profiles/rankings, Clear action, Reverse Psychology,
pre-creation QR, or fabricated scores. Lobby art is a labeled preview. Real QR and
room state appear only after creation. The production wordmark is shared across
surfaces even where a reference board contains an earlier logo. Native browser
viewport behavior replaces drawn phone frames.

## Verification discipline

Build completely, then batch desktop/mobile critique and technical audit with
Impeccable. Fix verified findings together; make at most one confirmation pass.
Record source identity, viewport, state, screenshot, remaining findings, and proof
boundaries in `design-qa.md`. Historical captures are not current acceptance.
