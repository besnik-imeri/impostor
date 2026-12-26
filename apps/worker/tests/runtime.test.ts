import {
  SELF,
  env as testEnv,
  evictDurableObject,
  reset,
  runDurableObjectAlarm,
  runInDurableObject
} from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ClientAction, RoomSessionResponse, RoomState, ServerEvent } from "@impostor/domain";
import type { Env, SocketSession } from "../src/protocol";
import worker from "../src/index";
import { createRoomToken } from "../src/tokens";

const env = testEnv as unknown as Env;
const origin = "https://impostor.localhost";
let nextIp = 0;
const channels: Channel[] = [];
class Channel {
  readonly events: ServerEvent[] = [];
  readonly history: ServerEvent[] = [];
  private listeners = new Set<() => void>();
  constructor(readonly socket: WebSocket) {
    channels.push(this);
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data)) as ServerEvent;
      this.events.push(message);
      this.history.push(message);
      for (const listener of this.listeners) listener();
    });
    socket.accept();
  }
  waitFor<T extends ServerEvent["type"]>(
    type: T,
    predicate: (event: Extract<ServerEvent, { type: T }>) => boolean = () => true
  ): Promise<Extract<ServerEvent, { type: T }>> {
    return new Promise((resolve, reject) => {
      const check = () => {
        const index = this.events.findIndex(
          (event) => event.type === type && predicate(event as Extract<ServerEvent, { type: T }>)
        );
        if (index < 0) return;
        clearTimeout(timer);
        this.listeners.delete(check);
        resolve(this.events.splice(index, 1)[0] as Extract<ServerEvent, { type: T }>);
      };
      const timer = setTimeout(() => {
        this.listeners.delete(check);
        reject(
          new Error(
            `Timed out waiting for ${type}; saw ${this.events.map((event) => event.type).join(",")}`
          )
        );
      }, 3000);
      this.listeners.add(check);
      check();
    });
  }
  async send(action: ClientAction): Promise<ServerEvent> {
    const requestId = action.requestId ?? crypto.randomUUID();
    this.socket.send(JSON.stringify({ ...action, requestId }));
    return this.waitFor("command.accepted", (event) => event.requestId === requestId);
  }
}
interface Seat {
  session: RoomSessionResponse;
  cookie: string;
  channel: Channel;
}
interface Party {
  code: string;
  stub: DurableObjectStub;
  seats: Seat[];
}
function headers(cookie?: string): Record<string, string> {
  return {
    origin,
    "content-type": "application/json",
    "cf-connecting-ip": `192.0.2.${++nextIp}`,
    ...(cookie ? { cookie } : {})
  };
}
async function open(code: string, cookie: string): Promise<Channel> {
  const response = await SELF.fetch(`${origin}/api/rooms/${code}/socket?v=2`, {
    headers: { ...headers(cookie), upgrade: "websocket" }
  });
  expect(response.status).toBe(101);
  const channel = new Channel(response.webSocket!);
  await channel.waitFor("private.snapshot");
  return channel;
}
async function party(count = 3, config: Record<string, unknown> = {}): Promise<Party> {
  const response = await SELF.fetch(`${origin}/api/rooms`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      host: { nickname: "Host", avatar: "pixel-panda", color: "#276ef1" },
      config: { roundCount: 2, maxPlayers: Math.max(6, count), ...config }
    })
  });
  expect(response.status).toBe(200);
  const session = (await response.json()) as RoomSessionResponse;
  const code = session.room.code;
  const cookie = response.headers.get("set-cookie")!.split(";")[0]!;
  const seats: Seat[] = [{ session, cookie, channel: await open(code, cookie) }];
  for (let index = 1; index < count; index++) {
    const joined = await SELF.fetch(`${origin}/api/rooms/${code}/join`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ nickname: `Peer ${index}`, avatar: "cyber-fox", color: "#e4475d" })
    });
    expect(joined.status).toBe(200);
    const next = (await joined.json()) as RoomSessionResponse;
    const nextCookie = joined.headers.get("set-cookie")!.split(";")[0]!;
    seats.push({ session: next, cookie: nextCookie, channel: await open(code, nextCookie) });
  }
  return { code, seats, stub: env.ROOMS.get(env.ROOMS.idFromName(code)) };
}
async function read(party: Party): Promise<RoomState> {
  return runInDurableObject(
    party.stub,
    (_instance, state) =>
      JSON.parse(
        state.storage.sql
          .exec<{ state: string }>("SELECT state FROM room_state WHERE id = ?", "room")
          .toArray()[0]!.state
      ) as RoomState
  );
}
async function edit(
  party: Party,
  change: (room: RoomState, state: DurableObjectState) => void
): Promise<void> {
  await runInDurableObject(party.stub, (instance, state) => {
    const mutable = instance as unknown as { room: RoomState; loaded: boolean };
    const room = mutable.room;
    change(room, state);
    state.storage.sql.exec(
      "UPDATE room_state SET state = ? WHERE id = ?",
      JSON.stringify(room),
      "room"
    );
  });
}
async function start(party: Party): Promise<RoomState> {
  await Promise.all(
    party.seats.map((seat) =>
      seat.channel.send({ type: "player.ready.set", payload: { ready: true } })
    )
  );
  await party.seats[0]!.channel.send({ type: "host.game.start" });
  return read(party);
}
afterEach(async () => {
  for (const channel of channels.splice(0)) {
    try {
      channel.socket.close(1000, "Test complete");
    } catch {
      /* Closed. */
    }
  }
  await reset();
});

describe("room lifecycle in the real Workers runtime", () => {
  it("updates the existing SQLite row in place and resumes the saved state after eviction", async () => {
    const game = await party(1);
    const host = game.seats[0]!;
    // A replacement allocates a new rowid. Reset the timestamp to avoid relying on clock resolution.
    const original = await runInDurableObject(game.stub, (_instance, state) =>
      state.storage.sql
        .exec<{ rowid: number }>(
          "UPDATE room_state SET updated_at = 0 WHERE id = ? RETURNING rowid",
          "room"
        )
        .one()
    );
    await host.channel.send({ type: "player.ready.set", payload: { ready: true } });
    const saved = await runInDurableObject(game.stub, (_instance, state) =>
      state.storage.sql
        .exec<{ rowid: number; updated_at: number }>(
          "SELECT rowid, updated_at FROM room_state WHERE id = ?",
          "room"
        )
        .one()
    );
    expect(saved.rowid).toBe(original.rowid);
    expect(saved.updated_at).toBeGreaterThan(0);

    await evictDurableObject(game.stub);
    const response = await SELF.fetch(`${origin}/api/rooms/${game.code}/session`, {
      headers: headers(host.cookie)
    });
    expect(response.status).toBe(200);
    expect(((await response.json()) as RoomSessionResponse).room.players[0]!.ready).toBe(true);
  });

  it("persists simultaneous readiness, isolates roles and completes both modes", async () => {
    for (const mode of ["accusation", "suspicion"] as const) {
      const game = await party(3, { mode, roundCount: 1 });
      const state = await start(game);
      expect(state.players.every((player) => player.ready)).toBe(true);
      const round = state.rounds[0]!;
      for (const seat of game.seats) {
        const response = await SELF.fetch(`${origin}/api/rooms/${game.code}/session`, {
          headers: headers(seat.cookie)
        });
        const session = (await response.json()) as RoomSessionResponse;
        expect(session.room.currentRound).not.toHaveProperty("secretWord");
        expect(session.room.currentRound).not.toHaveProperty("impostorId");
        expect(session.player.roundId).toBe(round.id);
        expect(session.player.visibleWord).toBe(
          seat.session.player.playerId === round.impostorId ? "IMPOSTOR" : round.secretWord
        );
      }
      const civilian = game.seats.find(
        (seat) => seat.session.player.playerId !== round.impostorId
      )!;
      if (mode === "suspicion")
        await civilian.channel.send({
          type: "player.suspect.create",
          payload: { targetPlayerId: round.impostorId, roundId: round.id }
        });
      await civilian.channel.send({
        type: "player.accuse.create",
        payload: { accusedPlayerId: round.impostorId, roundId: round.id }
      });
      const finished = await read(game);
      expect(finished.phase).toBe("finished");
      expect(finished.rounds[0]!.resolution?.outcome).toBe("impostor-caught");
    }
  });

  it("shares locked suspicions with every seat on broadcast and resume", async () => {
    const game = await party(3, { mode: "suspicion" });
    const round = (await start(game)).rounds[0]!;
    const sender = game.seats[0]!;
    const suspectingPlayerId = sender.session.player.playerId;
    const targetPlayerId = game.seats[1]!.session.player.playerId;
    await sender.channel.send({
      type: "player.suspect.create",
      payload: { roundId: round.id, targetPlayerId }
    });
    for (const seat of game.seats) {
      const live = await seat.channel.waitFor(
        "room.snapshot",
        (event) => event.payload.currentRound?.suspicions.length === 1
      );
      const response = await SELF.fetch(`${origin}/api/rooms/${game.code}/session`, {
        headers: headers(seat.cookie)
      });
      const { room } = (await response.json()) as RoomSessionResponse;
      for (const snapshot of [live.payload, room]) {
        expect(snapshot.currentRound?.suspicions).toMatchObject([
          { suspectingPlayerId, targetPlayerId }
        ]);
        expect(snapshot.currentRound).not.toHaveProperty("secretWord");
        expect(snapshot.currentRound).not.toHaveProperty("impostorId");
      }
    }
  });

  it("supports all 12 participants with one private snapshot per player", async () => {
    const game = await party(12);
    const state = await start(game);
    expect(state.players).toHaveLength(12);
    for (const seat of game.seats) {
      const snapshot = await seat.channel.waitFor(
        "private.snapshot",
        (event) => event.payload.roundId === state.currentRoundId
      );
      expect(snapshot.payload.playerId).toBe(seat.session.player.playerId);
    }
  });

  it("kick cancels the active round without points and cannot poison broadcasts", async () => {
    const game = await party(4);
    await start(game);
    await edit(game, (room) => {
      for (const player of room.players) player.score = 7;
    });
    const victim = game.seats[1]!;
    await game.seats[0]!.channel.send({
      type: "host.player.kick",
      payload: { targetPlayerId: victim.session.player.playerId }
    });
    const ended = await victim.channel.waitFor("session.ended");
    expect(ended.payload.reason).toBe("removed");
    const lobby = await read(game);
    expect(lobby.phase).toBe("lobby");
    expect(lobby.rounds).toHaveLength(0);
    expect(lobby.players).toHaveLength(3);
    expect(lobby.players.every((player) => player.score === 7 && !player.ready)).toBe(true);
    game.seats.splice(1, 1);
    const next = await start(game);
    for (const seat of game.seats)
      await seat.channel.waitFor(
        "private.snapshot",
        (event) => event.payload.roundId === next.currentRoundId
      );
    const resumed = await SELF.fetch(`${origin}/api/rooms/${game.code}/session`, {
      headers: headers(victim.cookie)
    });
    expect(resumed.status).toBe(403);
    expect(await resumed.json()).toMatchObject({ code: "SESSION_REMOVED" });
  });

  it("intentional leave cancels active play, transfers a departing host and retains scores", async () => {
    const game = await party(3);
    await start(game);
    await edit(game, (room) => {
      room.players[1]!.score = 5;
      room.players[2]!.score = 9;
    });
    await game.seats[0]!.channel.send({ type: "player.room.leave" });
    expect((await game.seats[0]!.channel.waitFor("session.ended")).payload.reason).toBe("left");
    const state = await read(game);
    expect(state.phase).toBe("lobby");
    expect(state.players.map((player) => player.score)).toEqual([5, 9]);
    expect(state.players[0]!.isHost).toBe(true);
  });

  it("deadline expiry precedes a late accusation and a subsequent leave", async () => {
    const game = await party();
    const state = await start(game);
    const round = state.rounds[0]!;
    const civilian = game.seats.find((seat) => seat.session.player.playerId !== round.impostorId)!;
    await edit(game, (room) => {
      room.rounds[0]!.endsAt = Date.now() - 1;
    });
    const requestId = crypto.randomUUID();
    civilian.channel.socket.send(
      JSON.stringify({
        type: "player.accuse.create",
        requestId,
        payload: { accusedPlayerId: round.impostorId, roundId: round.id }
      })
    );
    await civilian.channel.waitFor("command.rejected", (event) => event.requestId === requestId);
    const resolved = await read(game);
    expect(resolved.rounds[0]!.resolution?.reason).toBe("timer");
    expect(resolved.players.find((player) => player.id === round.impostorId)!.score).toBe(3);
    await civilian.channel.send({ type: "player.room.leave" });
    expect((await read(game)).players.find((player) => player.id === round.impostorId)!.score).toBe(
      3
    );
  });

  it("honors a deadline crossed during command validation before intentional leave", async () => {
    const game = await party();
    const active = await start(game);
    const impostorId = active.rounds[0]!.impostorId;
    const civilian = game.seats.find((seat) => seat.session.player.playerId !== impostorId)!;
    await runInDurableObject(game.stub, async (instance, state) => {
      const mutable = instance as unknown as {
        room: RoomState;
        webSocketMessage(socket: WebSocket, message: string): Promise<void>;
      };
      const base = Date.now();
      mutable.room.rounds[0]!.endsAt = base + 1;
      const socket = state.getWebSockets(civilian.session.player.playerId)[0]!;
      let calls = 0;
      const clock = vi
        .spyOn(Date, "now")
        .mockImplementation(() => (++calls <= 2 ? base : base + 2));
      try {
        await mutable.webSocketMessage(
          socket,
          JSON.stringify({ type: "player.room.leave", requestId: crypto.randomUUID() })
        );
      } finally {
        clock.mockRestore();
      }
    });
    const lobby = await read(game);
    expect(lobby.phase).toBe("lobby");
    expect(lobby.players.find((player) => player.id === impostorId)!.score).toBe(3);
  });

  it("returns a resolved snapshot when the deadline crosses during authenticated resume", async () => {
    const game = await party();
    await start(game);
    const session = await runInDurableObject(game.stub, async (instance) => {
      const mutable = instance as unknown as {
        room: RoomState;
        authenticate(request: Request): Promise<string>;
        fetch(request: Request): Promise<Response>;
      };
      const base = Date.now();
      mutable.room.rounds[0]!.endsAt = base + 1;
      let now = base;
      const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
      const original = mutable.authenticate.bind(mutable);
      const auth = vi.spyOn(mutable, "authenticate").mockImplementation(async (request) => {
        const id = await original(request);
        now = base + 2;
        return id;
      });
      try {
        const response = await mutable.fetch(
          new Request("https://room/session", { headers: headers(game.seats[0]!.cookie) })
        );
        return (await response.json()) as RoomSessionResponse;
      } finally {
        auth.mockRestore();
        clock.mockRestore();
      }
    });
    expect(session.room.phase).toBe("results");
    expect(session.room.currentRound!.resolution?.reason).toBe("timer");
  });

  it("transfers an absent host after 30 seconds, keeps the round and ignores legacy host claims", async () => {
    const game = await party();
    const state = await start(game);
    const host = game.seats[0]!;
    host.channel.socket.close(1000, "Temporary loss");
    await game.seats[1]!.channel.waitFor(
      "room.snapshot",
      (event) => !event.payload.players.find((player) => player.isHost)!.connected
    );
    await edit(game, (room) => {
      room.hostDisconnectedAt = Date.now() - 30_001;
    });
    await runDurableObjectAlarm(game.stub);
    const transferred = await read(game);
    expect(transferred.phase).toBe("round");
    expect(transferred.currentRoundId).toBe(state.currentRoundId);
    expect(transferred.players[1]!.isHost).toBe(true);
    const oldToken = await createRoomToken(
      {
        roomCode: game.code,
        playerId: host.session.player.playerId,
        isHost: true,
        iat: Date.now(),
        exp: Date.now() + 60_000
      },
      "local-development-only-change-before-deploy"
    );
    const resumed = await SELF.fetch(`${origin}/api/rooms/${game.code}/session`, {
      headers: headers(`impostor_room_session=${oldToken}`)
    });
    expect(((await resumed.json()) as RoomSessionResponse).player.isHost).toBe(false);
    const restored = await open(game.code, `impostor_room_session=${oldToken}`);
    const requestId = crypto.randomUUID();
    restored.socket.send(JSON.stringify({ type: "host.room.cancel", requestId }));
    expect(
      (await restored.waitFor("command.rejected", (event) => event.requestId === requestId)).payload
        .code
    ).toBe("HOST_ONLY");
  });

  it("reconnects before grace without transfer and replaces older sockets safely", async () => {
    const game = await party();
    game.seats[0]!.channel.socket.close(1000, "Short network loss");
    await game.seats[1]!.channel.waitFor(
      "room.snapshot",
      (event) => !event.payload.players[0]!.connected
    );
    const original = await open(game.code, game.seats[0]!.cookie);
    const replacement = await open(game.code, game.seats[0]!.cookie);
    expect((await original.waitFor("session.ended")).payload.reason).toBe("replaced");
    original.socket.close();
    await replacement.send({ type: "player.ready.set", payload: { ready: true } });
    const state = await read(game);
    expect(state.players[0]!.connected).toBe(true);
    expect(state.players[0]!.isHost).toBe(true);
    expect(state.hostDisconnectedAt).toBeUndefined();
  });

  it.each([29_000, 30_000, 31_000])(
    "transfers host authority at the exact grace boundary: %i ms",
    async (elapsed) => {
      const game = await party();
      game.seats[0]!.channel.socket.close(1000, "Temporary loss");
      await game.seats[1]!.channel.waitFor(
        "room.snapshot",
        (event) => !event.payload.players[0]!.connected
      );
      const players = await runInDurableObject(game.stub, async (instance, state) => {
        const mutable = instance as unknown as { room: RoomState; alarm(): Promise<void> };
        const now = Date.now();
        mutable.room.hostDisconnectedAt = now - elapsed;
        // The surviving peers continue heartbeats while the host is absent.
        for (const socket of state.getWebSockets()) {
          const session = socket.deserializeAttachment() as SocketSession;
          if (!session.ended) {
            session.lastSeenAt = now;
            socket.serializeAttachment(session);
          }
        }
        const clock = vi.spyOn(Date, "now").mockReturnValue(now);
        try {
          await mutable.alarm();
          return mutable.room.players;
        } finally {
          clock.mockRestore();
        }
      });
      expect(players.find((player) => player.isHost)!.id).toBe(
        game.seats[elapsed < 30_000 ? 0 : 1]!.session.player.playerId
      );
    }
  );

  it("waits without a busy alarm when no host successor is connected", async () => {
    const game = await party();
    await edit(game, (room, state) => {
      for (const socket of state.getWebSockets()) {
        const session = socket.deserializeAttachment() as SocketSession;
        session.ended = true;
        socket.serializeAttachment(session);
        socket.close(1000, "Disconnected");
      }
      room.hostDisconnectedAt = Date.now() - 30_001;
    });
    await runDurableObjectAlarm(game.stub);
    const waiting = await read(game);
    expect(waiting.players[0]!.isHost).toBe(true);
    expect(waiting.players.every((player) => !player.connected)).toBe(true);
    const nextAlarm = await runInDurableObject(game.stub, (_instance, state) =>
      state.storage.getAlarm()
    );
    expect(nextAlarm).toBeGreaterThan(Date.now() + 1000);
    await open(game.code, game.seats[1]!.cookie);
    expect((await read(game)).players[1]!.isHost).toBe(true);
  });

  it("ends the room explicitly and rejects later resume attempts", async () => {
    const game = await party();
    await game.seats[0]!.channel.send({ type: "host.room.cancel" });
    for (const seat of game.seats)
      expect((await seat.channel.waitFor("session.ended")).payload.reason).toBe("ended");
    const response = await SELF.fetch(`${origin}/api/rooms/${game.code}/session`, {
      headers: headers(game.seats[1]!.cookie)
    });
    expect(response.status).toBe(410);
    await edit(game, (room) => {
      room.createdAt = Date.now() - 86_400_001;
    });
    await runDurableObjectAlarm(game.stub);
    const expired = await SELF.fetch(`${origin}/api/rooms/${game.code}/session`, {
      headers: headers(game.seats[1]!.cookie)
    });
    expect(expired.status).toBe(404);
  });

  it("notifies peers when the host disconnects during hibernation", async () => {
    const game = await party();
    const host = game.seats[0]!.channel;
    const peer = game.seats[1]!.channel;
    await host.send({ type: "player.ready.set", payload: { ready: true } });
    await peer.waitFor("room.snapshot", (event) => event.payload.players[0]!.ready);
    await evictDurableObject(game.stub);
    const closed = vi.fn();
    host.socket.addEventListener("close", (event) =>
      closed(event.code, event.reason, event.wasClean)
    );
    host.socket.close(1000, "Disconnect");

    const snapshot = await peer.waitFor(
      "room.snapshot",
      (event) => !event.payload.players[0]!.connected
    );
    expect(snapshot.payload.players[0]).toMatchObject({ isHost: true, ready: false });
    expect(snapshot.payload.hostTransferAt).toBeDefined();
    expect((await read(game)).players[0]!.connected).toBe(false);
    await vi.waitFor(() => expect(closed).toHaveBeenCalledWith(1000, "Disconnect", true));
  });

  it("completes the close handshake when a client supplies no status", async () => {
    const game = await party(1);
    const { socket } = game.seats[0]!.channel;
    const closed = vi.fn();
    socket.addEventListener("close", (event) => closed(event.wasClean));
    socket.close();
    await vi.waitFor(() => expect(closed).toHaveBeenCalledWith(true));
  });

  it("restores legacy JSON and accepted sockets after Durable Object eviction", async () => {
    const game = await party();
    await start(game);
    await edit(game, (room) => {
      delete room.schemaVersion;
      delete room.commandReceipts;
      Object.assign(room.players[0]!, { avatar: "turbo-monkey" });
    });
    await evictDurableObject(game.stub);
    const response = await SELF.fetch(`${origin}/api/rooms/${game.code}/session`, {
      headers: headers(game.seats[0]!.cookie)
    });
    expect(response.status).toBe(200);
    expect(
      ((await response.json()) as RoomSessionResponse).room.players.every(
        (player) => player.connected
      )
    ).toBe(true);
    const next = await read(game);
    expect(next.schemaVersion).toBe(2);
    expect(next.players[0]?.avatar).toBe("master-monkey");
    expect(next.phase).toBe("round");
  });

  it("rejects malformed and stale actions, duplicate requests do not score twice", async () => {
    const game = await party();
    const channel = game.seats[0]!.channel;
    channel.socket.send("null");
    expect((await channel.waitFor("command.rejected")).payload.code).toBe("INVALID_INPUT");
    channel.socket.send("x".repeat(4097));
    expect((await channel.waitFor("command.rejected")).payload.code).toBe("MESSAGE_TOO_LARGE");
    const state = await start(game);
    const round = state.rounds[0]!;
    const civilian = game.seats.find((seat) => seat.session.player.playerId !== round.impostorId)!;
    const staleId = crypto.randomUUID();
    civilian.channel.socket.send(
      JSON.stringify({
        type: "player.accuse.create",
        requestId: staleId,
        payload: { accusedPlayerId: round.impostorId, roundId: "old-round" }
      })
    );
    expect(
      (await civilian.channel.waitFor("command.rejected", (event) => event.requestId === staleId))
        .payload.code
    ).toBe("STALE_ROUND");
    const action: ClientAction = {
      type: "player.accuse.create",
      requestId: crypto.randomUUID(),
      payload: { accusedPlayerId: round.impostorId, roundId: round.id }
    };
    await civilian.channel.send(action);
    const first = (await read(game)).players.map((player) => player.score);
    await civilian.channel.send(action);
    expect((await read(game)).players.map((player) => player.score)).toEqual(first);
  });

  it("bounds commands and heartbeats never write or broadcast full room state", async () => {
    const game = await party();
    const channel = game.seats[0]!.channel;
    const persisted = await runInDurableObject(
      game.stub,
      (_instance, state) =>
        state.storage.sql
          .exec<{ state: string }>("SELECT state FROM room_state WHERE id = ?", "room")
          .toArray()[0]!.state
    );
    const snapshotCount = channel.history.filter((event) => event.type === "room.snapshot").length;
    channel.socket.send(JSON.stringify({ type: "client.heartbeat" }));
    await channel.waitFor("heartbeat.ack");
    const after = await runInDurableObject(
      game.stub,
      (_instance, state) =>
        state.storage.sql
          .exec<{ state: string }>("SELECT state FROM room_state WHERE id = ?", "room")
          .toArray()[0]!.state
    );
    expect(after).toBe(persisted);
    expect(channel.history.filter((event) => event.type === "room.snapshot")).toHaveLength(
      snapshotCount
    );
    for (let index = 0; index < 31; index++)
      channel.socket.send(JSON.stringify({ type: "client.heartbeat" }));
    expect(
      (await channel.waitFor("command.rejected", (event) => event.payload.code === "RATE_LIMITED"))
        .payload.code
    ).toBe("RATE_LIMITED");
  });

  it("renews presence with a late heartbeat across the round deadline", async () => {
    const game = await party(3, { roundDurationSeconds: 30 });
    await start(game);
    const host = game.seats[0]!;
    await runInDurableObject(game.stub, async (instance, state) => {
      const durable = instance as unknown as {
        room: RoomState;
        webSocketMessage(socket: WebSocket, message: string): Promise<void>;
        alarm(): Promise<void>;
      };
      const socket = state.getWebSockets(host.session.player.playerId)[0]!;
      const session = socket.deserializeAttachment() as SocketSession;
      const now = Date.now();
      session.lastSeenAt = now - 29_000;
      socket.serializeAttachment(session);
      durable.room.rounds[0]!.endsAt = now + 1_000;
      const clock = vi.spyOn(Date, "now").mockReturnValue(now);
      try {
        await durable.webSocketMessage(socket, JSON.stringify({ type: "client.heartbeat" }));
        clock.mockReturnValue(now + 1_001);
        await durable.alarm();
      } finally {
        clock.mockRestore();
      }
    });
    await host.channel.waitFor("heartbeat.ack");
    const result = await read(game);
    expect(result.rounds[0]!.resolution?.reason).toBe("timer");
    expect(result.players[0]).toMatchObject({ isHost: true, connected: true });
    expect(result.hostDisconnectedAt).toBeUndefined();
  });

  it("expires silent presence, ends hard-expired rooms and closes every socket", async () => {
    const game = await party();
    await edit(game, (_room, state) => {
      const socket = state.getWebSockets(game.seats[0]!.session.player.playerId)[0]!;
      const session = socket.deserializeAttachment() as SocketSession;
      session.lastSeenAt = Date.now() - 30_001;
      socket.serializeAttachment(session);
    });
    await runDurableObjectAlarm(game.stub);
    const detected = await read(game);
    expect(detected.players[0]!.isHost).toBe(true);
    expect(detected.players[0]!.connected).toBe(false);
    expect(detected.hostDisconnectedAt).toBeGreaterThan(Date.now() - 1000);
    await edit(game, (room) => {
      room.hostDisconnectedAt = Date.now() - 30_001;
    });
    await runDurableObjectAlarm(game.stub);
    expect((await read(game)).players[1]!.isHost).toBe(true);
    await edit(game, (room) => {
      room.createdAt = Date.now() - 86_400_001;
    });
    await runDurableObjectAlarm(game.stub);
    expect((await game.seats[1]!.channel.waitFor("session.ended")).payload.reason).toBe("expired");
    const response = await SELF.fetch(`${origin}/api/rooms/${game.code}/session`, {
      headers: headers(game.seats[1]!.cookie)
    });
    expect(response.status).toBe(404);
  });
});

describe("public HTTP admission", () => {
  it("rejects invalid origins, oversized bodies and unsupported profile/config data", async () => {
    const payload = {
      host: { nickname: "Host", avatar: "pixel-panda", color: "#276ef1" },
      config: {}
    };
    const denied = await SELF.fetch(`${origin}/api/rooms`, {
      method: "POST",
      headers: { ...headers(), origin: "https://untrusted.invalid" },
      body: JSON.stringify(payload)
    });
    expect(denied.status).toBe(403);
    const large = await SELF.fetch(`${origin}/api/rooms`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ padding: "x".repeat(8192) })
    });
    expect(large.status).toBe(413);
    const invalid = await SELF.fetch(`${origin}/api/rooms`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ ...payload, config: { unexpected: "persist me" } })
    });
    expect(invalid.status).toBe(400);
    const badCode = await SELF.fetch(`${origin}/api/rooms/not-a-valid-code/session`, {
      headers: headers()
    });
    expect(badCode.status).toBe(400);
  });
  it("fails closed without production signing configuration and honors ingress limits", async () => {
    const response = await worker.fetch(new Request(`${origin}/api/health`), {
      ...env,
      APP_ENV: "production",
      TOKEN_SECRET: ""
    });
    expect(response.status).toBe(503);
    const limiter = { limit: async () => ({ success: false }) } as RateLimit;
    const limited = await worker.fetch(
      new Request(`${origin}/api/rooms`, { method: "POST", headers: headers(), body: "{}" }),
      { ...env, REQUEST_LIMITER: limiter }
    );
    expect(limited.status).toBe(429);
  });
  it("logs unexpected faults without serializing exception or session details", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const response = await worker.fetch(
        new Request(`${origin}/api/rooms`, { method: "POST", headers: headers(), body: "{}" }),
        {
          ...env,
          RELEASE_ID: "qualified-source",
          REQUEST_LIMITER: {
            limit: async () => {
              throw new Error("private-word-cookie-nickname-sentinel");
            }
          } as RateLimit
        }
      );
      expect(response.status).toBe(500);
      expect(log).toHaveBeenCalledExactlyOnceWith(
        JSON.stringify({
          event: "unexpected_service_error",
          operation: "http",
          environment: "local",
          release: "qualified-source"
        })
      );
      expect(await response.text()).not.toContain("sentinel");
    } finally {
      log.mockRestore();
    }
  });
  it.each([undefined, "1", "999"])(
    "quarantines unsupported socket version %s without changing the valid controller",
    async (version) => {
      const game = await party();
      await start(game);
      const before = await read(game);
      const query = version === undefined ? "" : `?v=${version}`;
      const old = await SELF.fetch(`${origin}/api/rooms/${game.code}/socket${query}`, {
        headers: { ...headers(game.seats[0]!.cookie), upgrade: "websocket" }
      });
      expect(old.status).toBe(101);
      const quarantine = new Channel(old.webSocket!);
      try {
        quarantine.socket.send(
          JSON.stringify({ type: "host.room.cancel", requestId: crypto.randomUUID() })
        );
      } catch {
        /* A closed quarantine socket also cannot issue commands. */
      }
      const rejected = await quarantine.waitFor("command.rejected");
      expect(rejected.payload.code).toBe("CLIENT_UPDATE_REQUIRED");
      expect(rejected.payload.message).toContain("Reload");
      expect((await quarantine.waitFor("session.ended")).payload.reason).toBe("upgrade-required");
      expect(
        quarantine.history.some(
          (event) => event.type === "room.snapshot" || event.type === "private.snapshot"
        )
      ).toBe(false);
      expect(await read(game)).toEqual(before);
      expect(game.seats[0]!.channel.history.some((event) => event.type === "session.ended")).toBe(
        false
      );
      await game.seats[0]!.channel.send({ type: "host.room.cancel" });
      expect((await game.seats[0]!.channel.waitFor("session.ended")).payload.reason).toBe("ended");
    }
  );

  it("requires a real socket upgrade and rejects missing or malformed cookie sessions", async () => {
    const game = await party();
    const old = await SELF.fetch(`${origin}/api/rooms/${game.code}/socket`, {
      headers: headers(game.seats[0]!.cookie)
    });
    expect(old.status).toBe(426);
    const missing = await SELF.fetch(`${origin}/api/rooms/${game.code}/session`, {
      headers: headers()
    });
    expect(missing.status).toBe(403);
    const invalid = await SELF.fetch(`${origin}/api/rooms/${game.code}/session`, {
      headers: headers("impostor_room_session=invalid")
    });
    expect(invalid.status).toBe(403);
  });
});
