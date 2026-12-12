# Physical group playtest — Session 1

Status: **Not run**. Owner decision: **Pending**.

Use the [group playtest guide](../group-playtest.md) for instructions, expected
scoring, evidence rules, and the production gate. This record is for the first-time
group's unassisted experience. Recommended booking: **60 minutes, 3 first-time
players**, including a physical iPhone with Safari and Android phone with Chrome.
Record the actual group and devices. Emulation does not qualify. If this is not a
first-time group, do not claim the first-time unassisted criterion from this session.

The group may use the landing page, rules, and in-room help. Give participants the
staging landing URL and let them proceed. Use three-round games and the default
120-second timer. Log any observer coaching; a coached completion
does not satisfy the unassisted criterion. Run scripted correctness exercises only
after recording the unassisted flow, using the guide or Session 2 checklist.

## Session and release record

| Field                                     | Expected / planned                          | Observed / actual |
| ----------------------------------------- | ------------------------------------------- | ----------------- |
| URL                                       | `https://staging.impostorgame.com/`         |                   |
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
| Start / finish / duration                 | Approximately 60 minutes                    |                   |
| Observer alias                            | Anonymous alias                             |                   |
| Actual group size                         | Recommended 3; supported 3–12               |                   |
| First-time players / total                | Recommended all players                     |                   |
| Network conditions                        | Record Wi-Fi / cellular; no IP addresses    |                   |
| Build match decision                      | Pending                                     |                   |

If either deployed identity differs, stop acceptance, record the mismatch, and
obtain the matching qualification evidence before testing that replacement build.

## Physical devices

Use synthetic aliases such as P01 on devices and in evidence. Add rows if needed.

| Seat alias | First-time player? | Device model | OS and version | Browser and version | Physical device confirmed? | Network type |
| ---------- | ------------------ | ------------ | -------------- | ------------------- | -------------------------- | ------------ |
| P01        |                    |              |                |                     |                            |              |
| P02        |                    |              |                |                     |                            |              |
| P03        |                    |              |                |                     |                            |              |

## Unassisted session checklist

Use Pass / Fail / Not run / Blocked for each result. Record elapsed times from giving the
group the URL; distinguish participant help from observer coaching. Do not provide
instructions about which action to choose while measuring the unassisted flow.

| ID  | Task and expected experience                                                                                                                                                 | Result  | Elapsed time / evidence IDs | Assistance or misunderstanding |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | --------------------------- | ------------------------------ |
| U01 | Find Host / Join, create a room, invite and join the full group, understand readiness and host control. Sharing code, link, or QR is understandable.                         | Not run |                             |                                |
| U02 | Complete one full 3-round Accusation game. Identify the starting speaker, use private Show / Hide, discuss, act, understand results and cumulative totals.                   | Not run |                             |                                |
| U03 | Set up another Accusation game, ready again, and complete its full 3-round rematch. Room scores continue from the first game.                                                | Not run |                             |                                |
| U04 | Return to lobby, select Suspicion, ready again, and complete a full 3-round game. Understand that a locked suspicion continues the round and a confirmed accusation ends it. | Not run |                             |                                |
| U05 | Set up and complete a full 3-round Suspicion rematch. Scores persist and each new round offers a fresh suspicion.                                                            | Not run |                             |                                |
| U06 | Debrief after completion: participants explain Accuse versus Suspect, private reveal, expiry and restart. Log every instance of coaching, confusion, and use of help.        | Not run |                             |                                |

| Timing / observation                             | Actual  | Evidence ID |
| ------------------------------------------------ | ------- | ----------- |
| URL given to group at                            |         |             |
| All participants joined — elapsed                |         |             |
| First game finished — elapsed                    |         |             |
| First rematch started — elapsed                  |         |             |
| First results to rematch start — elapsed         |         |             |
| First rematch finished — elapsed                 |         |             |
| Both modes and both rematches finished — elapsed |         |             |
| In-room help used and reason                     |         |             |
| Observer coaching given, when and why            |         |             |
| Unassisted completion decision and rationale     | Pending |             |

## Round and score record

Use anonymous seat aliases only. Record the actual outcome; do not coach players
to produce a particular outcome during the unassisted games. Scripted coverage in
Session 2 supplies correct / wrong / expiry outcomes. Link a filled score sheet
for every round. Record everyone's totals, including unchanged totals and negative
scores, and confirm the same totals on every device. The guide contains the scoring formula.

| Check / game             | Round | Actual outcome | Impostor / accuser / target aliases, if applicable | Score sheet / evidence IDs | Scores verified |
| ------------------------ | ----- | -------------- | -------------------------------------------------- | -------------------------- | --------------- |
| U02 / Accusation game    | 1     |                |                                                    |                            | Not run         |
| U02 / Accusation game    | 2     |                |                                                    |                            | Not run         |
| U02 / Accusation game    | 3     |                |                                                    |                            | Not run         |
| U03 / Accusation rematch | 1     |                |                                                    |                            | Not run         |
| U03 / Accusation rematch | 2     |                |                                                    |                            | Not run         |
| U03 / Accusation rematch | 3     |                |                                                    |                            | Not run         |
| U04 / Suspicion game     | 1     |                |                                                    |                            | Not run         |
| U04 / Suspicion game     | 2     |                |                                                    |                            | Not run         |
| U04 / Suspicion game     | 3     |                |                                                    |                            | Not run         |
| U05 / Suspicion rematch  | 1     |                |                                                    |                            | Not run         |
| U05 / Suspicion rematch  | 2     |                |                                                    |                            | Not run         |
| U05 / Suspicion rematch  | 3     |                |                                                    |                            | Not run         |

Copy this score sheet for each round and add a row for every actual participant.
Check actual delta = after − before and expected delta = the rules' calculation.
For Suspicion, record anonymous suspect → target pairs to explain additive points.

Score sheet ID: ____ · Room label (A / B, never real code): ____ · Check / game / round: ____ · Outcome: ____

Anonymous suspicion pairs, if applicable: ____

| Seat alias | Role (I / non-I) | Before total | Expected delta | Actual delta | After total | Match? |
| ---------- | ---------------- | ------------ | -------------- | ------------ | ----------- | ------ |
| P01        |                  |              |                |              |             |        |
| P02        |                  |              |                |              |             |        |
| P03        |                  |              |                |              |             |        |

## Device experience and any recovery observations

Session 2 owns the full scripted recovery checklist. Record anything encountered
here; leave unobserved behavior Not run. Evidence must show both required physical
browser families across the two-session qualification.

| Observation                                                                            | iPhone Safari result / evidence | Android Chrome result / evidence | Notes |
| -------------------------------------------------------------------------------------- | ------------------------------- | -------------------------------- | ----- |
| Private role initially hidden; Show / Hide understandable; role matches current round  | Not run                         | Not run                          |       |
| Non-impostor sees word; impostor sees own role without secret word during active round | Not run                         | Not run                          |       |
| Background / lock / app switch hides role on return; timer continues                   | Not run                         | Not run                          |       |
| Refresh or temporary network loss retains seat, role, score and deadline               | Not run                         | Not run                          |       |
| Readable layout, dark first paint, taps, keyboard and safe areas                       | Not run                         | Not run                          |       |
| Results and rematch understood; no accidental irreversible action                      | Not run                         | Not run                          |       |

## Evidence catalog

Use observer notes and synthetic aliases. Do not retain real nicknames, private
word strings, room codes / invite URLs, cookies, tokens, or personal data. Capture
screenshots only with roles hidden; crop or redact result words and room codes.
Stop screen recording before a role reveal. Record device/browser versions without
serial numbers or account details.

| Evidence ID | Check IDs | Type (notes / sanitized capture / score sheet) | File or durable reference | Date / time | Device alias | Privacy review |
| ----------- | --------- | ---------------------------------------------- | ------------------------- | ----------- | ------------ | -------------- |
| S1-E01      |           |                                                |                           |             |              |                |

## Issues, fixes and retests

Use P0 / P1 / P2 / P3 severity as defined by the guide. Capture concrete steps and
expected versus actual behavior. Any unresolved P0 / P1 / P2 holds promotion.

| Issue ID | Check / device aliases | Severity | Reproduction steps | Expected | Actual | Evidence IDs | Fix / disposition | Retest build / check / result |
| -------- | ---------------------- | -------- | ------------------ | -------- | ------ | ------------ | ----------------- | ----------------------------- |
| S1-I01   |                        |          |                    |          |        |              |                   |                               |

## Owner decision

- Decision: **Pending** (replace with Pass or Hold after review).
- Date / timezone: ____
- Owner / observer aliases: ____
- Unassisted criterion: **Not run**.
- All four complete games and score sheets reviewed: **Not run**.
- Physical iPhone Safari / Android Chrome evidence reviewed: **Not run**.
- Unresolved P0 / P1 / P2 issues: ____
- Accepted P3 departures and reasons, if any: ____
- Outstanding checks / retest scope / responsible alias: ____
- Session 2 record and [production checklist](../group-playtest.md) reviewed: **Not run**.

A Pass applies to this session and recorded release only. Production deployment,
rollback readiness, production smoke and first-day observation have separate gates.
