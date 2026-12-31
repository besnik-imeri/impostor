import { parseArgs } from "node:util";

export const localOrigin = "https://impostor.localhost";
export const stagingOrigin = "https://staging.impostorgame.com";

export function qualificationOrigin(origin = localOrigin) {
  if (origin !== localOrigin && origin !== stagingOrigin)
    throw new Error("Qualification requires the exact local or staging HTTPS origin.");
  return origin;
}

// Use a fixed, valid code outside the generator's alphabet. No room is created.
// Check the identity first so a mismatched release never receives room traffic.
export async function checkReadiness(origin, request = fetch) {
  qualificationOrigin(origin);
  const result = { at: new Date().toISOString(), origin, passed: false };
  async function get(path, stage) {
    result.stage = stage;
    const response = await request(origin + path, {
      headers: { origin, "cache-control": "no-cache" },
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(10000)
    });
    result[stage] = response.status;
    return response.json();
  }
  try {
    const health = await get("/api/health", "health");
    if (result.health !== 200 || health?.status !== "ok") return result;
    const release = health.release ?? health.releaseId;
    if (typeof release !== "string" || !/^[a-zA-Z0-9._-]{1,80}$/u.test(release)) return result;
    result.release = release;
    if (origin === stagingOrigin) {
      const web = await get("/release.json", "web");
      if (result.web !== 200 || web?.release !== release || release === "unversioned")
        return result;
    }
    const session = await get("/api/rooms/000000/session", "room");
    if (result.room !== 403 || session?.code !== "TOKEN_REQUIRED") return result;
    result.roomResponseCode = "TOKEN_REQUIRED";
    result.passed = true;
  } catch {
    // Network, redirect, timeout or malformed JSON. Never echo the body or exception.
    result.transportOrParseError = true;
  }
  return result;
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { origin: { type: "string" } } });
  const result = await checkReadiness(qualificationOrigin(values.origin));
  console.log(JSON.stringify(result));
  if (!result.passed) process.exitCode = 1;
}
