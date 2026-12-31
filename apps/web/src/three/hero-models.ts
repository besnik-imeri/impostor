import { ExtrudeGeometry, Group, Mesh, Shape, type Object3D } from "three";
import { block, group, paint } from "./sculpt";

const sides = [-1, 1] as const;
const ink = "#09091a";
const graphite = "#1f2136";
const aqua = "#12faff";
const magenta = "#ff277c";
const milk = "#fff4e9";

export function heroModel(id: string): Group | undefined {
  switch (id) {
    case "neon-ninja":
      return ninja();
    case "8-bit-bunny":
      return bunny();
    case "glitch-cat":
      return cat();
    case "retro-rex":
      return rex();
    case "cyber-fox":
      return fox();
  }
}

/** Raised pixel details with tiny catches of light along the edges. */
function relief(
  parent: Object3D,
  color: string,
  x: number,
  y: number,
  z: number,
  outline: [number, number][],
  depth: number,
  bevel = 0.008,
  glow = 0
) {
  const shape = new Shape();
  for (const [i, [u, v]] of outline.entries()) {
    if (i === 0) shape.moveTo(u, v);
    else shape.lineTo(u, v);
  }
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    bevelSegments: 2,
    bevelSize: bevel,
    bevelThickness: bevel
  });
  const mesh = new Mesh(geometry, paint(color, glow));
  mesh.position.set(x, y, z - depth / 2);
  parent.add(mesh);
  return mesh;
}

function head(parent: Group, y: number, z = 0) {
  const pivot = group(parent, 0, y, z);
  pivot.name = "head";
  return pivot;
}

/** Rounded jacket with a level cut across the bottom of the bust. */
function shoulders(parent: Group, torso: string, sleeves = torso, width = 1) {
  const body = group(parent);
  body.scale.x = width;
  block(body, torso, 0, 0.35, 0, 1.06, 0.7, 0.86, 0.19);
  block(body, torso, 0, 0.11, 0, 1, 0.22, 0.82, 0.09);
  for (const s of sides) {
    block(body, sleeves, s * 0.591, 0.317, 0, 0.438, 0.62, 0.653, 0.182).rotation.z = s * 0.31;
    block(body, sleeves, s * 0.646, 0.127, 0.012, 0.412, 0.254, 0.626, 0.089);
  }
  return body;
}

// The scarf is cut around the hood, with a square knot and two loose pennants.
function scarf(parent: Group, color: string, y: number, height: number, inset: number) {
  const w = 0.741 - inset;
  const d = 0.664 - inset;
  const r = 0.4;
  const shape = new Shape()
    .moveTo(-w + r, d)
    .lineTo(w - r, d)
    .absarc(w - r, d - r, r, Math.PI / 2, 0, true)
    .lineTo(w, -d + r)
    .absarc(w - r, -d + r, r, 0, -Math.PI / 2, true)
    .lineTo(-w + r, -d)
    .absarc(-w + r, -d + r, r, -Math.PI / 2, -Math.PI, true)
    .lineTo(-w, d - r)
    .absarc(-w + r, d - r, r, Math.PI, Math.PI / 2, true);
  const geometry = new ExtrudeGeometry(shape, {
    depth: height,
    curveSegments: 5,
    bevelSegments: 2,
    bevelThickness: 0.009,
    bevelSize: 0.009
  });
  const band = new Mesh(geometry, paint(color, 0.1));
  band.rotation.x = -Math.PI / 2;
  band.position.y = y - height / 2;
  parent.add(band);
}

function ninja() {
  const root = new Group();
  shoulders(root, "#202039", "#27243c");
  block(root, ink, 0, 0.525, 0, 1.08, 0.26, 0.95, 0.105);
  block(root, "#32162e", 0, 0.37, -0.41, 1.44, 0.53, 0.41, 0.13);
  block(root, "#64203b", 0, 0.402, -0.583, 0.951, 0.213, 0.094, 0.046);
  block(root, "#ff2861", 0, 0.322, -0.623, 0.104, 0.104, 0.045, 0.018).rotation.z = Math.PI / 4;
  for (const s of sides) {
    block(root, "#c11647", s * 0.61, 0.39, -0.44, 0.26, 0.45, 0.39, 0.1);
    block(root, ink, s * 0.448, 0.17, 0.34, 0.04, 0.32, 0.045, 0.014).rotation.z = s * 0.17;
  }
  const h = head(root, 1.285);
  block(h, "#211e35", 0, 0, 0, 1.434, 1.43, 1.263, 0.415);
  block(h, "#0b0913", 0, -0.076, 0.555, 1.099, 0.412, 0.199, 0.089);
  block(h, "#dc701c", 0, -0.071, 0.634, 1.004, 0.313, 0.09, 0.042);
  block(h, "#ffbd46", 0, -0.085, 0.658, 0.981, 0.285, 0.057, 0.028, 0.34);
  for (const s of sides) {
    block(h, "#100d19", s * 0.237, -0.081, 0.69, 0.111, 0.184, 0.026, 0.008);
  }
  scarf(h, "#150d22", 0.2, 0.25, 0.005);
  scarf(h, "#ce134a", 0.205, 0.174, -0.011);
  scarf(h, "#ff2861", 0.222, 0.106, -0.019);
  scarf(h, "#ff5380", 0.265, 0.018, -0.023);
  const knot = group(h, -0.685, 0.199, -0.205);
  block(knot, "#dd0c4e", 0, 0, 0, 0.267, 0.24, 0.267, 0.068);
  for (const s of sides) {
    const tail = group(knot, -0.05, 0, s * 0.021);
    tail.rotation.z = s === 1 ? -0.33 : 0.66;
    tail.rotation.y = -0.4;
    block(tail, "#ab1649", -0.217, 0, 0, 0.502, 0.153, 0.131, 0.034);
    block(tail, "#f6215b", -0.285, 0.027, 0.031, 0.36, 0.091, 0.084, 0.024);
    block(tail, "#ff5281", -0.391, 0.057, 0.058, 0.125, 0.038, 0.04, 0.012);
  }
  return root;
}

function bunny() {
  const root = new Group();
  shoulders(root, milk, "#ffefe5", 0.87);
  block(root, milk, 0, 0.164, -0.439, 0.302, 0.302, 0.291, 0.142);
  const h = head(root, 0.953);
  block(h, milk, 0, 0, 0, 1.431, 1.145, 1.173, 0.368);
  for (const s of sides) {
    const ear = group(h, s * 0.344, 0.824, -0.077);
    ear.rotation.z = -s * 0.052;
    block(ear, milk, 0, 0, 0, 0.409, 0.949, 0.365, 0.176);
    block(ear, "#f67a9e", 0, -0.026, 0.153, 0.202, 0.608, 0.093, 0.046);
    block(ear, "#ff96b0", 0, -0.095, 0.194, 0.134, 0.432, 0.031, 0.015);
  }
  // Two stepped, pixel-cut lenses, with an L-shaped specular glint on each.
  block(h, ink, 0, 0.135, 0.571, 1.153, 0.088, 0.148, 0.014);
  for (const s of sides) {
    const lens = group(h, s * 0.306, 0.068, 0.607);
    lens.rotation.y = s * 0.133;
    relief(
      lens,
      "#0d0b1a",
      0,
      0,
      0,
      [
        [-0.251, 0.117],
        [0.251, 0.117],
        [0.251, -0.068],
        [0.196, -0.068],
        [0.196, -0.127],
        [0.132, -0.127],
        [0.132, -0.182],
        [-0.132, -0.182],
        [-0.132, -0.127],
        [-0.196, -0.127],
        [-0.196, -0.068],
        [-0.251, -0.068]
      ],
      0.126
    );
    block(lens, "#202237", 0, 0.097, 0.069, 0.478, 0.029, 0.015, 0.005);
    block(lens, "#fffafa", -0.104, 0.03, 0.075, 0.11, 0.052, 0.02, 0.004, 0.52);
    block(lens, "#d4e4ff", -0.133, -0.021, 0.075, 0.052, 0.052, 0.02, 0.004, 0.39);
    block(h, ink, s * 0.606, 0.123, 0.492, 0.345, 0.11, 0.137, 0.027).rotation.y = s * 0.55;
    block(h, ink, s * 0.712, 0.125, 0.053, 0.097, 0.114, 0.757, 0.033);
    block(h, "#ff2254", s * 0.757, 0.134, 0.237, 0.028, 0.052, 0.208, 0.009);
    block(h, ink, s * 0.083, -0.255, 0.578, 0.137, 0.033, 0.054, 0.012);
    block(h, ink, s * 0.149, -0.226, 0.578, 0.035, 0.063, 0.053, 0.013);
  }
  block(h, ink, 0, -0.197, 0.59, 0.035, 0.125, 0.031, 0.012);
  block(h, "#ff688e", 0, -0.116, 0.608, 0.149, 0.091, 0.097, 0.029);
  return root;
}

function ears(parent: Group, base: string, inset: string, isFox = false) {
  for (const s of sides) {
    const ear = group(parent, s * 0.422, 0.449, -0.024);
    ear.rotation.y = s * 0.329;
    relief(
      ear,
      base,
      0,
      0,
      0,
      [
        [-s * 0.271, 0.067],
        [s * 0.125, 0.488],
        [s * 0.198, 0.488],
        [s * 0.251, 0.347],
        [s * 0.251, -0.085],
        [-s * 0.235, -0.085]
      ],
      0.293,
      0.045
    );
    relief(
      ear,
      inset,
      0,
      0,
      0.2,
      [
        [-s * 0.163, 0.057],
        [s * 0.139, 0.381],
        [s * 0.156, 0.307],
        [s * 0.156, 0]
      ],
      0.024,
      0.012
    );
    if (isFox) {
      relief(
        ear,
        milk,
        0,
        0,
        0.226,
        [
          [-s * 0.179, 0.049],
          [s * 0.042, 0.228],
          [s * 0.042, 0.144],
          [s * 0.113, 0.197],
          [s * 0.09, 0.009]
        ],
        0.01
      );
    }
  }
}

function cat() {
  const root = new Group();
  shoulders(root, "#282943", "#343653", 0.906);
  block(root, ink, 0, 0.4, 0, 1.095, 0.194, 0.965, 0.092);
  block(root, magenta, 0, 0.367, 0, 0.996, 0.057, 0.993, 0.028, 0.28);
  const fur = "#464667";
  const tail = group(root, -0.608, 0.07, -0.295);
  block(tail, fur, -0.13, 0.086, 0, 0.494, 0.205, 0.199, 0.096);
  block(tail, fur, -0.28, 0.213, 0, 0.215, 0.429, 0.218, 0.105);
  block(tail, fur, -0.201, 0.368, 0, 0.352, 0.209, 0.207, 0.101).rotation.z = 0.389;
  const h = head(root, 1.02);
  block(h, fur, 0, 0, 0, 1.366, 1.236, 1.161, 0.339);
  ears(h, fur, "#ef69bf");
  block(h, ink, 0, 0.455, -0.106, 1.546, 0.438, 0.268, 0.134);
  block(h, "#653b83", 0, 0.646, -0.106, 0.871, 0.103, 0.197, 0.049);
  for (const s of sides) {
    const cup = group(h, s * 0.732, 0.011, -0.062);
    block(cup, ink, 0, 0.242, -0.053, 0.13, 0.605, 0.246, 0.064);
    block(cup, "#191326", -s * 0.033, 0, 0, 0.294, 0.698, 0.655, 0.14);
    block(cup, "#ff35c5", s * 0.093, 0, 0, 0.115, 0.62, 0.612, 0.055, 0.6);
    block(cup, "#211932", s * 0.131, 0, 0, 0.157, 0.549, 0.53, 0.075);
    block(cup, "#7b326e", s * 0.195, 0, 0, 0.079, 0.377, 0.373, 0.039);
    block(cup, "#ff5fdb", s * 0.224, 0, 0, 0.081, 0.293, 0.164, 0.037, 0.65);
    const eye = group(h, s * 0.278, 0.072, 0.575);
    block(eye, "#171433", 0, 0.026, 0, 0.242, 0.354, 0.095, 0.047);
    block(eye, "#171433", 0, 0.061, 0, 0.147, 0.365, 0.092, 0.034);
    block(eye, "#0484db", 0, 0.002, 0.045, 0.192, 0.293, 0.057, 0.028, 0.16);
    block(eye, "#00dfff", 0, -0.018, 0.067, 0.152, 0.249, 0.042, 0.02, 0.68);
    block(eye, "#cdffff", -0.068, 0.043, 0.085, 0.054, 0.06, 0.017, 0.005, 0.8);
    for (const i of [0, 1]) {
      block(
        h,
        "#c6b3be",
        s * 0.472,
        -0.134 - i * 0.065,
        0.558,
        0.135,
        0.03,
        0.023,
        0.009
      ).rotation.y = s * 0.4;
    }
    block(h, ink, s * 0.085, -0.252, 0.572, 0.18, 0.116, 0.092, 0.034);
    block(h, "#ffeadc", s * 0.081, -0.22, 0.608, 0.143, 0.09, 0.073, 0.022).rotation.z = -s * 0.4;
  }
  block(h, "#ff4392", 0, -0.13, 0.606, 0.137, 0.1, 0.095, 0.028, 0.18);
  return root;
}

function foxJacket(root: Group) {
  const jacket = shoulders(root, "#182335", graphite);
  block(jacket, ink, 0, 0.392, -0.406, 0.946, 0.158, 0.126, 0.06);
  block(jacket, aqua, 0, 0.392, -0.467, 0.577, 0.033, 0.025, 0.01, 0.57);
  relief(
    jacket,
    milk,
    0,
    0.32,
    0.417,
    [
      [-0.243, 0.302],
      [0.243, 0.302],
      [0.154, 0.072],
      [0.116, 0.072],
      [0, -0.099],
      [-0.116, 0.072],
      [-0.154, 0.072]
    ],
    0.058,
    0.015
  );
  for (const s of sides) {
    const lapel = group(jacket, s * 0.39, 0.429, 0.192);
    lapel.rotation.z = s * 0.49;
    block(lapel, "#12152a", 0, 0, 0, 0.268, 0.566, 0.569, 0.083);
    block(lapel, "#00bad5", s * 0.04, 0.051, 0.275, 0.052, 0.386, 0.032, 0.015, 0.45);
    block(jacket, ink, s * 0.229, 0.166, 0.406, 0.105, 0.331, 0.121, 0.038);
    block(jacket, "#0cdbea", s * 0.228, 0.145, 0.466, 0.028, 0.265, 0.02, 0.009, 0.64);
    block(jacket, "#2c3549", s * 0.649, 0.343, 0, 0.399, 0.326, 0.699, 0.129).rotation.z =
      s * 0.484;
    block(jacket, "#02e3ff", s * 0.697, 0.359, 0.344, 0.109, 0.04, 0.032, 0.013, 0.59).rotation.z =
      s * 0.484;
  }
}

function fox() {
  const root = new Group();
  foxJacket(root);
  const h = head(root, 1.074);
  const orange = "#f27415";
  block(h, orange, 0, 0, 0, 1.375, 1.162, 1.163, 0.357);
  ears(h, orange, "#241b2a", true);
  block(h, milk, 0, -0.349, 0.182, 1.203, 0.488, 0.913, 0.211);
  for (const s of sides) {
    const cheek = group(h, s * 0.461, -0.31, 0.34);
    cheek.rotation.y = s * 0.49;
    relief(
      cheek,
      milk,
      0,
      0,
      0,
      [
        [-s * 0.179, 0.111],
        [s * 0.313, 0.137],
        [s * 0.234, 0.024],
        [s * 0.292, 0.033],
        [s * 0.185, -0.104],
        [-s * 0.153, -0.146]
      ],
      0.239,
      0.035
    );
  }
  block(h, "#fff3de", 0, -0.354, 0.603, 0.577, 0.332, 0.453, 0.148);
  block(h, orange, 0, -0.184, 0.63, 0.386, 0.23, 0.352, 0.101);
  relief(
    h,
    ink,
    0,
    -0.287,
    0.823,
    [
      [-0.103, 0.044],
      [0.103, 0.044],
      [0.077, -0.018],
      [0.029, -0.059],
      [-0.026, -0.059],
      [-0.077, -0.018]
    ],
    0.056,
    0.017
  );
  block(h, ink, 0, -0.372, 0.828, 0.026, 0.073, 0.018, 0.008);
  for (const s of sides) {
    const smirk = group(h, s * 0.083, -0.394, 0.819);
    smirk.rotation.y = s * 0.128;
    block(smirk, ink, 0, 0, 0, 0.169, 0.027, 0.034, 0.012).rotation.z = s * 0.198;
    block(smirk, ink, s * 0.103, 0.036, -0.007, 0.073, 0.028, 0.032, 0.012).rotation.z = s * 0.674;
    const radio = group(h, s * 0.702, 0.056, -0.024);
    block(radio, ink, -s * 0.041, 0, 0.169, 0.181, 0.286, 0.735, 0.087);
    block(radio, ink, 0, 0, 0, 0.246, 0.491, 0.462, 0.12);
    block(radio, "#33415a", s * 0.09, 0, 0, 0.161, 0.393, 0.385, 0.074);
    block(radio, "#001224", s * 0.135, 0, 0, 0.14, 0.311, 0.328, 0.067);
    block(radio, aqua, s * 0.181, 0, 0, 0.09, 0.151, 0.127, 0.044, 0.69);
    if (s === -1) {
      block(radio, ink, -0.102, 0.224, -0.115, 0.088, 0.592, 0.122, 0.042);
      block(radio, "#ffb319", -0.107, 0.439, -0.114, 0.084, 0.142, 0.122, 0.036, 0.47);
    }
  }
  // Deep smoke-glass visor with a recessed luminous slit.
  block(h, ink, 0, 0.078, 0.478, 1.326, 0.47, 0.389, 0.155);
  block(h, "#33425a", 0, 0.08, 0.588, 1.244, 0.405, 0.218, 0.108);
  block(h, "#07152b", 0, 0.069, 0.625, 1.199, 0.337, 0.177, 0.088);
  block(h, "#04748e", 0, 0.053, 0.713, 0.909, 0.09, 0.023, 0.01, 0.26);
  block(h, aqua, 0, 0.054, 0.727, 0.855, 0.052, 0.014, 0.006, 0.83);
  for (const s of sides) {
    block(h, aqua, s * 0.45, 0.091, 0.723, 0.052, 0.052, 0.018, 0.006, 0.83);
  }
  return root;
}

function rex() {
  const root = new Group();
  const hide = "#459947";
  const lime = "#d4df63";
  const spot = "#227141";
  const mouth = "#430f25";
  shoulders(root, hide, "#388e41", 0.988);
  block(root, hide, 0, 0.632, -0.125, 1.196, 0.954, 1.043, 0.277);
  for (const i of [0, 1, 2, 3]) {
    block(root, lime, 0, 0.099 + i * 0.161, 0.389, 0.685 - i * 0.055, 0.193, 0.213, 0.079);
    block(root, spot, 0, 0.184 + i * 0.245, -0.595, 0.177, 0.241, 0.24, 0.066).rotation.x = -0.529;
  }
  for (const s of sides) {
    block(root, hide, s * 0.595, 0.177, 0.398, 0.316, 0.306, 0.463, 0.122);
    for (const i of [-1, 1]) {
      block(root, "#fff3c8", s * 0.595 + i * 0.065, 0.116, 0.614, 0.082, 0.133, 0.123, 0.039);
    }
  }
  const h = head(root, 1.34, -0.219);
  block(h, hide, 0, 0, 0, 1.346, 1.281, 1.214, 0.382);
  for (const s of sides) {
    block(h, spot, s * 0.664, -0.071, 0.018, 0.052, 0.093, 0.112, 0.023);
    block(h, spot, s * 0.644, -0.215, -0.155, 0.082, 0.076, 0.077, 0.023);
    block(h, "#86ba45", s * 0.263, 0.625, -0.142, 0.145, 0.06, 0.162, 0.028);
    block(h, spot, s * 0.307, 0.007, -0.569, 0.159, 0.151, 0.104, 0.051);
    block(h, spot, s * 0.186, -0.14, -0.591, 0.089, 0.079, 0.077, 0.033);
    // Thin red temples wrap around to the outside of the black lenses.
    block(h, "#77121c", s * 0.657, 0.384, 0.074, 0.095, 0.089, 0.697, 0.041);
    block(h, "#e11e2a", s * 0.618, 0.384, 0.47, 0.121, 0.09, 0.402, 0.04).rotation.y = -s * 0.411;
    const lens = group(h, s * 0.324, 0.321, 0.548);
    lens.rotation.y = s * 0.317;
    block(lens, ink, 0, 0, 0, 0.527, 0.339, 0.213, 0.106);
    block(lens, "#121223", 0, -0.021, 0.047, 0.424, 0.32, 0.158, 0.076);
    block(lens, "#ff3236", -0.092, 0.066, 0.127, 0.132, 0.052, 0.025, 0.009, 0.68);
    block(lens, "#b52246", -0.13, 0.013, 0.127, 0.054, 0.052, 0.024, 0.009);
  }
  block(h, ink, 0, 0.375, 0.563, 0.28, 0.083, 0.126, 0.036);
  const jaw = group(h, 0, -0.527, 0.702);
  jaw.rotation.x = 0.242;
  block(jaw, lime, 0, 0, 0, 1.073, 0.246, 0.934, 0.122);
  block(jaw, mouth, 0, 0.088, 0.019, 1.044, 0.149, 0.915, 0.072);
  block(jaw, "#ba2638", 0, 0.146, -0.02, 0.794, 0.123, 0.761, 0.061);
  block(h, mouth, 0, -0.22, 0.638, 0.978, 0.372, 0.217, 0.106);
  block(h, mouth, 0, -0.138, 0.843, 1.116, 0.111, 0.856, 0.055);
  block(h, hide, 0, 0.03, 0.834, 1.183, 0.424, 0.932, 0.176);
  for (const s of sides) {
    block(h, "#29763e", s * 0.368, 0.142, 1.239, 0.142, 0.139, 0.132, 0.063);
    block(h, "#142417", s * 0.369, 0.148, 1.289, 0.056, 0.075, 0.039, 0.019);
    for (const i of [0, 1, 2]) {
      block(h, milk, s * (0.084 + i * 0.169), -0.216, 1.204, 0.113, 0.101, 0.117, 0.02);
      block(jaw, milk, s * (0.077 + i * 0.151), 0.171, 0.398, 0.097, 0.093, 0.104, 0.02);
    }
    for (const i of [0, 1]) {
      block(h, milk, s * 0.493, -0.212, 1.032 - i * 0.182, 0.102, 0.118, 0.139, 0.019);
      block(jaw, milk, s * 0.442, 0.171, 0.247 - i * 0.157, 0.106, 0.111, 0.129, 0.018);
    }
  }
  return root;
}
