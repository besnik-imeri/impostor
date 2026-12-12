import type { CanvasTexture } from "three";
import { texture } from "./finish";

type Canvas = CanvasRenderingContext2D;
type Stop = [number, string];
const horizon = 211;
const screens = new Map<boolean, CanvasTexture>();

function gradient(c: Canvas, from: number, to: number, stops: Stop[], horizontal = false) {
  const ramp = horizontal
    ? c.createLinearGradient(from, 0, to, 0)
    : c.createLinearGradient(0, from, 0, to);
  for (const [at, color] of stops) ramp.addColorStop(at, color);
  return ramp;
}

function haze(c: Canvas, x: number, y: number, w: number, h: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0, color);
  glow.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = glow;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function sky(c: Canvas, random: () => number) {
  c.fillStyle = gradient(c, -407, horizon, [
    [0, "#050417"],
    [0.34, "#191053"],
    [0.6, "#541695"],
    [0.79, "#b81b99"],
    [1, "#fc5286"]
  ]);
  c.fillRect(-1340, -720, 2100, 960);
  haze(c, -323, -52, 382, 291, "#3933ed82");
  haze(c, 450, -191, 377, 321, "#133ab2b8");
  haze(c, 0, 30, 530, 424, "#ff145ced");
  haze(c, 0, 76, 434, 302, "#ff486882");

  for (let i = 0; i < 245; i++) {
    const x = Math.round(random() * 1290 - 750);
    const y = Math.round(random() * 489 - 410);
    if (Math.hypot(x, y) < 251) continue;
    c.fillStyle = i % 3 ? "#ffe8ff91" : "#6aeaffae";
    const side = i % 11 === 0 ? 5 : 2 + (i % 2);
    c.fillRect(x, y, side, side);
  }
  for (const [x, y, a] of [
    [-479, -195, 3],
    [-328, -159, 4],
    [-379, -49, 2],
    [-196, -254, 2],
    [211, -224, 3],
    [339, -149, 2],
    [421, -198, 4],
    [299, -81, 3],
    [521, -254, 3]
  ] as const) {
    const color = x % 2 ? "#52edff" : "#ff93f7";
    haze(c, x, y, 9 * a, 9 * a, color + "8f");
    c.fillStyle = color;
    c.fillRect(x - a / 2, y - a * 4.5, a, a * 9);
    c.fillRect(x - a * 3.5, y - a / 2, a * 7, a);
    c.fillStyle = "#fffde6";
    c.fillRect(x - a, y - a, a * 2, a * 2);
  }

  // Wide, broken bands of sunset cloud, drawn behind the disk.
  for (let i = 0; i < 38; i++) {
    const x = (random() * 293 + 177) * (i % 2 ? 1 : -1);
    const y = Math.round(44 * random() - 24) * 4;
    const w = Math.round(14 * random() + 5) * 4;
    c.fillStyle = i % 2 ? "#ff638e58" : "#ff72dc48";
    c.fillRect(x - w / 2, y, w, 4);
    c.fillRect(x - w / 3, y - 4, w / 2, 4);
  }
}

function sunset(c: Canvas) {
  haze(c, 0, -64, 336, 258, "#ff673bcc");
  const sun = gradient(c, -245, 245, [
    [0, "#fffbb3"],
    [0.13, "#ffdf43"],
    [0.35, "#ff8424"],
    [0.55, "#ff3657"],
    [0.75, "#ff0c90"],
    [1, "#ed0adc"]
  ]);
  c.save();
  c.beginPath();
  c.arc(0, 0, 245, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = gradient(c, -245, 245, [
    [0, "#ff8141"],
    [0.39, "#b41f78"],
    [1, "#5b128a"]
  ]);
  c.fillRect(-246, -246, 492, 492);
  c.fillStyle = sun;
  c.fillRect(-246, -246, 492, 78);
  for (let i = 0; i < 15; i++) {
    const gap = 3 + i * 1.42;
    const y = -168 + i * 29 + gap;
    c.fillStyle = sun;
    c.fillRect(-246, y, 492, 29 - gap);
    c.fillStyle = "#fff6ad69";
    c.fillRect(-246, y, 492, 1.8);
  }
  c.restore();
}

// A pair of folded ridges with a valley behind the cast. Heights are measured
// up from the horizon. Each subsequent row projects toward the valley floor.
function mountains(c: Canvas, distant: boolean, random: () => number) {
  const peaks = distant
    ? [
        98, 157, 129, 212, 190, 275, 246, 322, 244, 286, 220, 242, 179, 156, 111, 135, 81, 72, 48,
        69, 106, 82, 132, 203, 177, 242, 291, 233, 324, 275, 248, 283, 163, 203, 137, 123, 98
      ]
    : [
        82, 129, 98, 141, 132, 157, 112, 192, 226, 161, 188, 128, 102, 134, 85, 59, 48, 22, 17, 26,
        43, 76, 108, 90, 153, 191, 148, 212, 153, 165, 184, 143, 128, 109, 98, 72, 55
      ];
  const rows = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;
    return peaks.map((height, j) => {
      const x = (j - 18) * 39;
      const shift = Math.sin(j * 0.68) * 23 - x * 0.132;
      return [x + t * shift, horizon - (1 - t) * (height + (i ? random() * 14 - 7 : 0))] as const;
    });
  });
  const ridge = rows[0]!;
  c.beginPath();
  c.moveTo(-750, horizon);
  for (const [x, y] of ridge) c.lineTo(x, y);
  c.lineTo(750, horizon);
  c.closePath();
  c.fillStyle = distant
    ? gradient(c, -110, horizon, [
        [0, "#65228d"],
        [0.58, "#511286"],
        [1, "#e93cab"]
      ])
    : gradient(c, -20, horizon, [
        [0, "#241150"],
        [0.68, "#150944"],
        [1, "#431773"]
      ]);
  c.fill();
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const row = rows[i]!,
      next = rows[i + 1]!;
    for (let j = 0; j < row.length - 1; j++) {
      c.moveTo(...row[j]!);
      c.lineTo(...next[j]!);
      c.lineTo(...row[j + 1]!);
      c.lineTo(...row[j]!);
    }
  }
  c.lineWidth = distant ? 1.15 : 1.55;
  c.strokeStyle = distant ? "#fe71ef9e" : "#9441fdaa";
  c.stroke();
  c.beginPath();
  for (const [x, y] of ridge) c.lineTo(x, y);
  c.lineJoin = "bevel";
  c.strokeStyle = distant ? "#ff3ad6" : "#7b28ff";
  c.globalAlpha = 0.38;
  c.lineWidth = 9;
  c.stroke();
  c.globalAlpha = 1;
  c.strokeStyle = distant ? "#ffbcf2" : "#d684ff";
  c.lineWidth = 2.7;
  c.stroke();
}

function floor(c: Canvas) {
  c.fillStyle = gradient(c, horizon, 555, [
    [0, "#782aa7"],
    [0.16, "#321165"],
    [0.57, "#15063c"],
    [1, "#06071d"]
  ]);
  c.fillRect(-1340, horizon, 2100, 1000);
  haze(c, 0, horizon, 423, 219, "#ff1a8da4");
  c.beginPath();
  for (let i = -38; i <= 38; i++) {
    c.moveTo(i * 22, horizon);
    c.lineTo(i * 175, 601);
  }
  for (let i = 0; i < 12; i++) {
    const y = horizon + 5 + i * 4.9 + i * i * 2.85;
    c.moveTo(-1330, y);
    c.lineTo(720, y);
  }
  c.lineWidth = 2;
  c.strokeStyle = gradient(
    c,
    -592,
    520,
    [
      [0, "#6052ef"],
      [0.28, "#af34f7"],
      [0.48, "#ff52bc"],
      [0.72, "#c130ff"],
      [1, "#378aff"]
    ],
    true
  );
  c.stroke();
  c.fillStyle = "#ffafff";
  c.fillRect(-660, horizon - 1.5, 1320, 3);
  haze(c, 0, horizon, 549, 33, "#ff68cda8");
}

export function screenArt(portrait: boolean): CanvasTexture {
  const cached = screens.get(portrait);
  if (cached) return cached;
  const width = portrait ? 630 : 1770;
  const height = portrait ? 1600 : 1000;
  const map = texture(Math.round((width * height) / 1000), height, (c) => {
    let seed = 396;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    c.scale(height / 1000, height / 1000);
    c.save();
    c.translate(width * (portrait ? 0.5 : 0.735), portrait ? 395 : 420);
    if (portrait) c.scale(0.567, 0.567);
    sky(c, random);
    sunset(c);
    mountains(c, true, random);
    mountains(c, false, random);
    floor(c);
    c.restore();
    // Reserve calm regions for the live controls. Never bake instructions into the glass.
    if (!portrait) {
      c.fillStyle = gradient(
        c,
        0,
        width,
        [
          [0, "#07051ffc"],
          [0.3, "#090623fa"],
          [0.39, "#0b0625ee"],
          [0.5, "#0c062474"],
          [0.602, "#0c062400"]
        ],
        true
      );
      c.fillRect(0, 0, width, 1000);
    }
    c.fillStyle = gradient(
      c,
      0,
      1000,
      portrait
        ? [
            [0, "#04041aff"],
            [0.185, "#080524e8"],
            [0.258, "#0d07283a"],
            [0.32, "#0d072800"],
            [0.525, "#06051e00"],
            [0.63, "#080420ee"],
            [0.735, "#080421fe"],
            [1, "#06051b"]
          ]
        : [
            [0, "#04041afa"],
            [0.111, "#06041bcd"],
            [0.19, "#07052100"],
            [0.72, "#06051e00"],
            [0.863, "#06051eae"],
            [0.928, "#06051ef7"],
            [1, "#040317"]
          ]
    );
    c.fillRect(0, 0, width, 1000);
    c.fillStyle = "#09032627";
    for (let y = 0; y < 1000; y += 5) c.fillRect(0, y, width, 1.7);
  });
  screens.set(portrait, map);
  map.addEventListener("dispose", () => {
    screens.delete(portrait);
  });
  return map;
}
