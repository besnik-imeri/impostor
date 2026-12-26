# Public launch qualification

This is the release gate record, not a claim of completed public acceptance.
The implementation branch is `codex/public-launch`. Record immutable source and
deployment identities alongside every receipt before promotion.

## Gates

| Gate              | Required proof                                                                 | State                                                            |
| ----------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| Foundation        | Frozen install, format, lint, types, unit/runtime tests, build, audit          | Passed locally                                                   |
| Gameplay/recovery | Both modes, 3/12 players, deadlines, host recovery, leave/kick, rematch        | Local automation and four hosted gameplay/recovery checks passed |
| Presentation      | Current desktop/mobile reference comparison and Impeccable audit               | Local P0/P1/P2 findings closed; one P3 remains                   |
| Compatibility     | Chromium/Firefox/WebKit, 320/390/768/1440px, zoom/keyboard/reduced motion      | Automated matrix passed; physical checks pending                 |
| Capacity          | Isolated staging, 20 full rooms, 30 steady minutes, correct scores and latency | Passed on staging: 20 rooms/240 players, 30.5 steady minutes     |
| Physical play     | Two complete group sessions including iPhone Safari and Android Chrome         | Owner/device acceptance required                                 |
| Production        | Matched web/Worker release IDs, smoke, verified rollback identities            | Held for physical sessions and coordinated promotion readiness   |
| Operation         | First 24 hours of errors, latency, and usage reviewed                          | Begins after production promotion                                |

## Local evidence (2026-10-19)

- Frozen installation completed with the committed lockfile. Formatting, lint,
  type checking, and all 71 unit/runtime tests passed: 21 domain, 18 frontend, and
  32 Worker tests. Worker lifecycle tests execute in Cloudflare's Workers runtime.
- Dependency audit reported zero advisories at every severity. The reviewed
  Dependabot changes were incorporated selectively; no bot PR was merged.
- `output/qualification/local-smoke.json`: two three-player rooms completed six
  rounds, including both modes, scoring, expiry, and rematches.
- `output/qualification/local-240.json`: 20 twelve-player rooms completed 120
  rounds over 71.3 steady seconds. Create/join p95 was 38.3 ms; readiness/accusation
  propagation p95 was 123.9 ms. Both receipts passed with `fullQualification: false`.
  These historical receipts predate separate round-start/private and suspicion
  latency measurements; those categories remain unqualified by the local run.
- These load receipts exercised the local development runtime and report an
  unknown development release. They are harness/runtime evidence, not an
  immutable deployed release or the required 30-minute staging qualification.
- `output/qualification/local-metrics-smoke.json`: the expanded harness passed
  two three-player rooms and six rounds. Readiness, private round start,
  suspicion, and accusation each have separate all-peer latency samples, with
  category p95 values below 33 ms. This short local run is not capacity proof.
  An earlier run interrupted by an intentional development Worker reload is
  retained separately as `local-metrics-interrupted.json`.
- First cross-browser run: 50 passed, 10 failed, four opt-in visual tests skipped.
  Failures exposed helper text included in field names, repeated terminal text,
  and WebKit dialog focus restoration. These were fixed in source. The full
  candidate matrix subsequently passed 76 core cases across mobile/desktop
  Chromium, Firefox, and WebKit, plus two visual capture projects (78 passed,
  two intentionally skipped non-target capture entries).
- Exact 29/30/31-second host-transfer tests pass in the Workers runtime. Legacy
  clients receive a compatible reload rejection over an authenticated quarantine
  socket before closure; they cannot replace the controlling connection or
  mutate the room. Unexpected faults log fixed operation/environment/release
  fields only, never exception contents or game/session data.

## Qualified local source and design evidence

Source: `f3796514e814d9a11c121225eec8e3d57140759e` on `codex/public-launch`.
Release build: `f3796514e8-2d8e73a57567`. The complete 76-case gameplay/browser
matrix ran at its parent source checkpoint `8b3a9fae8dadc2cb764dcab3662d07c5fad9aa89`.
The successor changes only tablet landing typography and screenshot image
readiness; four affected cross-browser landing checks and both capture projects
passed on that successor. Gameplay, session, and Worker source are identical.

The independent Impeccable assessments found five P1 and three P2 issues. The
combined repair fixed hidden-role disclosure, legibility, task order, validation
help, contrast, phase focus/status, text reflow and touch targets. Confirmation
caught a partially missed tablet font rule and an image-decoding race in the
capture fixture. A scoped corrective check and source-bound evidence refresh were
necessary after that confirmation; this exceeded the initially planned strict
two-capture budget. No additional design direction or broad polish pass was run.
All eight P1/P2 findings are now closed. One P3 remains: redundant mobile hero
caption copy is clipped inside the cabinet; the tagline, facts and actions work.

Fresh evidence: `output/qualification/visual/2026-10-19-22cf2e1668f4/` (61 captures,
two manifests). See `design-qa.md`, `output/qualification/local-checks.json`, and
`output/qualification/impeccable-confirmation.md` for exact identities and limits.
These are source-bound local renders, not hosted production acceptance. Native
browser-menu zoom and actual assistive-technology speech remain physical checks;
automation covers doubled root text, zoom-equivalent width, labels, status and
keyboard focus. Development servers used for qualification have been stopped.

No production changes have been deployed by this implementation.

## Hosted deployment and reconciliation (2026-10-19)

The owner refreshed Cloudflare authorization and the isolated release is deployed
at [staging.impostorgame.com](https://staging.impostorgame.com). The frozen
frontend and Worker both identify `f3796514e8-2d8e73a57567`, from source
`f3796514e814d9a11c121225eec8e3d57140759e`. The checkout's later
`eb61dfaac512b30d8d63466bd80f33ccf0cbf20c` commit contains evidence/documentation
only; application, Worker, dependencies, and release configuration are unchanged.

- Pages project: `impostor-staging`; deployment
  `77815acc-9246-4be2-9285-6d769114c668`; immutable preview
  [77815acc.impostor-staging.pages.dev](https://77815acc.impostor-staging.pages.dev).
- Worker: `impostor-api-staging`; initial version
  `4a024400-3353-45e5-93b6-4cb826eef913`; active version after initial secret
  provisioning `97efb316-7422-45db-b471-d5265fb8491b`, deployed at
  `2026-10-19T12:22:42Z`.
- Staging's separate SQLite Durable Object namespace is
  `impostor-api-staging_RoomDurableObject`, ID
  `49f43973d4bb49afb220888b7b315b20`. Its `ROOMS` binding, signing secret, and
  rate-limit namespaces are separate from production. The new signing secret was
  generated from 48 random bytes in memory; no value was retained in evidence.
- The Pages custom domain is Active with SSL enabled and CNAME
  `staging` targeting `impostor-staging.pages.dev`. The API route is
  `staging.impostorgame.com/api/*`. Health returned JSON 200 with the expected
  release; frontend release metadata matches and carries `noindex, nofollow`.
  Domain status was verified in the Cloudflare custom-domain UI.
- Normal staging limits remain 10 creations/minute/IP and 300 ingress
  requests/minute/IP, with 30 commands/10 seconds/player. A temporary LAN DNS
  NXDOMAIN cache required a qualification-process resolver adapter; hostname, TLS,
  public limits, and system networking settings were preserved. See the runbook.

Normal LAN DNS recovered during the run: positive A/AAAA answers were observed
around `12:52Z`, followed by an ordinary Node.js fetch without the resolver preload
returning health JSON 200 with the expected release at `12:53:13Z`. The integrated
browser then opened `/` and `/play` through normal resolution. Hosted public-entry
captures are `output/qualification/staging-landing.jpg` and
`output/qualification/staging-setup.jpg`; `hosted-captures.json` records release,
deployment IDs, viewport, JPEG MIME type, and SHA-256 hashes. These are deployment
proof for the landing and setup surfaces. The earlier source-bound design audit
and physical-device acceptance retain their separate scope.

`output/qualification/staging-deployment.json` records the pair and isolation.
`staging-smoke.json` passed six rounds across two three-player rooms in both modes,
including expiry and rematch. Its 34.2 steady seconds, create/join p95 763.2 ms,
and propagation p95 106.3 ms qualify the staged preflight only;
`fullQualification` is false for that short receipt. The full 20-room/240-player
qualification subsequently passed with `passed: true` and
`fullQualification: true` in `output/qualification/staging-capacity.json`, matching
the deployed release. Its measured steady duration was 1,830.9 seconds and all
latency categories passed. Dashboard counters initially awaited ingestion; those
zero/no-data displays provide no additional capacity or usage proof.

The independent endpoint observer recorded 31 passing health/release/noindex
checks from `12:31:42.328Z` through `13:01:48.765Z`, retained in
`output/qualification/staging-observations.json`. These periodic observations began
after steady load started and continued through cleanup. They confirm endpoint
liveness and matching metadata over that sampled window; the capacity receipt
supplies gameplay outcome and latency evidence.

Four hosted Chromium scenarios subsequently passed in 16.7 seconds: a complete
Accusation round, locked Suspicion retained after refresh, offline seat recovery,
and replacement of the controlling tab. Evidence:
`output/qualification/staging-browser-smoke.json`, with source provenance in
`output/qualification/staging-e2e/adapter-manifest.json`. Every browser context
enforced TLS verification; traces, screenshots, and video were disabled. Synthetic
rooms were ended after each scenario.

The bounded hosted service contract also passed, creating and cleaning one
synthetic room. It verified origin rejection (403), unknown fields (400), bodies
over 8 KiB (413), authenticated resume (200), the existing missing-cookie denial
(403/TOKEN_REQUIRED), secure room-scoped cookie attributes with a 24-hour lifetime,
authenticated version-2 WebSocket upgrade, command acknowledgement, terminal room
ending, and socket closure. Three approved-origin creation attempts exercised
normal limits. `output/qualification/staging-service-contract.json` records only
statuses, booleans, release identity, and timings; credentials, room identifiers,
nicknames, and private state were kept out of the receipt.

`output/qualification/staging-helper-provenance.json` records the exact executed
resolver, endpoint observer, contract-check, and browser-configuration bytes in
`.executed.txt` archives, alongside hashes of their retained helper files. Later
changes to those helpers contain formatting and ESLint globals comments only;
normalized syntax-tree comparisons confirm equivalent behavior. No hosted checks
were repeated for these housekeeping changes. The executed browser-spec hash and
frozen application inputs are unchanged.

Production is unchanged. Authenticated inventory identified existing Worker
version `b510fa66-8edb-4456-91d0-8bf3be5ff491`. The dashboard's current Production
Pages card identifies canonical deployment `844aaa70-6115-4cfc-8503-b1047523d1c7`
at source `34720ed58ed24aca4082dfeae33b9c76de58613e`. At `12:35:46Z`, canonical
production and its `844aaa70.impostor-dg6.pages.dev` immutable preview both returned
HTTP 200 with HTML SHA-256
`dc807613372f25fd9bef938f2a1b9bb92a033fae993ac5f21bf049d6eb535fde`.
The earlier CLI-listed Production deployment
`b1355aa1-17e9-44c3-8751-1d08d6b3fba6` at source `3938553` is historical; its
immutable preview has different HTML and is not the canonical baseline.

The route UI confirms staging targets `impostor-api-staging`, while apex and
`www` API routes target `impostor-api`. Production endpoint checks returned health
JSON 404 (`{"error":"Not found."}`) and an HTML SPA fallback at `/release.json`.
The deployment mismatch has not been corrected; the captured canonical HTML and
Worker IDs are a baseline, not a runtime-qualified rollback pair.

Production Pages settings were inspected: automatic deployments from `main` are
enabled, build command is `npm run build`, output directory is `dist`, root is
blank, and watch paths are `*`. No setting was changed and the production hold has
not been applied. Before any production-bound push or promotion, establish the
coordinated build and automatic-deployment hold described in the runbook. No Git
push is planned for this staging qualification. Physical group sessions and
production promotion remain separate gates.

## Automated capacity check

Build domain first. The committed harness refuses production and accepts only the
named local/staging origins. It keeps credentials/private words in process memory,
records no room codes or player identities, checks scoring on all peers, and mixes
correct accusations, wrong accusations, timer expiry, both modes, and rematches.
It ramps rooms to respect normal public ingress limits and never bypasses them.

```powershell
$env:NODE_USE_SYSTEM_CA = '1'
node scripts/qualify-capacity.mjs --origin=https://impostor.localhost --rooms=2 --players=3 --duration=30 --ramp-ms=6500 --output=output/qualification/local-smoke.json
node scripts/qualify-capacity.mjs --origin=https://impostor.localhost --rooms=20 --players=12 --duration=1800 --output=output/qualification/local-capacity.json
```

For staging, follow the [room readiness and shared budget checks](../runbooks/deployment.md#readiness-and-shared-sql-writes).
Provide account-wide writes observed within 15 minutes on the same UTC day.
The runner protects a 10,000-write reserve. The full profile exceeds the current
Workers Free forecast budget, so qualification on that plan remains on hold.
Historical results below predate these safeguards.

A local or shortened run can prove the harness works, but cannot satisfy the
staging capacity gate. `passed` and `fullQualification` must both be true on the
staging receipt, with the exact release identity matching the browser build.
Required p95 thresholds: create/join <2 seconds; state propagation <1 second.

The completed staging run began `2026-10-19T12:27:19.484Z` and finished
`2026-10-19T13:01:07.170Z`. It sustained 20 full rooms with 240 connected players
for 1,830.9224873 measured steady seconds, completing 3,084 rounds across both
modes with correct/wrong accusations, suspicion, timer expiry, scoring, and
rematches. The receipt reports no failures, including no unexpected disconnects,
command rejections, or lost scoring/suspicion transitions. Its 240 successful
HTTP create/join requests had p95 510.0 ms; 35,454 all-peer propagation samples had
overall p95 95.3 ms.

| Propagation category  | Samples | p95 milliseconds |
| --------------------- | ------- | ---------------- |
| Readiness             | 12,348  | 94.7             |
| Round start/private   | 3,084   | 95.8             |
| Suspicion             | 17,964  | 95.4             |
| Accusation resolution | 2,058   | 95.7             |

Propagation measures command send until every peer receives the required public
and private state. Timer expiry and reset outcomes were checked, but their latency
is not included in these samples. The deployment receipt retains the exact command,
unchanged harness hash, and archived executed resolver hash. Normal hosted rate
limits and TLS verification remained enabled. This closes staged capacity
qualification; physical group acceptance, production promotion, rollback
qualification, and first-day observation remain outstanding.

## Physical sessions

The [two-session packet](group-playtest.md) is prepared for the qualified staging
release. Use the [first-time group record](playtests/session-1.md) and
[directed recovery record](playtests/session-2.md). Both remain **Not run**, with
human acceptance **Pending**; preparation does not close the physical gate.

For each of two sessions record date, source/deployment IDs, browser/device models,
group size, mode, rounds, scoring/result, refresh/background/network recovery,
sharing/QR readability, host transfer, rematch, and observed problems. Do not record
private words, session cookies, real participant names, or other personal data.
At least one first-time group must complete the full flow without assistance.

## Promotion and rollback

Promote only after the staged automated checks and both physical sessions pass.
Capture the current Pages deployment and Worker version IDs before changing either.
Deploy the compatible Worker first, then the matching web build; verify health
release ID, same-origin cookies/socket upgrade, invite links, and one complete game.
Keep both prior deployments available. Roll back the pair on lost transitions,
wrong scoring/private data delivery, or repeated unexpected session termination.
Do not delete room tables or rotate production signing secrets as a rollback step.

Review errors, unexpected disconnects, latency, rate limiting, and resource usage
during the first 24 hours. This observation is separate from deployment success.
