import {
  REALTIME_PROTOCOL_VERSION,
  type CreateRoomInput,
  type JoinRoomInput,
  type RoomSessionResponse
} from "@impostor/domain";
export type {
  ClientCommand,
  ServerEvent,
  CreateRoomInput,
  JoinRoomInput,
  RoomSessionResponse
} from "@impostor/domain";

export class RoomRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string
  ) {
    super(message);
  }
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";

export function createRoom(input: CreateRoomInput): Promise<RoomSessionResponse> {
  return requestJson("/api/rooms", input);
}
export function joinRoom(code: string, input: JoinRoomInput): Promise<RoomSessionResponse> {
  return requestJson(`/api/rooms/${code.trim().toUpperCase()}/join`, input);
}
export function resumeRoom(code: string): Promise<RoomSessionResponse> {
  return requestJson(`/api/rooms/${code}/session`);
}
export function createRoomSocket(code: string): WebSocket {
  const url = new URL(`/api/rooms/${code}/socket`, API_BASE_URL || window.location.origin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.searchParams.set("v", String(REALTIME_PROTOCOL_VERSION));
  return new WebSocket(url.toString());
}

async function requestJson<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: body === undefined ? "GET" : "POST",
    credentials: "include",
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
    ...(body === undefined
      ? {}
      : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
  });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new RoomRequestError(
      "The room service could not be reached. Try again.",
      response.status
    );
  }
  if (!response.ok) {
    const error = payload as { code?: unknown; message?: unknown; error?: unknown } | null;
    const message = [error?.message, error?.error].find((value) => typeof value === "string");
    throw new RoomRequestError(
      message ?? "Request failed. Try again.",
      response.status,
      typeof error?.code === "string" ? error.code : undefined
    );
  }
  return payload as T;
}
