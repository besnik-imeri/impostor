import { AVATARS, GameRuleError, normalizeRoomConfig } from "@impostor/domain";
import type {
  AvatarId,
  ClientCommand,
  CreateRoomInput,
  JoinRoomInput,
  RoomConfig
} from "@impostor/domain";
import { HttpError } from "./http";

function invalid(message: string): never {
  throw new HttpError(400, "INVALID_INPUT", message);
}
export function object(
  value: unknown,
  keys: readonly string[],
  label: string
): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return invalid(`${label} must be an object.`);
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some((key) => !keys.includes(key)))
    invalid(`${label} contains unsupported fields.`);
  return record;
}
export function string(value: unknown, label: string, min = 1, max = 100): string {
  if (
    typeof value !== "string" ||
    value.length < min ||
    value.length > max ||
    [...value].some(
      (character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127
    ) ||
    /[\u202a-\u202e\u2066-\u2069]/u.test(value)
  )
    return invalid(`${label} is invalid.`);
  return value;
}
export function roomCode(value: string): string {
  const code = value.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/u.test(code)) invalid("Room code must contain 6 letters or numbers.");
  return code;
}
export function profile(value: unknown): JoinRoomInput {
  const input = object(value, ["nickname", "avatar", "color"], "Player");
  const nickname = string(input.nickname, "Nickname", 2, 100)
    .normalize("NFC")
    .trim()
    .replace(/\s+/gu, " ");
  if (nickname.length < 2 || nickname.length > 24)
    invalid("Nickname must contain 2-24 characters.");
  const avatar = string(input.avatar, "Avatar", 1, 32);
  if (
    !AVATARS.includes(avatar as (typeof AVATARS)[number]) &&
    !/^(?:boy|girl)-(?:[1-9]|1[0-2])$/u.test(avatar)
  )
    invalid("Choose a supported avatar.");
  const color = string(input.color, "Color", 7, 7);
  if (!/^#[0-9a-f]{6}$/iu.test(color)) invalid("Choose a valid color.");
  return { nickname, avatar: avatar as AvatarId, color: color as `#${string}` };
}
export function config(value: unknown): Partial<RoomConfig> {
  const input = object(
    value,
    ["mode", "categoryId", "maxPlayers", "roundCount", "roundDurationSeconds"],
    "Room settings"
  );
  const parsed: Partial<RoomConfig> = {};
  if (input.mode !== undefined) {
    if (input.mode !== "accusation" && input.mode !== "suspicion")
      invalid("Choose Accusation or Suspicion mode.");
    parsed.mode = input.mode;
  }
  if (input.categoryId !== undefined)
    parsed.categoryId = string(input.categoryId, "Category", 1, 32);
  for (const key of ["maxPlayers", "roundCount", "roundDurationSeconds"] as const) {
    const value = input[key];
    if (value !== undefined) {
      if (typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value))
        invalid("Room settings must use whole numbers.");
      parsed[key] = value;
    }
  }
  normalizeRoomConfig(parsed);
  return parsed;
}
export function createInput(value: unknown): CreateRoomInput {
  const input = object(value, ["host", "config"], "Room request");
  return { host: profile(input.host), config: config(input.config ?? {}) };
}
export function command(value: unknown): ClientCommand {
  const input = object(value, ["type", "requestId", "payload"], "Command");
  const type = string(input.type, "Command type", 1, 40);
  if (type === "client.heartbeat") {
    if (input.payload !== undefined) object(input.payload, [], "Heartbeat");
    if (input.requestId !== undefined) string(input.requestId, "Request id", 1, 100);
    return { type };
  }
  const requestId = string(input.requestId, "Request id", 1, 100);
  switch (type) {
    case "host.game.start":
    case "host.game.reset":
    case "host.room.cancel":
    case "player.room.leave":
      if (input.payload !== undefined) object(input.payload, [], "Command payload");
      return { type, requestId };
    case "player.ready.set": {
      const payload = object(input.payload, ["ready"], "Ready payload");
      if (typeof payload.ready !== "boolean") invalid("Ready must be true or false.");
      return { type, requestId, payload: { ready: payload.ready } };
    }
    case "host.room.config.update": {
      const payload = object(input.payload, ["config"], "Settings payload");
      return { type, requestId, payload: { config: config(payload.config) } };
    }
    case "host.player.kick": {
      const payload = object(input.payload, ["targetPlayerId"], "Kick payload");
      return {
        type,
        requestId,
        payload: { targetPlayerId: string(payload.targetPlayerId, "Player id") }
      };
    }
    case "player.suspect.create": {
      const payload = object(input.payload, ["targetPlayerId", "roundId"], "Suspicion payload");
      return {
        type,
        requestId,
        payload: {
          targetPlayerId: string(payload.targetPlayerId, "Player id"),
          roundId: string(payload.roundId, "Round id")
        }
      };
    }
    case "player.accuse.create": {
      const payload = object(input.payload, ["accusedPlayerId", "roundId"], "Accusation payload");
      return {
        type,
        requestId,
        payload: {
          accusedPlayerId: string(payload.accusedPlayerId, "Player id"),
          roundId: string(payload.roundId, "Round id")
        }
      };
    }
    default:
      throw new GameRuleError("UNKNOWN_COMMAND", "Unknown command.");
  }
}
