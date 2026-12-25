import type {
  PrivatePlayerSnapshot,
  PublicPlayerSnapshot,
  PublicRoomSnapshot
} from "@impostor/domain";
import {
  CircleHelp,
  Clock3,
  Eye,
  EyeOff,
  Flag,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  Users,
  ArrowRight,
  CheckCircle2
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AvatarMark } from "./avatar-mark";
import { CharacterStage } from "./character-stage";
import { getAvatarAssetPath } from "../lib/avatars";
import { Button, Dialog, Notice } from "./game-ui";
import type { RoomCommand } from "../lib/use-room-session";

function RoomSuspicions({ room }: { room: PublicRoomSnapshot }) {
  const round = room.currentRound;
  if (room.config.mode !== "suspicion" || !round) return null;
  const nickname = (id: string) =>
    room.players.find((player) => player.id === id)?.nickname ?? "Former player";
  return (
    <section className="room-suspicions" aria-label="Room suspicions">
      <h2>
        <Eye size={20} aria-hidden="true" />
        Room suspicions
      </h2>
      {!round.suspicions.length && <p>No suspicions locked yet.</p>}
      <ul aria-live="polite" aria-relevant="additions">
        {round.suspicions.map(({ suspectingPlayerId, targetPlayerId }) => (
          <li key={suspectingPlayerId}>
            <bdi>{nickname(suspectingPlayerId)}</bdi> suspects <bdi>{nickname(targetPlayerId)}</bdi>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RoundBoard({
  room,
  me,
  privateSnapshot,
  blocked,
  connected,
  clockOffset,
  send,
  onHelp
}: {
  room: PublicRoomSnapshot;
  me: PublicPlayerSnapshot;
  privateSnapshot: PrivatePlayerSnapshot;
  blocked: boolean;
  connected: boolean;
  clockOffset: number;
  send: (command: RoomCommand) => boolean;
  onHelp: () => void;
}) {
  const round = room.currentRound!;
  const myCharacter = useMemo(() => [me.avatar], [me.avatar]);
  const [now, setNow] = useState(Date.now);
  const [revealed, setRevealed] = useState(false);
  const [pageVisible, setPageVisible] = useState(document.visibilityState !== "hidden");
  const [action, setAction] = useState<"accuse" | "suspect">("accuse");
  const [target, setTarget] = useState<PublicPlayerSnapshot>();
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 250);
    const hide = () => {
      setPageVisible(document.visibilityState !== "hidden");
      setRevealed(false);
    };
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearInterval(tick);
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  const remaining = Math.max(0, Math.ceil((round.endsAt - now - clockOffset) / 1000));
  const privateReady = privateSnapshot.roundId === round.id && Boolean(privateSnapshot.role);
  const impostor = privateSnapshot.role === "impostor";
  const showSecret = revealed && pageVisible && connected && privateReady;
  const suspicion = round.suspicions.find((item) => item.suspectingPlayerId === me.id);
  const canAct = !blocked && remaining > 0 && privateReady && !round.resolution;
  const canChoose = canAct && (action === "accuse" || !suspicion);
  const speaker = room.players.find((player) => player.id === round.startingSpeakerId);
  return (
    <section className="round-board">
      <div className="round-heading">
        <div>
          <h1 tabIndex={-1}>
            Round {round.number} <span>/ {room.config.roundCount}</span>
          </h1>
          <p>{room.config.mode === "accusation" ? "Accusation" : "Suspicion"}</p>
        </div>
        <div
          className={`round-clock ${remaining <= 15 ? "is-urgent" : ""}`}
          role="timer"
          aria-label={`${remaining} seconds remaining`}
        >
          <Clock3 size={24} aria-hidden="true" />
          <strong>
            {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
          </strong>
          <span>remaining</span>
          <div className="clock-track" aria-hidden="true">
            <div
              style={{
                transform: `scaleX(${Math.min(1, remaining / room.config.roundDurationSeconds)})`
              }}
            />
          </div>
        </div>
      </div>
      <div className="round-main">
        <section
          className={`secret-panel ${showSecret && impostor ? "is-impostor" : ""}`}
          aria-label="Your private role"
        >
          <div className="secret-heading">
            <Shield size={22} aria-hidden="true" />
            <h2>Your private role</h2>
          </div>
          <CharacterStage className="secret-display" avatars={myCharacter} />
          {!privateReady ? (
            <p className="secret-hidden" role="status">
              Waiting for your role. Keep this screen to yourself.
            </p>
          ) : showSecret ? (
            <div className="secret-reveal" role="status">
              <span>{impostor ? "You are the impostor" : "Your secret word"}</span>
              <strong className="secret-word">
                {impostor ? "IMPOSTOR" : privateSnapshot.visibleWord}
              </strong>
              <p>
                {impostor
                  ? "You do not know the word. Listen, bluff, and blend in."
                  : "Give clues without saying the word. Find the player who does not know it."}
              </p>
            </div>
          ) : (
            <div className="secret-hidden">
              <p>Only reveal your role when nobody else can see your screen.</p>
            </div>
          )}
          <Button
            variant="secondary"
            disabled={!privateReady || !connected}
            aria-expanded={showSecret}
            onClick={() => setRevealed(!showSecret)}
          >
            {showSecret ? (
              <EyeOff size={19} aria-hidden="true" />
            ) : (
              <Eye size={19} aria-hidden="true" />
            )}
            {showSecret ? "Hide my role" : "Show my role"}
          </Button>
          <p className="speaker-note">
            <Users size={18} aria-hidden="true" />
            <span>
              <strong>{speaker?.nickname ?? "Your group"}</strong> starts the discussion.
            </span>
          </p>
        </section>
        <section className="round-actions" aria-label="Round actions">
          <div className="action-heading">
            <h2>{action === "accuse" ? "Make a final accusation" : "Lock in one suspicion"}</h2>
            <Button variant="quiet" aria-label="Round rules" onClick={onHelp}>
              <CircleHelp size={19} aria-hidden="true" />
            </Button>
          </div>
          {room.config.mode === "suspicion" && (
            <div className="action-switch" role="group" aria-label="Choose round action">
              <button
                type="button"
                aria-pressed={action === "accuse"}
                onClick={() => {
                  setAction("accuse");
                  setTarget(undefined);
                }}
              >
                <Flag size={20} aria-hidden="true" />
                Accuse
              </button>
              <button
                type="button"
                aria-pressed={action === "suspect"}
                onClick={() => {
                  setAction("suspect");
                  setTarget(undefined);
                }}
              >
                <Eye size={20} aria-hidden="true" />
                Suspect
              </button>
            </div>
          )}
          <p className="action-description">
            {remaining === 0
              ? "Time is up. Waiting for the round result."
              : action === "accuse"
                ? "Only non-impostors can accuse. Choose a player, then confirm to end the round."
                : suspicion
                  ? `Suspicion locked: ${room.players.find((player) => player.id === suspicion.targetPlayerId)?.nickname ?? "your chosen player"}. Non-impostors can still accuse.`
                  : "Everyone sees who you suspect once you lock it in. You score at the end of the round."}
          </p>
          <div
            className="target-list"
            role="group"
            aria-label={
              action === "accuse" ? "Choose player to accuse" : "Choose player to suspect"
            }
          >
            {room.players
              .filter((player) => player.id !== me.id)
              .map((player) => (
                <button
                  className="target-button"
                  type="button"
                  key={player.id}
                  disabled={!canChoose}
                  onClick={(event) => {
                    event.currentTarget.focus({ preventScroll: true });
                    setTarget(player);
                  }}
                >
                  <AvatarMark avatar={player.avatar} color={player.color} size="sm" />
                  <span>
                    {player.nickname}
                    {!player.connected ? <small>Disconnected</small> : null}
                  </span>
                  {action === "suspect" && suspicion?.targetPlayerId === player.id ? (
                    <CheckCircle2 size={20} aria-hidden="true" />
                  ) : (
                    <ArrowRight size={18} aria-hidden="true" />
                  )}
                </button>
              ))}
          </div>
          <RoomSuspicions room={room} />
        </section>
      </div>
      {target ? (
        <Dialog
          title={action === "accuse" ? `Accuse ${target.nickname}?` : `Suspect ${target.nickname}?`}
          onClose={() => setTarget(undefined)}
        >
          <div className="confirmation-player">
            <AvatarMark avatar={target.avatar} color={target.color} size="lg" />
            <strong>{target.nickname}</strong>
          </div>
          <p>
            {action === "accuse"
              ? "Only non-impostors can accuse. An accepted accusation ends the round immediately for everyone. A wrong accusation costs you 2 points."
              : "Everyone will see who you suspect. You get one guess and cannot change it. The round continues."}
          </p>
          <div className="dialog-actions">
            <Button variant="secondary" onClick={() => setTarget(undefined)}>
              Cancel
            </Button>
            <Button
              variant={action === "accuse" ? "danger" : "primary"}
              disabled={!canChoose}
              onClick={() => {
                if (
                  send(
                    action === "accuse"
                      ? {
                          type: "player.accuse.create",
                          payload: { roundId: round.id, accusedPlayerId: target.id }
                        }
                      : {
                          type: "player.suspect.create",
                          payload: { roundId: round.id, targetPlayerId: target.id }
                        }
                  )
                )
                  setTarget(undefined);
              }}
            >
              {action === "accuse" ? "Confirm accusation" : "Lock suspicion"}
            </Button>
          </div>
        </Dialog>
      ) : null}
    </section>
  );
}

export function ResultsPanel({
  room,
  me,
  players,
  blocked,
  send
}: {
  room: PublicRoomSnapshot;
  me: PublicPlayerSnapshot;
  players: PublicPlayerSnapshot[];
  blocked: boolean;
  send: (command: RoomCommand) => boolean;
}) {
  const resolution = room.currentRound?.resolution;
  const [resetOpen, setResetOpen] = useState(false);
  if (!resolution) return <Notice>Waiting for results…</Notice>;
  const impostor = room.players.find((player) => player.id === resolution.impostorId);
  const winners = players.filter((player) => player.score === players[0]?.score);
  return (
    <section className="results-panel">
      <div className={`result-banner ${resolution.outcome}`}>
        <div>
          <h1 tabIndex={-1}>{room.phase === "finished" ? "Game complete" : "Round complete"}</h1>
          <h2>
            {resolution.outcome === "impostor-caught"
              ? "The impostor was caught."
              : "The impostor got away."}
          </h2>
          <p>
            The word was <strong>{resolution.secretWord}</strong>.{" "}
            {impostor?.nickname ?? "The impostor"} was bluffing.
          </p>
        </div>
        {impostor ? (
          <CharacterStage className="result-display" avatars={[impostor.avatar]} reveal />
        ) : null}
      </div>
      {room.phase === "finished" ? (
        <div className="winner-strip">
          <Trophy size={28} aria-hidden="true" />
          <div>
            <span>{winners.length > 1 ? "Joint leaders" : "Session leader"}</span>
            <strong>{winners.map((player) => player.nickname).join(" & ")}</strong>
          </div>
          {winners.length === 1 && winners[0] && (
            <img className="winner-portrait" alt="" src={getAvatarAssetPath(winners[0].avatar)} />
          )}
        </div>
      ) : null}
      <div className="results-grid">
        <section>
          <h2>Round points</h2>
          <ul className="score-deltas">
            {resolution.scoreDeltas.map((delta) => (
              <li key={delta.playerId}>
                <div>
                  <strong>
                    {room.players.find((player) => player.id === delta.playerId)?.nickname ??
                      "Player"}
                  </strong>
                  <span>{delta.reasons.join(" · ")}</span>
                </div>
                <strong
                  className={
                    delta.points > 0 ? "points-positive" : delta.points < 0 ? "points-negative" : ""
                  }
                >
                  {delta.points > 0 ? "+" : ""}
                  {delta.points}
                </strong>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>Room leaderboard</h2>
          <ol className="result-leaderboard">
            {players.map((player) => (
              <li key={player.id}>
                <span>{players.findIndex((other) => other.score === player.score) + 1}</span>
                <AvatarMark avatar={player.avatar} color={player.color} size="sm" />
                <strong>{player.nickname}</strong>
                <b>
                  {player.score}
                  <small>{Math.abs(player.score) === 1 ? "pt" : "pts"}</small>
                </b>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <RoomSuspicions room={room} />
      <div className="result-actions">
        {me.isHost ? (
          <>
            {room.phase === "results" ? (
              <Button disabled={blocked} onClick={() => send({ type: "host.game.start" })}>
                <Play size={19} aria-hidden="true" />
                Next round
              </Button>
            ) : null}
            <Button
              variant={room.phase === "finished" ? "primary" : "secondary"}
              disabled={blocked}
              onClick={() => setResetOpen(true)}
            >
              <RotateCcw size={19} aria-hidden="true" />
              Set up another game
            </Button>
          </>
        ) : (
          <p role="status">
            Waiting for the host to{" "}
            {room.phase === "finished" ? "set up another game" : "start the next round"}.
          </p>
        )}
      </div>
      {resetOpen ? (
        <Dialog title="Set up another game?" onClose={() => setResetOpen(false)}>
          <p>
            {room.phase === "results" ? "This skips the remaining rounds. " : ""}Everyone returns to
            the lobby and readies up again. Room scores are kept.
          </p>
          <div className="dialog-actions">
            <Button variant="secondary" onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={blocked}
              onClick={() => {
                if (send({ type: "host.game.reset" })) setResetOpen(false);
              }}
            >
              Return to lobby
            </Button>
          </div>
        </Dialog>
      ) : null}
    </section>
  );
}
