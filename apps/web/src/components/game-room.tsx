import {
  PLAYER_LIMITS,
  WORD_CATEGORIES,
  type PrivatePlayerSnapshot,
  type PublicPlayerSnapshot,
  type PublicRoomSnapshot,
  type RoomConfig
} from "@impostor/domain";
import {
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Crosshair,
  Crown,
  Eye,
  LoaderCircle,
  LogOut,
  Play,
  Settings2,
  Share2,
  Square,
  Users,
  Wifi,
  WifiOff,
  X
} from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { AvatarMark } from "./avatar-mark";
import { BrandWordmark } from "./brand-wordmark";
import { CharacterStage } from "./character-stage";
import { Button, Dialog, Notice } from "./game-ui";
import { ConfigFields } from "./game-setup";
import { RoundBoard, ResultsPanel } from "./game-round";
import { ShareDialog } from "./game-share";
import { isValidRoomConfigDraft } from "../lib/room-config";
import type { ConnectionState, RoomCommand } from "../lib/use-room-session";

export function RoomView({
  room,
  privateSnapshot,
  status,
  pending,
  error,
  notice,
  clockOffset,
  connectionEpoch,
  send,
  retry,
  onHelp
}: {
  room: PublicRoomSnapshot;
  privateSnapshot: PrivatePlayerSnapshot;
  status: ConnectionState;
  pending: string | undefined;
  error: string | undefined;
  notice: string | undefined;
  clockOffset: number;
  connectionEpoch: number;
  send: (command: RoomCommand) => boolean;
  retry: () => void;
  onHelp: () => void;
}) {
  const me = room.players.find((player) => player.id === privateSnapshot.playerId);
  const content = useRef<HTMLDivElement>(null);
  const phaseKey = `${room.code}:${room.phase}:${room.currentRound?.id ?? ""}`;
  useLayoutEffect(() => {
    const heading = content.current?.querySelector<HTMLHeadingElement>("h1");
    if (!heading) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [phaseKey]);
  const phaseAnnouncement =
    room.phase === "round"
      ? `Round ${room.currentRound?.number} of ${room.config.roundCount} started. Your role is hidden.`
      : room.phase === "results" || room.phase === "finished"
        ? `${room.phase === "finished" ? "Game complete" : "Round complete"}. ${room.currentRound?.resolution?.summary ?? "Results are ready."}`
        : "Lobby. Ready up when your group is here.";
  const [shareOpen, setShareOpen] = useState(false);
  const [confirm, setConfirm] = useState<"leave" | "end" | PublicPlayerSnapshot>();
  const connected = status === "open";
  const blocked = !connected || Boolean(pending);
  const leaderboard = useMemo(
    () =>
      [...room.players].sort((a, b) => b.score - a.score || a.nickname.localeCompare(b.nickname)),
    [room.players]
  );
  if (!me)
    return (
      <div className="game-content">
        <Notice>Your player is no longer in this room. Checking the latest session…</Notice>
        <Button onClick={retry}>Check session</Button>
      </div>
    );
  const isResults = room.phase === "results" || room.phase === "finished";
  const confirmTitle =
    confirm === "leave"
      ? "Leave this room?"
      : confirm === "end"
        ? "End room for everyone?"
        : confirm
          ? `Remove ${confirm.nickname}?`
          : "";
  return (
    <>
      <header className="game-header">
        <a href="/" aria-label="Impostor home" className="game-brand">
          <BrandWordmark priority />
        </a>
        <span className="header-room">
          <span>Room</span>
          <strong>{room.code}</strong>
        </span>
        <nav className="header-actions" aria-label="Game controls">
          <ConnectionBadge status={status} />
          <Button variant="quiet" aria-label="Share room" onClick={() => setShareOpen(true)}>
            <Share2 size={20} aria-hidden="true" />
            <span className="wide-label">Share</span>
          </Button>
          <Button variant="quiet" aria-label="How to play" onClick={onHelp}>
            <CircleHelp size={20} aria-hidden="true" />
            <span className="wide-label">How to play</span>
          </Button>
          <Button variant="quiet" aria-label="Leave room" onClick={() => setConfirm("leave")}>
            <LogOut size={20} aria-hidden="true" />
            <span className="wide-label">Leave</span>
          </Button>
        </nav>
      </header>
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {phaseAnnouncement}
      </p>
      <div className="game-shell">
        <div ref={content} className="game-content" id="game-content" tabIndex={-1}>
          {!connected ? (
            <Notice>
              <strong>
                {status === "offline" ? "You are offline." : "Reconnecting to your room."}
              </strong>
              <p>Your seat is saved. Actions will return when the connection is ready.</p>
              <Button variant="secondary" onClick={retry}>
                Try reconnecting
              </Button>
            </Notice>
          ) : null}
          {pending ? (
            <p className="pending-status" role="status">
              <LoaderCircle size={16} className="spinner" aria-hidden="true" />
              Waiting for the room to confirm…
            </p>
          ) : null}
          {error ? <Notice error>{error}</Notice> : null}
          {notice ? <Notice>{notice}</Notice> : null}
          {room.hostTransferAt ? (
            <Notice>
              The host is disconnected. A connected player becomes host after the reconnection grace
              period.
            </Notice>
          ) : null}
          {room.phase === "lobby" ? (
            <LobbyPanel
              key={JSON.stringify(room.config)}
              room={room}
              me={me}
              blocked={blocked}
              send={send}
              onShare={() => setShareOpen(true)}
              onRemove={setConfirm}
            />
          ) : isResults ? (
            <ResultsPanel room={room} me={me} players={leaderboard} blocked={blocked} send={send} />
          ) : room.currentRound ? (
            <RoundBoard
              key={`${room.currentRound.id}:${connectionEpoch}`}
              room={room}
              me={me}
              privateSnapshot={privateSnapshot}
              blocked={blocked}
              connected={connected}
              clockOffset={clockOffset}
              send={send}
              onHelp={onHelp}
            />
          ) : (
            <Notice>Waiting for the room…</Notice>
          )}
          {room.phase !== "lobby" ? (
            <details className="room-players">
              <summary>
                <Users size={18} aria-hidden="true" />
                Players and scores <ChevronDown size={18} aria-hidden="true" />
              </summary>
              <PlayerList
                players={leaderboard}
                me={me}
                blocked={blocked}
                onRemove={setConfirm}
                showScores
              />
            </details>
          ) : null}
          <footer className="room-footer">
            <span>
              <AvatarMark avatar={me.avatar} color={me.color} size="xs" />
              Playing as <strong>{me.nickname}</strong>
              {me.isHost ? " · Host" : ""}
            </span>
            {me.isHost ? (
              <Button variant="quiet" disabled={blocked} onClick={() => setConfirm("end")}>
                <Square size={16} aria-hidden="true" />
                End room
              </Button>
            ) : (
              <span>
                Host: {room.players.find((player) => player.isHost)?.nickname ?? "Choosing a host…"}
              </span>
            )}
          </footer>
        </div>
      </div>
      {shareOpen ? <ShareDialog code={room.code} onClose={() => setShareOpen(false)} /> : null}
      {confirm ? (
        <Dialog title={confirmTitle} onClose={() => setConfirm(undefined)}>
          <p>
            {confirm === "end"
              ? "Everyone will leave this room. The room and its scores will close."
              : confirm === "leave"
                ? `You will give up your seat.${me.isHost ? " A connected player takes over as host. If nobody else is connected, the room ends." : ""}${room.phase === "round" ? " The current round will be cancelled without points." : ""}`
                : `${confirm.nickname} will lose their seat.${room.phase === "round" ? " The current round will be cancelled without points; completed scores are kept." : ""}`}
          </p>
          <div className="dialog-actions">
            <Button variant="secondary" onClick={() => setConfirm(undefined)}>
              Keep playing
            </Button>
            <Button
              variant="danger"
              disabled={blocked}
              onClick={() => {
                const command: RoomCommand =
                  confirm === "end"
                    ? { type: "host.room.cancel" }
                    : confirm === "leave"
                      ? { type: "player.room.leave" }
                      : { type: "host.player.kick", payload: { targetPlayerId: confirm.id } };
                if (send(command)) setConfirm(undefined);
              }}
            >
              {confirm === "end"
                ? "End room"
                : confirm === "leave"
                  ? "Leave room"
                  : "Remove player"}
            </Button>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}

function ConnectionBadge({ status }: { status: ConnectionState }) {
  const live = status === "open";
  return (
    <span className={`connection-badge ${live ? "is-live" : ""}`} role="status">
      {live ? <Wifi size={16} aria-hidden="true" /> : <WifiOff size={16} aria-hidden="true" />}
      <span>{live ? "Live" : status === "offline" ? "Offline" : "Connecting"}</span>
    </span>
  );
}

function LobbyPanel({
  room,
  me,
  blocked,
  send,
  onShare,
  onRemove
}: {
  room: PublicRoomSnapshot;
  me: PublicPlayerSnapshot;
  blocked: boolean;
  send: (command: RoomCommand) => boolean;
  onShare: () => void;
  onRemove: (player: PublicPlayerSnapshot) => void;
}) {
  const allReady =
    room.players.length >= PLAYER_LIMITS.min &&
    room.players.every((player) => player.connected && player.ready);
  const ready = room.players.filter((player) => player.ready && player.connected).length;
  const missing = Math.max(0, PLAYER_LIMITS.min - room.players.length);
  return (
    <section className="lobby-panel">
      <div className="page-heading">
        <div>
          <h1 tabIndex={-1}>Gather the suspects.</h1>
          <p>
            {room.players.length} of {room.config.maxPlayers} players joined · {ready} ready
          </p>
        </div>
        <div className="lobby-code">
          <div>
            <span>Room code</span>
            <strong className="room-code">{room.code}</strong>
          </div>
          <Button variant="secondary" onClick={onShare}>
            <Share2 size={19} aria-hidden="true" />
            Invite friends
          </Button>
        </div>
      </div>
      <div className="lobby-grid">
        <div className="lobby-crew">
          <CharacterStage
            className="lobby-display"
            avatars={room.players.map((player) => player.avatar)}
          />
        </div>
        <aside className="lobby-controls">
          <h2>
            {room.config.mode === "accusation" ? (
              <Crosshair size={24} aria-hidden="true" />
            ) : (
              <Eye size={24} aria-hidden="true" />
            )}
            {room.config.mode === "accusation" ? "Accusation" : "Suspicion"}
          </h2>
          <ConfigSummary config={room.config} />
          {me.isHost ? (
            <LobbySettings room={room} blocked={blocked} send={send} />
          ) : (
            <p className="supporting-copy">
              The host chooses the game settings. Ready up when everyone is here.
            </p>
          )}
          <Button
            variant={me.ready ? "secondary" : "primary"}
            disabled={blocked}
            onClick={() => send({ type: "player.ready.set", payload: { ready: !me.ready } })}
          >
            <CheckCircle2 size={20} aria-hidden="true" />
            {me.ready ? "Not ready" : "Ready up"}
          </Button>
          {me.isHost ? (
            <>
              <Button
                className="start-game"
                disabled={blocked || !allReady}
                onClick={() => send({ type: "host.game.start" })}
              >
                <Play size={20} aria-hidden="true" />
                Start game
              </Button>
              <p className="start-hint" role="status">
                {missing
                  ? `Invite ${missing} more player${missing === 1 ? "" : "s"} to start.`
                  : room.players.some((player) => !player.connected)
                    ? "Waiting for disconnected players to return. You can remove them from the player list."
                    : !allReady
                      ? "Everyone, including the host, must ready up."
                      : "Everyone is ready. Start the reveal."}
              </p>
            </>
          ) : (
            <p className="start-hint" role="status">
              {me.ready
                ? "You are ready. Waiting for the host to start."
                : "Ready up to let the host start."}
            </p>
          )}
        </aside>
        <div className="lobby-roster">
          <PlayerList players={room.players} me={me} blocked={blocked} onRemove={onRemove} />
        </div>
      </div>
    </section>
  );
}

function LobbySettings({
  room,
  blocked,
  send
}: {
  room: PublicRoomSnapshot;
  blocked: boolean;
  send: (command: RoomCommand) => boolean;
}) {
  const [config, setConfig] = useState(room.config);
  return (
    <details className="lobby-settings">
      <summary>
        <Settings2 size={18} aria-hidden="true" />
        Game settings
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          send({ type: "host.room.config.update", payload: { config } });
        }}
      >
        <fieldset disabled={blocked} className="form-body">
          <ConfigFields config={config} currentPlayers={room.players.length} onChange={setConfig} />
        </fieldset>
        <p className="supporting-copy">Changing settings asks everyone to ready up again.</p>
        <Button
          variant="secondary"
          type="submit"
          disabled={
            blocked ||
            JSON.stringify(config) === JSON.stringify(room.config) ||
            !isValidRoomConfigDraft(config, room.players.length)
          }
        >
          Save settings
        </Button>
      </form>
    </details>
  );
}

function ConfigSummary({ config }: { config: RoomConfig }) {
  return (
    <p className="config-summary">
      <span>{WORD_CATEGORIES.find((category) => category.id === config.categoryId)?.label}</span>
      <span>
        {config.roundCount} {config.roundCount === 1 ? "round" : "rounds"}
      </span>
      <span>{config.roundDurationSeconds}s each</span>
    </p>
  );
}

function PlayerList({
  players,
  me,
  blocked,
  onRemove,
  showScores = false
}: {
  players: PublicPlayerSnapshot[];
  me: PublicPlayerSnapshot;
  blocked: boolean;
  onRemove: (player: PublicPlayerSnapshot) => void;
  showScores?: boolean;
}) {
  return (
    <ul className="player-list">
      {players.map((player) => (
        <li key={player.id} className={player.connected ? "" : "is-offline"}>
          {showScores ? (
            <span className="player-rank">
              {players.findIndex((other) => other.score === player.score) + 1}
            </span>
          ) : null}
          <AvatarMark avatar={player.avatar} color={player.color} />
          <div className="player-info">
            <strong>
              {player.nickname}
              {player.id === me.id ? <small> You</small> : null}
            </strong>
            <span>
              {player.isHost ? "Host · " : ""}
              {!player.connected
                ? "Disconnected"
                : showScores
                  ? "Connected"
                  : player.ready
                    ? "Ready"
                    : "Not ready"}
            </span>
          </div>
          {player.isHost ? <Crown size={18} className="host-icon" aria-label="Host" /> : null}
          {showScores ? (
            <strong className="player-score">
              {player.score}
              <small>pts</small>
            </strong>
          ) : player.ready && player.connected ? (
            <CheckCircle2 size={20} className="ready-icon" aria-label="Ready" />
          ) : null}
          {me.isHost && player.id !== me.id ? (
            <Button
              variant="quiet"
              aria-label={`Remove ${player.nickname}`}
              disabled={blocked}
              onClick={() => onRemove(player)}
            >
              <X size={18} aria-hidden="true" />
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
