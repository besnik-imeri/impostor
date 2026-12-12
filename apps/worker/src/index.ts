import {
  GameRuleError,
  HOST_TRANSFER_MS,
  MAX_ROOM_AGE_MS,
  PRESENCE_LEASE_MS,
  REALTIME_PROTOCOL_VERSION,
  assignHost,
  buildPrivateSnapshot,
  buildPublicSnapshot,
  cancelRoom,
  createAccusation,
  createPlayer,
  createRoomState,
  createSuspicion,
  joinRoom,
  kickPlayer,
  leavePlayer,
  longestPresentConnected,
  resolveArcadeAvatar,
  restartGame,
  resolveTimerExpiry,
  setPlayerConnected,
  setPlayerReady,
  startNextRound,
  updateRoomConfig
} from "@impostor/domain";
import type {
  ClientCommand,
  RoomSessionResponse,
  RoomState,
  ServerEvent,
  SessionEndReason
} from "@impostor/domain";
import {
  HttpError,
  assertOrigin,
  corsHeaders,
  emptyResponse,
  jsonResponse,
  readJson
} from "./http";
import { createId, generateRoomCode } from "./ids";
import type { Env, SocketSession } from "./protocol";
import { createRoomToken, verifyRoomToken } from "./tokens";
import {
  command as validateCommand,
  createInput,
  profile,
  roomCode as validateRoomCode
} from "./validation";

const COOKIE = "impostor_room_session";
const STORAGE_KEY = "room";
const SESSION_MESSAGES: Record<SessionEndReason, string> = {
  removed: "The host removed you from this room.",
  left: "You left the room.",
  ended: "This room has ended.",
  expired: "This room session has expired.",
  replaced: "This player is now open in another tab.",
  "upgrade-required": "The game has been updated. Reload to continue."
};
interface DurableSessionResponse extends RoomSessionResponse {
  token: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      const url = new URL(request.url);
      assertOrigin(request, env, request.method === "POST" || url.pathname.endsWith("/socket"));
      if (request.method === "OPTIONS") return emptyResponse(request, env, { status: 204 });
      if (request.method === "GET" && url.pathname === "/api/health") {
        if (env.APP_ENV !== "local") assertPublicConfiguration(env);
        return jsonResponse(request, env, {
          status: "ok",
          releaseId: env.RELEASE_ID ?? (env.APP_ENV === "local" ? "development" : "unversioned")
        });
      }
      getTokenSecret(env);
      await rateLimit(env.REQUEST_LIMITER, request, env);
      const match = url.pathname.match(/^\/api\/rooms(?:\/([^/]+)\/(join|socket|session))?$/u);
      if (!match) throw new HttpError(404, "NOT_FOUND", "Not found.");
      const rawCode = match[1];
      const action = match[2];
      if (!rawCode && request.method === "POST") {
        await rateLimit(env.CREATE_LIMITER, request, env);
        const input = createInput(await readJson(request));
        const hostPlayerId = createId("player");
        for (let attempt = 0; attempt < 5; attempt++) {
          const code = generateRoomCode();
          const response = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(
            internalRequest("/create", { ...input, code, hostPlayerId })
          );
          if (response.status !== 409) return withSessionCookie(response, request, env);
        }
        throw new HttpError(503, "ROOM_ALLOCATION_FAILED", "Could not allocate a room. Try again.");
      }
      if (!rawCode) throw new HttpError(404, "NOT_FOUND", "Not found.");
      const code = validateRoomCode(rawCode);
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      if (action === "join" && request.method === "POST") {
        const input = profile(await readJson(request));
        const response = await stub.fetch(
          internalRequest("/join", { ...input, playerId: createId("player") })
        );
        return withSessionCookie(response, request, env);
      }
      if ((action === "socket" || action === "session") && request.method === "GET") {
        const target = new URL(request.url);
        target.pathname = `/${action}`;
        const response = await stub.fetch(new Request(target, request));
        return withCors(response, request, env);
      }
      throw new HttpError(404, "NOT_FOUND", "Not found.");
    } catch (error) {
      return errorResponse(error, request, env);
    }
  }
};

/** Every state transition is serialized, including across crypto/storage awaits. */
export class RoomDurableObject {
  private room: RoomState | undefined;
  private loaded = false;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly rates = new Map<string, { at: number; count: number }>();
  constructor(
    private readonly ctx: DurableObjectState,
    private readonly env: Env
  ) {}

  private exclusive<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.queue.then(operation);
    this.queue = result.catch(() => undefined);
    return result;
  }
  fetch(request: Request): Promise<Response> {
    return this.exclusive(async () => {
      try {
        const url = new URL(request.url);
        getTokenSecret(this.env);
        await this.advanceTime(Date.now());
        if (url.pathname === "/create" && request.method === "POST") {
          if (this.room && this.room.phase !== "cancelled")
            throw new HttpError(409, "ROOM_EXISTS", "Room code already exists.");
          const raw = (await readJson(request)) as Record<string, unknown>;
          const input = createInput({ host: raw.host, config: raw.config });
          const code = validateRoomCode(String(raw.code));
          const hostPlayerId = validPlayerId(raw.hostPlayerId);
          const now = Date.now();
          const host = {
            ...createPlayer({ id: hostPlayerId, ...input.host, isHost: true, now }),
            connected: false
          };
          this.room = {
            ...createRoomState(code, host, input.config, now),
            hostDisconnectedAt: now
          };
          this.saveRoom();
          await this.scheduleAlarm();
          return jsonResponse(request, this.env, await this.sessionResponse(host.id));
        }
        if (url.pathname === "/join" && request.method === "POST") {
          const raw = (await readJson(request)) as Record<string, unknown>;
          const input = profile({ nickname: raw.nickname, avatar: raw.avatar, color: raw.color });
          const now = Date.now();
          await this.advanceTime(now);
          const room = this.requireRoom();
          const player = {
            ...createPlayer({ id: validPlayerId(raw.playerId), ...input, now }),
            connected: false
          };
          this.room = joinRoom(room, player, now);
          this.saveRoom();
          this.broadcast({ type: "player.joined", payload: { playerId: player.id } });
          this.broadcastSnapshots();
          await this.scheduleAlarm();
          return jsonResponse(request, this.env, await this.sessionResponse(player.id));
        }
        if (url.pathname === "/session" && request.method === "GET") {
          const playerId = await this.authenticate(request);
          await this.advanceTime(Date.now());
          const room = this.requireRoom();
          await this.scheduleAlarm();
          return jsonResponse(request, this.env, {
            room: buildPublicSnapshot(room),
            player: buildPrivateSnapshot(room, playerId)
          });
        }
        if (url.pathname === "/socket" && request.method === "GET")
          return await this.handleSocket(request);
        throw new HttpError(404, "NOT_FOUND", "Not found.");
      } catch (error) {
        return errorResponse(error, request, this.env);
      }
    });
  }

  webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    return this.exclusive(async () => {
      let requestId: string | undefined;
      try {
        await this.advanceTime(Date.now());
        let session = this.requireSocket(socket);
        this.consumeCommand(session);
        socket.serializeAttachment(session);
        if (typeof message !== "string" || new TextEncoder().encode(message).byteLength > 4096)
          throw new HttpError(
            413,
            "MESSAGE_TOO_LARGE",
            "Commands must be JSON text of 4 KiB or less."
          );
        let raw: unknown;
        try {
          raw = JSON.parse(message) as unknown;
        } catch {
          throw new HttpError(400, "INVALID_JSON", "Command must be valid JSON.");
        }
        if (
          raw &&
          typeof raw === "object" &&
          "requestId" in raw &&
          typeof raw.requestId === "string" &&
          raw.requestId.length <= 100
        )
          requestId = raw.requestId;
        const command = validateCommand(raw);
        const now = Date.now();
        await this.advanceTime(now);
        session = this.requireSocket(socket);
        session.lastSeenAt = now;
        socket.serializeAttachment(session);
        const room = this.requireRoom();
        room.lastActiveAt = now;
        if (command.type === "client.heartbeat") {
          this.send(socket, { type: "heartbeat.ack", payload: { serverTime: now } });
          await this.scheduleAlarm();
          return;
        }
        const receipts = room.commandReceipts ?? [];
        if (
          receipts.some(
            (receipt) =>
              receipt.playerId === session.playerId && receipt.requestId === command.requestId
          )
        ) {
          this.send(socket, {
            type: "command.accepted",
            requestId: command.requestId
          });
          this.sendSnapshots(socket, session.playerId);
          await this.scheduleAlarm();
          return;
        }
        if (
          (command.type === "player.suspect.create" || command.type === "player.accuse.create") &&
          command.payload.roundId !== room.currentRoundId
        )
          throw new GameRuleError(
            "STALE_ROUND",
            "That round has ended. Wait for the current room state."
          );
        const before = room;
        const departing = this.applyCommand(command, session.playerId, now);
        const next = this.room!;
        next.commandReceipts = [
          ...receipts,
          { playerId: session.playerId, requestId: command.requestId }
        ].slice(-128);
        this.saveRoom();
        this.send(socket, { type: "command.accepted", requestId: command.requestId });
        if (departing) this.endPlayer(departing.id, departing.reason);
        if (next.phase === "cancelled") this.endAll("ended");
        else {
          if (departing && before.phase === "round")
            this.broadcast({
              type: "room.notice",
              payload: {
                message:
                  "The round was cancelled because a player left. Completed scores are unchanged."
              }
            });
          this.broadcastChanges(before);
          this.broadcastSnapshots();
        }
        await this.scheduleAlarm();
      } catch (error) {
        logUnexpectedError(error, this.env, "command");
        if (socket.deserializeAttachment()?.ended) return;
        this.send(socket, {
          type: "command.rejected",
          ...(requestId ? { requestId } : {}),
          payload: errorBody(error)
        });
      }
    });
  }

  webSocketClose(socket: WebSocket): Promise<void> {
    return this.exclusive(async () => {
      const session = socket.deserializeAttachment() as SocketSession | undefined;
      if (!session || session.ended) return;
      session.ended = true;
      socket.serializeAttachment(session);
      const room = this.loadRoom();
      const host = room?.players.find((player) => player.isHost);
      if (
        room &&
        host?.id === session.playerId &&
        !this.activeSockets().some(([, attachment]) => attachment.playerId === host.id)
      )
        room.hostDisconnectedAt ??= Date.now();
      await this.advanceTime(Date.now());
      await this.scheduleAlarm();
    });
  }
  webSocketError(socket: WebSocket): Promise<void> {
    return this.webSocketClose(socket);
  }
  alarm(): Promise<void> {
    return this.exclusive(async () => {
      await this.advanceTime(Date.now());
      await this.scheduleAlarm();
    });
  }

  private applyCommand(
    command: Exclude<ClientCommand, { type: "client.heartbeat" }>,
    playerId: string,
    now: number
  ): { id: string; reason: "left" | "removed" } | undefined {
    const room = this.requireRoom();
    switch (command.type) {
      case "player.ready.set":
        this.room = setPlayerReady(room, playerId, command.payload.ready, now);
        break;
      case "host.game.start":
        this.room = startNextRound(room, playerId, now, cryptoRandom);
        break;
      case "host.game.reset":
        this.room = restartGame(room, playerId, now);
        break;
      case "host.room.config.update":
        this.room = updateRoomConfig(room, playerId, command.payload.config, now);
        break;
      case "player.suspect.create":
        this.room = createSuspicion(room, playerId, command.payload.targetPlayerId, now);
        break;
      case "player.accuse.create":
        this.room = createAccusation(room, playerId, command.payload.accusedPlayerId, now);
        break;
      case "host.player.kick":
        this.room = kickPlayer(room, playerId, command.payload.targetPlayerId, now);
        return { id: command.payload.targetPlayerId, reason: "removed" };
      case "player.room.leave":
        this.room = leavePlayer(room, playerId, now);
        return { id: playerId, reason: "left" };
      case "host.room.cancel":
        this.room = cancelRoom(room, playerId, now);
        break;
    }
    return undefined;
  }

  private async handleSocket(request: Request): Promise<Response> {
    assertOrigin(request, this.env, true);
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket")
      throw new HttpError(426, "UPGRADE_REQUIRED", "Expected WebSocket upgrade.");
    const playerId = await this.authenticate(request);
    if (new URL(request.url).searchParams.get("v") !== String(REALTIME_PROTOCOL_VERSION)) {
      // WebSocket upgrade error bodies are invisible to browsers. Deliver the reload
      // instruction over an authenticated, already-ended socket the old client understands.
      // Its separate tag cannot replace the player's controller or count as presence.
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
      server.serializeAttachment({
        playerId,
        protocolVersion: 0,
        ended: true
      } satisfies SocketSession);
      this.ctx.acceptWebSocket(server, [`quarantine:${playerId}`]);
      this.send(server, {
        type: "command.rejected",
        payload: { code: "CLIENT_UPDATE_REQUIRED", message: SESSION_MESSAGES["upgrade-required"] }
      });
      this.send(server, {
        type: "session.ended",
        payload: { reason: "upgrade-required", message: SESSION_MESSAGES["upgrade-required"] }
      });
      server.close(4000, "upgrade-required");
      return new Response(null, { status: 101, webSocket: client });
    }
    const payload = await verifyRoomToken(readRoomSessionToken(request), getTokenSecret(this.env));
    const now = Date.now();
    await this.advanceTime(now);
    this.requireRoom();
    if (payload.exp <= now) throw new HttpError(403, "SESSION_EXPIRED", SESSION_MESSAGES.expired);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    const session: SocketSession = {
      playerId,
      protocolVersion: REALTIME_PROTOCOL_VERSION,
      expiresAt: Math.min(payload.exp, this.requireRoom().createdAt + MAX_ROOM_AGE_MS),
      lastSeenAt: now
    };
    // Preserve the player-level command budget when another tab takes control.
    const previousBudget = this.ctx
      .getWebSockets(playerId)
      .map((socket) => socket.deserializeAttachment() as SocketSession | undefined)
      .find((previous) => previous?.commandWindowAt && now - previous.commandWindowAt < 10_000);
    if (previousBudget?.commandWindowAt !== undefined) {
      session.commandWindowAt = previousBudget.commandWindowAt;
      session.commandCount = previousBudget.commandCount ?? 0;
    }
    server.serializeAttachment(session);
    this.ctx.acceptWebSocket(server, [playerId]);
    for (const previous of this.ctx.getWebSockets(playerId))
      if (previous !== server) this.endSocket(previous, "replaced");
    const room = this.requireRoom();
    this.room = setPlayerConnected(room, playerId, true, now);
    if (this.room.players.find((player) => player.isHost)?.id === playerId)
      delete this.room.hostDisconnectedAt;
    this.saveRoom();
    await this.advanceTime(now);
    this.broadcastSnapshots();
    await this.scheduleAlarm();
    return new Response(null, { status: 101, webSocket: client });
  }

  private async authenticate(request: Request): Promise<string> {
    let payload;
    try {
      payload = await verifyRoomToken(readRoomSessionToken(request), getTokenSecret(this.env));
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(
        403,
        /expired/iu.test(error instanceof Error ? error.message : "")
          ? "SESSION_EXPIRED"
          : "SESSION_INVALID",
        "Your room session is invalid or expired. Join the room again."
      );
    }
    if (payload.exp <= Date.now())
      throw new HttpError(403, "SESSION_EXPIRED", SESSION_MESSAGES.expired);
    const room = this.requireRoom();
    if (
      payload.roomCode !== room.code ||
      !room.players.some((player) => player.id === payload.playerId)
    )
      throw new HttpError(403, "SESSION_REMOVED", "You are no longer a member of this room.");
    return payload.playerId;
  }
  private requireSocket(socket: WebSocket): SocketSession {
    const session = socket.deserializeAttachment() as SocketSession | undefined;
    if (!session || session.ended)
      throw new HttpError(403, "SESSION_INVALID", "This session has ended.");
    if (session.protocolVersion !== REALTIME_PROTOCOL_VERSION || !session.expiresAt) {
      this.endSocket(socket, "upgrade-required");
      throw new HttpError(426, "CLIENT_UPDATE_REQUIRED", SESSION_MESSAGES["upgrade-required"]);
    }
    const room = this.requireRoom();
    if (!room.players.some((player) => player.id === session.playerId)) {
      this.endSocket(socket, "removed");
      throw new HttpError(403, "SESSION_REMOVED", SESSION_MESSAGES.removed);
    }
    return session;
  }
  private consumeCommand(session: SocketSession): void {
    const now = Date.now();
    const rate = this.rates.get(session.playerId) ?? {
      at: session.commandWindowAt ?? now,
      count: session.commandCount ?? 0
    };
    if (now - rate.at >= 10_000) {
      rate.at = now;
      rate.count = 0;
    }
    rate.count++;
    this.rates.set(session.playerId, rate);
    session.commandWindowAt = rate.at;
    session.commandCount = rate.count;
    if (rate.count > 30)
      throw new HttpError(429, "RATE_LIMITED", "Too many commands. Wait a moment and try again.");
  }

  private async advanceTime(now: number): Promise<void> {
    const room = this.loadRoom();
    if (!room) return;
    if (now >= room.createdAt + MAX_ROOM_AGE_MS || now >= room.lastActiveAt + this.idleTtlMs()) {
      this.endAll("expired");
      this.ctx.storage.sql.exec("DELETE FROM room_state WHERE id = ?", STORAGE_KEY);
      this.room = undefined;
      return;
    }
    if (room.phase === "cancelled") {
      this.endAll("ended");
      return;
    }
    const before = structuredClone(room);
    let changed = false;
    for (const socket of this.ctx.getWebSockets()) {
      const session = socket.deserializeAttachment() as SocketSession | undefined;
      if (!session || session.ended) continue;
      if (
        session.protocolVersion !== REALTIME_PROTOCOL_VERSION ||
        !session.expiresAt ||
        !session.lastSeenAt
      ) {
        this.endSocket(socket, "upgrade-required");
        continue;
      }
      if (now >= session.expiresAt) {
        this.endSocket(socket, "expired");
        continue;
      }
      if (now >= session.lastSeenAt + PRESENCE_LEASE_MS) {
        session.ended = true;
        socket.serializeAttachment(session);
        socket.close(1001, "Connection timed out. Reconnect to continue.");
      }
    }
    const connected = new Set(this.activeSockets().map(([, session]) => session.playerId));
    this.room = {
      ...room,
      players: room.players.map((player) => {
        const online = connected.has(player.id);
        if (player.connected === online) return player;
        changed = true;
        return { ...player, connected: online, ready: online ? player.ready : false };
      })
    };
    const host = this.room.players.find((player) => player.isHost);
    if (host && !host.connected && this.room.hostDisconnectedAt === undefined) {
      this.room.hostDisconnectedAt = now;
      changed = true;
    }
    if (host?.connected && this.room.hostDisconnectedAt !== undefined) {
      delete this.room.hostDisconnectedAt;
      changed = true;
    }
    const round = this.room.rounds.find((round) => round.id === this.room?.currentRoundId);
    if (this.room.phase === "round" && round && !round.resolution && now >= round.endsAt) {
      this.room = resolveTimerExpiry(this.room, round.endsAt);
      changed = true;
    }
    if (
      this.room.hostDisconnectedAt !== undefined &&
      now >= this.room.hostDisconnectedAt + HOST_TRANSFER_MS
    ) {
      const successor = longestPresentConnected(this.room);
      if (successor) {
        this.room = assignHost(this.room, successor.id, now);
        changed = true;
      }
    }
    if (changed) {
      this.saveRoom();
      this.broadcastChanges(before);
      this.broadcastSnapshots();
    }
  }

  private loadRoom(): RoomState | undefined {
    if (this.loaded) return this.room;
    this.loaded = true;
    this.ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS room_state (id TEXT PRIMARY KEY, state TEXT NOT NULL, updated_at INTEGER NOT NULL)"
    );
    const row = this.ctx.storage.sql
      .exec<{ state: string }>("SELECT state FROM room_state WHERE id = ?", STORAGE_KEY)
      .toArray()[0];
    if (!row) return undefined;
    this.room = JSON.parse(row.state) as RoomState;
    let changed = this.room.schemaVersion !== 2 || this.room.commandReceipts === undefined;
    this.room.schemaVersion = 2;
    this.room.commandReceipts ??= [];
    // Attachments survive hibernation; reconstruct presence and coalesced liveness from them.
    const active = this.activeSockets();
    const ids = new Set(active.map(([, session]) => session.playerId));
    this.room.lastActiveAt = Math.max(
      this.room.lastActiveAt,
      ...active.map(([, session]) => session.lastSeenAt ?? 0)
    );
    this.room.players = this.room.players.map((player) => {
      const connected = ids.has(player.id);
      const avatar = resolveArcadeAvatar(player.avatar) ?? player.avatar;
      if (
        avatar !== player.avatar ||
        player.connected !== connected ||
        (!connected && player.ready)
      )
        changed = true;
      return { ...player, avatar, connected, ready: connected ? player.ready : false };
    });
    const host = this.room.players.find((player) => player.isHost);
    if (host && !host.connected && this.room.hostDisconnectedAt === undefined) {
      this.room.hostDisconnectedAt = Date.now();
      changed = true;
    }
    if (host?.connected && this.room.hostDisconnectedAt !== undefined) {
      delete this.room.hostDisconnectedAt;
      changed = true;
    }
    if (changed) this.saveRoom();
    return this.room;
  }
  private requireRoom(): RoomState {
    const room = this.loadRoom();
    if (!room)
      throw new HttpError(404, "ROOM_NOT_FOUND", "This room was not found or has expired.");
    if (room.phase === "cancelled") throw new HttpError(410, "ROOM_ENDED", "This room has ended.");
    return room;
  }
  private saveRoom(): void {
    if (!this.room) return;
    this.ctx.storage.sql.exec(
      "INSERT OR REPLACE INTO room_state (id, state, updated_at) VALUES (?, ?, ?)",
      STORAGE_KEY,
      JSON.stringify(this.room),
      Date.now()
    );
  }
  private idleTtlMs(): number {
    const seconds = Number(this.env.ROOM_IDLE_TTL_SECONDS ?? "86400");
    return Number.isFinite(seconds) && seconds > 0
      ? Math.min(seconds * 1000, MAX_ROOM_AGE_MS)
      : MAX_ROOM_AGE_MS;
  }
  private async scheduleAlarm(): Promise<void> {
    const room = this.loadRoom();
    if (!room) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    if (room.phase === "cancelled") {
      await this.ctx.storage.setAlarm(room.createdAt + MAX_ROOM_AGE_MS);
      return;
    }
    const now = Date.now();
    const deadlines = [room.createdAt + MAX_ROOM_AGE_MS, room.lastActiveAt + this.idleTtlMs()];
    const round = room.rounds.find((round) => round.id === room.currentRoundId);
    if (room.phase === "round" && round && !round.resolution) deadlines.push(round.endsAt);
    if (room.hostDisconnectedAt !== undefined && room.hostDisconnectedAt + HOST_TRANSFER_MS > now)
      deadlines.push(room.hostDisconnectedAt + HOST_TRANSFER_MS);
    for (const [, session] of this.activeSockets()) {
      if (session.expiresAt) deadlines.push(session.expiresAt);
      if (session.lastSeenAt) deadlines.push(session.lastSeenAt + PRESENCE_LEASE_MS);
    }
    await this.ctx.storage.setAlarm(Math.max(now + 1, Math.min(...deadlines)));
  }
  private activeSockets(): Array<[WebSocket, SocketSession]> {
    return this.ctx.getWebSockets().flatMap((socket) => {
      const session = socket.deserializeAttachment() as SocketSession | undefined;
      return session && !session.ended && session.protocolVersion === REALTIME_PROTOCOL_VERSION
        ? [[socket, session] as [WebSocket, SocketSession]]
        : [];
    });
  }
  private async sessionResponse(playerId: string): Promise<DurableSessionResponse> {
    const room = this.requireRoom();
    const now = Date.now();
    const token = await createRoomToken(
      {
        roomCode: room.code,
        playerId,
        iat: now,
        exp: Math.min(now + MAX_ROOM_AGE_MS, room.createdAt + MAX_ROOM_AGE_MS)
      },
      getTokenSecret(this.env)
    );
    return { room: buildPublicSnapshot(room), player: buildPrivateSnapshot(room, playerId), token };
  }
  private broadcastChanges(before: RoomState): void {
    const room = this.room;
    if (!room) return;
    if (before.phase !== room.phase)
      this.broadcast({ type: "phase.changed", payload: { phase: room.phase } });
    const round = room.rounds.find((round) => round.id === room.currentRoundId);
    const old = before.rounds.find((round) => round.id === before.currentRoundId);
    if (round?.resolution && (old?.id !== round.id || !old.resolution)) {
      this.broadcast({ type: "round.resolved", payload: round.resolution });
      if (room.phase === "finished")
        this.broadcast({ type: "game.finished", payload: buildPublicSnapshot(room) });
    }
    const host = room.players.find((player) => player.isHost);
    if (host && host.id !== before.players.find((player) => player.isHost)?.id)
      this.broadcast({
        type: "room.notice",
        payload: { message: `${host.nickname} is now the host.` }
      });
  }
  private sendSnapshots(socket: WebSocket, playerId: string): void {
    const room = this.room;
    if (!room || !room.players.some((player) => player.id === playerId)) return;
    this.send(socket, { type: "room.snapshot", payload: buildPublicSnapshot(room) });
    this.send(socket, { type: "private.snapshot", payload: buildPrivateSnapshot(room, playerId) });
  }
  private broadcastSnapshots(): void {
    if (!this.room) return;
    for (const [socket, session] of this.activeSockets()) {
      if (!this.room.players.some((player) => player.id === session.playerId))
        this.endSocket(socket, "removed");
      else this.sendSnapshots(socket, session.playerId);
    }
  }
  private broadcast(event: ServerEvent): void {
    if (!this.room) return;
    const ids = new Set(this.room.players.map((player) => player.id));
    for (const [socket, session] of this.activeSockets())
      if (ids.has(session.playerId)) this.send(socket, event);
  }
  private send(socket: WebSocket, event: ServerEvent): void {
    try {
      socket.send(JSON.stringify(event));
    } catch {
      try {
        socket.close(1011, "Unable to send event.");
      } catch {
        /* Closed already. */
      }
    }
  }
  private endSocket(socket: WebSocket, reason: SessionEndReason): void {
    const session = socket.deserializeAttachment() as SocketSession | undefined;
    if (session?.ended) return;
    if (reason === "upgrade-required") {
      this.send(socket, {
        type: "command.rejected",
        payload: { code: "CLIENT_UPDATE_REQUIRED", message: SESSION_MESSAGES[reason] }
      });
    }
    this.send(socket, {
      type: "session.ended",
      payload: { reason, message: SESSION_MESSAGES[reason] }
    });
    if (session) {
      session.ended = true;
      socket.serializeAttachment(session);
    }
    try {
      socket.close(4000, reason);
    } catch {
      /* Closed already. */
    }
  }
  private endPlayer(playerId: string, reason: SessionEndReason): void {
    for (const socket of this.ctx.getWebSockets(playerId)) this.endSocket(socket, reason);
  }
  private endAll(reason: SessionEndReason): void {
    for (const socket of this.ctx.getWebSockets()) this.endSocket(socket, reason);
  }
}

function internalRequest(path: string, body: unknown): Request {
  return new Request(`https://room${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
}
function validPlayerId(value: unknown): string {
  if (typeof value !== "string" || !/^player_[A-Za-z0-9_-]{1,80}$/u.test(value))
    throw new HttpError(400, "INVALID_PLAYER", "Invalid player id.");
  return value;
}
async function rateLimit(
  limiter: RateLimit | undefined,
  request: Request,
  env: Env
): Promise<void> {
  if (!limiter) {
    if (env.APP_ENV === "local") return;
    throw new HttpError(503, "SERVICE_UNAVAILABLE", "Room service is not configured.");
  }
  const { success } = await limiter.limit({
    key: request.headers.get("cf-connecting-ip") ?? "unknown"
  });
  if (!success)
    throw new HttpError(429, "RATE_LIMITED", "Too many requests. Wait a moment and try again.");
}
function assertPublicConfiguration(env: Env): void {
  getTokenSecret(env);
  if (!env.CREATE_LIMITER || !env.REQUEST_LIMITER)
    throw new HttpError(503, "SERVICE_UNAVAILABLE", "Room service is not configured.");
}
function getTokenSecret(env: Env): string {
  if (env.TOKEN_SECRET && env.TOKEN_SECRET.length >= 32) return env.TOKEN_SECRET;
  if (env.APP_ENV === "local") return "local-development-only-change-before-deploy";
  throw new HttpError(503, "SERVICE_UNAVAILABLE", "Room service is not configured.");
}
function withCors(response: Response, request: Request, env: Env): Response {
  if (response.webSocket) return response;
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders(request, env))) headers.set(key, value);
  return new Response(response.body, { status: response.status, headers });
}
async function withSessionCookie(
  response: Response,
  request: Request,
  env: Env
): Promise<Response> {
  if (!response.ok) return withCors(response, request, env);
  const payload = (await response.json()) as DurableSessionResponse;
  return jsonResponse(
    request,
    env,
    { room: payload.room, player: payload.player },
    {
      status: response.status,
      headers: { "set-cookie": createRoomSessionCookie(payload.room.code, payload.token) }
    }
  );
}
export function createRoomSessionCookie(code: string, token: string): string {
  return `${COOKIE}=${encodeURIComponent(token)}; Max-Age=86400; Path=/api/rooms/${encodeURIComponent(code.toUpperCase())}; HttpOnly; Secure; SameSite=Lax`;
}
export function readRoomSessionToken(request: Request): string {
  const encoded = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
  if (!encoded) throw new HttpError(403, "TOKEN_REQUIRED", "A room token is required.");
  try {
    return decodeURIComponent(encoded);
  } catch {
    throw new HttpError(403, "SESSION_INVALID", "Your room session is invalid.");
  }
}
function cryptoRandom(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! / 4294967296;
}
function errorBody(error: unknown): { code: string; message: string } {
  if (error instanceof GameRuleError || error instanceof HttpError)
    return { code: error.code, message: error.message };
  return {
    code: "INTERNAL_ERROR",
    message: "The room service could not complete this request. Try again."
  };
}
function errorResponse(error: unknown, request: Request, env: Env): Response {
  logUnexpectedError(error, env, "http");
  return jsonResponse(request, env, errorBody(error), {
    status: error instanceof HttpError ? error.status : error instanceof GameRuleError ? 400 : 500
  });
}
function logUnexpectedError(error: unknown, env: Env, operation: "http" | "command"): void {
  if (error instanceof HttpError || error instanceof GameRuleError) return;
  // Never serialize the exception: messages/stacks may contain session or game data.
  console.error(
    JSON.stringify({
      event: "unexpected_service_error",
      operation,
      environment: env.APP_ENV ?? "unconfigured",
      release: env.RELEASE_ID ?? "unversioned"
    })
  );
}
