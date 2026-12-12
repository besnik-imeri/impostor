import * as T from "three";
import { mesh } from "./sculpt";

export function texture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const surface = document.createElement("canvas");
  surface.width = w;
  surface.height = h;
  const ctx = surface.getContext("2d")!;
  draw(ctx);
  const tex = new T.CanvasTexture(surface);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function print(
  parent: T.Object3D,
  map: T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number
) {
  return mesh(
    parent,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    x,
    y,
    z
  );
}

export function glow(
  parent: T.Object3D,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  opacity: number
) {
  const map = texture(64, 64, (ctx) => {
    const radial = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    radial.addColorStop(0, "#fff");
    radial.addColorStop(0.24, "#ffffff76");
    radial.addColorStop(0.57, "#ffffff20");
    radial.addColorStop(1, "#ffffff00");
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, 64, 64);
  });
  const halo = new T.Sprite(
    new T.SpriteMaterial({
      map,
      color,
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity
    })
  );
  halo.position.set(x, y, z);
  halo.scale.set(w, h, 1);
  parent.add(halo);
  return halo;
}

export function contact(parent: T.Object3D, x: number, y: number, z: number, w: number, d: number) {
  const shadow = texture(128, 128, (c) => {
    const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "#01001cfc");
    grad.addColorStop(0.58, "#01000edf");
    grad.addColorStop(1, "#01000e00");
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
  });
  print(parent, shadow, x, y, z, w, d).rotation.x = -Math.PI / 2;
}

// Wide softboxes and narrow gel strips, reflected in the enamel and metal.
// The lights exist only in the reflection map, so this also works on alpha.
export function studio(scene: T.Scene) {
  const env = texture(512, 256, (c) => {
    c.fillStyle = "#101027";
    c.fillRect(0, 0, 512, 256);
    for (const [x, y, w, h, color] of [
      [0, 0, 512, 46, "#b5bad8"],
      [48, 48, 100, 28, "#c4deff"],
      [306, 40, 130, 38, "white"],
      [8, 70, 20, 110, "#ff1d78"],
      [215, 58, 27, 120, "#00dcff"],
      [324, 88, 10, 78, "#ffaacf"],
      [456, 85, 34, 85, "#75c6ff"],
      [6, 180, 505, 18, "#5500bf"],
      [128, 82, 16, 92, "#d4abff"]
    ] as const) {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }
  });
  env.mapping = T.EquirectangularReflectionMapping;
  scene.environment = env;
  scene.environmentIntensity = 0.78;
  scene.add(new T.HemisphereLight(0xfffaff, 0x8065cf, 1.05));
  function key(color: number, power: number, x: number, y: number, z: number) {
    const light = new T.DirectionalLight(color, power);
    light.position.set(x, y, z);
    scene.add(light);
  }
  key(0xfff4ea, 2.1, -3, 6, 5);
  key(0x55bbff, 1.65, 4, 1, 1);
  key(0xff1680, 3.8, -5, 2, -3);
  key(0x14dfff, 3.2, 3, 4, -4);
}

export function disk(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  color: string,
  light = 0,
  segments = 56
) {
  const material = new T.MeshStandardMaterial({
    color,
    roughness: 0.27,
    metalness: 0.5,
    emissive: color,
    emissiveIntensity: light
  });
  return mesh(parent, new T.CylinderGeometry(r, r, h, segments), material, x, y, z);
}
