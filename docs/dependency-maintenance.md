# Dependency Maintenance

Check `pnpm-lock.yaml` for exact versions and `pnpm-workspace.yaml` for the
targeted overrides of ws and minimatch. Recheck advisories before
qualifying a new release.

## December 31, 2026 review

- [#5](https://github.com/besnik-imeri/impostor/pull/5) updates checkout and setup-node to v7
  in the existing read-only CI job.
- [#14](https://github.com/besnik-imeri/impostor/pull/14) updates React and React DOM to
  19.3, Three.js to 0.186, their matching types and both icon libraries.
- [#16](https://github.com/besnik-imeri/impostor/pull/16) updates the lint and formatting
  tools, Node 24 types, Playwright and the Vite React plugin. Keep the newer Vite,
  Wrangler and Workers types already on main. The Vitest upgrade was reviewed separately.
- The revised minimatch override selects 11.0.31 and brings in
  `@isaacs/nonrecursive-glob-match` 1.1.14. These replace the two versions flagged
  by the full audit in the lint dependency tree.

### Vitest 5 migration

The original tooling PR stopped at lockfile formatting before tests ran. The separate
[Vitest 5 migration](https://vitest.dev/guide/migration/) moves all four manifests from
4.1.12 to 5.1.2 with the existing Node, Vite and Cloudflare plugin versions. Both runners
passed the same 109 cases across 16 files, allowing for changes in how test titles quote
parameters. The six release checks still run with Node's test runner.

Vitest checks for a debugger while loading source maps. Only the local Miniflare test
configuration enables Cloudflare's [inspector module stub](https://developers.cloudflare.com/workers/configuration/compatibility-flags/).
The deployed Worker configuration stays unchanged. An empty web suite now fails, and
the JSON reporter writes to `.vitest/json/output.json` in each package.

### Follow-up workspace review

Run `corepack pnpm deps:outdated` across the workspace, then check the supported
majors separately. In particular, `corepack pnpm view @types/node@26 version`
finds compatible updates that a comparison with the latest Node major can miss.

The follow-up updates React and React DOM together, pairs Three.js 0.188 with
its types and moves the four self-hosted fonts to [Fontsource 6](https://fontsource.org/docs/getting-started/migrate-v6).
The app imports the font stylesheets and uses their local WOFF2 assets.
Check the cabinet lighting and character previews when updating the renderer.

## Runtime and toolchain

| Tool                  | Baseline                           | Policy                                                                           |
| --------------------- | ---------------------------------- | -------------------------------------------------------------------------------- |
| Node.js               | 26.15.1 LTS                        | Pinned in `.node-version` with supported engines `>=26.15.1 <27`.                |
| Corepack              | 0.37.0                             | Install separately as described in the [setup guide](../README.md#requirements). |
| pnpm                  | 11.29.1                            | Pinned by `packageManager` and invoked with Corepack.                            |
| TypeScript            | 7.1.2                              | Keep the native compiler and the web package on the same release.                |
| Vitest                | 5.1.2                              | Same compatible major throughout all four workspace packages.                    |
| Wrangler              | 4.177.0                            | Shared by web and Worker tooling.                                                |
| Workers runtime tests | `@cloudflare/vitest-plugin` 1.13.2 | The plugin supports Vitest 5 in the Workers runtime.                             |

Check the [official release index](https://nodejs.org/dist/index.json) for updates
on the supported Node line. Keep the setup instructions and deployment runbook
in sync with the toolchain pins.

The [side-by-side TypeScript setup](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)
uses `@typescript/native` as an alias for the TypeScript 7 compiler. The root
`typescript` dependency resolves to `@typescript/typescript6` for the API used by ESLint.
The web package declares TypeScript 7 directly. CI checks the resolved `tsc` version in
the root and each package so a local binary cannot silently select a different compiler.

Cloudflare's [current testing integration](https://developers.cloudflare.com/workers/testing/vitest-integration/)
uses `@cloudflare/vitest-plugin`. The plugin and Wrangler share stable Miniflare
`5.20261217.1`. The Worker declares `@cloudflare/workers-types` 5.20261227.1
directly. The updated dependency tree uses Undici 8 and Zod 4.6.6 or newer,
so the earlier Undici 7 and Zod overrides were removed.

## October 19, 2026 security update and font additions

The initial audit found seven high, eight moderate, and three low development-tooling advisories.
The refreshed tree contains **zero advisories at every severity** as of 2026-10-19.

| Package                 | Previously locked | Qualified replacement |
| ----------------------- | ----------------- | --------------------- |
| `sharp`                 | 0.35.2            | 0.35.5                |
| `undici`                | 7.29.0            | 7.29.1                |
| `brace-expansion`       | 5.0.9             | 5.0.12                |
| `source-map-js`         | 1.2.1             | 1.2.2                 |
| `vitest` and its mocker | 4.1.10            | 4.1.12                |

The October review used compatible dependency ranges without overrides or audit
exclusions. The full audit includes severities below the CI high/critical gate.
Installed Workers types resolve to `5.20261018.1`.

The web app now includes self-hosted `@fontsource/inter` and `@fontsource/rajdhani` 5.3.0 for the
game UI. Existing Press Start 2P and Space Mono assets remain available for the landing surface.
The root `ws` development dependency supports the opt-in capacity-qualification runner.

## October 19, 2026 Dependabot review

These pull request findings and proposals date from the October review.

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

- Update both compiler pins together. The `typescript-eslint` 8.79.0 integration accepts the native
  alias in the range `>=7.1.2 <7.2.0` and requires the TypeScript API `>=4.8.4 <6.1.0`.
- Keep Node types on major 26 and pnpm on major 11. Update Vitest together across the workspace.
- Preserve pnpm 11's default minimum release age. At review time pnpm 11.29.2 and
  Workers types 5.20261229.1 were both less than a day old.
- Do not use unattended `pnpm update --latest`, blanket overrides, or audit exemptions.

## Reproducible checks

```bash
corepack pnpm install --frozen-lockfile --strict-peer-dependencies
corepack pnpm exec tsc --version
corepack pnpm -r exec tsc --version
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

On this existing Windows checkout only, retain its configured local store with
`--store-dir .pnpm-store --config.virtual-store-dir=node_modules/.pnpm-node24`. Fresh checkouts can
use the standard command above; do not change global pnpm configuration to repair an old store-path
mismatch. After regenerating a lockfile, run Prettier on it before checking it in.

Review future changes by checking official release notes, runtime engines, and peer ranges first.
Update only the necessary manifests, regenerate the lockfile, format it, and complete the checks
above. Browser qualification uses `https://impostor.localhost` through the repo-local Caddy route.
