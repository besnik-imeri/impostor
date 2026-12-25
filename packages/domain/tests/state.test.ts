import { describe, expect, it } from "vitest";
import {
  canStartGame,
  buildPrivateSnapshot,
  createAccusation,
  createPlayer,
  createRoomState,
  createSeededRng,
  createSuspicion,
  joinRoom,
  kickPlayer,
  leavePlayer,
  restartGame,
  resolveTimerExpiry,
  setPlayerReady,
  setPlayerConnected,
  startNextRound,
  updateRoomConfig
} from "../src";
import type { RoomState } from "../src";

const now = Date.UTC(2026, 4, 8, 20, 0, 0);

function player(id: string, nickname: string, isHost = false) {
  return createPlayer({
    id,
    nickname,
    avatar: "pixel-panda",
    color: "#2563eb",
    isHost,
    now
  });
}

function readyLobby(): RoomState {
  let state = createRoomState(
    "ABCD12",
    player("host", "Host", true),
    {
      mode: "suspicion",
      categoryId: "food",
      maxPlayers: 6,
      roundCount: 2,
      roundDurationSeconds: 120
    },
    now
  );
  state = joinRoom(state, player("p2", "Blair"), now);
  state = joinRoom(state, player("p3", "Casey"), now);
  state = joinRoom(state, player("p4", "Devon"), now);

  for (const joinedPlayer of state.players) {
    state = setPlayerReady(state, joinedPlayer.id, true, now);
  }

  return state;
}

describe("room state", () => {
  it("requires minimum players and ready state before start", () => {
    let state = createRoomState("ABCD12", player("host", "Host", true), {}, now);
    state = joinRoom(state, player("p2", "Blair"), now);

    expect(canStartGame(state)).toBe(false);

    state = joinRoom(state, player("p3", "Casey"), now);
    for (const joinedPlayer of state.players) {
      state = setPlayerReady(state, joinedPlayer.id, true, now);
    }

    expect(canStartGame(state)).toBe(true);
  });

  it("selects one impostor, one word, and a starting speaker when a round starts", () => {
    const state = startNextRound(readyLobby(), "host", now, createSeededRng(42));
    const round = state.rounds[0];

    expect(state.phase).toBe("round");
    expect(round?.impostorId).toBeTruthy();
    expect(round?.secretWord).toBeTruthy();
    expect(round?.startingSpeakerId).toBeTruthy();
    expect(state.players.some((candidate) => candidate.id === round?.startingSpeakerId)).toBe(true);
  });

  it("allows one non-retractable suspicion per player in Suspicion mode", () => {
    let state = startNextRound(readyLobby(), "host", now, createSeededRng(11));
    state = createSuspicion(state, "p2", "host", now + 1);

    expect(state.rounds[0]?.suspicions).toHaveLength(1);
    expect(() => createSuspicion(state, "p2", "p3", now + 2)).toThrow(/already used/i);
  });

  it("allows impostor suspicions in Suspicion mode", () => {
    let state = startNextRound(readyLobby(), "host", now, createSeededRng(11));
    const impostorId = state.rounds[0]?.impostorId;
    const targetId = state.players.find((candidate) => candidate.id !== impostorId)?.id;

    expect(impostorId).toBeTruthy();
    expect(targetId).toBeTruthy();

    state = createSuspicion(state, impostorId as string, targetId as string, now + 1);

    expect(state.rounds[0]?.suspicions).toEqual([
      expect.objectContaining({
        suspectingPlayerId: impostorId,
        targetPlayerId: targetId
      })
    ]);
  });

  it("first valid accusation resolves the round and rejects later accusations", () => {
    let state = startNextRound(readyLobby(), "host", now, createSeededRng(2));
    const impostorId = state.rounds[0]?.impostorId;
    expect(impostorId).toBeTruthy();

    state = createAccusation(state, "p2", impostorId as string, now + 10);

    expect(state.phase).toBe("results");
    expect(state.rounds[0]?.resolution?.outcome).toBe("impostor-caught");
    expect(() => createAccusation(state, "p3", "p4", now + 11)).toThrow(/during a round/i);
  });

  it("rejects accusations from the impostor", () => {
    const state = startNextRound(readyLobby(), "host", now, createSeededRng(2));
    const impostorId = state.rounds[0]?.impostorId;
    const targetId = state.players.find((candidate) => candidate.id !== impostorId)?.id;

    expect(impostorId).toBeTruthy();
    expect(targetId).toBeTruthy();
    expect(() =>
      createAccusation(state, impostorId as string, targetId as string, now + 10)
    ).toThrow(/impostor cannot accuse/i);
  });

  it("timer expiry resolves as impostor got away", () => {
    let state = startNextRound(readyLobby(), "host", now, createSeededRng(7));
    const endsAt = state.rounds[0]?.endsAt ?? now;
    state = resolveTimerExpiry(state, endsAt);

    expect(state.phase).toBe("results");
    expect(state.rounds[0]?.resolution?.reason).toBe("timer");
    expect(state.rounds[0]?.resolution?.outcome).toBe("impostor-got-away");
  });

  it("lets the host reset from round results with players and scores intact", () => {
    let state = startNextRound(readyLobby(), "host", now + 1, createSeededRng(7));
    const endsAt = state.rounds[0]?.endsAt ?? now;
    state = resolveTimerExpiry(state, endsAt);
    const scores = new Map(
      state.players.map((joinedPlayer) => [joinedPlayer.id, joinedPlayer.score])
    );

    expect(state.phase).toBe("results");
    expect(() => restartGame(state, "p2", now + 2)).toThrow(/host/i);

    state = restartGame(state, "host", now + 3);

    expect(state.phase).toBe("lobby");
    expect(state.rounds).toHaveLength(0);
    expect(state.currentRoundId).toBeUndefined();
    expect(state.players.every((joinedPlayer) => !joinedPlayer.ready)).toBe(true);
    expect(state.players.map((joinedPlayer) => [joinedPlayer.id, joinedPlayer.score])).toEqual([
      ...scores
    ]);
  });

  it("returns a finished game to the lobby with players and scores intact", () => {
    let state = readyLobby();
    state = updateRoomConfig(state, "host", { roundCount: 1 }, now + 1);
    for (const joinedPlayer of state.players) {
      state = setPlayerReady(state, joinedPlayer.id, true, now + 2);
    }

    state = startNextRound(state, "host", now + 3, createSeededRng(7));
    const endsAt = state.rounds[0]?.endsAt ?? now;
    state = resolveTimerExpiry(state, endsAt);
    const scores = new Map(
      state.players.map((joinedPlayer) => [joinedPlayer.id, joinedPlayer.score])
    );

    expect(state.phase).toBe("finished");

    state = restartGame(state, "host", now + 4);

    expect(state.phase).toBe("lobby");
    expect(state.rounds).toHaveLength(0);
    expect(state.currentRoundId).toBeUndefined();
    expect(state.players.every((joinedPlayer) => !joinedPlayer.ready)).toBe(true);
    expect(state.players.map((joinedPlayer) => [joinedPlayer.id, joinedPlayer.score])).toEqual([
      ...scores
    ]);
  });

  it("lets the host update lobby config and clears ready marks", () => {
    let state = readyLobby();
    state = updateRoomConfig(
      state,
      "host",
      {
        mode: "accusation",
        categoryId: "sports",
        maxPlayers: 4,
        roundCount: 1,
        roundDurationSeconds: 90
      },
      now + 1
    );

    expect(state.config).toEqual({
      mode: "accusation",
      categoryId: "sports",
      maxPlayers: 4,
      roundCount: 1,
      roundDurationSeconds: 90
    });
    expect(state.players.every((joinedPlayer) => !joinedPlayer.ready)).toBe(true);
    expect(() => updateRoomConfig(state, "p2", { roundCount: 2 }, now + 2)).toThrow(/host/i);
    expect(() => updateRoomConfig(state, "host", { maxPlayers: 3 }, now + 3)).toThrow(
      /lower than the number/i
    );
  });

  it("clears offline readiness and cannot select an absent player for a new round", () => {
    const lobby = setPlayerConnected(readyLobby(), "p2", false, now + 1);
    expect(lobby.players.find((candidate) => candidate.id === "p2")?.ready).toBe(false);
    expect(canStartGame(lobby)).toBe(false);
    expect(() => startNextRound(lobby, "host", now + 2, createSeededRng(7))).toThrow(/ready/i);
  });

  it("cancels an active round on removal without changing completed scores", () => {
    let state = startNextRound(readyLobby(), "host", now, createSeededRng(7));
    state = { ...state, players: state.players.map((candidate) => ({ ...candidate, score: 4 })) };
    state = kickPlayer(state, "host", "p2", now + 1);
    expect(state.phase).toBe("lobby");
    expect(state.currentRoundId).toBeUndefined();
    expect(state.rounds).toHaveLength(0);
    expect(state.players.every((candidate) => candidate.score === 4 && !candidate.ready)).toBe(
      true
    );
  });

  it.each([-1, 0, 1])("orders expiry and departure at a %i ms offset", (offset) => {
    let state = startNextRound(readyLobby(), "host", now, createSeededRng(7));
    const round = state.rounds[0]!;
    const peers = state.players.filter(
      (player) => !player.isHost && player.id !== round.impostorId
    );
    const voter = peers[0]!.id;
    const departing = peers[1]!.id;
    state = createSuspicion(state, voter, round.impostorId, now + 1);
    const at = round.endsAt + offset;
    for (const lobby of [
      leavePlayer(state, departing, at),
      kickPlayer(state, "host", departing, at)
    ]) {
      expect(lobby.phase).toBe("lobby");
      expect(lobby.players.find((p) => p.id === voter)?.score).toBe(offset < 0 ? 0 : 1);
      expect(lobby.players.find((p) => p.id === round.impostorId)?.score).toBe(offset < 0 ? 0 : 2);
    }
  });

  it("elects the oldest connected player with an id tie-break when the host leaves", () => {
    const state = leavePlayer(readyLobby(), "host", now + 1);
    expect(state.players.find((candidate) => candidate.isHost)?.id).toBe("p2");
  });

  it("rejects actions exactly at the deadline and provides round-bound private roles", () => {
    const state = startNextRound(readyLobby(), "host", now, createSeededRng(7));
    const round = state.rounds[0]!;
    const civilian = state.players.find((candidate) => candidate.id !== round.impostorId)!;
    expect(() => createAccusation(state, civilian.id, round.impostorId, round.endsAt)).toThrow(
      /expired/i
    );
    expect(() => createSuspicion(state, civilian.id, round.impostorId, round.endsAt)).toThrow(
      /expired/i
    );
    expect(buildPrivateSnapshot(state, civilian.id).roundId).toBe(round.id);
    expect(buildPrivateSnapshot(state, round.impostorId).visibleWord).toBe("IMPOSTOR");
  });

  it("does not reuse a round id after a new setup", () => {
    let state = startNextRound(readyLobby(), "host", now, createSeededRng(7));
    const firstRound = state.rounds[0]!;
    state = resolveTimerExpiry(state, firstRound.endsAt);
    state = restartGame(state, "host", firstRound.endsAt + 1);
    for (const joinedPlayer of state.players)
      state = setPlayerReady(state, joinedPlayer.id, true, firstRound.endsAt + 2);
    state = startNextRound(state, "host", firstRound.endsAt + 3, createSeededRng(7));
    expect(state.rounds[0]!.id).not.toBe(firstRound.id);
  });
});
