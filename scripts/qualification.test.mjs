import assert from "node:assert/strict";
import { test } from "node:test";
import { checkReadiness, localOrigin, stagingOrigin } from "./qualify-readiness.mjs";
import { stagingBudget } from "./staging-budget.mjs";

const asOf = "2026-12-26T00:01:00.000Z";
const now = Date.parse(asOf) + 60_000;
const smoke = { rooms: 2, players: 3, seconds: 30, rampMs: 6500, used: "76012", asOf };

test("budget requires fresh account usage from the same UTC day", () => {
  for (const used of [undefined, "", "-1", "1.5", "1e2", "NaN", " 0", "76k"])
    assert.equal(stagingBudget({ ...smoke, used }, now).allowed, false);
  for (const timestamp of [
    undefined,
    "invalid",
    "2026-12-26T00:03:00.000Z",
    "2026-12-25T23:59:00.000Z"
  ])
    assert.equal(stagingBudget({ ...smoke, asOf: timestamp }, now).allowed, false);
  assert.equal(stagingBudget(smoke, now + 15 * 60_000).allowed, false);
});

test("capacity includes heartbeats, alarm writes and a reserve for shared traffic", () => {
  const { allowed, projected, dailyLimit, reserve } = stagingBudget(smoke, now);
  assert.equal(allowed, true);
  assert.equal(projected, 170);
  assert.equal(stagingBudget({ ...smoke, asOf: asOf.replace(".000Z", "Z") }, now).allowed, true);
  const boundary = dailyLimit - projected - reserve;
  assert.equal(stagingBudget({ ...smoke, used: String(boundary) }, now).allowed, true);
  assert.equal(stagingBudget({ ...smoke, used: String(boundary + 1) }, now).allowed, false);
  const full = { ...smoke, rooms: 20, players: 12, seconds: 1800 };
  assert.equal(stagingBudget(full, now).allowed, false);
  assert.equal(stagingBudget({ ...full, used: "0" }, now).allowed, false);
  assert.equal(stagingBudget({ ...full, seconds: 30 }, now).allowed, true);
  assert.ok(stagingBudget({ ...smoke, rampMs: 60000 }, now).projected > projected);
});

const health = { status: "ok", releaseId: "534d45cd5c-1897ff569dd5" };
const web = { release: health.releaseId };
const tokenRequired = { code: "TOKEN_REQUIRED" };

function fixture(...replies) {
  const paths = [];
  return {
    paths,
    request: async (url, options) => {
      paths.push(url);
      assert.equal(options.credentials, "omit");
      assert.equal(options.redirect, "error");
      assert.equal(options.signal instanceof AbortSignal, true);
      assert.deepEqual(options.headers, {
        origin: new URL(url).origin,
        "cache-control": "no-cache"
      });
      const reply = replies.shift();
      if (reply instanceof Error) throw reply;
      return reply;
    }
  };
}

test("staging checks matching releases before probing a fixed non-generated room code", async () => {
  const api = fixture(
    Response.json(health),
    Response.json(web),
    Response.json(tokenRequired, { status: 403 })
  );
  const result = await checkReadiness(stagingOrigin, api.request);
  assert.equal(result.passed, true);
  assert.equal(result.room, 403);
  assert.deepEqual(
    api.paths,
    ["/api/health", "/release.json", "/api/rooms/000000/session"].map(
      (path) => stagingOrigin + path
    )
  );
});

test("reject production, alternate ports, credentials and other origins without network access", async () => {
  const api = fixture();
  for (const origin of [
    "https://impostorgame.com",
    stagingOrigin + ":123",
    "https://user@impostor.localhost",
    "http://impostor.localhost",
    stagingOrigin + "/path"
  ])
    await assert.rejects(checkReadiness(origin, api.request), /exact local or staging/);
  assert.deepEqual(api.paths, []);
});

test("failed health or mismatched release prevents a room probe", async () => {
  const api = fixture(Response.json(health), Response.json({ release: "other" }));
  assert.equal((await checkReadiness(stagingOrigin, api.request)).passed, false);
  assert.equal(api.paths.length, 2);
  const unhealthy = fixture(Response.json(health, { status: 503 }));
  assert.equal((await checkReadiness(localOrigin, unhealthy.request)).passed, false);
  assert.equal(unhealthy.paths.length, 1);
});

test("health 200 cannot hide a room outage or an unrelated 403", async () => {
  for (const reply of [
    Response.json({ code: "INTERNAL_ERROR", message: "private detail" }, { status: 500 }),
    Response.json({ code: "ORIGIN_FORBIDDEN" }, { status: 403 }),
    Response.json(tokenRequired, { status: 200 }),
    new Response("private detail", { status: 403 }),
    new Error("private detail")
  ]) {
    const api = fixture(Response.json(health), reply);
    const result = await checkReadiness(localOrigin, api.request);
    assert.equal(result.stage, "room");
    assert.equal(result.passed, false);
    assert.doesNotMatch(JSON.stringify(result), /private detail/);
    assert.equal(api.paths.length, 2);
  }
});
