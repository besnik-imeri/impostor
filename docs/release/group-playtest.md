# Real-device group playtests

Use [staging](https://staging.impostorgame.com/play). Automated capacity has passed;
these two physical sessions are still **Not run**. Assign an observer and complete
the linked records. The observer may also play, but must not coach Session 1.

| Session                           | Group and equipment                                                                                | Reserve    | Record                              |
| --------------------------------- | -------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------- |
| 1: First-time understanding       | Three people new to this implementation, one device each; include iPhone Safari and Android Chrome | 60 minutes | [Session 1](playtests/session-1.md) |
| 2: Directed gameplay and recovery | Target 12 people/devices; include iPhone Safari, Android Chrome, and a laptop with a keyboard      | 90 minutes | [Session 2](playtests/session-2.md) |

The physical gate requires two complete groups of at least three. Twelve physical
players are the preferred second-session target, not an additional release
requirement. If fewer attend, record the actual count and leave 12-player physical
coverage unclaimed; automated 12-player evidence is separate. Set **Max players**
to the intended group size: its default is 6.

## Before either session

- [ ] Charge devices. Use ordinary Safari/Chrome tabs, one independent device per
      seat. Record device model, OS/browser versions, and Wi-Fi/cellular use.
      Keep an unaffected peer online and foregrounded during individual fault tests.
- [ ] Start from the public staging hostname, including on a cellular device.
      Use neither localhost nor a Pages preview URL.
- [ ] Check [frontend metadata](https://staging.impostorgame.com/release.json)
      and [API health](https://staging.impostorgame.com/api/health) before and after
      each session. Record observed values; health must report `status: ok`.
- [ ] Freeze the candidate during both sessions. A changed release needs a new
      evidence binding and affected automated/manual qualification.
- [ ] Assign anonymous seat IDs P01–P12. Keep all results **Not run** until observed.
      Do not save real nicknames, private word strings, cookies, tokens, browser
      storage or account details. Use synthetic profiles and hidden roles for
      screenshots. Use headphones for spoken private reveals; do not record audio.

Expected qualified pair, rechecked while preparing this packet on 2026-10-19:

| Item             | Expected value                             |
| ---------------- | ------------------------------------------ |
| Release          | `f3796514e8-2d8e73a57567`                  |
| Source           | `f3796514e814d9a11c121225eec8e3d57140759e` |
| Pages deployment | `77815acc-9246-4be2-9285-6d769114c668`     |
| Worker version   | `97efb316-7422-45db-b471-d5265fb8491b`     |

The footer/metadata expose the release. The release operator verifies deployment
IDs in Cloudflare against the [receipt](../../output/qualification/staging-deployment.json).
Expected template values are not observations or acceptance signatures.

## Session 1: unassisted first-time play

Use three rounds per game and the default 120-second timer. Start at `/`, so the
landing explanation and Host/Join entry actions are included. Give only this task:

> Start a private game together. Play both modes, finish each game, and play
> another game in each mode. Use the game's own instructions whenever you need them.

Do not point out controls, explain Suspicion, disclose roles or steer accusations.
Players can help each other and use in-room help. If the observer intervenes,
record why and what was said: completion after coaching does not pass the
unassisted criterion. Directed checks can follow the unassisted segment.

| ID  | Test                                                    | Expected result                                                                                                                                                           |
| --- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U01 | Create, invite, join and start                          | The group finds Host/Join, joins the same room, understands readiness and host authority, and starts without coaching. Record join methods and time until everyone is in. |
| U02 | Complete a three-round Accusation game                  | Private reveal, starting speaker, timer, confirmations and results make sense. Only non-impostors can accuse; scores agree on every device.                               |
| U03 | Complete a three-round Accusation rematch               | The group discovers restart. Existing members and earned room scores stay; round progress and readiness reset.                                                            |
| U04 | Select Suspicion in the lobby and complete three rounds | Players discover that locking a suspicion continues the round, while a confirmed accusation ends it.                                                                      |
| U05 | Complete a three-round Suspicion rematch                | Restart works unassisted, new rounds have fresh suspicion locks, and cumulative scores remain understandable.                                                             |
| U06 | Debrief                                                 | Players can explain Accuse versus Suspect, private reveal, expiry and restart. Record confusion, accidental actions and every observer intervention.                      |

Record before/after totals and outcomes for every round, time to finish the first
game, and time from results to restarting. Timings identify friction; no new
time-to-learn threshold is imposed. Let outcomes happen naturally here; Session 2
deliberately covers the scoring cases.

## Session 2: directed gameplay and recovery

Use three-round games and 120-second rounds for T02/T03: correct accusation,
wrong accusation, then timer expiry. Complete a full three-round rematch in each
mode too. After unassisted evidence is complete, testers may coordinate roles and
targets for these cases without saving word strings. Use fresh rooms as needed
to rotate hosts; scores are room-scoped and do not transfer to a new room.

Use **180-second rounds** for recovery unless deliberately testing expiry. Take a
score baseline and interrupt one device at a time. Run player recovery on both
Safari and Chrome; rotate host devices to cover both platforms for host recovery.
Record any missing platform case as Not run.

| ID  | Test                                                                                                                                                                     | Expected result                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T01 | Cover code, pasted link and QR invites across both sessions. Try starting with an unready player, then a disconnected member; repeat disconnection before a later round. | All invite methods reach the correct room. Lobby start needs everyone, including host, connected and ready. Any round start is blocked by a disconnected roster member. Detected loss clears readiness; the returning lobby player must ready again. |
| T02 | Accusation: correct/wrong accusation and expiry, then full rematch                                                                                                       | Each round resolves once; every device agrees with the score reference below. Game completion and rematch preserve cumulative scores while resetting readiness/progress.                                                                             |
| T03 | Suspicion: correct/wrong suspicions and all three endings, then full rematch                                                                                             | Everyone, including the impostor, may suspect once. Cancel a confirmation: nothing locks. Confirm: the round continues and the lock survives refresh and cannot change. Only non-impostors may accuse. All suspicion deltas apply.                   |
| T04 | Refresh mid-round                                                                                                                                                        | Same seat/score and, if still active, same role/word and original deadline; private information requires Show again. No duplicate roster entry.                                                                                                      |
| T05 | Disable Wi-Fi and cellular for one player, then restore. If practical, leave an action dialog open before loss.                                                          | Server actions become unavailable. The same seat reconnects; no gameplay action replays automatically. Pending/rejected actions have useful feedback; the deadline does not restart.                                                                 |
| T06 | Reveal, switch apps/lock, then return. Separately return after a round expired while backgrounded.                                                                       | Role is hidden on return. Timer continued; an expired round returns to current results/correct scores, not stale private state or a restarted timer.                                                                                                 |
| T07 | Open the exact existing invite in a second tab of the same ordinary browser/profile                                                                                      | Newest tab controls the same seat. Old tab explains replacement and stops retrying. Foregrounding it does not steal control. Incognito or another browser does not test this case.                                                                   |
| T08 | Disconnect host; reconnect clearly before grace expires                                                                                                                  | Original host keeps seat and authority; no delayed transfer after recovery. Keep observing past the original grace period.                                                                                                                           |
| T09 | Repeat host loss, wait for transfer, then reconnect former host                                                                                                          | Earliest-joined connected member becomes host. Former host returns to their seat as an ordinary player. Temporary loss alone does not cancel the round or award points.                                                                              |
| T10 | In a spare lobby, take everyone offline, allow detection plus grace, then restore one non-host first                                                                     | Nobody can be elected while disconnected. After grace, an eligible returning connection can be elected; former host does not reclaim authority on later return. Record the actual sequence.                                                          |
| T11 | Non-host Leave during unfinished play                                                                                                                                    | Membership ends; remaining players receive cancellation and fresh lobby, no new points, reset readiness/progress and preserved earned scores.                                                                                                        |
| T12 | Host removes a player during unfinished play                                                                                                                             | Same cancellation rules; removed player receives a terminal exit and no continuing membership updates. A new seat after rejoining does not inherit the removed seat's score.                                                                         |
| T13 | Host intentionally leaves with a connected successor                                                                                                                     | Immediate transfer to earliest-joined connected member, with no host grace. Unfinished round cancels without points and returns to lobby.                                                                                                            |
| T14 | Spare room: all other members become visibly disconnected; host then Leaves                                                                                              | With no connected successor, room ends. Returning members receive an ended-room exit, not a revived room.                                                                                                                                            |
| T15 | Host ends room, then reopen its invite                                                                                                                                   | Confirmation precedes ending; everyone receives the terminal explanation and useful Host/Join exit. A stale invite cannot resume the room.                                                                                                           |

For T08/T09, start the manual stopwatch at the **disconnected-host notice on an
online peer**, not at the network toggle. Silent loss can take up to the 30-second
presence lease to detect; the 30-second host grace follows detection. Record
toggle, notice, transfer and return times separately. Investigate unexpectedly
early/late transfer. Exact 29/30/31-second boundaries use existing runtime tests.
For T10, allow at least 75 seconds with everyone offline as practical setup for
detection plus grace; this is not exact server-boundary evidence.

Hidden-role public controls deliberately look equivalent for both roles. Do not
expect a disabled Accuse button to identify the impostor. In T03, have the
impostor attempt an accusation: the server must reject it without ending the
round, with useful feedback that directs a private role check. A suspicion is
allowed for that same player.

For T05, an action accepted before the connection dropped may legitimately appear
after resume. Record whether it was accepted or rejected and verify it applied
at most once; distinguish this from automatically replaying an unaccepted action.

Run T11–T14 well before expiry. At/after the deadline, expiry resolves before a
leave/removal/accusation, so legitimate expiry points are not a cancellation bug.
The 24-hour lifetime also has runtime coverage: do not change device clocks or
wait 24 hours in these sessions.

### Score reference

For every seat check **previous total + combined delta = new total** on every
device. Negative totals are valid. Zero-point players may have no delta row but
their totals must agree. Record anonymous roles after resolution; results reveal
the impostor/word intentionally, but do not save the word string.

| Ending             | Accusation base points                                | Suspicion base points                          |
| ------------------ | ----------------------------------------------------- | ---------------------------------------------- |
| Correct accusation | Accuser +2; other non-impostors +1 each; impostor −2  | Accuser +2; other non-impostors 0; impostor −2 |
| Wrong accusation   | Accuser −2; innocent target −1; impostor +3; others 0 | Same base points                               |
| Expiry             | Impostor +3; others 0                                 | Same base points                               |

Suspicion additionally gives a non-impostor **+1** for a correct suspicion or
**−1** for a wrong one. The impostor loses **1** per correct suspicion against
them. Their own suspicion has no scoring effect. Apply these deltas alongside the
base points, including on expiry. An impostor may get away despite losing points.

Example: I is impostor, A suspects I, B suspects A; other players leave suspicion
unused. If A correctly accuses I, deltas are **I −3 / A +3 / B −1**. If A wrongly
accuses B: **I +2 / A −1 / B −2**. On expiry: **I +2 / A +1 / B −1**.
Cross-check the [game rules](../product/game-rules.md).

### Presentation and accessibility

Use [DESIGN.md](../../DESIGN.md) and [current design QA](../../design-qa.md).

| ID  | Check                                                                    | Expected result                                                                                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V01 | Landing through setup, lobby, roles, actions, results and recovery       | Dark before first paint; shared branding/characters/colors; pixel landing and compact Rajdhani/Inter gameplay; consistent buttons, panels and status; Accuse/Suspect distinct; no fake phone frame/time or unavailable modes.                         |
| V02 | Phone portrait/landscape, software keyboard and full roster if available | Essential controls, role, timer and code/QR stay readable/reachable; no horizontal overflow, scrolling trap, keyboard or safe-area obstruction. Touch targets work reliably. Record actual devices, not emulated-width claims.                        |
| V03 | Laptop keyboard and native browser page zoom at 200%                     | Visible/logical focus; dialogs contain focus and restore it on close; Escape/cancel works; enlarged text reflows without losing controls/instructions. Record actual zoom; pinch magnification alone is not reflow proof.                             |
| V04 | Actual iPhone VoiceOver, Android TalkBack and reduced motion             | Useful names/states, dialog and public status/result announcements; hidden words/roles not spoken before Show. Explicit reveal works privately with headphones. Motion respects reduced-motion settings. Record each assistive technology separately. |

Known P3: redundant mobile hero caption clipping inside the cabinet. Record
whether unchanged; it does not excuse clipped primary instructions or actions.
New findings need separate severity.

## Records and acceptance

Use **Pass / Fail / Not run / Blocked**, with device/seat, time and evidence ID for
each case. Keep failed attempts when recording retests. Save:

- Before/after metadata and actual devices, group size, first-time status, join
  methods, host order, session dates/duration and observer assistance.
- Every round's room label (A/B, not real code), mode/game/round, outcome,
  anonymous roles, before totals, expected deltas, observed totals and agreement
  across all seats. Expand the record's score rows as needed.
- Recovery action/detection/return times, authority, deadline/results and scores;
  any rejected, duplicated or unexpectedly replayed action/disconnection.
- Issue ID/severity, reproduction, expected/actual, affected devices, sanitized
  evidence, correction and retest; human session decision and date.

P0 is critical; P1 blocks a core task; P2 materially impairs a task or accessibility;
P3 is minor cosmetic friction. Private disclosure, wrong/lost/duplicated points,
broken joining/recovery, or inability to finish/restart blocks release. No unresolved
P0/P1/P2 may remain; P3 needs an explicit disposition. Missing checks are not passes.

Accept the group gate only when both sessions complete both modes and full
rematches, at least one first-time group does so unassisted, required physical
platform/recovery/accessibility coverage is recorded, and scores agree. Human
acceptance stays Pending until recorded. Fixes require affected automated checks
and manual retest on the corrected release; repeat broader qualification when
changed behavior warrants it.

## Before production deployment

Follow the [runbook](../runbooks/deployment.md) and [release ledger](public-launch.md).
Playtest completion alone is not a production GO.

- [ ] Both session records accepted; required cases complete; no unresolved
      P0/P1/P2; corrections and retests tied to the promoted release.
- [ ] Frozen source/build still matches staged automated receipts. Repeat affected
      qualification for later changes; retain existing successful evidence.
- [ ] Establish coordinated release build and the Pages automatic-deployment hold
      **before a production-bound push**. Last inspection found `main` auto-deploy
      enabled with legacy `npm run build`, output `dist`, blank root. This packet
      has not changed settings or applied that hold.
- [ ] Refresh actual production Worker/Pages IDs and validate a compatible rollback
      pair and room/session behavior. Recorded IDs are an observed baseline, not a
      qualified rollback pair. Address the existing health/version mismatch in the
      coordinated rollout.
- [ ] Record release owner/window, intended release pair, rollback pair, smoke-test
      people/devices, and owner of the first 24 hours' errors, latency, throttling,
      unexpected disconnects and usage review.
- [ ] Record explicit GO/HOLD. Preserve room storage and signing secrets during
      ordinary promotion and rollback.

After GO, deploy the compatible Worker then the same frozen Pages build, without
rebuilding. Verify production metadata/health identity and run a real three-player
smoke in both modes: scoring, refresh/recovery and restart. Roll back the compatible
pair for lost transitions, wrong points/private delivery or repeated unexpected
termination. Production smoke and first-day review are post-deployment evidence;
do not mark them complete before deployment.
