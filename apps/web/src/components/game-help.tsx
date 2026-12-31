import type { GameMode } from "@impostor/domain";
import { Dialog } from "./game-ui";

// WebKit can skip dialog links during Tab navigation without an explicit tab stop.
const dialogLinkProps = { tabIndex: 0, target: "_blank", rel: "noreferrer" } as const;

export function HelpDialog({ mode, onClose }: { mode: GameMode; onClose: () => void }) {
  return (
    <Dialog title="How to play" onClose={onClose}>
      <div className="help-content">
        <p>
          Play together in person. The app handles your secret role, timer, and points; your group
          handles the conversation.
        </p>
        <ol className="help-steps">
          <li>
            <strong>Keep your role private.</strong> Everyone except one impostor sees the same
            word. Reveal your role on your own phone, then hide it.
          </li>
          <li>
            <strong>Discuss and bluff.</strong> The named starting speaker begins. Give clues and
            ask questions without saying the word.
          </li>
          <li>
            <strong>Make your final read.</strong> Any non-impostor can accuse. A confirmed
            accusation ends the round immediately. The impostor cannot accuse.
          </li>
        </ol>
        <h3>{mode === "suspicion" ? "Suspicion mode" : "Accusation mode"}</h3>
        <p>
          {mode === "suspicion"
            ? "Everyone, including the impostor, may lock one suspicion. Everyone sees who you suspect as soon as you confirm. You cannot change it. Suspicions score when the round ends. Non-impostors may still make a final accusation."
            : "Catch the impostor before time runs out. Correct accusations help your team; a wrong accusation lets the impostor get away."}
        </p>
        <h3>Points</h3>
        <ul className="help-scoring">
          <li>Correct accuser: +2. Wrong accuser: −2.</li>
          <li>Wrongfully accused player: −1. Caught impostor: −2.</li>
          <li>Impostor escapes by timer or wrong accusation: +3.</li>
          {mode === "accusation" ? (
            <li>Other non-impostors gain +1 when the impostor is caught.</li>
          ) : (
            <>
              <li>Non-impostor's correct suspicion: +1; wrong suspicion: −1.</li>
              <li>
                Impostor loses 1 point for each suspicion against them. Their own suspicion has no
                scoring penalty.
              </li>
            </>
          )}
        </ul>
        <p>
          At zero, the impostor gets away. After each round the host continues or returns everyone
          to the lobby. Scores stay with the room.
        </p>
        <h3>If someone disconnects</h3>
        <p>
          Keep your seat and reconnect. The timer keeps running. When the game detects a
          disconnected host, a 30-second reconnection grace period begins before a connected player
          becomes host. Leaving or removing a player cancels an unfinished round without points.
        </p>
        <p>
          <a href="/privacy" {...dialogLinkProps}>
            Privacy and room data
          </a>{" "}
          ·{" "}
          <a href="https://github.com/besnik-imeri/impostor/issues/new" {...dialogLinkProps}>
            Send feedback
          </a>
        </p>
      </div>
    </Dialog>
  );
}

function PrivacyContent() {
  return (
    <div className="help-content">
      <p>
        Impostor uses room-scoped nicknames, avatars, player colors, readiness, scores, and private
        roles to run the game. There are no accounts, analytics, or ads.
      </p>
      <h2>Room sessions</h2>
      <p>
        Necessary signed room cookies identify your seat. Browser session storage remembers the room
        code and player ID so a refresh can reconnect you. Private roles are delivered only to the
        player they belong to.
      </p>
      <p>
        A room lasts at most 24 hours. Ending a room closes it for everyone. Keep secret words and
        roles private while playing.
      </p>
      <h2>Hosting</h2>
      <p>
        Cloudflare hosts the game and processes network and security metadata under the configured
        retention of the hosting services.
      </p>
      <h2>Feedback</h2>
      <p>
        <a href="https://github.com/besnik-imeri/impostor/issues/new" {...dialogLinkProps}>
          Report a problem on GitHub
        </a>
        . Avoid including private role information, cookies, or personal details in a public report.
      </p>
    </div>
  );
}

export function PrivacyDialog({
  standalone = false,
  onClose
}: {
  standalone?: boolean;
  onClose?: () => void;
}) {
  return standalone ? (
    <>
      <h1>Privacy and room data</h1>
      <PrivacyContent />
      <a href="/play">Back to the game</a>
    </>
  ) : (
    <Dialog title="Privacy and room data" onClose={() => onClose?.()}>
      <PrivacyContent />
    </Dialog>
  );
}
