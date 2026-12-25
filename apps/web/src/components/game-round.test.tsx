import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import {
  buildPrivateSnapshot,
  buildPublicSnapshot,
  createPlayer,
  createRoomState,
  createSeededRng,
  createSuspicion,
  joinRoom,
  resolveTimerExpiry,
  setPlayerReady,
  startNextRound
} from "@impostor/domain";
import { RoundBoard } from "./game-round";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("shows only confirmed suspicions to every seat, scoped to the current round", () => {
  vi.stubGlobal("document", { visibilityState: "visible" });
  const now = Date.now();
  function player(id: string) {
    return createPlayer({
      id,
      nickname: id,
      isHost: id === "Alex",
      avatar: "pixel-panda",
      color: "#276ef1",
      now
    });
  }
  let state = createRoomState("ABC123", player("Alex"), { mode: "suspicion" }, now);
  for (const id of ["Blair", "Casey"]) state = joinRoom(state, player(id), now);
  for (const seat of state.players) state = setPlayerReady(state, seat.id, true, now);
  const rng = createSeededRng(7);
  state = startNextRound(state, "Alex", now, rng);

  function renderForEachSeat() {
    const room = buildPublicSnapshot(state);
    return room.players.map((me) =>
      renderToStaticMarkup(
        <RoundBoard
          room={room}
          me={me}
          privateSnapshot={buildPrivateSnapshot(state, me.id)}
          blocked={false}
          connected
          clockOffset={0}
          send={() => true}
          onHelp={() => {}}
        />
      ).replace(/<[^>]+>/gu, "")
    );
  }

  for (const text of renderForEachSeat()) expect(text).not.toContain("Blair suspects Casey");
  state = createSuspicion(state, "Blair", "Casey", now + 1);
  state = createSuspicion(state, "Alex", "Blair", now + 2);
  for (const text of renderForEachSeat()) {
    expect(text).toContain("Blair suspects Casey");
    expect(text).toContain("Alex suspects Blair");
    expect(text).not.toContain(state.rounds[0]!.secretWord);
    expect(text).not.toContain("You are the impostor");
  }
  const end = state.rounds[0]!.endsAt;
  state = startNextRound(resolveTimerExpiry(state, end), "Alex", end + 1, rng);
  for (const text of renderForEachSeat()) expect(text).not.toContain("Blair suspects Casey");
});
