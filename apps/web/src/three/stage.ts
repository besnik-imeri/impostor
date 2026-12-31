import * as T from "three";
import { disposeTree } from "./sculpt";
import { studio } from "./finish";
import { lineup } from "./character";
import type { makeCabinet } from "./cabinet";

// Convert the screen mesh's local XY plane to CSS pixels with the same
// perspective division that WebGL uses, relative to the center of the stage.
export function screenProjection(
  camera: T.PerspectiveCamera,
  glass: T.Object3D,
  width: number,
  height: number,
  unitsPerPixel: number
) {
  const matrix = new T.Matrix4()
    .makeScale(width / 2, -height / 2, 1)
    .multiply(camera.projectionMatrix)
    .multiply(camera.matrixWorldInverse)
    .multiply(glass.matrixWorld)
    .multiply(new T.Matrix4().makeScale(unitsPerPixel, -unitsPerPixel, 1));
  matrix.multiplyScalar(1 / matrix.elements[15]);
  // This layer is composited over an opaque scene. Only projecting X/Y
  // avoids clipping a rotated button against the browser's near plane.
  matrix.elements[2] = matrix.elements[6] = matrix.elements[14] = 0;
  matrix.elements[10] = 1;
  return matrix;
}

// The outline of an off-axis sphere in perspective is an ellipse. Its major
// axis points away from the optical center, along the projected grip position.
export function gripProjection(
  camera: T.PerspectiveCamera,
  grip: T.Mesh<T.SphereGeometry>,
  width: number,
  height: number
) {
  const ball = new T.Sphere(new T.Vector3(), grip.geometry.parameters.radius)
    .applyMatrix4(grip.matrixWorld)
    .applyMatrix4(camera.matrixWorldInverse);
  const { x, y, z } = ball.center;
  const focal = (height / 2) * camera.projectionMatrix.elements[5];
  const tangentSquared = z * z - ball.radius ** 2;
  const scale = focal / tangentSquared;
  return {
    cx: width / 2 - scale * z * x,
    cy: height / 2 + scale * z * y,
    major: scale * ball.radius * Math.sqrt(tangentSquared + x * x + y * y),
    minor: scale * ball.radius * Math.sqrt(tangentSquared),
    angle: Math.atan2(-y, x)
  };
}

// Cut the grip out of the entire HTML layer, including the CRT effects and
// focus outline. This wrapper stays in canvas coordinates as the glass turns.
function screenClip(width: number, height: number, grip: ReturnType<typeof gripProjection>) {
  const { cx, cy, major, minor, angle } = grip;
  const rx = major + 0.4;
  const ry = minor + 0.4;
  const dx = rx * Math.cos(angle);
  const dy = rx * Math.sin(angle);
  const arc = `a${rx} ${ry} ${T.MathUtils.radToDeg(angle)} 0 1`;
  return `path(evenodd, "M0 0 H${width} V${height} H0 Z M${cx - dx} ${cy - dy} ${arc} ${2 * dx} ${2 * dy} ${arc} ${-2 * dx} ${-2 * dy} Z")`;
}

export async function mountStage(
  host: HTMLElement,
  kind: "cabinet" | "cast" | "reveal",
  ids: string[],
  signal: AbortSignal
) {
  const cabinet = kind === "cabinet";
  const scene = new T.Scene();
  const camera = cabinet
    ? new T.PerspectiveCamera(26, 1, 0.1, 65)
    : new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 65);
  const surface = document.createElement("canvas");
  const ctx = surface.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power"
  });
  if (!ctx) return;
  const renderer = new T.WebGLRenderer({
    canvas: surface,
    context: ctx,
    antialias: true,
    alpha: true
  });
  renderer.setClearColor(0, 0);
  surface.setAttribute("aria-hidden", "true");
  studio(scene);

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let animation = 0,
    live = false,
    lost = false,
    disposed = false,
    last = 0,
    seconds = 0;
  let turn = 0,
    angle = 0,
    look = 0,
    tilt = 0,
    x = 0,
    y = 0;
  let players: ReturnType<typeof lineup> | undefined;
  const glass = host.querySelector<HTMLElement>(".crt-screen");
  const layer = glass?.parentElement;
  const pane = glass?.querySelector<HTMLElement>(".crt-scroll");
  let scrolling = false;
  function scrollScreen() {
    if (!glass || !pane || !machine || !glass.clientHeight) return;
    machine.scroll(
      pane.scrollTop >= pane.clientHeight - 0.5 ? 1 : pane.scrollTop / glass.clientHeight
    );
    scrolling = true;
    requestDraw();
  }
  const startSwitch = host.querySelector<HTMLElement>(".start-switch");
  let buildMachine: typeof makeCabinet | undefined;
  let machine: ReturnType<typeof makeCabinet> | undefined;
  let halfHeight = 0,
    unit = 0,
    previousAngle = Number.NaN;
  let width = 0,
    height = 0;
  function size() {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!width || !height || disposed) return;
    const aspect = width / height;
    const ratio = Math.min(
      cabinet && width < 720 ? Math.max(window.devicePixelRatio, 1.5) : window.devicePixelRatio,
      cabinet ? 1.75 : 2,
      (cabinet ? 2048 : 1350) / Math.max(width, height)
    );
    if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio);
    if (
      surface.width !== Math.floor(width * ratio) ||
      surface.height !== Math.floor(height * ratio)
    )
      renderer.setSize(width, height, false);
    if (camera instanceof T.PerspectiveCamera) {
      camera.aspect = aspect;
      const style = getComputedStyle(host);
      const h = Number(style.getPropertyValue("--glass-h")) / 2;
      if (buildMachine && (!machine || h !== halfHeight)) {
        if (machine) {
          machine.dispose();
          scene.remove(machine.root);
          disposeTree(machine.root);
        }
        machine = buildMachine(scene, h);
        halfHeight = h;
      }
      const distance = h > 2 ? 18 : 13;
      unit = Number(style.getPropertyValue("--field")) / width;
      camera.fov = T.MathUtils.radToDeg(2 * Math.atan((height * unit) / (2 * distance)));
      camera.position.set(0, 0, distance + 0.605);
      scrollScreen();
      previousAngle = Number.NaN;
    } else {
      const half = (players?.fit(aspect) ?? 3) * 0.5;
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
      camera.position.set(0, 1.57, 10);
      camera.lookAt(0, 0, 0);
    }
    camera.updateProjectionMatrix();
    requestDraw();
  }
  function requestDraw() {
    if (!animation && live && !disposed && !lost && !document.hidden && width && height)
      animation = requestAnimationFrame(draw);
  }
  function draw(now: number) {
    animation = 0;
    if (disposed || lost || !live || document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    if (!motion.matches && !scrolling && now - last < (dragging ? 14 : 1000 / 34)) {
      requestDraw();
      return;
    }
    scrolling = false;
    last = now;
    if (!motion.matches) seconds += dt;
    const ease = motion.matches ? 1 : 1 - Math.exp(-dt * 12);
    const approach = (value: number, target: number) =>
      Math.abs(target - value) < 0.00015 ? target : value + (target - value) * ease;
    const nextLook = approach(look, motion.matches ? 0 : x);
    const nextTilt = approach(tilt, motion.matches ? 0 : y);
    const gripMoved = look !== nextLook || tilt !== nextTilt;
    angle = approach(angle, turn);
    look = nextLook;
    tilt = nextTilt;
    machine?.tick(renderer, seconds, angle, look, tilt, activeKey);
    players?.tick(seconds, angle, look, tilt);
    renderer.render(scene, camera);
    if (
      machine &&
      layer &&
      camera instanceof T.PerspectiveCamera &&
      (previousAngle !== angle || gripMoved)
    ) {
      layer.style.clipPath = screenClip(
        width,
        height,
        gripProjection(camera, machine.grip, width, height)
      );
    }
    if (machine && glass && camera instanceof T.PerspectiveCamera && previousAngle !== angle) {
      previousAngle = angle;
      const front = Math.cos(angle);
      const rest = 1 - front < 1e-8;
      if (rest) glass.style.removeProperty("transform");
      else {
        const transform = screenProjection(camera, machine.screen, width, height, unit);
        glass.style.transform = "matrix3d(" + transform.elements.join(",") + ")";
      }
      glass.style.opacity = String(T.MathUtils.smoothstep(front, 0.3, 0.78));
      if (startSwitch) {
        const transform = screenProjection(camera, machine.prompt, width, height, unit);
        startSwitch.style.transform = "matrix3d(" + transform.elements.join(",") + ")";
      }
      host.toggleAttribute("data-obscured", front < 0.56);
    }
    if (!host.dataset.rendered) host.dataset.rendered = "true";
    if (!motion.matches) requestDraw();
  }

  let activeKey = -1;
  function illuminate(event: PointerEvent | FocusEvent) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest("a");
    const next = link?.matches(".host-key, .start-switch")
      ? 0
      : link?.matches(".join-key")
        ? 1
        : link?.matches("[href='#how-it-works']")
          ? 2
          : -1;
    if (next === activeKey) return;
    activeKey = next;
    requestDraw();
  }
  function lightsOff() {
    activeKey = -1;
    requestDraw();
  }

  let startX = 0,
    startY = 0,
    origin = 0,
    dragging = false,
    dragged = false;
  function drag(event: PointerEvent) {
    if (event.button !== 0 || !event.isPrimary || host.dataset.interactive !== "true") return;
    if (event.target instanceof Element && event.target.closest("a,button")) return;
    // Inside the guide a drag belongs to the scroll area or character turntable.
    if (
      cabinet &&
      event.target instanceof Element &&
      glass?.contains(event.target) &&
      !event.target.closest(".crt-cover")
    )
      return;
    startX = event.clientX;
    startY = event.clientY;
    origin = turn;
    dragging = true;
    dragged = false;
    host.setPointerCapture(event.pointerId);
  }
  function pointer(event: PointerEvent) {
    if (!event.isPrimary) return;
    const bounds = host.getBoundingClientRect();
    x = T.MathUtils.clamp(((event.clientX - bounds.left) / width) * 2 - 1, -1, 1);
    y = T.MathUtils.clamp(((event.clientY - bounds.top) / height) * 2 - 1, -1, 1);
    if (!dragging) return;
    const dx = event.clientX - startX;
    if (
      event.pointerType === "touch" &&
      !dragged &&
      Math.abs(event.clientY - startY) > Math.max(5, Math.abs(dx))
    ) {
      dragging = false;
      return;
    }
    if (Math.abs(dx) > 5) dragged = true;
    if (dragged) {
      turn = origin + (dx / Math.min(width, height)) * (cabinet ? 3.8 : 6.5);
      requestDraw();
    }
  }
  function release() {
    dragging = false;
    x = 0;
    y = 0;
    if (cabinet && dragged) {
      turn = Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
      requestDraw();
    }
  }
  function click(event: MouseEvent) {
    if (
      dragged &&
      event.detail &&
      !(event.target instanceof Element && event.target.closest("a,button"))
    ) {
      event.preventDefault();
      event.stopPropagation();
    }
    dragged = false;
  }
  function rotate(event: KeyboardEvent) {
    if (host.dataset.interactive !== "true" || event.target !== host) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft")
      turn += (event.key === "ArrowLeft" ? -1 : 1) * 0.5;
    else if (event.key === "Home") turn = 0;
    else return;
    event.preventDefault();
    requestDraw();
  }
  const resize = new ResizeObserver(size);
  const visibility = new IntersectionObserver(([entry]) => {
    live = !!entry?.isIntersecting;
    requestDraw();
  });
  function resetGlass() {
    delete host.dataset.rendered;
    startSwitch?.style.removeProperty("transform");
    host.removeAttribute("data-obscured");
    layer?.style.removeProperty("clip-path");
    glass?.style.removeProperty("transform");
    glass?.style.removeProperty("opacity");
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    resetGlass();
    resize.disconnect();
    visibility.disconnect();
    cancelAnimationFrame(animation);
    machine?.dispose();
    disposeTree(scene);
    scene.environment?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    surface.remove();
  }
  function update(avatars: string[]) {
    if (cabinet || disposed) return;
    if (!avatars.length) {
      delete host.dataset.rendered;
      return;
    }
    if (players) {
      players.update(avatars);
      if (host.dataset.interactive !== "true") {
        size();
        return;
      }
    } else {
      players = lineup(avatars, kind === "reveal");
      scene.add(players.root);
    }
    turn = 0;
    angle = motion.matches ? 0 : kind === "reveal" ? -2.35 : -0.75;
    size();
  }

  try {
    if (cabinet) {
      pane?.addEventListener("scroll", scrollScreen, { signal, passive: true });
      const [{ makeCabinet }] = await Promise.all([
        import("./cabinet"),
        document.fonts.load('14px "Press Start 2P"')
      ]);
      if (!signal.aborted) buildMachine = makeCabinet;
    } else update(ids);
    if (signal.aborted) {
      dispose();
      return;
    }
    signal.addEventListener("abort", dispose, { once: true });
    surface.addEventListener(
      "webglcontextlost",
      (event) => {
        event.preventDefault();
        lost = true;
        resetGlass();
      },
      { signal }
    );
    surface.addEventListener(
      "webglcontextrestored",
      () => {
        lost = false;
        size();
      },
      { signal }
    );
    host.appendChild(surface);
    host.addEventListener("pointerdown", drag, { signal });
    host.addEventListener("pointermove", pointer, { signal });
    host.addEventListener("pointerup", release, { signal });
    host.addEventListener("pointercancel", release, { signal });
    host.addEventListener(
      "pointerleave",
      () => {
        x = 0;
        y = 0;
      },
      { signal }
    );
    host.addEventListener("click", click, { signal, capture: true });
    host.addEventListener("keydown", rotate, { signal });
    if (cabinet) {
      host.addEventListener("pointerover", illuminate, { signal });
      host.addEventListener("pointerleave", lightsOff, { signal });
      host.addEventListener("focusin", illuminate, { signal });
      host.addEventListener("focusout", lightsOff, { signal });
      host.addEventListener(
        "focusin",
        (event) => {
          if (
            !(event.target instanceof Element) ||
            event.target === host ||
            !event.target.matches(":focus-visible")
          )
            return;
          turn = angle = 0;
          requestDraw();
        },
        { signal }
      );
    }
    document.addEventListener("visibilitychange", requestDraw, { signal });
    motion.addEventListener("change", requestDraw, { signal });
    resize.observe(host);
    visibility.observe(host);
    size();
    return update;
  } catch (error) {
    dispose();
    throw error;
  }
}
