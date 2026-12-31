import { DEFAULT_ROOM_CONFIG, HOST_TRANSFER_MS, PLAYER_LIMITS, ROUND_LIMITS } from "./constants.js";
import { GameRuleError, assertRule } from "./errors.js";
import type { RandomSource } from "./random.js";
import { randomItem } from "./random.js";
import { applyScoreDeltas, scoreRound } from "./scoring.js";
import type {
  Accusation,
  AvatarId,
  PlayerColor,
  PlayerProfile,
  PrivatePlayerSnapshot,
  PublicRoomSnapshot,
  RoomConfig,
  RoomState,
  RoundState,
  Suspicion
} from "./types.js";
import { WORD_CATEGORIES, getCategory } from "./words.js";

export interface CreatePlayerInput {
  id: string;
  nickname: string;
  avatar: AvatarId;
  color: PlayerColor;
  isHost?: boolean;
  now: number;
}

export function normalizeRoomConfig(input: Partial<RoomConfig> = {}): RoomConfig {
  const config = {
    ...DEFAULT_ROOM_CONFIG,
    ...input
  };

  assertRule(
    config.mode === "accusation" || config.mode === "suspicion",
    "INVALID_MODE",
    "Choose Accusation or Suspicion mode."
  );
  assertRule(
    Boolean(getCategory(config.categoryId)),
    "INVALID_CATEGORY",
    "Choose a supported word category."
  );
  assertRule(
    Number.isInteger(config.maxPlayers) &&
      config.maxPlayers >= PLAYER_LIMITS.min &&
      config.maxPlayers <= PLAYER_LIMITS.max,
    "INVALID_MAX_PLAYERS",
    `Choose ${PLAYER_LIMITS.min}-${PLAYER_LIMITS.max} players.`
  );
  assertRule(
    Number.isInteger(config.roundCount) &&
      config.roundCount >= ROUND_LIMITS.minCount &&
      config.roundCount <= ROUND_LIMITS.maxCount,
    "INVALID_ROUND_COUNT",
    `Choose ${ROUND_LIMITS.minCount}-${ROUND_LIMITS.maxCount} rounds.`
  );
  assertRule(
    Number.isInteger(config.roundDurationSeconds) &&
      config.roundDurationSeconds >= ROUND_LIMITS.minDurationSeconds &&
      config.roundDurationSeconds <= ROUND_LIMITS.maxDurationSeconds,
    "INVALID_ROUND_DURATION",
    `Choose a round timer between ${ROUND_LIMITS.minDurationSeconds} and ${ROUND_LIMITS.maxDurationSeconds} seconds.`
  );

  return config;
}

export function createPlayer(input: CreatePlayerInput): PlayerProfile {
  const nickname = input.nickname.trim().replace(/\s+/g, " ");

  assertRule(nickname.length >= 2, "INVALID_NICKNAME", "Nickname must be at least 2 characters.");
  assertRule(nickname.length <= 24, "INVALID_NICKNAME", "Nickname must be 24 characters or less.");

  return {
    id: input.id,
    nickname,
    avatar: input.avatar,
    color: input.color,
    isHost: Boolean(input.isHost),
    ready: false,
    connected: true,
    score: 0,
    joinedAt: input.now
  };
}

export function createRoomState(
  code: string,
  host: PlayerProfile,
  configInput: Partial<RoomConfig>,
  now: number
): RoomState {
  assertRule(host.isHost, "HOST_REQUIRED", "The room creator must be the host.");

  const config = normalizeRoomConfig(configInput);

  return {
    schemaVersion: 2,
    code,
    config,
    phase: "lobby",
    players: [host],
    rounds: [],
    createdAt: now,
    updatedAt: now,
    lastActiveAt: now
  };
}

export function joinRoom(state: RoomState, player: PlayerProfile, now: number): RoomState {
  assertRule(state.phase === "lobby", "ROOM_NOT_JOINABLE", "This room is no longer joinable.");
  assertRule(state.players.length < state.config.maxPlayers, "ROOM_FULL", "This room is full.");
  assertRule(
    !state.players.some((existing) => existing.id === player.id),
    "PLAYER_EXISTS",
    "Player already joined."
  );
  assertRule(
    !state.players.some(
      (existing) => existing.nickname.toLowerCase() === player.nickname.toLowerCase()
    ),
    "NICKNAME_TAKEN",
    "Choose a nickname that is not already in the room."
  );

  return touch(
    {
      ...state,
      players: [...state.players, player]
    },
    now
  );
}

export function setPlayerConnected(
  state: RoomState,
  playerId: string,
  connected: boolean,
  now: number
): RoomState {
  return touch(
    {
      ...state,
      players: state.players.map((player) =>
        player.id === playerId
          ? { ...player, connected, ready: connected ? player.ready : false }
          : player
      )
    },
    now
  );
}

export function setPlayerReady(
  state: RoomState,
  playerId: string,
  ready: boolean,
  now: number
): RoomState {
  assertRule(state.phase === "lobby", "READY_LOCKED", "Ready state can only change in the lobby.");
  assertPlayerExists(state, playerId);

  return touch(
    {
      ...state,
      players: state.players.map((player) =>
        player.id === playerId ? { ...player, ready } : player
      )
    },
    now
  );
}

export function kickPlayer(
  state: RoomState,
  hostPlayerId: string,
  targetPlayerId: string,
  now: number
): RoomState {
  assertHost(state, hostPlayerId);
  assertRule(
    hostPlayerId !== targetPlayerId,
    "CANNOT_KICK_HOST",
    "The host cannot remove themselves."
  );
  assertPlayerExists(state, targetPlayerId);

  return leavePlayer(state, targetPlayerId, now);
}

/** Intentional departure cancels unfinished play without changing earned scores. */
export function leavePlayer(state: RoomState, playerId: string, now: number): RoomState {
  const departing = assertPlayerExists(state, playerId);
  assertRule(state.phase !== "cancelled", "ROOM_ENDED", "This room has ended.");
  const round = state.phase === "round" ? requireCurrentRound(state) : undefined;
  const settled = round && now >= round.endsAt ? resolveTimerExpiry(state, round.endsAt) : state;
  const lobby = settled.phase === "lobby" ? settled : returnToLobby(settled, now);
  let next = touch(
    { ...lobby, players: lobby.players.filter((player) => player.id !== playerId) },
    now
  );
  if (departing.isHost) {
    const successor = longestPresentConnected(next);
    if (!successor) return touch({ ...next, phase: "cancelled" }, now);
    next = assignHost(next, successor.id, now);
  }
  if (next.players.length === 0) return touch({ ...next, phase: "cancelled" }, now);
  return next;
}

export function returnToLobby(state: RoomState, now: number): RoomState {
  const { currentRoundId: _currentRoundId, ...rest } = state;
  return touch(
    {
      ...rest,
      phase: "lobby",
      rounds: [],
      players: state.players.map((player) => ({ ...player, ready: false }))
    },
    now
  );
}

export function assignHost(state: RoomState, playerId: string, now: number): RoomState {
  assertPlayerExists(state, playerId);
  const { hostDisconnectedAt: _hostDisconnectedAt, ...rest } = state;
  return touch(
    {
      ...rest,
      players: state.players.map((player) => ({ ...player, isHost: player.id === playerId }))
    },
    now
  );
}

export function longestPresentConnected(state: RoomState): PlayerProfile | undefined {
  return state.players
    .filter((player) => player.connected)
    .sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id))[0];
}

export function cancelRoom(state: RoomState, hostPlayerId: string, now: number): RoomState {
  assertHost(state, hostPlayerId);

  return touch(
    {
      ...state,
      phase: "cancelled"
    },
    now
  );
}

export function canStartGame(state: RoomState): boolean {
  return (
    state.phase === "lobby" &&
    state.players.length >= PLAYER_LIMITS.min &&
    state.players.every((player) => player.ready && player.connected)
  );
}

export function updateRoomConfig(
  state: RoomState,
  hostPlayerId: string,
  configInput: Partial<RoomConfig>,
  now: number
): RoomState {
  assertHost(state, hostPlayerId);
  assertRule(
    state.phase === "lobby",
    "CONFIG_LOCKED",
    "Room settings can only change in the lobby."
  );

  const config = normalizeRoomConfig({
    ...state.config,
    ...configInput
  });

  assertRule(
    config.maxPlayers >= state.players.length,
    "MAX_PLAYERS_TOO_LOW",
    "Max players cannot be lower than the number already in the room."
  );

  const configChanged = !roomConfigsEqual(state.config, config);

  return touch(
    {
      ...state,
      config,
      players: configChanged
        ? state.players.map((player) => ({ ...player, ready: false }))
        : state.players
    },
    now
  );
}

export function restartGame(state: RoomState, hostPlayerId: string, now: number): RoomState {
  assertHost(state, hostPlayerId);
  assertRule(
    state.phase === "results" || state.phase === "finished",
    "RESTART_LOCKED",
    "A new game can only be set up after a round ends."
  );
  return returnToLobby(state, now);
}

export function startNextRound(
  state: RoomState,
  hostPlayerId: string,
  now: number,
  rng: RandomSource
): RoomState {
  assertHost(state, hostPlayerId);
  assertRule(
    state.phase === "lobby" || state.phase === "results",
    "START_LOCKED",
    "The next round cannot start yet."
  );

  if (state.phase === "lobby") {
    assertRule(
      canStartGame(state),
      "PLAYERS_NOT_READY",
      "All players must be ready before the game starts."
    );
  }
  assertRule(
    state.players.length >= PLAYER_LIMITS.min && state.players.every((player) => player.connected),
    "PLAYERS_OFFLINE",
    "Every player must be connected before starting a round."
  );

  const nextRoundNumber = state.rounds.length + 1;
  assertRule(
    nextRoundNumber <= state.config.roundCount,
    "GAME_ALREADY_FINISHED",
    "All rounds are complete."
  );

  const category = getCategory(state.config.categoryId);
  if (!category) {
    throw new GameRuleError("INVALID_CATEGORY", "The selected category is not available.");
  }

  const impostor = randomItem(state.players, rng);
  const startingSpeaker = randomItem(state.players, rng);
  const secretWord = randomItem(category.words, rng);
  const round: RoundState = {
    id: `round-${crypto.randomUUID()}`,
    number: nextRoundNumber,
    categoryId: category.id,
    impostorId: impostor.id,
    secretWord,
    startingSpeakerId: startingSpeaker.id,
    startedAt: now,
    endsAt: now + state.config.roundDurationSeconds * 1000,
    suspicions: []
  };

  return touch(
    {
      ...state,
      phase: "round",
      rounds: [...state.rounds, round],
      currentRoundId: round.id
    },
    now
  );
}

export function createSuspicion(
  state: RoomState,
  suspectingPlayerId: string,
  targetPlayerId: string,
  now: number
): RoomState {
  assertRule(
    state.config.mode === "suspicion",
    "SUSPICION_DISABLED",
    "Suspicion is disabled in this mode."
  );
  assertRule(
    state.phase === "round",
    "SUSPICION_LOCKED",
    "Suspicions can only be added during a round."
  );
  assertPlayerExists(state, suspectingPlayerId);
  assertPlayerExists(state, targetPlayerId);
  assertRule(
    suspectingPlayerId !== targetPlayerId,
    "CANNOT_SUSPECT_SELF",
    "You cannot suspect yourself."
  );

  const round = requireCurrentRound(state);
  assertRule(now < round.endsAt, "ROUND_EXPIRED", "The round timer has expired.");
  assertRule(!round.resolution, "ROUND_RESOLVED", "This round is already resolved.");
  assertRule(
    !round.suspicions.some((suspicion) => suspicion.suspectingPlayerId === suspectingPlayerId),
    "SUSPICION_ALREADY_USED",
    "You already used your suspicion this round."
  );

  const suspicion: Suspicion = {
    suspectingPlayerId,
    targetPlayerId,
    createdAt: now
  };

  return replaceCurrentRound(
    state,
    {
      ...round,
      suspicions: [...round.suspicions, suspicion]
    },
    now
  );
}

export function createAccusation(
  state: RoomState,
  accuserId: string,
  accusedId: string,
  now: number
): RoomState {
  assertRule(
    state.phase === "round",
    "ACCUSE_LOCKED",
    "Accusations can only be made during a round."
  );
  assertPlayerExists(state, accuserId);
  assertPlayerExists(state, accusedId);
  assertRule(accuserId !== accusedId, "CANNOT_ACCUSE_SELF", "You cannot accuse yourself.");

  const round = requireCurrentRound(state);
  assertRule(now < round.endsAt, "ROUND_EXPIRED", "The round timer has expired.");
  assertRule(
    accuserId !== round.impostorId,
    "IMPOSTOR_CANNOT_ACCUSE",
    "The impostor cannot accuse players."
  );
  assertRule(!round.resolution, "ROUND_RESOLVED", "This round is already resolved.");

  const accusation: Accusation = {
    accuserId,
    accusedId,
    createdAt: now
  };
  const resolution = scoreRound({
    mode: state.config.mode,
    players: state.players,
    impostorId: round.impostorId,
    secretWord: round.secretWord,
    accusation,
    suspicions: round.suspicions,
    resolvedAt: now
  });

  return applyResolution(state, { ...round, accusation, resolution }, now);
}

export function resolveTimerExpiry(state: RoomState, now: number): RoomState {
  assertRule(state.phase === "round", "TIMER_LOCKED", "Timer expiry only applies during a round.");

  const round = requireCurrentRound(state);
  assertRule(!round.resolution, "ROUND_RESOLVED", "This round is already resolved.");
  assertRule(now >= round.endsAt, "TIMER_NOT_EXPIRED", "The round timer is still running.");

  const resolution = scoreRound({
    mode: state.config.mode,
    players: state.players,
    impostorId: round.impostorId,
    secretWord: round.secretWord,
    suspicions: round.suspicions,
    resolvedAt: now
  });

  return applyResolution(state, { ...round, resolution }, now);
}

export function buildPublicSnapshot(state: RoomState): PublicRoomSnapshot {
  const currentRound = getCurrentRound(state);

  return {
    code: state.code,
    config: state.config,
    phase: state.phase,
    players: state.players.map(
      ({ id, nickname, avatar, color, isHost, ready, connected, score }) => ({
        id,
        nickname,
        avatar,
        color,
        isHost,
        ready,
        connected,
        score
      })
    ),
    ...(currentRound
      ? {
          currentRound: {
            id: currentRound.id,
            number: currentRound.number,
            categoryId: currentRound.categoryId,
            startingSpeakerId: currentRound.startingSpeakerId,
            startedAt: currentRound.startedAt,
            endsAt: currentRound.endsAt,
            suspicions: currentRound.suspicions,
            ...(currentRound.accusation ? { accusation: currentRound.accusation } : {}),
            ...(currentRound.resolution ? { resolution: currentRound.resolution } : {})
          }
        }
      : {}),
    createdAt: state.createdAt,
    updatedAt: state.updatedAt,
    ...(state.hostDisconnectedAt !== undefined
      ? { hostTransferAt: state.hostDisconnectedAt + HOST_TRANSFER_MS }
      : {})
  };
}

export function buildPrivateSnapshot(state: RoomState, playerId: string): PrivatePlayerSnapshot {
  const player = state.players.find((candidate) => candidate.id === playerId);
  if (!player) {
    throw new GameRuleError("PLAYER_NOT_FOUND", "Player is not in this room.");
  }

  const currentRound = getCurrentRound(state);

  if (!currentRound) {
    return {
      playerId,
      isHost: player.isHost
    };
  }

  const role = currentRound.impostorId === playerId ? "impostor" : "non-impostor";
  const roundResolved = Boolean(currentRound.resolution);

  return {
    playerId,
    isHost: player.isHost,
    roundId: currentRound.id,
    role,
    visibleWord: role === "impostor" && !roundResolved ? "IMPOSTOR" : currentRound.secretWord,
    ...(roundResolved
      ? {
          secretWord: currentRound.secretWord,
          impostorId: currentRound.impostorId
        }
      : {})
  };
}

export function getCurrentRound(state: RoomState): RoundState | undefined {
  return state.rounds.find((round) => round.id === state.currentRoundId);
}

function applyResolution(state: RoomState, resolvedRound: RoundState, now: number): RoomState {
  const phase = resolvedRound.number >= state.config.roundCount ? "finished" : "results";

  return touch(
    {
      ...state,
      phase,
      rounds: state.rounds.map((round) => (round.id === resolvedRound.id ? resolvedRound : round)),
      players: applyScoreDeltas(state.players, resolvedRound.resolution?.scoreDeltas ?? [])
    },
    now
  );
}

function replaceCurrentRound(state: RoomState, round: RoundState, now: number): RoomState {
  return touch(
    {
      ...state,
      rounds: state.rounds.map((candidate) => (candidate.id === round.id ? round : candidate))
    },
    now
  );
}

function requireCurrentRound(state: RoomState): RoundState {
  const round = getCurrentRound(state);
  if (!round) {
    throw new GameRuleError("ROUND_NOT_FOUND", "Current round not found.");
  }
  return round;
}

function assertHost(state: RoomState, playerId: string): void {
  const player = assertPlayerExists(state, playerId);
  assertRule(player.isHost, "HOST_ONLY", "Only the host can do this.");
}

function assertPlayerExists(state: RoomState, playerId: string): PlayerProfile {
  const player = state.players.find((candidate) => candidate.id === playerId);
  if (!player) {
    throw new GameRuleError("PLAYER_NOT_FOUND", "Player is not in this room.");
  }
  return player;
}

function touch(state: RoomState, now: number): RoomState {
  return {
    ...state,
    updatedAt: now,
    lastActiveAt: now
  };
}

function roomConfigsEqual(left: RoomConfig, right: RoomConfig): boolean {
  return (
    left.mode === right.mode &&
    left.categoryId === right.categoryId &&
    left.maxPlayers === right.maxPlayers &&
    left.roundCount === right.roundCount &&
    left.roundDurationSeconds === right.roundDurationSeconds
  );
}

export function assertKnownCategory(categoryId: string): void {
  if (!WORD_CATEGORIES.some((category) => category.id === categoryId)) {
    throw new GameRuleError("INVALID_CATEGORY", "Unknown word category.");
  }
}
