import {
  Alien,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Gamepad,
  Login,
  Home,
  Users,
  Target,
  Volume,
  Volume3,
  Zap
} from "pixelarticons/react";
import { useEffect, useRef, useState } from "react";
import { AVATARS, type ArcadeAvatarId, type GameMode } from "@impostor/domain";
import { BrandWordmark } from "./brand-wordmark";
import { RuleArt } from "./rule-art";
import { useScreenScroll } from "./use-screen-scroll";
import { CabinetStage, CharacterStage } from "./character-stage";
import { getAvatarAssetPath, getAvatarLabel } from "../lib/avatars";

const steps = [
  {
    title: "Start a room",
    copy: "Gather 3–12 players. Share the room code or QR so everyone can join on their phone."
  },
  {
    title: "Peek at your role",
    copy: "Everyone gets the same word except the impostor, who must listen and bluff."
  },
  {
    title: "Talk it out",
    copy: "Give clues. Accuse before time runs out. A wrong call lets the impostor win."
  }
];
const modes = [
  {
    id: "accusation",
    name: "Accusation",
    icon: Target,
    copy: "Anyone with the word can accuse. One accusation ends the round."
  },
  {
    id: "suspicion",
    name: "Suspicion",
    icon: Eye,
    copy: "Lock in a private guess for points. Players with the word can still accuse."
  }
] as const;
const featured: ArcadeAvatarId = "neon-ninja";

function Sky() {
  return (
    <div className="arcade-sky" aria-hidden="true">
      <svg viewBox="0 0 1600 920" preserveAspectRatio="xMidYMid slice">
        {Array.from({ length: 188 }, (_, i) => {
          const x = (i * 947.64) % 1600,
            y = ((i + 24) * (i + 5) * 0.775) % 748;
          const r = i % 19 ? (i % 3) + 1 : 4;
          return (
            <g
              key={i}
              transform={"translate(" + x + " " + y + ")"}
              fill={["#fff", "#54dfff", "#bea3ff", "#ff8be5"][i % 4]}
              opacity={0.24 + ((i * 3.13) % 0.65)}
            >
              <rect width={r} height={r} />
              {i % 19 === 0 && <path d="M1 -6h2v5h2v2h5v2H5v2H3v5H1V5h-2V3h-5V1h5v-2h2Z" />}
            </g>
          );
        })}
      </svg>
      <div className="horizon">
        <svg viewBox="0 0 1600 235" preserveAspectRatio="none">
          {Array.from({ length: 3 }, (_, j) => {
            const peaks = Array.from({ length: 51 }, (_, i) => {
              const x = i * 32;
              const y =
                218 -
                (0.53 + 0.47 * Math.cos(i * 0.22 + j * 0.52)) *
                  (57 + Math.sin(i * 0.89 + j * 1.1) * 34 + ((i * 17.53) % 29)) *
                  (2.03 - j * 0.62);
              return [x, y] as const;
            });
            return (
              <g key={j} stroke={["#9941f7", "#6564fa", "#4735bd"][j]} strokeWidth="1.2">
                <path
                  d={"M0 235L" + peaks.map((pt) => pt.join(" ")).join("L") + "L1600 235Z"}
                  fill={["#371471", "#190d51", "#0b0925"][j]}
                />
                {peaks.map(([x, y], i) => (
                  <path
                    key={i}
                    d={"M" + x + " " + y + "L" + (x + Math.sin(i) * 97) + " 235"}
                    fill="none"
                    opacity=".53"
                  />
                ))}
              </g>
            );
          })}
        </svg>
        <div className="grid-floor" />
      </div>
    </div>
  );
}

function ArcadeActions({
  mode,
  avatar,
  hero = false
}: {
  mode: GameMode;
  avatar?: ArcadeAvatarId | undefined;
  hero?: boolean;
}) {
  const suffix = avatar ? "&avatar=" + avatar : "";
  return (
    <div className={hero ? "arcade-actions" : "arcade-actions arcade-ready__actions"}>
      <a className="arcade-button host-key" href={"/play?mode=" + mode + suffix}>
        <Gamepad aria-hidden="true" />
        Host game
      </a>
      <a className="arcade-button join-key" href={"/play?join=1" + suffix}>
        <Login aria-hidden="true" />
        Join game
      </a>
    </div>
  );
}

function useArcadeSound() {
  const [sound, setSound] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  useEffect(
    () => () => {
      void audio.current?.close();
    },
    []
  );
  const play = (notes: number[]) => {
    if (!window.AudioContext) return;
    const context = (audio.current ??= new AudioContext());
    if (context.state === "suspended") void context.resume();
    notes.forEach((hz, i) => {
      const start = context.currentTime + i * 0.065;
      const osc = context.createOscillator(),
        gain = context.createGain();
      osc.type = "square";
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.026, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.155);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(start);
      osc.stop(start + 0.16);
    });
  };
  return {
    sound,
    toggle: () => {
      if (!sound) play([392, 523, 784]);
      setSound(!sound);
    },
    chime: () => {
      if (sound) play([523, 660]);
    }
  };
}

export function LandingExperience() {
  const [mode, setMode] = useState<GameMode>("accusation");
  const [selection, choose] = useState<ArcadeAvatarId>();
  const avatar = selection ?? featured;
  const index = AVATARS.indexOf(avatar);
  const { sound, toggle, chime } = useArcadeSound();
  const { screen, current } = useScreenScroll();
  function cycle(step: number) {
    choose(AVATARS[(index + step + AVATARS.length) % AVATARS.length]);
  }
  const suffix = selection ? "&avatar=" + selection : "";
  return (
    <main
      className="arcade-landing"
      onClick={(event) => {
        if ((event.target as Element).closest("a,button:not(.sound-key)")) chime();
      }}
    >
      <a className="skip-link" href="#play">
        Skip to play
      </a>
      <div className="launch">
        <Sky />
        <section className="arcade-hero" aria-labelledby="arcade-title">
          <h1 id="arcade-title" className="sr-only">
            Impostor
          </h1>
          <CabinetStage start={"/play?mode=" + mode + suffix}>
            <header className="arcade-nav">
              <nav aria-label="Game guide">
                <a
                  href="#top"
                  aria-label="Game home"
                  title="Game home"
                  aria-current={current === "top" ? "location" : undefined}
                >
                  <Home aria-hidden="true" />
                </a>
                <a
                  href="#how-it-works"
                  aria-label="How to play"
                  aria-current={current === "how-it-works" ? "location" : undefined}
                >
                  <span className="full-label">How to play</span>
                  <span className="short-label">Rules</span>
                </a>
                <a href="#lobby" aria-current={current === "lobby" ? "location" : undefined}>
                  Characters
                </a>
                <a
                  href="#modes"
                  aria-label="Game modes"
                  aria-current={current === "modes" ? "location" : undefined}
                >
                  <span className="full-label">Game modes</span>
                  <span className="short-label">Modes</span>
                </a>
              </nav>
              <button
                type="button"
                className="sound-key"
                aria-label="Menu sounds"
                title="Menu sounds"
                aria-pressed={sound}
                onClick={toggle}
              >
                {sound ? <Volume3 aria-hidden="true" /> : <Volume aria-hidden="true" />}
                <span>Sound {sound ? "on" : "off"}</span>
              </button>
            </header>
            <div
              className="crt-scroll"
              tabIndex={0}
              role="region"
              aria-label="Game information"
              ref={screen}
            >
              <div id="top" className="crt-cover" tabIndex={-1}>
                <div className="arcade-intro">
                  <div className="coin-label">
                    <Alien aria-hidden="true" />
                    Social deduction
                  </div>
                  <p className="arcade-title" aria-label="Bluff. Detect. Survive.">
                    <span>Bluff.</span> <span>Detect.</span> <span>Survive.</span>
                  </p>
                </div>
                <div className="arcade-cabinet__deck" id="play" tabIndex={-1}>
                  <p className="arcade-hero-copy">
                    One player doesn’t know the secret word.
                    <br /> Can you spot the impostor?
                  </p>
                  <ArcadeActions mode={mode} avatar={selection} hero />
                </div>
                <div className="arcade-stats">
                  <span>
                    <Users aria-hidden="true" />
                    3–12 players
                  </span>
                  <span>
                    <Clock aria-hidden="true" />
                    15–45 min
                  </span>
                  <span>
                    <Zap aria-hidden="true" />
                    No accounts
                  </span>
                </div>
              </div>
              <section className="arcade-section guide" id="how-it-works" tabIndex={-1}>
                <h2>How to play</h2>
                <ol className="rules">
                  {steps.map(({ title, copy }, i) => (
                    <li key={title}>
                      <RuleArt index={i} />
                      <div>
                        <h3>
                          <span aria-hidden="true">0{i + 1}</span>
                          {title}
                        </h3>
                        <p>{copy}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
              <section className="arcade-section gallery" id="lobby" tabIndex={-1}>
                <div className="content">
                  <div className="collection">
                    <h2>Lobby preview</h2>
                    <p>Pick a character for your next room.</p>
                    <div className="portraits" role="group" aria-label="Choose a character">
                      {AVATARS.map((id) => (
                        <button
                          type="button"
                          key={id}
                          onClick={() => choose(id)}
                          aria-label={getAvatarLabel(id)}
                          aria-pressed={avatar === id}
                          title={getAvatarLabel(id)}
                        >
                          <img alt="" loading="lazy" src={getAvatarAssetPath(id)} />
                        </button>
                      ))}
                    </div>
                    <a className="use-character" href={"/play?mode=" + mode + "&avatar=" + avatar}>
                      Play as {getAvatarLabel(avatar)} <ArrowRight aria-hidden="true" />
                    </a>
                  </div>
                  <div className="showcase">
                    <CharacterStage avatars={[avatar]} className="collection-toy" interactive />
                    <div className="cast-controls">
                      <button
                        type="button"
                        onClick={() => cycle(-1)}
                        aria-label="Previous character"
                      >
                        <ChevronLeft aria-hidden="true" />
                      </button>
                      <span aria-live="polite">{getAvatarLabel(avatar)}</span>
                      <button type="button" onClick={() => cycle(1)} aria-label="Next character">
                        <ChevronRight aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </section>
              <div className="screen-end" id="modes" tabIndex={-1}>
                <section className="arcade-section game-modes">
                  <h2>Game modes</h2>
                  <div className="cartridges">
                    {modes.map(({ name, id, icon: Icon, copy }) => (
                      <button
                        type="button"
                        key={id}
                        aria-pressed={mode === id}
                        onClick={() => setMode(id)}
                      >
                        <Icon aria-hidden="true" />
                        <strong>{name}</strong>
                        {mode === id && <Check aria-hidden="true" />}
                        <span>{copy}</span>
                      </button>
                    ))}
                  </div>
                  <ArcadeActions mode={mode} avatar={selection} />
                </section>
                <footer className="arcade-footer">
                  <a href="#top" className="logo-link" aria-label="Back to top">
                    <BrandWordmark alt="" />
                  </a>
                  <a href="/privacy">Privacy and room data</a>
                  <a
                    href="https://github.com/besnik-imeri/impostor/issues/new"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Send feedback
                  </a>
                </footer>
              </div>
            </div>
            <div className="screen-track" aria-hidden="true">
              <div />
            </div>
          </CabinetStage>
        </section>
      </div>
    </main>
  );
}
