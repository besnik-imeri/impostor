# Impostor

Impostor is a mobile-first web party game for in-person social deduction. One host creates a room, players join by code, QR, or link, and the app handles private roles, secret words, timers, suspicions, accusations, scoring, and the leaderboard.

## Current Scope

- Web app only.
- In-person play only.
- Room-scoped profiles; no accounts.
- MVP modes: Accusation and Suspicion.
- Public landing page at `/`.
- Playable room flow at `/play`.
- Room invite links use `/play?room=CODE`; old `/?room=CODE` links remain supported.
- Cloudflare Pages for the web app.
- Cloudflare Workers + Durable Objects for authoritative realtime rooms.
- Curated word lists stored in code.
- Twelve arcade characters in `apps/web/public/arcade/characters`, with compatible legacy portraits in `apps/web/public/avatars`.

## Monorepo Layout

```text
apps/web       React + Vite mobile-first SPA
apps/worker    Cloudflare Worker + Durable Object API
packages/domain Shared rules, state transitions, scoring, words, and snapshots
docs           Product, architecture, runbook, cost, and ADR docs
```

## Requirements

- Node.js 26.15.1 LTS (the repository supports 26.15.1 or newer in the 26.x line)
- Corepack 0.37.0 and pnpm 11.29.1
- Cloudflare account for deployment

After selecting the Node version from `.node-version`, install standalone
[Corepack](https://github.com/nodejs/corepack) once for that Node installation.

```bash
npm install --global --ignore-scripts corepack@0.37.0
corepack enable pnpm
```

## Local Development

Browser-facing local development runs through the global Caddy reverse proxy:

- Main app: `https://impostor.localhost`
- API: `https://impostor.localhost/api/*`
- Web upstream: `http://127.0.0.1:3400`
- Worker upstream: `http://127.0.0.1:3401`

```bash
pnpm install --frozen-lockfile --strict-peer-dependencies
pnpm dev
```

The web app and Worker bind to `127.0.0.1` only. Vite proxies `/api` requests to the
local Worker upstream, and Caddy is the browser-facing entrypoint.

Use `https://impostor.localhost/` for the landing page and
`https://impostor.localhost/play` for the game shell. The API is available at
`https://impostor.localhost/api/*`.

Local development explicitly sets `APP_ENV=local`; only that environment permits a
local signing-secret fallback. To use a distinct local secret, create
`apps/worker/.dev.vars` (never commit it):

```bash
TOKEN_SECRET="replace-with-a-long-random-local-secret"
ALLOWED_ORIGINS="https://impostor.localhost"
```

No databases, caches, queues, search services, mail catchers, or object storage
emulators are used by this repo in local development. Durable Object storage is
managed internally by Wrangler and is not exposed as a host port.

### Local Caddy Snippet

The repo-local Caddy snippet lives at `ops/caddy/impostor.caddy`. Install or
symlink it into the global local-dev Caddy project directory:

```powershell
New-Item -ItemType Directory -Force D:/_tools/caddy/projects
New-Item -ItemType SymbolicLink -Force D:/_tools/caddy/projects/impostor.caddy -Target (Resolve-Path ops/caddy/impostor.caddy)
```

If symlinks are not available on your machine, copy the file instead:

```powershell
Copy-Item -Force ops/caddy/impostor.caddy D:/_tools/caddy/projects/impostor.caddy
```

Validate and reload the global Caddy config from the Caddy config directory:

```powershell
caddy validate --config Caddyfile --adapter caddyfile
caddy reload --config Caddyfile --adapter caddyfile
```

If `pnpm dev` reports a port conflict, stop the process using `127.0.0.1:3400`
or `127.0.0.1:3401` and rerun it. Vite uses strict port behavior and exits
instead of falling back to a random available port.

If Windows reports `No such host is known` for the `.localhost` name, add a
loopback hosts entry for `impostor.localhost`.

## Quality Gates

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm deps:audit
pnpm test:e2e
```

The release browser matrix uses Chromium, Firefox, and WebKit. Install its browsers with
`corepack pnpm --filter @impostor/web exec playwright install chromium firefox webkit`.
To reuse installed Google Chrome for the Chromium projects, set `PLAYWRIGHT_CHANNEL=chrome`
when running `pnpm test:e2e`. Firefox and WebKit still need their own browser installs. Browser and load suites are opt-in release qualification, separate from CI.

`pnpm deps:audit` fails on high- or critical-severity advisories. See the
[dependency maintenance guide](docs/dependency-maintenance.md) for the complete dependency
inventory, intentional version holds, update procedure, and automation policy.

## Deployment

Production is hosted on Cloudflare:

- Web app: `https://impostorgame.com`
- API route: `https://impostorgame.com/api/*`
- Pages project: `impostor`
- Worker: `impostor-api`

Use the coordinated release path in [docs/runbooks/deployment.md](docs/runbooks/deployment.md).
Deployment shorthand scripts are intentionally absent: each Worker deployment must receive the
identity of the matching, qualified Pages artifact. Automatic Pages production promotion must be
held until the owner has verified the paired release workflow in Cloudflare settings.

## Public Launch Work

The launch scope is the existing two-mode English game, with a dark responsive UI.
See [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md), and the evidence-based
[public launch gates](docs/release/public-launch.md). Building successfully does not
complete hosted, physical-device, capacity, or first-day operational acceptance.

Build a release with a content-specific identity using:

```bash
corepack pnpm build:release
```

This writes `apps/web/dist/release.json` and embeds the same identity in the web
build. Supply that identity as the Worker's `RELEASE_ID` when deploying the pair.

## Documentation

- [Game rules](docs/product/game-rules.md)
- [Architecture](docs/architecture.md)
- [Dependency maintenance](docs/dependency-maintenance.md)
- [Cost model](docs/cost-model.md)
- [Cloudflare Durable Objects ADR](docs/adr/0001-cloudflare-durable-objects.md)
- [Changelog](CHANGELOG.md)
