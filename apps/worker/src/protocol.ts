import type { CreateRoomInput, JoinRoomInput } from "@impostor/domain";
export type {
  ClientCommand,
  ServerEvent,
  SessionEndReason,
  RoomSessionResponse
} from "@impostor/domain";

export interface Env {
  ROOMS: DurableObjectNamespace;
  TOKEN_SECRET?: string;
  ALLOWED_ORIGIN?: string;
  ALLOWED_ORIGINS?: string;
  ROOM_IDLE_TTL_SECONDS?: string;
  CREATE_LIMITER?: RateLimit;
  REQUEST_LIMITER?: RateLimit;
  APP_ENV?: "local" | "staging" | "production";
  RELEASE_ID?: string;
}
export type CreateRoomRequest = CreateRoomInput;
export type JoinRoomRequest = JoinRoomInput;
export interface CreateRoomDurableRequest extends CreateRoomInput {
  code: string;
  hostPlayerId: string;
}
export interface JoinRoomDurableRequest extends JoinRoomInput {
  playerId: string;
}
export interface SocketSession {
  playerId: string;
  protocolVersion?: number;
  expiresAt?: number;
  lastSeenAt?: number;
  isHost?: boolean;
  ended?: boolean;
  commandWindowAt?: number;
  commandCount?: number;
}
