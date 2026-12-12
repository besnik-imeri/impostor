# Physical group playtest — Session 2

Status: **Not run**. Owner decision: **Pending**.

Use the [group playtest guide](../group-playtest.md) for the detailed procedure,
scoring, evidence rules, and production checklist. Recommended booking:
**90 minutes**, targeting **12 players** and including physical iPhone Safari,
Android Chrome, and a laptop for keyboard and native 200% browser zoom checks.
Record actual attendance. A physical group of at least 3 may satisfy the original
two-session physical gate; 12 is a recommended large-group exercise, not an added
physical acceptance requirement. Automated 12-player proof remains separate.

This is the observer-directed correctness and recovery session. Both modes need a
complete game and complete rematch. Use a fresh room for terminal-room exercises
after the completed-game checks. Use 120-second scoring rounds and 180-second
recovery rounds unless deliberately testing expiry, so unrelated expiry does not
obscure recovery. Fresh rooms may be used to rotate hosts; their scores are separate.

## Session and release record

| Field                                     | Expected / planned                          | Observed / actual |
| ----------------------------------------- | ------------------------------------------- | ----------------- |
| URL                                       | `https://staging.impostorgame.com/play`     |                   |
| Release identity                          | `f3796514e8-2d8e73a57567`                   |                   |
| Source commit                             | `f3796514e814d9a11c121225eec8e3d57140759e`  |                   |
| Pages deployment                          | `77815acc-9246-4be2-9285-6d769114c668`      |                   |
| Worker version                            | `97efb316-7422-45db-b471-d5265fb8491b`      |                   |
| Before: frontend `/release.json` identity | Expected release above                      |                   |
| Before: backend `/api/health` identity    | Same release                                |                   |
| Before: health status and check time      | `status: ok`; record date / timezone / time |                   |
| After: frontend `/release.json` identity  | Expected release above                      |                   |
| After: backend `/api/health` identity     | Same release                                |                   |
| After: health status and check time       | `status: ok`; record date / timezone / time |                   |
| Date / timezone                           |                                             |                   |
| Start / finish / duration                 | Approximately 90 minutes                    |                   |
| Observer alias                            | Anonymous alias                             |                   |
| Actual group size                         | Target 12; supported minimum 3              |                   |
| First-time players / total                | Record actual                               |                   |
| Network conditions                        | Wi-Fi / cellular; no IP addresses           |                   |
| Build match decision                      | Pending                                     |                   |

If either deployed identity differs, stop acceptance and obtain matching
qualification evidence for that replacement build. Set Max players to 12 before
inviting a 12-player group; the default maximum is 6.

## Physical devices

Use synthetic aliases on devices and in all evidence. Fill actual participants;
leave unused rows blank. A second browser tab is not an independent player.

| Seat alias | Device model | OS and version | Browser and version | Physical device confirmed? | Network type | Join order |
| ---------- | ------------ | -------------- | ------------------- | -------------------------- | ------------ | ---------- |
| P01        |              |                |                     |                            |              |            |
| P02        |              |                |                     |                            |              |            |
| P03        |              |                |                     |                            |              |            |
| P04        |              |                |                     |                            |              |            |
| P05        |              |                |                     |                            |              |            |
| P06        |              |                |                     |                            |              |            |
| P07        |              |                |                     |                            |              |            |
| P08        |              |                |                     |                            |              |            |
| P09        |              |                |                     |                            |              |            |
| P10        |              |                |                     |                            |              |            |
| P11        |              |                |                     |                            |              |            |
| P12        |              |                |                     |                            |              |            |

## Gameplay and recovery checklist

Use Pass / Fail / Not run / Blocked. Enter evidence IDs and actual device aliases in each
browser column. Repeat relevant recovery checks on physical Safari and Chrome;
where the event concerns the whole room, note which device initiated it and what
both browser families observed. A combined room result alone does not establish
both mobile browser results.

| ID  | Check and expected outcome                                                                                                                                                                                                                                                                                                                                                                          | Overall result | iPhone Safari result / evidence | Android Chrome result / evidence | Other evidence / notes |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------------- | -------------------------------- | ---------------------- |
| T01 | Exercise code, invite link and QR sharing. Try starting with an unready player, then a disconnected player: every roster member must be connected and ready, including host, to start from lobby. Detected connection loss clears that player’s readiness; changed settings clear everyone’s readiness. Repeat offline-member start blocking before a later round; only the host has host controls. | Not run        | Not run                         | Not run                          |                        |
| T02 | Complete a 3-round Accusation game covering correct accusation, wrong accusation and expiry. Confirm irreversible-action dialog and cancel path, accepted action, one result per round, and every participant's points. Complete a full 3-round rematch with cumulative totals.                                                                                                                     | Not run        | Not run                         | Not run                          |                        |
| T03 | Complete a 3-round Suspicion game with all three outcomes, correct and wrong suspicions, and an impostor's suspicion. Cancel suspicion confirmation: nothing locks. Confirm: one suspicion locks, cannot change, does not end round, and survives refresh; final accusation remains separate. Complete a full 3-round rematch with cumulative totals.                                               | Not run        | Not run                         | Not run                          |                        |
| T04 | Refresh during active play. Same seat and score return; if still active, same role, word and original deadline return. Private reveal starts hidden. No duplicate participant or new points.                                                                                                                                                                                                        | Not run        | Not run                         | Not run                          |                        |
| T05 | Disable the tested phone's network long enough for disconnect detection. Actions disable and saved-seat/reconnect feedback appears. Restore network: recover current state without replaying an action. Record whether an in-flight action was accepted or rejected; either is valid if state and feedback agree and points apply once.                                                             | Not run        | Not run                         | Not run                          |                        |
| T06 | Reveal privately, switch apps / lock phone, then return: role remains hidden and timer has advanced. Repeat returning after deadline: resolved results and scores return, without a fresh timer or playable old round.                                                                                                                                                                              | Not run        | Not run                         | Not run                          |                        |
| T07 | Open the exact active room invite in a new tab of the same browser profile. New tab resumes the same seat and controls it; old tab gives terminal replacement explanation and stops reconnecting, including on foreground return. Do not use incognito or another browser for this check.                                                                                                           | Not run        | Not run                         | Not run                          |                        |
| T08 | Disconnect host; keep another peer foreground / connected. Once the peer shows host-disconnected notice, return host clearly before its 30-second grace expires. Transfer cancels and original host keeps authority. Record detection, reconnection and observed authority, and keep observing past the original grace period to rule out a delayed transfer.                                       | Not run        | Not run                         | Not run                          |                        |
| T09 | Repeat host loss beyond 30 seconds after detected disconnection. Earliest-joined connected member becomes host. Returning former host is an ordinary player; no second host appears and round timer / totals persist.                                                                                                                                                                               | Not run        | Not run                         | Not run                          |                        |
| T10 | In a spare lobby, disconnect everyone and wait past detection plus host grace. Reconnect one eligible non-host first: a connected host is elected; reconnect the old host afterward and confirm they return as a player. No room restart or extra score.                                                                                                                                            | Not run        | Not run                         | Not run                          |                        |
| T11 | Well before deadline, a non-host intentionally leaves an unfinished round. Membership disappears, departed device has terminal feedback, remaining players see cancellation / fresh lobby, all unready, earned totals unchanged. Old session cannot resume removed membership.                                                                                                                      | Not run        | Not run                         | Not run                          |                        |
| T12 | Host removes a non-host during an unfinished round, well before deadline. Removed device receives useful terminal explanation and no subsequent role updates; remaining room returns to fresh lobby with cancellation, all unready, earned totals unchanged.                                                                                                                                        | Not run        | Not run                         | Not run                          |                        |
| T13 | Host intentionally leaves while a successor is connected. Transfer is immediate to earliest-joined connected member, unfinished round cancels, fresh lobby / readiness reset, and earned totals remain.                                                                                                                                                                                             | Not run        | Not run                         | Not run                          |                        |
| T14 | In a separate room, let all non-host peers become detected offline, then host intentionally leaves. No connected successor exists, so room ends. Returning former members receive ended-room feedback rather than recovery.                                                                                                                                                                         | Not run        | Not run                         | Not run                          |                        |
| T15 | In another test room, host confirms ending the room deliberately; all connected devices receive a useful terminal screen. Refresh / old invite cannot resurrect ended membership. Record exact stale-invite message and a usable path back to setup.                                                                                                                                                | Not run        | Not run                         | Not run                          |                        |

For T03, while private roles are hidden, compare public Accuse controls and helper
text on impostor and non-impostor devices: neither disabled state nor helper copy
may identify the impostor. Have the impostor confirm an accusation; the server
rejects it with useful private-role guidance, the round continues, and scores do
not change. Non-impostor accusations remain usable and resolve only on confirmation.

The grace period begins at **server detection**, not at the airplane-mode toggle.
A silent loss may take up to the 30-second presence lease to be detected. Start the
manual grace stopwatch at the connected peer's notice. Record observed timing
without claiming stopwatch precision; controlled runtime tests establish exact
29 / 30 / 31-second boundaries. For T10, allow at least 75 seconds offline before
returning a non-host and record actual timing. Ensure devices genuinely lost their
connections, with Wi-Fi and cellular fallback considered.

For T11–T14, act well before the deadline. At or after the deadline, authoritative
expiry resolves before a departure command, so that resolved round's points are
legitimate. Removed or voluntarily departed membership does not retain a resumable
seat; a later fresh join is a new member, not score recovery. Backgrounding alone
is not intentional leave.

## Host and network timing notes

| Check / attempt              | Tested browser / seat alias | Network disabled at | Connected peer detected host offline at | Network restored at | Authority transferred at | Elected host alias / join order | Returned former host's role | Evidence IDs / result |
| ---------------------------- | --------------------------- | ------------------- | --------------------------------------- | ------------------- | ------------------------ | ------------------------------- | --------------------------- | --------------------- |
| T08 / early return           |                             |                     |                                         |                     |                          |                                 |                             | Not run               |
| T09 / late return            |                             |                     |                                         |                     |                          |                                 |                             | Not run               |
| T10 / all offline            |                             |                     |                                         |                     |                          |                                 |                             | Not run               |
| T13 / intentional host leave |                             |                     |                                         |                     |                          |                                 |                             | Not run               |
| T14 / no successor           |                             |                     |                                         |                     |                          |                                 |                             | Not run               |

Run both the early-return T08 and late-return T09 host cases on physical Safari
and Chrome, using fresh rooms to rotate hosts if needed. Keep a missing platform
case Not run. Join-order ties are resolved by player ID in the server; do not collect
player IDs merely to manufacture a tie on devices.

## Round and score record

Use the guide's formula for each expected delta. In Suspicion, add suspicion points
to accusation / expiry points; correct suspicion does not itself count as catching
the impostor. Record anonymous roles and suspicion pairs, never secret word strings.
Every existing participant's after total must equal before + actual delta, including
unchanged totals and negative scores. Confirm totals agree on every device.
Rematches preserve existing members' totals.

| Check / game             | Round | Planned outcome                 | Actual outcome | Score sheet / evidence IDs | All players' scores verified |
| ------------------------ | ----- | ------------------------------- | -------------- | -------------------------- | ---------------------------- |
| T02 / Accusation game    | 1     | Correct accusation              |                |                            | Not run                      |
| T02 / Accusation game    | 2     | Wrong accusation                |                |                            | Not run                      |
| T02 / Accusation game    | 3     | Timer expiry                    |                |                            | Not run                      |
| T02 / Accusation rematch | 1     | Any played outcome              |                |                            | Not run                      |
| T02 / Accusation rematch | 2     | Any played outcome              |                |                            | Not run                      |
| T02 / Accusation rematch | 3     | Any played outcome              |                |                            | Not run                      |
| T03 / Suspicion game     | 1     | Correct accusation + suspicions |                |                            | Not run                      |
| T03 / Suspicion game     | 2     | Wrong accusation + suspicions   |                |                            | Not run                      |
| T03 / Suspicion game     | 3     | Timer expiry + suspicions       |                |                            | Not run                      |
| T03 / Suspicion rematch  | 1     | Any played outcome              |                |                            | Not run                      |
| T03 / Suspicion rematch  | 2     | Any played outcome              |                |                            | Not run                      |
| T03 / Suspicion rematch  | 3     | Any played outcome              |                |                            | Not run                      |

All three scripted endings are required in each mode’s first game; rematches need
three completed rounds without prescribed endings.

Copy this score sheet for each round. Fill every actual participant; leave unused
rows blank. Include before / after score sheets for T11–T14 cancellation checks.

Score sheet ID: ____ · Room label (A / B, never real code): ____ · Check / game / round: ____ · Outcome: ____

Impostor / accuser / accused aliases, if applicable: ____

Anonymous suspicion pairs, if applicable: ____

| Seat alias | Role (I / non-I) | Before total | Expected delta | Actual delta | After total | Match? |
| ---------- | ---------------- | ------------ | -------------- | ------------ | ----------- | ------ |
| P01        |                  |              |                |              |             |        |
| P02        |                  |              |                |              |             |        |
| P03        |                  |              |                |              |             |        |
| P04        |                  |              |                |              |             |        |
| P05        |                  |              |                |              |             |        |
| P06        |                  |              |                |              |             |        |
| P07        |                  |              |                |              |             |        |
| P08        |                  |              |                |              |             |        |
| P09        |                  |              |                |              |             |        |
| P10        |                  |              |                |              |             |        |
| P11        |                  |              |                |              |             |        |
| P12        |                  |              |                |              |             |        |

## Presentation and accessibility

| ID  | Check and expected outcome                                                                                                                                                                                                                                                                                                                                | Result  | iPhone Safari evidence / result | Android Chrome evidence / result | Laptop / other evidence and notes |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------------------------------- | -------------------------------- | --------------------------------- |
| V01 | Landing and gameplay use the agreed reference contract, shared branding / artwork, uniform controls and statuses. Dark mode renders from first paint. Check setup, lobby, hidden roles, action confirmation, results and recovery.                                                                                                                        | Not run | Not run                         | Not run                          |                                   |
| V02 | Real phone portrait / landscape viewports, notches / safe areas and browser bars remain usable. No nested page scroll, clipping or blocked actions; at least 44px touch targets. Opening / closing the phone keyboard leaves fields and primary actions reachable.                                                                                        | Not run | Not run                         | Not run                          |                                   |
| V03 | On laptop, keyboard-only create / join / ready / help / confirm / cancel / results flow works; focus is visible and restored after dialogs. Native browser-menu 200% zoom retains readable content and usable actions. Record browser, zoom setting and checks.                                                                                           | Not run | Not run                         | Not run                          |                                   |
| V04 | Use actual iPhone VoiceOver and Android TalkBack: labels, readiness / connection / phase / result announcements and confirmation dialogs make sense. Hidden role / word must not be spoken before Show or after Hide / background; deliberate Show must reveal it accessibly and privately. Record actual speech behavior without retaining word strings. | Not run | Not run                         | Not run                          |                                   |

Use headphones for deliberate private spoken reveals. Record real reduced-motion
setting and legibility / contrast observations while
checking these views. Automated browser / viewport / contrast evidence remains
separate from native speech and browser-menu zoom acceptance.

## Evidence catalog

Use synthetic seat aliases and observer notes. Do not retain real nicknames,
private word strings, room codes / invite URLs, cookies, tokens, network addresses,
or personal data. Screenshots must have roles hidden; crop or redact result words
and room codes. Stop screen recording before revealing roles. Do not record an
assistive-technology audio track that speaks a secret word.

| Evidence ID | Check IDs | Type (notes / sanitized capture / score sheet) | File or durable reference | Date / time | Device alias | Privacy review |
| ----------- | --------- | ---------------------------------------------- | ------------------------- | ----------- | ------------ | -------------- |
| S2-E01      |           |                                                |                           |             |              |                |

## Issues, fixes and retests

Use P0 / P1 / P2 / P3 severity as defined by the guide. Any unresolved P0 / P1 / P2
holds promotion. Record the replacement release and affected-device retest; a fix
on another build does not retroactively pass this record's failed check.

| Issue ID | Check / device aliases | Severity | Reproduction steps | Expected | Actual | Evidence IDs | Fix / disposition | Retest build / check / result |
| -------- | ---------------------- | -------- | ------------------ | -------- | ------ | ------------ | ----------------- | ----------------------------- |
| S2-I01   |                        |          |                    |          |        |              |                   |                               |

## Owner decision

- Decision: **Pending** (replace with Pass or Hold after review).
- Date / timezone: ____
- Owner / observer aliases: ____
- Both complete games and both complete rematches: **Not run**.
- All per-player scoring / cancellation totals reviewed: **Not run**.
- Required Safari / Chrome recovery evidence reviewed: **Not run**.
- Native VoiceOver / TalkBack and 200% laptop zoom / keyboard checks: **Not run**.
- Actual group size and any recommended large-group limitation: ____
- Unresolved P0 / P1 / P2 issues: ____
- Accepted P3 departures and reasons, if any: ____
- Outstanding checks / retest scope / responsible alias: ____
- Session 1 unassisted decision and [production checklist](../group-playtest.md)
  reviewed: **Not run**.

A Pass applies to this session and recorded release only. Production still needs
the coordinated deployment hold, rollback readiness, matched-pair promotion,
production gameplay smoke and separate first-day observation described by the guide.
