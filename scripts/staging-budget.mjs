// Workers Free SQL writes are shared across namespaces and reset at midnight UTC.
// https://developers.cloudflare.com/durable-objects/platform/pricing/
const dailyLimit = 100_000;
const reserve = 10_000;
const maxAgeMs = 15 * 60_000;

export function stagingBudget({ used, asOf, rooms, players, seconds, rampMs }, now = Date.now()) {
  // One timer round per three rounds takes 30 s. Each cycle includes ready,
  // reset, three starts, two accusations, expiry and (in odd rooms) three votes per player.
  const cycles = Math.ceil(seconds / 30);
  const changes = cycles * (rooms * (players + 7) + Math.floor(rooms / 2) * 3 * players);
  // One upsert and one alarm per change. A heartbeat schedules an alarm every 10 s.
  // Allow for setup, ramp, the final round, cancellation and storage initialization.
  const activeSeconds = seconds + ((rooms - 1) * rampMs) / 1000 + 60;
  const heartbeats = rooms * players * Math.ceil(activeSeconds / 10);
  const projected = changes * 2 + heartbeats + rooms * (4 * players + 12) + 4;
  const budget = { dailyLimit, reserve, projected, allowed: false };
  // Accept UTC at whole-second or millisecond precision, never implicit local time.
  const instant = asOf?.replace(/(T\d\d:\d\d:\d\d)Z$/u, "$1.000Z");
  const time = Date.parse(instant);
  if (
    !/^(0|[1-9][0-9]{0,9})$/u.test(used) ||
    !Number.isFinite(time) ||
    new Date(time).toISOString() !== instant ||
    time > now ||
    now - time > maxAgeMs ||
    instant.slice(0, 10) !== new Date(now).toISOString().slice(0, 10)
  ) {
    budget.reason =
      "Supply current account-wide --writes-used and --usage-as-of (UTC ISO, at most 15 minutes old).";
    return budget;
  }
  budget.used = Number(used);
  budget.asOf = instant;
  budget.remaining = dailyLimit - budget.used;
  if (budget.remaining < projected + reserve) {
    budget.reason =
      "Insufficient shared write budget. Shorten the staging smoke test or run capacity locally.";
    return budget;
  }
  budget.allowed = true;
  return budget;
}
