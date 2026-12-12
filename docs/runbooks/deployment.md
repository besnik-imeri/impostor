# Deployment runbook

Use this single coordinated release path for the public-launch milestone. The
[release ledger](../release/public-launch.md) records acceptance separately from
local checks, staging deployment, production promotion, and first-day observation.
A healthy endpoint or successful build alone does not authorize promotion.

## Release controls and prerequisites

- Use Node.js 24.22.0 LTS (supported minimum 24.19.0) and Corepack pnpm 11.28.6.
- Keep the existing Cloudflare architecture: Pages `impostor`, Worker
  `impostor-api`, and the `impostorgame.com` zone. Staging uses Pages
  `impostor-staging` and Worker `impostor-api-staging` with separate room storage,
  rate counters, and signing secret.
- The owner must authenticate Wrangler. Verify access with
  `corepack pnpm --filter @impostor/worker exec wrangler whoami`; refresh an expired
  login with Wrangler's login flow. Never copy authentication material into source
  or receipts.
- Inspect the current Pages Git build/production-deployment settings before any
  merge or push that could promote production. Hold automatic production promotion
  until the owner has confirmed the coordinated release process. Do not leave a
  Git build using plain `npm run build` able to overwrite the qualified artifact:
  that build has no release identity and does not coordinate the Worker. Record the
  inspected setting and the hold before proceeding; do not assume it is applied.
- Deployment shorthand scripts are intentionally absent from the workspace/app
  manifests. Use the explicit commands below so the Worker receives the identity
  of its matching Pages build.

Run all commands from the repository root. Keep production secrets and room tables
unchanged during normal rollout. Both Wrangler configurations use compatibility
date `2026-07-10`; the production Worker serves the apex and `www` `/api/*` routes.
The browser and API must remain same-origin. Attach `www` to the production Pages
project or redirect it to the apex if it is a public entry point.

## Build and freeze the release

Complete frozen installation, formatting, lint, typecheck, unit/runtime tests,
build, and audit first. Then build the release artifact:

```powershell
corepack pnpm build:release
$releaseMetadata = Get-Content -Raw -LiteralPath apps/web/dist/release.json | ConvertFrom-Json
$releaseId = [string]$releaseMetadata.release
if ([string]::IsNullOrWhiteSpace($releaseId)) { throw 'Release identity is missing.' }
```

`build:release` embeds the identity in the frontend and writes `/release.json`.
The identity combines the source commit and source-content hash, distinguishing
uncommitted builds from their historical HEAD. The build fails if its source
inputs change while it runs.

Freeze the source, configuration, dependencies, and built Pages directory for
staging qualification and promotion. Wrangler builds the Worker from the current
source at deployment time: any later source/configuration/dependency change means
rebuilding the release and repeating affected qualification. Do not run a separate
web build over the qualified `dist` directory. Record the source identity and both
deployment IDs with every hosted receipt.

## Provision isolated staging once

Inspect existing projects, domains, Workers, and secret names before a mutation.
Only create missing resources. Use the staging configuration for every staging
Worker operation so production storage and secrets cannot be selected accidentally.

```powershell
corepack pnpm --filter @impostor/web exec wrangler pages project list
corepack pnpm --filter @impostor/worker exec wrangler secret list --config wrangler.staging.jsonc
```

If the staging project does not exist:

```powershell
corepack pnpm --filter @impostor/web exec wrangler pages project create impostor-staging --production-branch main --force
```

At initial staging creation, Wrangler 4.151.1 delegated new static Pages projects
to Workers during an agent run. The one-time `--force` option creates the intended
Pages project directly, retaining this release's approved Pages and API Worker
architecture. Once the Pages project exists, use the ordinary `pages deploy`
command below without `--force`. Inspect existing resources before retrying any
creation with an uncertain result.

Attach `staging.impostorgame.com` to that Pages project and verify its DNS/custom
origin in Cloudflare. Use the dashboard if the installed CLI does not expose
custom-domain attachment. The `/api/*` route in `wrangler.staging.jsonc` must target
`impostor-api-staging`. The separate Worker name and its own SQLite migration
create isolated Durable Object storage; keep the distinct staging rate namespaces.

Only if the staging Worker has no `TOKEN_SECRET`, set a generated staging-only
secret of at least 32 characters through Wrangler's secret input:

```powershell
corepack pnpm --filter @impostor/worker exec wrangler secret put TOKEN_SECRET --config wrangler.staging.jsonc
```

Never replace an existing signing secret as part of ordinary release work. Initial
production provisioning, if its secret is genuinely absent, uses the production
configuration after inspecting that state. It is a separate owner action, not an
instruction to rotate the running production secret. Rotation invalidates room
cookies. Keep `APP_ENV=staging`/`production`; the local fallback is only for explicit
local development.

## Deploy and qualify staging

Deploy the frozen Worker and Pages artifact using the release identity read above:

```powershell
corepack pnpm --filter @impostor/worker exec wrangler deploy --config wrangler.staging.jsonc --var "RELEASE_ID:$releaseId"
corepack pnpm --filter @impostor/web exec wrangler pages deploy dist --project-name impostor-staging --branch main
```

Verify `/api/health` reports `status: ok` and the expected `releaseId`, while
`/release.json` reports the same `release`. Check staging responses carry
`X-Robots-Tag: noindex, nofollow`; do not promote a staging origin to search indexes.
Verify the room cookie is Secure, HttpOnly, same-site, and scoped to its room path.
A socket request must include the room cookie, approved browser Origin, WebSocket
upgrade, and `?v=2`:

```text
GET /api/rooms/:code/socket?v=2
```

Complete the browser compatibility matrix, both gameplay modes, recovery, the
20-room/240-player 30-minute capacity run, and two real-device group sessions from
the release ledger. The capacity receipt must have both `passed` and
`fullQualification` true and match the deployed release identity. Historical local
or shortened receipts do not satisfy this gate.

### Qualification networking and ingress

The first staging deployment on 2026-10-19 had active Pages domain/SSL and valid
public DNS while the LAN resolver still cached NXDOMAIN. Verify public DNS and
the hostname's TLS certificate before diagnosing the application. The optional
qualification-only preload at `output/qualification/staging-dns.mjs` resolves only
`staging.impostorgame.com` through public resolvers inside that Node.js process:

```powershell
node --import ./output/qualification/staging-dns.mjs scripts/qualify-capacity.mjs --origin=https://staging.impostorgame.com --rooms=20 --players=12 --duration=1800 --ramp-ms=6500 --output=output/qualification/staging-capacity.json
```

Use normal resolution once the cache has recovered. The preload retains the
hostname, SNI, and certificate validation; it changes no system DNS, hosts files,
deployment configuration, or rate limits. The disposable staging browser adapter
under `output/qualification/staging-e2e/` similarly permits an explicitly verified
IPv4 address through a Chromium process mapping with TLS verification enabled.

Run hosted smoke/recovery checks before the full load. Allow at least 60 seconds
after their last room creation before starting the capacity ramp. Keep the normal
10-creations/minute and 300-requests/minute limits enabled. The load harness logs
each filled room, then runs silently for 30 steady minutes after the last room
fills. Allow its final in-flight rounds and synthetic-room cleanup to complete.
Preserve a failed receipt before rerunning the same output path. Do not infer a
pass from a live process, healthy endpoint, or delayed dashboard counters.

The evidence-only `output/qualification/staging-service-contract.mjs` checks
origin and input rejection, cookie attributes, authenticated resume and WebSocket
upgrade, and terminal room cleanup. It uses three approved-origin creation
attempts, creates one synthetic room, and retains no session/game values. The
existing missing-cookie contract is HTTP 403/TOKEN_REQUIRED. Run it with the same
optional process-local DNS preload when needed, retain its separate JSON receipt,
and preserve earlier receipts before any repeat run. It provides bounded service
proof alongside the browser checks and full capacity receipt.

## Promote the qualified pair

Proceed only after the staged automated checks and both physical-device sessions
pass. Verify the automatic Pages production hold, frozen source/artifact identity,
and existing production configuration first. Capture the current Worker version
and Pages deployment IDs for rollback:

```powershell
corepack pnpm --filter @impostor/worker exec wrangler deployments list
corepack pnpm --filter @impostor/web exec wrangler pages deployment list --project-name impostor
```

Confirm `$releaseId` matches the staging receipts and the frozen
`apps/web/dist/release.json`. Deploy the compatible Worker first, followed by the
same qualified Pages directory; do not rebuild between environments:

```powershell
corepack pnpm --filter @impostor/worker exec wrangler deploy --var "RELEASE_ID:$releaseId"
corepack pnpm --filter @impostor/web exec wrangler pages deploy dist --project-name impostor --branch main
```

Verify `https://impostorgame.com/api/health` and `/release.json` identify this pair.
An HTML 200 at `/play` proves the SPA shell only. A health 404 indicates a routing
or deployed-version mismatch to investigate, not proof that every API route is
unavailable.

Run one complete production game: create/share a room, join using independent
contexts, ready players, reveal private roles, accuse, check scores, and rematch.
Return to the lobby before changing to Suspicion, then check suspicions and timer
expiry. Confirm refreshed and returning players recover their seat and the host
handoff behaves correctly. Keep the prior Worker/Pages pair available. Review
errors, unexpected disconnects, latency, throttling, and usage during the first
24 hours separately from deployment success.

## Recovery and rollback

Version-2 clients use cookie-authenticated resume and `?v=2` sockets; unsafe legacy
clients receive a reload message. Existing correctly issued cookies remain valid,
and current room membership determines host authority. Stored JSON normalizes
missing version fields in the existing table. Do not delete tables or rotate
signing secrets to resolve an ordinary rollout problem.

Roll back both Pages and Worker to the captured compatible IDs if scoring, private
delivery, or state recovery fails. Use Cloudflare's deployment rollback controls or
the supported Wrangler rollback command for the captured Worker version. Preserve
room data and test compatibility on staging before promotion. Record the resulting
pair and repeat health/identity plus gameplay smoke verification after rollback.
