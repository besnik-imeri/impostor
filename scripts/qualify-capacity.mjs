import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { randomUUID } from "node:crypto";
import WebSocket from "ws";
import { parseArgs } from "node:util";
import { checkReadiness, qualificationOrigin, stagingOrigin } from "./qualify-readiness.mjs";
import { stagingBudget } from "./staging-budget.mjs";
import { AVATARS, PLAYER_COLORS, scoreRound } from "../packages/domain/dist/index.js";

const { values: args } = parseArgs({
  options: {
    origin: { type: "string" },
    rooms: { type: "string" },
    players: { type: "string" },
    duration: { type: "string" },
    "ramp-ms": { type: "string" },
    output: { type: "string" },
    "writes-used": { type: "string" },
    "usage-as-of": { type: "string" }
  }
});
const origin = qualificationOrigin(args.origin);
const roomCount = integer("rooms", 20, 1, 20);
const playerCount = integer("players", 12, 3, 12);
const durationSeconds = integer("duration", 1800, 30, 3600);
const rampMs = integer("ramp-ms", 6500, 0, 60000);
const output = resolve(args.output ?? "output/qualification/capacity.json");
const requestLatencies = [];
const propagationLatencies = [];
const propagationCategories = {
  readiness: [],
  roundStartPrivate: [],
  suspicion: [],
  accusation: []
};
const failures = [];
const unexpectedCloses = [];
const rooms = [];
let completedRounds = 0;
let stopping = false;
let steadyStarted;
let steadyElapsedSeconds = 0;
let readiness;
let postflight;
let budget;
const startedAt = new Date().toISOString();

function integer(key, fallback, min, max) {
  const value = Number(args[key] ?? fallback);
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`Invalid --${key}.`);
  return value;
}
const pause = (ms) => new Promise((resolvePause) => setTimeout(resolvePause, ms));
function recordPropagation(category, began) {
  const elapsed = performance.now() - began;
  propagationLatencies.push(elapsed);
  propagationCategories[category].push(elapsed);
}
async function until(predicate, description, timeout = 10000) {
  const deadline = performance.now() + timeout;
  while (!predicate()) {
    if (failures.length) throw new Error(failures[0]);
    if (performance.now() >= deadline) throw new Error(`Timed out: ${description}`);
    await pause(20);
  }
}
async function post(path, body) {
  const began = performance.now();
  const response = await fetch(`${origin}${path}`, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify(body)
  });
  const payload = await response.json();
  if (!response.ok)
    throw new Error(
      `HTTP ${response.status}: ${payload.code ?? payload.error ?? "request rejected"}`
    );
  requestLatencies.push(performance.now() - began);
  const cookie = response.headers.getSetCookie()[0]?.split(";")[0];
  if (!cookie) throw new Error("Room response did not set a session cookie.");
  return { payload, cookie };
}

class Player {
  constructor(session, cookie) {
    this.id = session.player.playerId;
    this.room = session.room;
    this.private = session.player;
    this.accepted = new Set();
    this.socket = new WebSocket(
      `${origin.replace("https:", "wss:")}/api/rooms/${session.room.code}/socket?v=2`,
      {
        headers: { cookie, origin },
        followRedirects: false,
        handshakeTimeout: 10000
      }
    );
    let lastMessage;
    let lastHeartbeatAck;
    this.socket.on("message", (raw) => {
      lastMessage = performance.now();
      let event;
      try {
        event = JSON.parse(raw.toString());
      } catch {
        failures.push("Invalid server event");
        return;
      }
      if (event.type === "room.snapshot" || event.type === "game.finished")
        this.room = event.payload;
      if (event.type === "private.snapshot") this.private = event.payload;
      if (event.type === "heartbeat.ack") lastHeartbeatAck = lastMessage;
      if (event.type === "command.accepted") this.accepted.add(event.requestId);
      if (event.type === "command.rejected" && !stopping)
        failures.push(`Command rejected: ${event.payload.code}`);
      if (event.type === "session.ended" && !stopping)
        failures.push(`Session ended: ${event.payload.reason}`);
    });
    this.socket.on("error", () => {
      if (!stopping) failures.push("Unexpected socket error");
    });
    this.socket.on("close", (code) => {
      if (stopping) return;
      failures.push("Unexpected socket close");
      // Keep diagnostic timings, never peer-supplied reasons or session data.
      if (unexpectedCloses.length < 8) {
        const now = performance.now();
        const age = (time) => (time === undefined ? null : Math.round(now - time));
        unexpectedCloses.push({
          at: new Date().toISOString(),
          code,
          inRound: this.room.phase === "round",
          steadyMs: age(steadyStarted),
          sinceMessageMs: age(lastMessage),
          sinceHeartbeatAckMs: age(lastHeartbeatAck)
        });
      }
    });
    this.heartbeat = setInterval(() => {
      if (this.socket.readyState === WebSocket.OPEN)
        this.socket.send(JSON.stringify({ type: "client.heartbeat" }));
    }, 10000);
  }
  async command(type, payload) {
    const requestId = randomUUID();
    this.socket.send(JSON.stringify({ type, requestId, ...(payload ? { payload } : {}) }));
    await until(() => this.accepted.has(requestId), type);
    this.accepted.delete(requestId);
  }
  async close() {
    clearInterval(this.heartbeat);
    if (this.socket.readyState === WebSocket.CLOSED) return;
    const closed = new Promise((resolveClose) => this.socket.once("close", resolveClose));
    this.socket.close(1000, "Qualification complete");
    await Promise.race([closed, pause(2000)]);
    if (this.socket.readyState !== WebSocket.CLOSED) this.socket.terminate();
  }
}

async function createGroup(index) {
  const mode = index % 2 ? "suspicion" : "accusation";
  const profile = (slot) => ({
    nickname: `QA ${index + 1}-${slot + 1}`,
    avatar: AVATARS[slot % AVATARS.length],
    color: PLAYER_COLORS[slot % PLAYER_COLORS.length]
  });
  const created = await post("/api/rooms", {
    host: profile(0),
    config: { mode, maxPlayers: playerCount, roundCount: 3, roundDurationSeconds: 30 }
  });
  const group = { mode, players: [new Player(created.payload, created.cookie)] };
  rooms.push(group);
  await until(() => group.players[0].socket.readyState === WebSocket.OPEN, "host socket");
  for (let slot = 1; slot < playerCount; slot++) {
    const joined = await post(`/api/rooms/${created.payload.room.code}/join`, profile(slot));
    const player = new Player(joined.payload, joined.cookie);
    group.players.push(player);
    await until(() => player.socket.readyState === WebSocket.OPEN, "player socket");
  }
  await until(
    () => group.players.every((player) => player.room.players.length === playerCount),
    "full roster"
  );
  return group;
}

async function playGroup(group, endsAt) {
  const host = group.players[0];
  let cycle = 0;
  while (!stopping && performance.now() < endsAt) {
    if (host.room.phase === "finished") {
      await host.command("host.game.reset");
      await until(
        () =>
          group.players.every(
            (player) => player.room.phase === "lobby" && !player.room.currentRound
          ),
        "reset propagation"
      );
    }
    if (host.room.phase === "lobby") {
      for (const player of group.players) {
        const began = performance.now();
        await player.command("player.ready.set", { ready: true });
        await until(
          () =>
            group.players.every((peer) => peer.room.players.find((p) => p.id === player.id)?.ready),
          "ready propagation"
        );
        recordPropagation("readiness", began);
      }
    }
    const beforeScores = new Map(host.room.players.map((player) => [player.id, player.score]));
    const previousRoundId = host.room.currentRound?.id;
    const roundStarted = performance.now();
    await host.command("host.game.start");
    await until(
      () =>
        group.players.every(
          (player) =>
            player.room.phase === "round" &&
            player.room.currentRound?.id === host.room.currentRound?.id &&
            player.room.currentRound?.id !== previousRoundId &&
            player.private.roundId === player.room.currentRound?.id
        ),
      "private round delivery"
    );
    recordPropagation("roundStartPrivate", roundStarted);
    const round = host.room.currentRound;
    const impostor = group.players.find((player) => player.private.role === "impostor");
    const accuser = group.players.find((player) => player.id !== impostor?.id);
    if (!impostor || !accuser) throw new Error("Role assignment was incomplete.");
    const secretWord = accuser.private.visibleWord;
    if (
      group.players.filter((player) => player.private.role === "impostor").length !== 1 ||
      impostor.private.visibleWord !== "IMPOSTOR"
    )
      throw new Error("Invalid impostor assignment.");
    for (const player of group.players) {
      if (
        player.private.playerId !== player.id ||
        (player.id !== impostor.id && player.private.visibleWord !== secretWord)
      )
        throw new Error("Private snapshot mismatch.");
      if (/"(?:secretWord|impostorId|role|visibleWord)":/u.test(JSON.stringify(player.room)))
        throw new Error("Private information leaked into an active public snapshot.");
    }
    const intendedSuspicions = [];
    if (group.mode === "suspicion") {
      for (const player of group.players) {
        const other = group.players.find(
          (peer) => peer.id !== player.id && (player.id === impostor.id || peer.id === impostor.id)
        );
        const began = performance.now();
        await player.command("player.suspect.create", {
          targetPlayerId: other.id,
          roundId: round.id
        });
        await until(
          () =>
            group.players.every(
              (peer) =>
                peer.room.currentRound?.id === round.id &&
                peer.room.currentRound.suspicions.some(
                  (suspicion) =>
                    suspicion.suspectingPlayerId === player.id &&
                    suspicion.targetPlayerId === other.id
                )
            ),
          "suspicion propagation"
        );
        recordPropagation("suspicion", began);
        intendedSuspicions.push({
          suspectingPlayerId: player.id,
          targetPlayerId: other.id,
          createdAt: Date.now()
        });
      }
    }
    let accusation;
    const began = performance.now();
    if (cycle % 3 !== 2) {
      const accused =
        cycle % 3 === 0
          ? impostor
          : group.players.find((player) => player.id !== impostor.id && player.id !== accuser.id);
      accusation = { accuserId: accuser.id, accusedId: accused.id, createdAt: Date.now() };
      await accuser.command("player.accuse.create", {
        accusedPlayerId: accused.id,
        roundId: round.id
      });
    }
    await until(
      () =>
        group.players.every(
          (player) =>
            player.room.currentRound?.id === round.id &&
            Boolean(player.room.currentRound?.resolution)
        ),
      "round results",
      40000
    );
    if (accusation) recordPropagation("accusation", began);
    const result = host.room.currentRound.resolution;
    if (
      host.room.currentRound.suspicions.length !== intendedSuspicions.length ||
      intendedSuspicions.some(
        (planned) =>
          !host.room.currentRound.suspicions.some(
            (actual) =>
              actual.suspectingPlayerId === planned.suspectingPlayerId &&
              actual.targetPlayerId === planned.targetPlayerId
          )
      )
    )
      throw new Error("A suspicion transition was lost.");
    const expected = scoreRound({
      mode: group.mode,
      players: host.room.players,
      impostorId: impostor.id,
      secretWord,
      suspicions: intendedSuspicions,
      ...(accusation ? { accusation } : {}),
      resolvedAt: result.resolvedAt
    });
    for (const key of ["outcome", "reason", "impostorId", "accuserId", "accusedId"]) {
      if (expected[key] !== result[key]) throw new Error(`Round ${key} mismatch.`);
    }
    const expectedDeltas = new Map(
      expected.scoreDeltas.map((delta) => [delta.playerId, delta.points])
    );
    for (const [playerId, beforeScore] of beforeScores) {
      if (
        group.players.some(
          (peer) =>
            peer.room.players.find((player) => player.id === playerId)?.score !==
            beforeScore + (expectedDeltas.get(playerId) ?? 0)
        )
      )
        throw new Error("Score mismatch across players.");
    }
    completedRounds++;
    cycle++;
    await pause(1000);
  }
}

function percentile(values, quantile) {
  if (!values.length) return null;
  return [...values].sort((a, b) => a - b)[
    Math.min(values.length - 1, Math.ceil(values.length * quantile) - 1)
  ];
}

try {
  if (origin === stagingOrigin) {
    budget = stagingBudget({
      used: args["writes-used"],
      asOf: args["usage-as-of"],
      rooms: roomCount,
      players: playerCount,
      seconds: durationSeconds,
      rampMs
    });
    if (!budget.allowed) throw new Error(budget.reason);
    if (roomCount > 1 && rampMs < 6500)
      throw new Error("Staging requires --ramp-ms of at least 6500.");
  }
  readiness = await checkReadiness(origin);
  if (!readiness.passed) throw new Error(`Readiness preflight failed at ${readiness.stage}.`);
  for (let index = 0; index < roomCount; index++) {
    if (index) await pause(rampMs);
    await createGroup(index);
    console.log(
      JSON.stringify({ stage: "ramp", rooms: rooms.length, players: rooms.length * playerCount })
    );
  }
  steadyStarted = performance.now();
  const outcomes = await Promise.allSettled(
    rooms.map(async (group) => {
      try {
        await playGroup(group, steadyStarted + durationSeconds * 1000);
      } catch (error) {
        failures.push(error.message);
        stopping = true;
        throw error;
      }
    })
  );
  for (const outcome of outcomes)
    if (outcome.status === "rejected") failures.push(outcome.reason.message);
} catch (error) {
  failures.push(error.message);
} finally {
  stopping = true;
  if (steadyStarted) steadyElapsedSeconds = (performance.now() - steadyStarted) / 1000;
  const cleanup = await Promise.allSettled(
    rooms.map(async (group) => {
      const host = group.players[0];
      if (host.socket.readyState === WebSocket.OPEN) {
        host.socket.send(JSON.stringify({ type: "host.room.cancel", requestId: randomUUID() }));
        const deadline = performance.now() + 3000;
        while (host.socket.readyState === WebSocket.OPEN && performance.now() < deadline)
          await pause(20);
        if (host.socket.readyState === WebSocket.OPEN)
          throw new Error("Synthetic room cleanup was not acknowledged.");
      } else
        throw new Error("Synthetic room cleanup was unavailable because its host disconnected.");
    })
  );
  for (const outcome of cleanup)
    if (outcome.status === "rejected") failures.push(outcome.reason.message);
  await Promise.all(rooms.flatMap((group) => group.players.map((player) => player.close())));
}

if (readiness?.passed && rooms.length) {
  postflight = await checkReadiness(origin);
  if (!postflight.passed || postflight.release !== readiness.release)
    failures.push("Room readiness or release identity failed after cleanup.");
}

const p95Request = percentile(requestLatencies, 0.95);
const p95Propagation = percentile(propagationLatencies, 0.95);
const propagationByCategory = Object.fromEntries(
  Object.entries(propagationCategories).map(([category, samples]) => [
    category,
    { samples: samples.length, p95Ms: percentile(samples, 0.95) }
  ])
);
const actualPlayers = rooms.reduce((count, group) => count + group.players.length, 0);
const fullQualification =
  roomCount === 20 &&
  rooms.length === 20 &&
  actualPlayers === 240 &&
  durationSeconds >= 1800 &&
  steadyElapsedSeconds >= 1800 &&
  origin === stagingOrigin;
const passed =
  failures.length === 0 &&
  completedRounds > 0 &&
  p95Request !== null &&
  p95Propagation !== null &&
  p95Request < 2000 &&
  p95Propagation < 1000 &&
  Object.values(propagationByCategory).every(
    (category) => category.samples === 0 || category.p95Ms < 1000
  );
const receipt = {
  startedAt,
  finishedAt: new Date().toISOString(),
  origin,
  release: readiness?.release ?? "unknown",
  budget,
  readiness,
  postflight,
  fullQualification,
  passed,
  rooms: rooms.length,
  actualPlayers,
  playersPerRoom: playerCount,
  requestedSteadySeconds: durationSeconds,
  steadyElapsedSeconds,
  completedRounds,
  requests: requestLatencies.length,
  p95RequestMs: p95Request,
  propagationSamples: propagationLatencies.length,
  p95PropagationMs: p95Propagation,
  propagationMeasurement:
    "Client command send until every peer receives its required public/private state; timer expiry and reset are not latency samples.",
  propagationByCategory,
  unexpectedCloses,
  failures: [...new Set(failures)]
};
await mkdir(resolve(output, ".."), { recursive: true });
await writeFile(output, `${JSON.stringify(receipt, null, 2)}\n`);
console.log(JSON.stringify(receipt));
if (!passed) process.exitCode = 1;
