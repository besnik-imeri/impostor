# Dependency Maintenance

This baseline was reviewed on 2026-10-19 for the playable public-release milestone. The committed
`pnpm-lock.yaml` is authoritative for exact versions. Dependency qualification is separate from
hosted gameplay, physical-device acceptance, and deployment approval.

## Runtime and toolchain

| Tool                  | Baseline                          | Policy                                                                |
| --------------------- | --------------------------------- | --------------------------------------------------------------------- |
| Node.js               | 24.22.0 LTS                       | Pinned in `.node-version`; supported engines remain `>=24.19.0 <25`.  |
| pnpm                  | 11.28.6                           | Pinned by `packageManager`; invoke with Corepack.                     |
| TypeScript            | 6.0.3                             | Retain the version supported by the current ESLint integration.       |
| Vitest                | 4.1.12                            | Same compatible major throughout all four workspace packages.         |
| Wrangler              | 4.151.1                           | Compatible v4 update, shared by web and Worker tooling.               |
| Workers runtime tests | `@cloudflare/vitest-plugin` 1.4.4 | Official Workers-runtime integration; peer range includes Vitest 4.1. |

Node 24.22.0 is the maintained Node 24 release recorded in the
[official release index](https://nodejs.org/dist/index.json). The dependency reinstall and native
postinstall checks on this Windows host used the existing Node 24.19.0 installation, which remains
supported; no global runtime or package-manager installation was changed.

Cloudflare's [current testing integration](https://developers.cloudflare.com/workers/testing/vitest-integration/)
uses `@cloudflare/vitest-plugin`, rather than the older `vitest-pool-workers` package. The selected
plugin 1.4.4 and Wrangler 4.151.1 both depend on Cloudflare's Miniflare `5.20261012.1-beta` runtime.
That prerelease is an upstream pin of the stable official packages, not a separately chosen runtime
upgrade. The plugin accepts Vitest `^4.1.0 || ^5.0.0`; tests remain on compatible Vitest 4.

## Security update and font additions

The initial audit found seven high, eight moderate, and three low development-tooling advisories.
The refreshed tree contains **zero advisories at every severity** as of 2026-10-19.

| Package                 | Previously locked | Qualified replacement |
| ----------------------- | ----------------- | --------------------- |
| `sharp`                 | 0.35.2            | 0.35.5                |
| `undici`                | 7.29.0            | 7.29.1                |
| `brace-expansion`       | 5.0.9             | 5.0.12                |
| `source-map-js`         | 1.2.1             | 1.2.2                 |
| `vitest` and its mocker | 4.1.10            | 4.1.12                |

The security patches resolve through the owning packages' compatible dependency ranges; no
package-manager overrides or audit exclusions are used. The full audit is stronger than CI's
high/critical gate. Installed Workers types resolve to `5.20261018.1`.

The web app now includes self-hosted `@fontsource/inter` and `@fontsource/rajdhani` 5.3.0 for the
game UI. Existing Press Start 2P and Space Mono assets remain available for the landing surface.
The root `ws` 8.22.0 development dependency supports the opt-in capacity-qualification runner.

## Dependabot review

The three open dependency pull requests were inspected read-only; none was merged or changed.

| Pull request                                                                    | Finding                                                                        | Result in this baseline                                                                                                               |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| [#16 development tooling](https://github.com/besnik-imeri/impostor/pull/16)     | CI stops at Prettier on `pnpm-lock.yaml`; group also proposes Vitest 5.0.1.    | Adopt the needed security fixes on Vitest 4 and newer compatible Wrangler 4; defer unrelated upgrades and the Vitest major migration. |
| [#14 production dependencies](https://github.com/besnik-imeri/impostor/pull/14) | CI stops at Prettier on `pnpm-lock.yaml`; includes React 19.3 and Three 0.186. | Retain the current production runtime while gameplay/UI changes are qualified. Three remains on 0.185 with matching types.            |
| [#5 GitHub Actions](https://github.com/besnik-imeri/impostor/pull/5)            | Its single `quality` job passed.                                               | Apply the reviewed `actions/checkout@v7` and `actions/setup-node@v7` changes locally; keep one quality job.                           |

The [checkout v7 release notes](https://github.com/actions/checkout#whats-new) and
[setup-node v7 notes](https://github.com/actions/setup-node#whats-new-in-v7) were checked. The
workflow uses `pull_request`/`push` and no custom registry authentication, so the documented changes
do not require new workflow inputs. No workflow was dispatched for this dependency review.

## Intentional holds

- Keep TypeScript 6.0.3: `typescript-eslint` 8.67.0 supports TypeScript `>=4.8.4 <6.1.0`.
- Keep Node types on major 24, pnpm on major 11, and Vitest on major 4.
- Preserve pnpm 11's default minimum release age. The chosen plugin/pnpm versions were published
  on October 16/15 respectively; the same-day Cloudflare releases were not selected.
- Do not use unattended `pnpm update --latest`, blanket overrides, or audit exemptions.

## Reproducible checks

```bash
corepack pnpm install --frozen-lockfile
corepack pnpm format:check
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm audit
```

The root test script first builds the shared domain package, so Workers-runtime tests can resolve
the workspace package on a clean checkout. CI retains one `quality` job with these local checks and
`deps:audit`; browser and capacity suites remain explicit release-qualification steps.

The frozen-lock reinstall was repeated with `--force` successfully (373 packages, including native
`workerd` and `esbuild` postinstall checks). On this existing Windows checkout only, the install
retained its already configured local store with
`--store-dir .pnpm-store --config.virtual-store-dir=node_modules/.pnpm-node24`. Fresh checkouts can
use the standard command above; do not change global pnpm configuration to repair an old store-path
mismatch. After regenerating a lockfile, run Prettier on it before checking it in.

Review future changes by checking official release notes, runtime engines, and peer ranges first.
Update only the necessary manifests, regenerate the lockfile, format it, and complete the checks
above. Browser qualification uses `https://impostor.localhost` through the repo-local Caddy route.
