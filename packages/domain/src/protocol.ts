import type {
  AvatarId,
  PlayerColor,
  PrivatePlayerSnapshot,
  PublicRoomSnapshot,
  RoomConfig
} from "./types.js";

export const REALTIME_PROTOCOL_VERSION = 2;

export interface PlayerInput {
  nickname: string;
  avatar: AvatarId;
  color: PlayerColor;
}

export interface CreateRoomInput {
  host: PlayerInput;
  config: Partial<RoomConfig>;
}

export type JoinRoomInput = PlayerInput;

export interface RoomSessionResponse {
  room: PublicRoomSnapshot;
  player: PrivatePlayerSnapshot;
}

export type SessionEndReason =
  "removed" | "left" | "ended" | "expired" | "replaced" | "upgrade-required";

type Command<T extends string, P = never> = { type: T; requestId: string } & ([P] extends [never]
  ? { payload?: Record<string, never> }
  : { payload: P });

export type ClientCommand =
  | Command<"player.ready.set", { ready: boolean }>
  | Command<"host.game.start">
  | Command<"host.game.reset">
  | Command<"host.room.config.update", { config: Partial<RoomConfig> }>
  | Command<"player.suspect.create", { targetPlayerId: string; roundId: string }>
  | Command<"player.accuse.create", { accusedPlayerId: string; roundId: string }>
  | Command<"host.player.kick", { targetPlayerId: string }>
  | Command<"host.room.cancel">
  | Command<"player.room.leave">
  | { type: "client.heartbeat"; requestId?: string; payload?: Record<string, never> };

/** A UI action acquires its request id when it is sent, never when it is replayed. */
export type ClientAction = ClientCommand extends infer C
  ? C extends ClientCommand
    ? Omit<C, "requestId"> & { requestId?: string }
    : never
  : never;

export type ServerEvent =
  | { type: "heartbeat.ack"; payload: { serverTime: number } }
  | { type: "room.snapshot"; payload: PublicRoomSnapshot }
  | { type: "private.snapshot"; payload: PrivatePlayerSnapshot }
  | { type: "phase.changed"; payload: { phase: PublicRoomSnapshot["phase"] } }
  | { type: "player.joined" | "player.left"; payload: { playerId: string } }
  | {
      type: "round.resolved";
      payload: NonNullable<NonNullable<PublicRoomSnapshot["currentRound"]>["resolution"]>;
    }
  | { type: "game.finished"; payload: PublicRoomSnapshot }
  | { type: "command.accepted"; requestId: string }
  | { type: "command.rejected"; requestId?: string; payload: { code: string; message: string } }
  | { type: "session.ended"; payload: { reason: SessionEndReason; message: string } }
  | { type: "room.notice"; payload: { message: string } };
