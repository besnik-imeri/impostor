import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

// A content identity distinguishes a dirty working build from the historical HEAD.
// Only source/configuration inputs participate; qualification receipts cannot change it.
function sourceDigest() {
  const sourcePaths = execFileSync(
    "git",
    [
      "ls-files",
      "--cached",
      "--others",
      "--exclude-standard",
      "apps",
      "packages",
      "package.json",
      "pnpm-lock.yaml",
      "pnpm-workspace.yaml",
      "tsconfig.base.json",
      "wrangler.jsonc"
    ],
    { encoding: "utf8" }
  )
    .trim()
    .split(/\r?\n/u)
    .filter((path) => path && !path.includes("/public/release.json"))
    .sort();
  const hash = createHash("sha256");
  for (const path of sourcePaths) {
    hash.update(path);
    hash.update("\0");
    hash.update(existsSync(path) ? readFileSync(path) : "<deleted>");
    hash.update("\0");
  }
  return hash.digest("hex");
}
const digest = sourceDigest();
const commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const release = `${commit.slice(0, 10)}-${digest.slice(0, 12)}`;
const metadata = { release, sourceCommit: commit, builtAt: new Date().toISOString() };
const options = { stdio: "inherit", env: { ...process.env, VITE_RELEASE_ID: release } };
const built =
  process.platform === "win32"
    ? spawnSync("corepack.cmd pnpm build", { ...options, shell: true })
    : spawnSync("corepack", ["pnpm", "build"], options);
if (built.status !== 0) process.exit(built.status ?? 1);
if (sourceDigest() !== digest)
  throw new Error(
    "Source changed during the build; rebuild a stable source tree before deploying."
  );
writeFileSync("apps/web/dist/release.json", `${JSON.stringify(metadata, null, 2)}\n`);
console.log(JSON.stringify(metadata));
