import { afterEach, describe, expect, it, vi } from "vitest";
import { createRoomSocket, resumeRoom, RoomRequestError } from "./api";

const originalWebSocket = globalThis.WebSocket;
const originalWindow = globalThis.window;

class FakeWebSocket {
  constructor(readonly url: string) {}
}

describe("api client", () => {
  afterEach(() => {
    globalThis.WebSocket = originalWebSocket;
    globalThis.window = originalWindow;
    vi.unstubAllGlobals();
  });

  it("opens room sockets without putting tokens in the URL", () => {
    globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket;
    globalThis.window = {
      location: { origin: "https://impostor.localhost" }
    } as Window & typeof globalThis;

    const socket = createRoomSocket("ABC123") as unknown as FakeWebSocket;

    expect(socket.url).toBe("wss://impostor.localhost/api/rooms/ABC123/socket?v=2");
    expect(socket.url).not.toContain("token=");
  });
  it("resumes with the signed cookie and bypasses caches", async () => {
    const session = { room: { code: "ABC123" }, player: { playerId: "seat-1" } };
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(session)));
    vi.stubGlobal("fetch", fetch);
    expect(await resumeRoom("ABC123")).toEqual(session);
    expect(fetch).toHaveBeenCalledWith(
      "/api/rooms/ABC123/session",
      expect.objectContaining({ method: "GET", credentials: "include", cache: "no-store" })
    );
  });
  it.each([
    { payload: null, message: "Request failed. Try again." },
    { payload: { message: {}, error: "Gone", code: 123 }, message: "Gone" }
  ])("keeps a malformed 410 response terminal ($message)", async ({ payload, message }) => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify(payload), { status: 410 }));
    const failure = resumeRoom("ABC123");
    await expect(failure).rejects.toBeInstanceOf(RoomRequestError);
    await expect(failure).rejects.toMatchObject({ status: 410, message, code: undefined });
  });

  it("preserves status and terminal error code for session recovery", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(JSON.stringify({ code: "ROOM_EXPIRED", message: "Room expired." }), {
            status: 410
          })
        )
      )
    );
    await expect(resumeRoom("ABC123")).rejects.toMatchObject({
      status: 410,
      code: "ROOM_EXPIRED",
      message: "Room expired."
    });
    await expect(resumeRoom("ABC123")).rejects.toBeInstanceOf(RoomRequestError);
  });
});
