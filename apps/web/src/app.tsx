import { useId, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CircleHelp,
  Gamepad2,
  LoaderCircle,
  Users
} from "lucide-react";
import {
  AVATARS,
  PLAYER_COLORS,
  DEFAULT_ROOM_CONFIG,
  resolveArcadeAvatar,
  type GameMode,
  type RoomConfig
} from "@impostor/domain";
import { BrandWordmark } from "./components/brand-wordmark";
import { LandingExperience } from "./components/landing-experience";
import { Button, Dialog, Notice } from "./components/game-ui";
import { CharacterPicker, ConfigFields, NicknameField } from "./components/game-setup";
import { RoomView } from "./components/game-room";
import { HelpDialog, PrivacyDialog } from "./components/game-help";
import { createRoom, joinRoom, type JoinRoomInput } from "./lib/api";
import { useRoomSession } from "./lib/use-room-session";
import { isValidRoomConfigDraft } from "./lib/room-config";

const initialProfile: JoinRoomInput = {
  nickname: "",
  avatar: AVATARS[0]!,
  color: PLAYER_COLORS[0]!
};

function readRoute() {
  const url = new URL(window.location.href);
  const selectedAvatar = url.searchParams.get("avatar");
  const code = (url.searchParams.get("room") ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
  if (code && url.pathname !== "/play") window.history.replaceState(null, "", `/play?room=${code}`);
  return {
    play: url.pathname === "/play" || Boolean(code),
    privacy: url.pathname === "/privacy",
    avatar: resolveArcadeAvatar(selectedAvatar) ?? initialProfile.avatar,
    code,
    join: Boolean(code) || url.searchParams.get("join") === "1",
    mode:
      url.searchParams.get("mode") === "suspicion"
        ? ("suspicion" as const)
        : ("accusation" as const)
  };
}

export function App() {
  const [route] = useState(readRoute);
  if (route.privacy)
    return (
      <main className="game-app">
        <SetupHeader onHelp={() => window.location.assign("/play")} />
        <div className="privacy-page">
          <PrivacyDialog standalone />
        </div>
      </main>
    );
  return route.play ? (
    <PlayApp
      initialCode={route.code}
      initialJoin={route.join}
      initialMode={route.mode}
      initialAvatar={route.avatar}
    />
  ) : (
    <LandingExperience />
  );
}

function SetupHeader({ onHelp, children }: { onHelp: () => void; children?: ReactNode }) {
  return (
    <header className="game-header">
      <a href="/" aria-label="Impostor home" className="game-brand">
        <BrandWordmark priority />
      </a>
      {children}
      <nav className="setup-links" aria-label="Game navigation">
        <a className="home-link" href="/">
          <ArrowLeft size={18} aria-hidden="true" />
          Home
        </a>
        <Button variant="quiet" aria-label="How to play" onClick={onHelp}>
          <CircleHelp size={20} aria-hidden="true" />
          <span className="wide-label">How to play</span>
        </Button>
      </nav>
    </header>
  );
}

function PlayApp({
  initialCode,
  initialJoin,
  initialMode,
  initialAvatar
}: {
  initialCode: string;
  initialJoin: boolean;
  initialMode: GameMode;
  initialAvatar: JoinRoomInput["avatar"];
}) {
  const session = useRoomSession(initialCode);
  const roomCodeLabel = useId();
  const roomCodeHelp = useId();
  const setupHelp = useId();
  const [originalSeatCode] = useState(session.seat?.code);
  const [panel, setPanel] = useState<"host" | "join">(initialJoin ? "join" : "host");
  const [profile, setProfile] = useState<JoinRoomInput>({
    ...initialProfile,
    avatar: initialAvatar
  });
  const [config, setConfig] = useState<RoomConfig>({ ...DEFAULT_ROOM_CONFIG, mode: initialMode });
  const [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [requestError, setRequestError] = useState<string>();
  const [helpOpen, setHelpOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [ignoreInvite, setIgnoreInvite] = useState(false);
  const leavingForInvite = session.pending === "player.room.leave";
  const conflictingInvite = Boolean(
    initialCode &&
    originalSeatCode &&
    session.seat?.code === originalSeatCode &&
    initialCode !== originalSeatCode &&
    !ignoreInvite
  );
  const restoring = Boolean((session.seat || session.probingInvite) && !session.room);
  const active = session.room && session.privateSnapshot;
  const validNickname = profile.nickname.trim().length >= 2 && profile.nickname.trim().length <= 24;
  const setupReason = !validNickname
    ? "Enter a nickname of 2–24 characters to continue."
    : panel === "join" && code.length !== 6
      ? "Enter the six-character room code to join."
      : panel === "host" && !isValidRoomConfigDraft(config, 0)
        ? "Check your game settings before creating the room."
        : "";
  const createOrJoin = async () => {
    setBusy(true);
    setRequestError(undefined);
    try {
      session.accept(
        panel === "host"
          ? await createRoom({ host: { ...profile, nickname: profile.nickname.trim() }, config })
          : await joinRoom(code, { ...profile, nickname: profile.nickname.trim() })
      );
    } catch (cause) {
      setRequestError(
        cause instanceof Error ? cause.message : "The room service could not be reached. Try again."
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="game-app">
      <a className="skip-link" href="#game-content">
        Skip to game
      </a>
      {active ? (
        <RoomView
          room={session.room!}
          privateSnapshot={session.privateSnapshot!}
          status={session.status}
          pending={session.pending}
          error={session.error}
          notice={session.notice}
          clockOffset={session.clockOffset}
          connectionEpoch={session.connectionEpoch}
          send={session.send}
          retry={session.retry}
          onHelp={() => setHelpOpen(true)}
        />
      ) : (
        <>
          <SetupHeader onHelp={() => setHelpOpen(true)}>
            {!restoring && (
              <div className="setup-tabs" role="group" aria-label="Choose setup flow">
                {(["host", "join"] as const).map((flow) => (
                  <button
                    key={flow}
                    type="button"
                    disabled={busy}
                    aria-pressed={panel === flow}
                    onClick={() => {
                      setPanel(flow);
                      setRequestError(undefined);
                    }}
                  >
                    {flow === "host" ? (
                      <Gamepad2 size={20} aria-hidden="true" />
                    ) : (
                      <Users size={20} aria-hidden="true" />
                    )}
                    {flow === "host" ? "Host game" : "Join game"}
                  </button>
                ))}
              </div>
            )}
          </SetupHeader>
          <div className="game-shell">
            <section className="setup-workspace" id="game-content" tabIndex={-1}>
              {session.terminal ? (
                <Notice>
                  <strong>{terminalTitle(session.terminal.reason)}</strong>
                  {session.terminal.message !== terminalTitle(session.terminal.reason) ? (
                    <p>{session.terminal.message}</p>
                  ) : null}
                  <Button
                    variant="secondary"
                    onClick={
                      session.terminal.reason === "upgrade-required"
                        ? () => window.location.reload()
                        : () => {
                            if (session.terminal?.reason === "ended" && code === initialCode) {
                              setCode("");
                            }
                            session.dismissTerminal();
                          }
                    }
                  >
                    {session.terminal.reason === "upgrade-required"
                      ? "Refresh game"
                      : "Back to setup"}
                  </Button>
                </Notice>
              ) : null}
              {restoring ? (
                <section className="restoring-state" aria-busy="true">
                  <LoaderCircle className="spinner" size={28} aria-hidden="true" />
                  <h2>Rejoining your room</h2>
                  <p>
                    {session.status === "offline"
                      ? "You are offline. Your seat is saved; reconnect to continue."
                      : "Checking your place and the latest round."}
                  </p>
                  {session.error ? <Notice error>{session.error}</Notice> : null}
                  <Button variant="secondary" onClick={session.retry}>
                    Try reconnecting
                  </Button>
                </section>
              ) : (
                <div className="setup-layout">
                  <CharacterPicker profile={profile} onChange={setProfile} disabled={busy} />
                  <form
                    className="setup-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void createOrJoin();
                    }}
                  >
                    <div className="setup-title">
                      <h1>{panel === "host" ? "Host a game" : "Join a game"}</h1>
                      <p>
                        {panel === "host"
                          ? "Create a private room and share the code with your friends."
                          : "Grab the room code from your host and take a seat."}
                      </p>
                    </div>
                    <fieldset disabled={busy} className="form-body">
                      {panel === "join" && (
                        <label className="field">
                          <span id={roomCodeLabel}>Room code</span>
                          <input
                            aria-labelledby={roomCodeLabel}
                            aria-describedby={roomCodeHelp}
                            required
                            autoCapitalize="characters"
                            autoComplete="off"
                            spellCheck={false}
                            inputMode="text"
                            minLength={6}
                            maxLength={6}
                            className="room-code-input"
                            placeholder="ABC123"
                            value={code}
                            onChange={(event) =>
                              setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                            }
                          />
                          <small id={roomCodeHelp}>
                            Find the six-character code on the host's screen.
                          </small>
                        </label>
                      )}
                      <NicknameField profile={profile} onChange={setProfile} />
                      {panel === "host" && (
                        <ConfigFields config={config} progressive onChange={setConfig} />
                      )}
                    </fieldset>
                    {requestError ? <Notice error>{requestError}</Notice> : null}
                    <Button
                      type="submit"
                      aria-describedby={setupHelp}
                      className="setup-submit"
                      disabled={
                        busy ||
                        !validNickname ||
                        (panel === "host" && !isValidRoomConfigDraft(config, 0)) ||
                        (panel === "join" && code.length !== 6)
                      }
                    >
                      {busy
                        ? panel === "host"
                          ? "Creating room…"
                          : "Joining room…"
                        : panel === "host"
                          ? "Create room"
                          : "Join room"}
                      {busy ? (
                        <LoaderCircle size={20} className="spinner" aria-hidden="true" />
                      ) : (
                        <ArrowRight size={20} aria-hidden="true" />
                      )}
                    </Button>
                    <p className="supporting-copy setup-validity" id={setupHelp} role="status">
                      {setupReason}
                    </p>
                  </form>
                </div>
              )}
            </section>
          </div>
        </>
      )}
      <footer className="app-footer">
        <span>3–12 players · In person · No accounts</span>
        <nav aria-label="Information">
          <Button variant="quiet" onClick={() => setHelpOpen(true)}>
            <BookOpen size={16} aria-hidden="true" />
            Rules
          </Button>
          <Button variant="quiet" onClick={() => setPrivacyOpen(true)}>
            Privacy
          </Button>
          <a
            href="https://github.com/besnik-imeri/impostor/issues/new"
            target="_blank"
            rel="noreferrer"
          >
            Send feedback
          </a>
        </nav>
        {import.meta.env.VITE_RELEASE_ID && <small>Build {import.meta.env.VITE_RELEASE_ID}</small>}
      </footer>
      {helpOpen ? (
        <HelpDialog
          mode={session.room?.config.mode ?? config.mode}
          onClose={() => setHelpOpen(false)}
        />
      ) : null}
      {privacyOpen ? <PrivacyDialog onClose={() => setPrivacyOpen(false)} /> : null}
      {conflictingInvite ? (
        <Dialog
          title="You already have a room"
          onClose={() => {
            if (!leavingForInvite) setIgnoreInvite(true);
          }}
        >
          <p>
            You have a seat in room <strong>{session.seat?.code}</strong>. This invite is for{" "}
            <strong>{initialCode}</strong>.
          </p>
          <p>
            {leavingForInvite
              ? "Waiting for your current room to confirm your departure. Your new invite is kept below."
              : "Stay in your current room, or give up that seat before joining your friends. Leaving an active round cancels it without points. If you host and nobody else is connected, the room ends."}
          </p>
          <div className="dialog-actions">
            <Button
              variant="secondary"
              disabled={leavingForInvite}
              onClick={() => {
                setIgnoreInvite(true);
                window.history.replaceState(null, "", `/play?room=${session.seat?.code}`);
              }}
            >
              Stay in current room
            </Button>
            <Button
              disabled={session.status !== "open" || Boolean(session.pending) || leavingForInvite}
              onClick={() => {
                session.send({ type: "player.room.leave" });
              }}
            >
              Leave and join {initialCode}
            </Button>
          </div>
          {session.error ? <Notice error>{session.error}</Notice> : null}
        </Dialog>
      ) : null}
    </main>
  );
}

function terminalTitle(reason: string): string {
  if (reason === "removed") return "You were removed from the room.";
  if (reason === "left") return "You left the room.";
  if (reason === "replaced") return "This room is open in another tab.";
  if (reason === "upgrade-required") return "A game update is ready.";
  if (reason === "ended") return "The host ended this room.";
  return "This room session has ended.";
}
