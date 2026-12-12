import * as T from "three";
import { bake, block, disposeTree, group, mesh, orb, paint } from "./sculpt";
import { contact, disk, glow, print, texture } from "./finish";
import { character } from "./character";
import { backlight, makeWordmark } from "./wordmark";
import { screenArt } from "./screen-art";

const steel = "#1a193a",
  shell = "#0d0a22",
  black = "#06051a";
const pink = "#ff1576",
  cyan = "#05dfff";

function beam(parent: T.Object3D, points: T.Vector3[], color: string, r: number, intensity = 1) {
  const line = new T.CurvePath<T.Vector3>();
  for (let i = 1; i < points.length; i++) {
    line.add(new T.LineCurve3(points[i - 1]!, points[i]!));
  }
  return mesh(
    parent,
    new T.TubeGeometry(line, Math.max(1, (line.getLength() * 25) | 0), r, 7),
    new T.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: intensity,
      roughness: 0.27
    }),
    0,
    0,
    0
  );
}

function frame(
  parent: T.Object3D,
  z: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
  size: number,
  intensity: number
) {
  const path = new T.Shape();
  path.moveTo(-w / 2 + r, h / 2);
  path.lineTo(w / 2 - r, h / 2);
  path.quadraticCurveTo(w / 2, h / 2, w / 2, h / 2 - r);
  path.lineTo(w / 2, -h / 2 + r);
  path.quadraticCurveTo(w / 2, -h / 2, w / 2 - r, -h / 2);
  path.lineTo(-w / 2 + r, -h / 2);
  path.quadraticCurveTo(-w / 2, -h / 2, -w / 2, -h / 2 + r);
  path.lineTo(-w / 2, h / 2 - r);
  path.quadraticCurveTo(-w / 2, h / 2, -w / 2 + r, h / 2);
  return beam(
    parent,
    path.getPoints(8).map((pt) => new T.Vector3(pt.x, pt.y + y, z)),
    color,
    size,
    intensity
  );
}

function panel(parent: T.Group, sign: number, h: number) {
  const tint = sign < 0 ? pink : cyan;
  // Outline proceeds clockwise from the back corner of the marquee (depth, height).
  const profile = [
    [-1.4, h + 0.95],
    [-1.28, h + 1.06],
    [1.06, h + 1.06],
    [1.16, h + 0.96],
    [1.16, h + 0.21],
    [0.8, h - 0.08],
    [0.97, -h - 0.13],
    [1.99, -h - 0.41],
    [2.08, -h - 0.52],
    [2.08, -h - 0.91],
    [1.54, -h - 1.23],
    [1.5, -h - 2.26],
    [1.38, -h - 2.39],
    [-1.27, -h - 2.39],
    [-1.4, -h - 2.26]
  ] as const;
  const shape = new T.Shape(profile.map(([z, y]) => new T.Vector2(-z, y)));
  const geo = new T.ExtrudeGeometry(shape, {
    depth: 0.125,
    bevelSegments: 3,
    bevelSize: 0.045,
    bevelThickness: 0.045
  });
  const outer = mesh(parent, geo, paint(steel), sign * 2.35 - 0.0625, 0, 0);
  outer.rotation.y = Math.PI / 2;
  outer.material.metalness = 0.53;
  outer.material.roughness = 0.29;
  const path = profile.map(([z, y]) => new T.Vector3(sign * 2.36, y, z + 0.046));
  path.push(path[0]!);
  beam(parent, path, tint, 0.048, 1.3);
  beam(
    parent,
    path.map((p) => p.clone().add(new T.Vector3(-sign * 0.011, 0, 0.033))),
    sign < 0 ? "#ffbac9" : "#abffff",
    0.018,
    1.48
  );
  beam(
    parent,
    path.map((p) => p.clone().add(new T.Vector3(sign * 0.09, 0, -0.01))),
    tint,
    0.018,
    0.7
  );
  const badge = group(parent, sign * 2.46, -0.59, -0.24);
  badge.rotation.y = (sign * Math.PI) / 2;
  const deco = texture(440, 1200, (c) => {
    const swatch = c.createLinearGradient(0, 0, 440, 850);
    swatch.addColorStop(0, "#fb1993");
    swatch.addColorStop(0.58, "#932cf5");
    swatch.addColorStop(1, "#1bcaff");
    c.fillStyle = swatch;
    for (const dir of [-1, 1]) {
      c.save();
      c.translate(220, 535);
      c.scale(1, dir);
      c.transform(1, -0.38, 0, 1, 0, 0);
      for (let i = 0; i < 5; i++) c.fillRect(-220, 230 + i * 54, 440, 43 - i * 8);
      c.restore();
    }
    for (const [j, row] of [
      "00100000100",
      "00010001000",
      "00111111100",
      "01111111110",
      "11101110111",
      "11111111111",
      "10111111101",
      "10100000101",
      "00011011000"
    ].entries())
      for (const [i, pixel] of [...row].entries()) {
        if (pixel === "1") {
          c.fillStyle = "#69fdff";
          c.fillRect(55 + i * 30, 400 + j * 30, 30, 30);
        }
      }
  });
  print(badge, deco, 0, 0, 0, 1.86, 2 * h + 2.49);
  for (const yy of [-h - 2.1, h + 0.83]) {
    for (const zz of [-1.1, 0.73]) {
      const screw = disk(parent, 2.465 * sign, yy, zz, 0.057, 0.02, "#727099", 0, 8);
      screw.rotation.z = Math.PI / 2;
    }
  }
  for (const [z, y] of profile.slice(3, 12)) {
    glow(parent, tint, sign * 2.36, y, z + 0.09, 0.82, 1.08, 0.46);
  }
  glow(parent, tint, sign * 2.36, 0, 1.07, 0.85, 3.75 * h, 0.72);
  glow(parent, tint, sign * 2.36, -h - 1.6, 1.67, 0.66, 2, 0.55);
  glow(parent, tint, sign * 2.36, h + 0.57, 1.28, 0.63, 1.97, 0.65);
}
function coin(parent: T.Object3D, x: number, y: number, z: number, r: number) {
  const token = group(parent, x, y, z);
  token.scale.setScalar(r);
  const face = disk(token, 0, 0, 0, 1, 0.29, "#ff9119", 0.28, 12);
  face.rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) {
    disk(token, 0, 0, side * 0.16, 0.79, 0.05, "#ed6f08", 0.32, 12).rotation.x = Math.PI / 2;
    mesh(token, new T.TorusGeometry(0.9, 0.109, 6, 12), paint("#ffdf49", 0.48), 0, 0, side * 0.162);
    block(token, "#ffdd2e", 0, 0, side * 0.21, 0.28, 1.04, 0.105, 0.018, 0.45);
    block(token, "#fff290", -0.105, 0, side * 0.265, 0.07, 1, 0.036, 0.01, 0.7);
  }
  token.rotation.x = 0.21;
  token.rotation.z = -0.42;
  glow(token, "#ffb317", 0, 0, 0, 3.6, 3.6, 0.38);
  return token;
}

function backPanel(parent: T.Group, h: number) {
  const back = group(parent, 0, -0.65, -1.412);
  back.rotation.y = Math.PI;
  const parts = group(back);
  block(parts, "#16142f", 0, 0, 0, 4.27, 2 * h + 3.06, 0.082, 0.04);
  for (const x of [-1.96, 1.96]) {
    for (const y of [-h - 1.36, 0, h + 1.36]) {
      disk(parts, x, y, 0.048, 0.057, 0.024, "#80789c", 0.12, 8).rotation.x = Math.PI / 2;
      block(parts, black, x, y, 0.064, 0.071, 0.016, 0.009, 0).rotation.z = 0.73;
    }
    for (const y of [-h - 0.94, h + 0.94]) {
      for (let i = 0; i < 4; i++)
        block(parts, black, x * 0.442, y + i * 0.105 - 0.155, 0.138, 1.56, 0.066, 0.213, 0.03);
    }
  }
  block(parts, black, 0, 0, 0.065, 3.54, 2.52, 0.087, 0.042);
  block(parts, "#221e45", 0, 0, 0.11, 3.38, 2.36, 0.018, 0.009);
  // Secret stamp visible only when the cabinet is turned all the way around.
  block(parts, "#080516", 0, 0.32, 0.14, 1.86, 0.94, 0.06, 0.03);
  block(parts, pink, 0, 0.621, 0.184, 1.97, 0.197, 0.06, 0.027, 0.41);
  block(parts, "#ffca44", 0, 0.241, 0.179, 1.52, 0.39, 0.066, 0.029, 0.44);
  for (const x of [-0.39, 0.39]) block(parts, black, x, 0.241, 0.225, 0.115, 0.246, 0.05, 0.01);
  bake(parts);
  const stamp = texture(768, 96, (c) => {
    c.fillStyle = "#7dfaff";
    c.font = '47px "Press Start 2P",monospace';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("TRUST NO ONE", 384, 53);
  });
  print(back, stamp, 0, -0.632, 0.144, 3.36, 0.42);
  frame(back, 0.14, 0, 3.52, 2.51, 0.079, "#7043de", 0.016, 0.9);
}

// A recessed pair of slot grilles and a backlit metal lightbox.
function marquee(cabinet: T.Group, h: number) {
  const box = group(cabinet, 0, h + 0.61, 0);
  block(box, steel, 0, -0.015, -0.03, 4.59, 0.938, 2.32, 0.08);
  block(box, black, 0, 0, 1.08, 4.49, 0.855, 0.147, 0.072);
  frame(box, 1.153, 0, 4.366, 0.78, 0.073, "#654bba", 0.013, 0.55);
  // Light pools behind the letters catch the lower lip and inner corners.
  const wash = texture(1024, 200, (c) => {
    const g = c.createLinearGradient(0, 0, 1024, 200);
    g.addColorStop(0, "#220c32");
    g.addColorStop(0.24, "#350e35");
    g.addColorStop(0.65, "#181339");
    g.addColorStop(1, "#081e3a");
    c.fillStyle = g;
    c.fillRect(0, 0, 1024, 200);
    backlight(c, 1024, 200, 0.79);
    c.fillStyle = "#05031768";
    for (let i = 0; i < 200; i += 5) c.fillRect(0, i, 1024, 2);
  });
  print(box, wash, 0, 0, 1.155, 4.28, 0.72);
  for (const d of [-1, 1]) {
    const tint = d < 0 ? pink : cyan;
    const grille = group(box, 1.78 * d, 0, 1.164);
    const parts = group(grille);
    for (let i = 0; i < 8; i++) {
      const len = 0.34 - Math.abs(i - 3.5) * 0.021;
      block(parts, "#4c4365", 0, 0.052 * (i - 3.5) - 0.007, 0, len, 0.036, 0.014, 0.006);
      block(parts, "#030210", 0, 0.052 * (i - 3.5), 0.004, len + 0.003, 0.033, 0.016, 0.008);
    }
    for (const y of [-0.3, 0.3]) {
      disk(parts, d * 0.31, y, 0, 0.035, 0.02, "#625b84", 0.14, 12).rotation.x = Math.PI / 2;
      block(parts, black, d * 0.31, y, 0.013, 0.043, 0.01, 0.004, 0).rotation.z = d * 0.78;
      for (let j = 0; j < 3; j++)
        block(
          parts,
          tint,
          d * (0.04 - j * 0.059),
          y,
          0.008,
          0.031,
          0.072,
          0.014,
          0.004,
          0.95
        ).rotation.z = -0.42;
    }
    bake(parts);
    glow(box, tint, d * 0.88, 0, 1.167, 2.5, 1.14, 0.36);
    glow(box, tint, d * 1.98, 0.02, 1.166, 0.35, 1.16, 0.22);
  }
  const sign = group(box, 0, 0, 1.168);
  sign.scale.setScalar(0.785);
  const lights = makeWordmark(sign);
  block(box, steel, 0, 0.459, 1.072, 4.59, 0.074, 0.183, 0.034);
  block(box, "#9171cf", 0, 0.478, 1.167, 4.54, 0.013, 0.014, 0.005, 0.5);
  block(box, "#0e0b26", 0, -0.483, 0.697, 4.6, 0.128, 0.974, 0.055);
  block(box, "#926fd8", 0, -0.506, 1.167, 4.42, 0.012, 0.023, 0.004, 0.53);
  return lights;
}

export function makeCabinet(scene: T.Scene, h: number) {
  const portrait = h > 2;
  const root = group(scene);
  const cabinet = group(root);
  block(cabinet, shell, 0, -0.665, -0.65, 4.62, h * 2 + 3.29, 1.52, 0.11);
  backPanel(cabinet, h);
  for (const d of [-1, 1]) panel(cabinet, d, h);
  const letters = marquee(cabinet, h);

  // The glass plane and the live DOM share one coordinate system.
  block(cabinet, black, 0, 0, 0.12, 4.59, h * 2 + 0.38, 0.94, 0.13);
  frame(cabinet, 0.575, 0, 4.404, h * 2 + 0.171, 0.196, "#382274", 0.065, 0.24);
  frame(cabinet, 0.602, 0, 4.292, h * 2 + 0.084, 0.161, "#af5aff", 0.014, 0.8);
  // The phosphor behind the scrolling guide stays inside the same bezel.
  const backing = texture(768, 768, (c) => {
    const fill = c.createRadialGradient(400, 220, 10, 384, 324, 580);
    fill.addColorStop(0, "#221343");
    fill.addColorStop(0.68, "#0e0a2b");
    fill.addColorStop(1, "#07041b");
    c.fillStyle = fill;
    c.fillRect(0, 0, 768, 768);
    for (let i = 0; i < 150; i++) {
      c.fillStyle = i % 2 ? "#7969ce54" : "#f2cff539";
      c.fillRect((i * 347.21) % 768, (i * i * 39.73) % 768, 2, 2);
    }
  });
  const tube = print(cabinet, backing, 0, 0, 0.599, 4.21, h * 2);
  tube.material.transparent = false;
  tube.material.depthWrite = true;
  // Render the live cast into the CRT itself. This keeps silhouettes within
  // its rim even on edge and avoids a second WebGL context on mobile.
  const game = new T.Scene();
  const background = screenArt(portrait);
  game.background = background;
  game.environment = scene.environment;
  game.environmentIntensity = scene.environmentIntensity;
  for (const light of scene.children) if (light instanceof T.Light) game.add(light.clone());
  const distance = portrait ? 18 : 13;
  const lens = new T.PerspectiveCamera(
    T.MathUtils.radToDeg(2 * Math.atan(h / distance)),
    4.21 / (h * 2),
    0.1,
    50
  );
  lens.position.set(0, 0, distance + 0.605);
  const targetWidth = portrait ? 706 : 1280;
  const target = new T.WebGLRenderTarget(targetWidth, Math.round((targetWidth * 2 * h) / 4.21), {
    colorSpace: T.SRGBColorSpace,
    depthBuffer: true
  });
  const screen = print(cabinet, target.texture, 0, 0, 0.605, 4.21, h * 2);
  screen.material.toneMapped = false;
  screen.material.transparent = false;
  screen.material.depthWrite = true;
  function scroll(fraction: number) {
    // Clip the moving picture at the upper edge without stretching it.
    const visible = 1 - T.MathUtils.clamp(fraction, 0, 1);
    screen.visible = visible > 0.001;
    screen.position.y = h * (1 - visible);
    screen.scale.y = visible;
    target.texture.repeat.y = visible;
  }

  // Stage the figures on the sunlit part of the virtual landscape.
  const cast = [
    {
      id: "8-bit-bunny",
      x: portrait ? -1.13 : 0.282,
      y: portrait ? -0.476 : -0.58,
      z: 0.997,
      s: portrait ? 0.64 : 0.362,
      turn: 0.24
    },
    {
      id: "retro-rex",
      x: portrait ? 1.11 : 1.581,
      y: portrait ? -0.462 : -0.563,
      z: 1.004,
      s: portrait ? 0.683 : 0.383,
      turn: -0.58
    },
    {
      id: "neon-ninja",
      x: portrait ? 0 : 0.91,
      y: portrait ? -0.669 : -0.71,
      z: portrait ? 1.71 : 1.425,
      s: portrait ? 0.866 : 0.507,
      turn: -0.12
    }
  ].map(({ id, x, y, z, s, turn }) => {
    const seat = group(game, x, y, z);
    seat.scale.setScalar(s);
    // A soft grounding shadow projected onto the game's grid.
    const shade = texture(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "#09031eff");
      g.addColorStop(0.65, "#10062df5");
      g.addColorStop(1, "#0a052000");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
    print(seat, shade, 0, -0.016, -0.05, 2.54, 0.315);
    const toy = character(id);
    seat.add(toy);
    toy.rotation.y = turn;
    return { head: toy.getObjectByName("head") };
  });
  const base = group(cabinet, 0, -h + 0.64, 0);
  const buttonPanel = group(base, 0, -1.078, 1.39);
  buttonPanel.rotation.x = 0.19;
  block(buttonPanel, steel, 0, 0, 0, 4.595, 0.34, 1.42, 0.066);
  const deck = block(buttonPanel, "#0e0e29", 0, 0.162, 0, 4.42, 0.057, 1.32, 0.026);
  deck.material.metalness = 0.64;
  deck.material.roughness = 0.21;
  const spill = texture(512, 160, (c) => {
    for (const [x, y, r, color] of [
      [7, 115, 130, "#f80a64"],
      [496, 50, 127, "#248afa"],
      [335, 100, 55, "#fe0069"],
      [396, 84, 54, "#00fac2"]
    ] as const) {
      const gradient = c.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, color + "bb");
      gradient.addColorStop(0.4, color + "38");
      gradient.addColorStop(1, color + "00");
      c.fillStyle = gradient;
      c.fillRect(0, 0, 512, 160);
    }
  });
  const reflections = print(buttonPanel, spill, 0, 0.196, 0, 4.4, 1.3);
  reflections.rotation.x = -Math.PI / 2;
  reflections.material.blending = T.AdditiveBlending;
  block(buttonPanel, "#9753ff", 0, 0.083, 0.706, 4.51, 0.023, 0.02, 0.01, 1.2);
  for (const dir of [-1, 1]) {
    block(
      buttonPanel,
      dir < 0 ? pink : cyan,
      dir * 1.56,
      0.199,
      0.623,
      1.1,
      0.014,
      0.026,
      0.004,
      1.05
    );
    block(
      buttonPanel,
      dir < 0 ? pink : cyan,
      dir * 2.11,
      0.199,
      0.09,
      0.028,
      0.015,
      1.08,
      0.005,
      1
    );
  }
  // Real shaft, grip, compression rings and recessed keycaps.
  const stick = group(buttonPanel, -1.765, 0.211, 0.383);
  stick.scale.setScalar(portrait ? 0.758 : 0.65);
  contact(stick, 0.06, 0, 0.02, 1.28, 0.97);
  disk(stick, 0, 0.064, 0, 0.34, 0.125, black);
  disk(stick, 0, 0.119, 0, 0.32, 0.034, pink, 0.77);
  disk(stick, 0, 0.153, 0, 0.265, 0.07, steel);
  const pivot = group(stick, 0, 0.16, 0);
  disk(pivot, 0, 0.2, 0, 0.078, 0.416, "#a69fb7");
  disk(pivot, 0, 0.058, 0, 0.125, 0.11, black);
  const grip = orb(pivot, "#f50042", 0, 0.46, 0, 0.548, 0.548, 0.548, 0.14);
  grip.material.roughness = 0.15;
  grip.material.metalness = 0.3;
  orb(pivot, "#fff4e8", -0.091, 0.617, 0.201, 0.066, 0.059, 0.046, 0.68);
  const keys = [pink, "#00fac2", "#3080ff"].map((color, i) => {
    const x = 0.65 + i * 0.552,
      z = 0.16 - Math.sin(i * 0.9) * 0.26;
    contact(buttonPanel, x, 0.208, z, 0.76, 0.76);
    disk(buttonPanel, x, 0.247, z, 0.259, 0.095, "#090819");
    disk(buttonPanel, x, 0.302, z, 0.228, 0.045, color, 0.58);
    disk(buttonPanel, x, 0.333, z, 0.214, 0.032, "#120a27");
    const keycap = group(buttonPanel, x, 0, z);
    disk(keycap, 0, 0.374, 0, 0.198, 0.087, color, 0.31);
    const lamp = disk(keycap, 0, 0.423, 0, 0.167, 0.016, color, 0.87);
    const halo = glow(keycap, color, 0, 0.427, 0, 0.85, 0.51, 0.33);
    return { lamp, halo, keycap };
  });
  const face = group(base, 0, -2.22, 0);
  block(face, shell, 0, 0, 0.52, 4.58, 1.5, 1.935, 0.075);
  block(face, steel, 0, 0.65, 1.63, 4.58, 0.52, 0.9, 0.047);
  block(face, black, 0, 0.67, 2.077, 3.05, 0.399, 0.075, 0.035);
  const startLabel = texture(768, 96, (c) => {
    c.fillStyle = "#ffda45";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = '46px "Press Start 2P",monospace';
    c.shadowColor = "#ff9200";
    c.shadowBlur = 15;
    c.fillText("PRESS START", 384, 51);
    for (const x of [70, 698]) {
      c.beginPath();
      c.moveTo(x, 29);
      c.lineTo(x, 67);
      c.lineTo(x + Math.sign(380 - x) * 23, 48);
      c.fill();
    }
  });
  const prompt = print(face, startLabel, 0, 0.675, 2.121, 2.86, 0.36);
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      block(
        face,
        dir === -1 ? pink : cyan,
        dir * (1.71 + i * 0.118),
        0.675,
        2.086,
        0.06,
        0.219,
        0.026,
        0.009,
        0.63
      ).rotation.z = -0.35;
    for (let j = 0; j < 6; j++)
      block(face, black, dir * 1.405, -0.477 + j * 0.102, 1.5, 0.95, 0.056, 0.069, 0.023);
    block(face, dir < 0 ? pink : cyan, dir * 2.12, -0.17, 1.484, 0.025, 0.862, 0.031, 0.011, 0.64);
    block(face, black, dir * 1.92, -0.806, 0.25, 0.58, 0.21, 2.28, 0.076);
  }
  block(face, black, 0, -0.225, 1.5, 1.196, 0.86, 0.103, 0.071);
  frame(face, 1.56, -0.225, 1.075, 0.75, 0.062, "#343456", 0.018, 0.08);
  for (const x of [-0.235, 0.235]) {
    block(face, "#940c44", x, -0.177, 1.573, 0.284, 0.45, 0.105, 0.027, 0.33);
    block(face, "#ff2757", x, -0.156, 1.633, 0.2, 0.327, 0.042, 0.016, 0.8);
    block(face, black, x, -0.155, 1.661, 0.055, 0.239, 0.026, 0.009);
    glow(face, "#ff0f58", x, -0.155, 1.71, 0.69, 0.74, 0.39);
  }
  contact(root, 0, -h - 2.48, 0, 7.99, 5.81);
  glow(root, "#873cff", 0.27, -h - 2.39, 1.34, 6.11, 0.72, 0.74);
  const coins = portrait
    ? []
    : [coin(root, -3.104, 0.879, 0.17, 0.163), coin(root, 3.126, -0.534, 0.197, 0.194)];
  function tick(
    renderer: T.WebGLRenderer,
    time: number,
    turn: number,
    look: number,
    tilt: number,
    activeKey: number
  ) {
    // At rest the pixels stay registered to the glass. Pull back while
    // inspecting the sides so the full object and its back come into view.
    const orbit = T.MathUtils.smoothstep(Math.abs(Math.sin(turn / 2)), 0.011, 0.648);
    root.scale.setScalar(1 - orbit * (portrait ? 0.24 : 0.338));
    root.position.y = 0.26 * orbit;
    cabinet.rotation.y = turn;
    pivot.rotation.z = 0.14 + look * 0.33;
    pivot.rotation.x = -0.14 + tilt * 0.18;
    const hover = T.MathUtils.smoothstep(-tilt, 0.45, 0.61);
    letters(time, look, hover, portrait);
    for (const [index, { keycap, lamp, halo }] of keys.entries()) {
      const active = activeKey === index;
      lamp.material.emissiveIntensity = active ? 2.45 : 0.87;
      halo.material.opacity = active ? 0.91 : 0.33;
      keycap.position.y = active ? -0.036 : 0;
    }
    prompt.material.opacity = 0.93 + Math.sin(time * 3) * 0.07;
    for (const [i, { head }] of cast.entries()) {
      if (head) {
        head.rotation.y = 0.076 * Math.sin(time * 0.86 + i) + look * 0.22;
        head.rotation.x = 0.021 * Math.sin(time * 1.64 + i) + tilt * 0.092;
      }
    }
    if (screen.visible && Math.cos(turn) > -0.06) {
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(game, lens);
      renderer.setRenderTarget(previous);
    }
    for (const [i, token] of coins.entries()) {
      token.rotation.y = Math.sin(i * 3.8 + time * 0.89 + 0.75) * 0.99;
      token.position.y = (i ? -0.534 : 0.879) + 0.083 * Math.sin(i + time * 1.31);
    }
  }
  function dispose() {
    disposeTree(game);
    background.dispose();
    target.dispose();
  }
  return { root, screen: tube, grip, prompt, tick, scroll, dispose };
}
