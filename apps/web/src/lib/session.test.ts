import { afterEach, describe, expect, it, vi } from "vitest";
import { readStoredRoomSession } from "./session";
afterEach(() => vi.unstubAllGlobals());

describe("stored room session validation", () => {
  function storage(value: unknown) {
    const removeItem = vi.fn();
    vi.stubGlobal("sessionStorage", { getItem: () => JSON.stringify(value), removeItem });
    return removeItem;
  }
  it("restores a valid bounded room and player identity", () => {
    storage({ code: "ABC123", playerId: "player_012345abcdef" });
    expect(readStoredRoomSession()).toEqual({ code: "ABC123", playerId: "player_012345abcdef" });
  });
  it.each([
    { code: "../room", playerId: "player_ok" },
    { code: "ABC123", playerId: "" },
    { code: "ABC123", playerId: "unknown" },
    { code: "ABC123", playerId: `player_${"a".repeat(81)}` }
  ])("discards corrupt storage instead of starting a permanent recovery loop: %j", (invalid) => {
    const remove = storage(invalid);
    expect(readStoredRoomSession()).toBeUndefined();
    expect(remove).toHaveBeenCalledWith("impostor.room-session");
  });
});
