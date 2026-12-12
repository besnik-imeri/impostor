import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ClientCommand,
  PrivatePlayerSnapshot,
  PublicRoomSnapshot,
  ServerEvent
} from "@impostor/domain";
import { createRoomSocket, resumeRoom, RoomRequestError, type RoomSessionResponse } from "./api";
import {
  clearStoredRoomSession,
  readStoredRoomSession,
  storeRoomSession,
  type StoredRoomSession
} from "./session";

type WithoutRequestId<T> = T extends unknown ? Omit<T, "requestId"> : never;
export type RoomCommand = WithoutRequestId<Exclude<ClientCommand, { type: "client.heartbeat" }>>;
export type ConnectionState = "idle" | "connecting" | "reconnecting" | "offline" | "open";
export interface TerminalSession {
  reason: string;
  message: string;
}

export function useRoomSession(inviteCode = "") {
  const [seat, setSeat] = useState<StoredRoomSession | undefined>(readStoredRoomSession);
  const canProbeCookie = useRef(!seat && /^[A-Z0-9]{6}$/u.test(inviteCode));
  const [probingInvite, setProbingInvite] = useState(!seat && /^[A-Z0-9]{6}$/u.test(inviteCode));
  const cookieProbe = useRef<Promise<RoomSessionResponse> | undefined>(undefined);
  const cookieProbeComplete = useRef(false);
  const [room, setRoom] = useState<PublicRoomSnapshot>();
  const [privateSnapshot, setPrivateSnapshot] = useState<PrivatePlayerSnapshot>();
  const [status, setStatus] = useState<ConnectionState>(seat ? "connecting" : "idle");
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [terminal, setTerminal] = useState<TerminalSession>();
  const [pending, setPending] = useState<string>();
  const [clockOffset, setClockOffset] = useState(0);
  const [connectionEpoch, setConnectionEpoch] = useState(0);
  const [retryVersion, setRetryVersion] = useState(0);
  const socketRef = useRef<WebSocket | undefined>(undefined);
  const pendingRef = useRef<string | undefined>(undefined);
  const commandTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const retry = useCallback(() => {
    cookieProbe.current = undefined;
    setStatus("reconnecting");
    setRetryVersion((value) => value + 1);
  }, []);

  const clearPending = useCallback(() => {
    clearTimeout(commandTimer.current);
    pendingRef.current = undefined;
    setPending(undefined);
  }, []);

  const end = useCallback(
    (result: TerminalSession) => {
      clearStoredRoomSession();
      setSeat(undefined);
      setRoom(undefined);
      setPrivateSnapshot(undefined);
      setTerminal(result);
      setStatus("idle");
      clearPending();
      socketRef.current?.close();
    },
    [clearPending]
  );

  useEffect(() => {
    if (!seat) return;
    let stopped = false;
    let connecting = false;
    let attempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    let handshakeTimer: ReturnType<typeof setTimeout> | undefined;
    let lastInboundAt = Date.now();
    let currentSocket: WebSocket | undefined;

    const reconnect = () => {
      if (stopped) return;
      clearInterval(heartbeat);
      clearTimeout(handshakeTimer);
      if (pendingRef.current) {
        setNotice("Connection interrupted. Checking the room before another action.");
        clearPending();
      }
      setStatus(navigator.onLine ? "reconnecting" : "offline");
      clearTimeout(retryTimer);
      retryTimer = setTimeout(
        () => {
          void connect();
        },
        Math.min(1000 * 2 ** attempt++, 10_000)
      );
    };

    const connect = async () => {
      if (stopped || connecting) return;
      clearTimeout(retryTimer);
      if (!navigator.onLine) {
        setStatus("offline");
        return;
      }
      connecting = true;
      setStatus(attempt ? "reconnecting" : "connecting");
      try {
        const resumed = await resumeRoom(seat.code);
        if (stopped) return;
        if (resumed.player.playerId !== seat.playerId) {
          end({
            reason: "replaced",
            message:
              "This room seat is now controlled by another session. Join again to take a new seat."
          });
          return;
        }
        setRoom(resumed.room);
        setPrivateSnapshot(resumed.player);
        const socket = createRoomSocket(seat.code);
        currentSocket = socket;
        socketRef.current = socket;
        const active = () => !stopped && currentSocket === socket;
        handshakeTimer = setTimeout(() => {
          if (active() && socket.readyState !== WebSocket.OPEN) socket.close();
        }, 10_000);
        socket.addEventListener("open", () => {
          if (!active()) return;
          clearTimeout(handshakeTimer);
          lastInboundAt = Date.now();
          attempt = 0;
          setStatus("open");
          setConnectionEpoch((value) => value + 1);
          setError(undefined);
          socket.send(JSON.stringify({ type: "client.heartbeat" }));
          heartbeat = setInterval(() => {
            if (Date.now() - lastInboundAt > 35_000) {
              socket.close();
              return;
            }
            if (socket.readyState === WebSocket.OPEN)
              socket.send(JSON.stringify({ type: "client.heartbeat" }));
          }, 10_000);
        });
        socket.addEventListener("message", (event) => {
          if (!active()) return;
          lastInboundAt = Date.now();
          let message: ServerEvent;
          try {
            message = JSON.parse(event.data as string) as ServerEvent;
          } catch {
            return;
          }
          if (message.type === "heartbeat.ack")
            setClockOffset(message.payload.serverTime - Date.now());
          if (message.type === "room.snapshot" || message.type === "game.finished")
            setRoom(message.payload);
          if (message.type === "private.snapshot") setPrivateSnapshot(message.payload);
          if (message.type === "command.accepted" && message.requestId === pendingRef.current)
            clearPending();
          if (message.type === "command.rejected") {
            if (!message.requestId || message.requestId === pendingRef.current) clearPending();
            setError(
              message.payload.code === "IMPOSTOR_CANNOT_ACCUSE"
                ? "That accusation was not accepted. Check your private role before accusing; the round continues."
                : message.payload.message
            );
          }
          if (message.type === "room.notice") setNotice(message.payload.message);
          if (message.type === "session.ended") {
            stopped = true;
            end(message.payload);
          }
        });
        socket.addEventListener("close", () => {
          if (active()) reconnect();
        });
        socket.addEventListener("error", () => {
          if (active()) socket.close();
        });
      } catch (cause) {
        if (stopped) return;
        if (cause instanceof RoomRequestError && [401, 403, 404, 410, 426].includes(cause.status)) {
          stopped = true;
          end({
            reason:
              cause.status === 426
                ? "upgrade-required"
                : cause.code === "SESSION_REMOVED"
                  ? "removed"
                  : cause.code === "ROOM_ENDED"
                    ? "ended"
                    : "expired",
            message: cause.message
          });
        } else reconnect();
      } finally {
        connecting = false;
      }
    };
    const immediateReconnect = () => {
      if (document.visibilityState === "hidden" || stopped || connecting) return;
      if (currentSocket?.readyState === WebSocket.OPEN && Date.now() - lastInboundAt <= 30_000) {
        currentSocket.send(JSON.stringify({ type: "client.heartbeat" }));
        return;
      }
      clearTimeout(retryTimer);
      clearInterval(heartbeat);
      clearTimeout(handshakeTimer);
      const oldSocket = currentSocket;
      currentSocket = undefined;
      oldSocket?.close();
      if (pendingRef.current) {
        setNotice("Checking whether your last action reached the room.");
        clearPending();
      }
      void connect();
    };
    const offline = () => {
      setStatus("offline");
      clearInterval(heartbeat);
      clearTimeout(handshakeTimer);
      currentSocket?.close();
    };
    void connect();
    window.addEventListener("online", immediateReconnect);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", immediateReconnect);
    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      clearInterval(heartbeat);
      clearTimeout(handshakeTimer);
      currentSocket?.close();
      window.removeEventListener("online", immediateReconnect);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", immediateReconnect);
    };
  }, [seat, retryVersion, clearPending, end]);

  const accept = useCallback((session: RoomSessionResponse) => {
    setProbingInvite(false);
    storeRoomSession(session);
    setRoom(session.room);
    setPrivateSnapshot(session.player);
    setSeat({ code: session.room.code, playerId: session.player.playerId });
    setStatus("connecting");
    setError(undefined);
    setNotice(undefined);
    setTerminal(undefined);
    window.history.replaceState(null, "", `/play?room=${session.room.code}`);
  }, []);

  useEffect(() => {
    if (!canProbeCookie.current || seat || cookieProbeComplete.current) return;
    let active = true;
    cookieProbe.current ??= resumeRoom(inviteCode);
    void cookieProbe.current
      .then((session) => {
        if (!active) return;
        cookieProbeComplete.current = true;
        accept(session);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof RoomRequestError && [401, 403, 404, 410].includes(cause.status)) {
          cookieProbeComplete.current = true;
          setProbingInvite(false);
          setStatus("idle");
        } else if (cause instanceof RoomRequestError && cause.status === 426) {
          cookieProbeComplete.current = true;
          setProbingInvite(false);
          end({ reason: "upgrade-required", message: cause.message });
        } else {
          setStatus(navigator.onLine ? "reconnecting" : "offline");
          setError("Your previous room seat could not be checked. Reconnect before joining.");
        }
      });
    return () => {
      active = false;
    };
  }, [inviteCode, seat, retryVersion, accept, end]);

  const send = useCallback(
    (command: RoomCommand): boolean => {
      const socket = socketRef.current;
      if (!socket || socket.readyState !== WebSocket.OPEN || pendingRef.current) return false;
      const requestId = crypto.randomUUID();
      pendingRef.current = requestId;
      setPending(command.type);
      setError(undefined);
      setNotice(undefined);
      try {
        socket.send(JSON.stringify({ ...command, requestId }));
      } catch {
        clearPending();
        retry();
        return false;
      }
      commandTimer.current = setTimeout(() => {
        clearPending();
        setNotice(
          "The room has not confirmed your action. Reconnecting to check its state; the action will not be sent again."
        );
        retry();
      }, 10_000);
      return true;
    },
    [clearPending, retry]
  );

  const dismissTerminal = useCallback(() => {
    setTerminal(undefined);
    setError(undefined);
    setNotice(undefined);
    window.history.replaceState(null, "", "/play");
  }, []);

  useEffect(() => () => clearTimeout(commandTimer.current), []);
  return {
    seat,
    probingInvite,
    room,
    privateSnapshot,
    status,
    error,
    notice,
    terminal,
    pending,
    clockOffset,
    connectionEpoch,
    accept,
    send,
    retry,
    dismissTerminal
  };
}
