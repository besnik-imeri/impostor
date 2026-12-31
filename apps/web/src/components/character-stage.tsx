import { useEffect, useRef, type ReactNode } from "react";
import { AVATARS, type AvatarId } from "@impostor/domain";
import { getAvatarAssetPath, getAvatarLabel } from "../lib/avatars";

function useStage(kind: "cabinet" | "cast" | "reveal", key: string) {
  const mount = useRef<HTMLDivElement>(null);
  const latest = useRef(key);
  const change = useRef<((avatars: string[]) => void) | undefined>(undefined);
  useEffect(() => {
    latest.current = key;
    change.current?.(key ? key.split(",") : []);
  }, [key]);
  const enabled = kind === "cabinet" || !!key;
  useEffect(() => {
    const host = mount.current;
    if (!host || !enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    // Load only when close to the visible area. A GPU is never needed to play.
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        watch.disconnect();
        void import("../three/stage")
          .then(async ({ mountStage }) => {
            if (signal.aborted) return;
            const initial = latest.current;
            const update = await mountStage(host, kind, initial ? initial.split(",") : [], signal);
            if (signal.aborted) return;
            change.current = update;
            if (initial !== latest.current) update?.(latest.current.split(","));
          })
          .catch(() => {
            controller.abort();
          });
      },
      { rootMargin: "150px" }
    );
    watch.observe(host);
    return () => {
      watch.disconnect();
      controller.abort();
      change.current = undefined;
    };
  }, [kind, enabled]);
  return mount;
}

export function CharacterStage({
  avatars,
  className = "",
  interactive = false,
  reveal = false
}: {
  avatars: AvatarId[];
  className?: string;
  interactive?: boolean;
  reveal?: boolean;
}) {
  const known = avatars.every((id) => AVATARS.some((a) => a === id));
  const mount = useStage(reveal ? "reveal" : "cast", known ? avatars.join(",") : "");
  const name = avatars.map(getAvatarLabel).join(", ");
  return (
    <div
      ref={mount}
      className={"webgl-stage " + className}
      data-interactive={interactive}
      tabIndex={interactive && known ? 0 : undefined}
      role="img"
      aria-label={
        name +
        (interactive && known ? ". Drag or use arrow keys to rotate. Home resets the view." : "")
      }
    >
      <div className="stage-backup">
        {avatars.map((id, i) => (
          <img key={i} alt="" src={getAvatarAssetPath(id)} />
        ))}
      </div>
    </div>
  );
}

export function CabinetStage({ children, start }: { children: ReactNode; start: string }) {
  const mount = useStage("cabinet", "");
  return (
    <div
      ref={mount}
      className="webgl-stage cabinet-stage"
      data-interactive="true"
      role="group"
      tabIndex={0}
      aria-label="Impostor arcade cabinet. Drag or use arrow keys to rotate. Home resets the view."
    >
      <div className="stage-backup static-cabinet" aria-hidden="true">
        <img alt="" src="/arcade/wordmark-hq.webp" />
        <div className="static-players">
          {["8-bit-bunny", "neon-ninja", "retro-rex"].map((id) => (
            <img key={id} alt="" src={"/arcade/characters/" + id + ".webp"} />
          ))}
        </div>
      </div>
      <div className="crt-layer">
        <div className="crt-screen">{children}</div>
      </div>
      <a
        className="start-switch"
        href={start}
        draggable={false}
        aria-label="Press start to host a game"
      />
    </div>
  );
}
