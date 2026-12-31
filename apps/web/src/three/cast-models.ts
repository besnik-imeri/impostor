import { ExtrudeGeometry, Group, Mesh, OctahedronGeometry, Shape } from "three";
import { block, group, orb, paint } from "./sculpt";

const ink = "#101124";
const pupil = "#09091a";
const white = "#fff9ec";
const gold = "#ffb12d";
const ice = "#56f3ff";
const sides = [-1, 1];

export function castModel(id: string): Group | undefined {
  switch (id) {
    case "arcade-owl":
      return owl();
    case "astro-koala":
      return koala();
    case "foggy-frog":
      return frog();
    case "master-monkey":
      return monkey();
    case "pixel-panda":
      return panda();
    case "punky-penguin":
      return penguin();
    case "robo-shark":
      return shark();
  }
}

function bust(color: string, headHeight: number, sleeve = color) {
  const root = new Group();
  block(root, color, 0, 0.35, 0, 1.04, 0.7, 0.88, 0.19);
  for (const s of sides) {
    block(root, sleeve, s * 0.625, 0.341, 0, 0.39, 0.67, 0.73, 0.15).rotation.z = s * 0.16;
    block(root, sleeve, s * 0.652, 0.098, 0, 0.395, 0.196, 0.725, 0.074);
  }
  const head = group(root, 0, headHeight, 0);
  head.name = "head";
  return { root, head };
}

// XY profiles with narrow edge fillets, centered along Z.
function cutout(
  parent: Group,
  color: string,
  shape: Shape,
  z: number,
  depth: number,
  bevel = 0.014
) {
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    bevelSegments: 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 6
  });
  geometry.translate(0, 0, -depth / 2);
  const mesh = new Mesh(geometry, paint(color));
  mesh.position.z = z;
  parent.add(mesh);
  return mesh;
}

function polygon(points: [number, number][]) {
  const shape = new Shape();
  points.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  return shape;
}

function roundedProfile(w: number, d: number, radius: number) {
  const x = w / 2;
  const z = d / 2;
  const shape = new Shape();
  shape.moveTo(x - radius, z);
  shape.quadraticCurveTo(x, z, x, z - radius);
  shape.lineTo(x, radius - z);
  shape.quadraticCurveTo(x, -z, x - radius, -z);
  shape.lineTo(radius - x, -z);
  shape.quadraticCurveTo(-x, -z, -x, radius - z);
  shape.lineTo(-x, z - radius);
  shape.quadraticCurveTo(-x, z, radius - x, z);
  shape.closePath();
  return shape;
}

function band(
  parent: Group,
  color: string,
  y: number,
  w: number,
  d: number,
  h: number,
  radius = 0.3
) {
  const mesh = cutout(parent, color, roundedProfile(w, d, radius), 0, h);
  mesh.position.y = y;
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

function eye(head: Group, x: number, y: number, z: number, w: number, h: number) {
  block(head, pupil, x, y, z, w, h, 0.125, 0.059);
  block(head, white, x + w * 0.17, y + h * 0.19, z + 0.063, w * 0.25, w * 0.25, 0.015, 0.005, 0.4);
}

function ribbon(head: Group, color: string, x: number, y: number, z: number) {
  const knot = group(head, x, y, z);
  block(knot, color, 0, 0, 0, 0.19, 0.19, 0.21, 0.058);
  for (const s of sides) {
    const tail = group(knot);
    tail.rotation.z = s === 1 ? 0.72 : -0.43;
    tail.rotation.y = -0.26;
    block(tail, color, -0.18, 0, 0, 0.33, 0.11, 0.09, 0.023);
    block(tail, color, -0.32, s * 0.022, 0, 0.135, 0.115, 0.091, 0.018);
  }
}

function panda() {
  const fur = "#171828";
  const cyan = "#00cee6";
  const { root, head } = bust(fur, 1.17);
  block(root, "#0b3645", 0, 0.19, 0.39, 0.86, 0.38, 0.15, 0.072);
  block(root, "#0b3645", 0, 0.123, -0.39, 0.868, 0.246, 0.158, 0.072);
  block(head, white, 0, 0, 0, 1.45, 1.2, 1.21, 0.41);
  for (const s of sides) {
    block(root, "#0a4553", s * 0.32, 0.44, 0.402, 0.126, 0.38, 0.09, 0.033).rotation.z = -s * 0.33;
    block(root, "#0a4553", s * 0.197, 0.409, -0.422, 0.12, 0.538, 0.09, 0.037).rotation.z =
      -s * 0.631;
    block(root, "#197282", s * 0.295, 0.35, 0.473, 0.065, 0.06, 0.032, 0.013);
    block(head, fur, s * 0.524, 0.488, -0.003, 0.48, 0.49, 0.33, 0.16).rotation.z = -s * 0.48;
    orb(head, pupil, s * 0.55, 0.503, 0.13, 0.29, 0.3, 0.111);
    block(head, "#11101c", s * 0.305, -0.009, 0.566, 0.356, 0.438, 0.154, 0.076).rotation.z =
      s * 0.51;
    eye(head, s * 0.27, 0.008, 0.609, 0.198, 0.221);
    block(head, ink, s * 0.157, -0.3, 0.604, 0.057, 0.042, 0.049, 0.015).rotation.z = s * 0.7;
  }
  block(head, ink, 0, -0.156, 0.61, 0.203, 0.114, 0.115, 0.042);
  block(head, ink, 0, -0.247, 0.609, 0.043, 0.149, 0.049, 0.013);
  block(head, ink, 0, -0.324, 0.602, 0.291, 0.043, 0.042, 0.014);
  band(head, "#0093b8", 0.283, 1.465, 1.23, 0.167, 0.41);
  band(head, cyan, 0.318, 1.473, 1.253, 0.103, 0.415);
  block(head, "#44f9ff", 0, 0.36, 0.645, 0.67, 0.031, 0.022, 0.007, 0.18);
  ribbon(head, cyan, -0.698, 0.245, 0.14);
  return root;
}

function owl() {
  const { root, head } = bust("#ad622f", 1.22, "#804322");
  block(head, "#ae632c", 0, 0.02, 0, 1.527, 1.34, 1.19, 0.431);
  for (const s of sides) {
    // Layered breast and wing feathers.
    for (let i = 0; i < 2; i++) {
      block(
        root,
        "#844020",
        s * (0.25 - i * 0.081),
        0.396 - i * 0.147,
        -0.428,
        0.274,
        0.154,
        0.083,
        0.038
      ).rotation.z = s * 0.442;
      block(
        root,
        "#844020",
        s * (0.238 - i * 0.116),
        0.315 - i * 0.154,
        0.436,
        0.124,
        0.083,
        0.05,
        0.024
      ).rotation.z = s * 0.55;
      block(
        root,
        "#a35b29",
        s * (0.642 - i * 0.055),
        0.476 - i * 0.105,
        0.362,
        0.127,
        0.071,
        0.042,
        0.018
      ).rotation.z = s * 0.54;
    }
    block(head, "#7b3b20", s * 0.369, 0.04, 0.494, 0.79, 0.784, 0.281, 0.14).rotation.z = s * 0.11;
    block(head, "#80421d", s * 0.258, 0.425, 0.535, 0.507, 0.146, 0.17, 0.065).rotation.z =
      s * 0.336;
    const glasses = group(head, s * 0.362, 0.023, 0.622);
    cutout(glasses, ink, roundedProfile(0.791, 0.726, 0.208), 0, 0.127);
    cutout(glasses, "#008ec2", roundedProfile(0.724, 0.661, 0.189), 0.053, 0.103);
    cutout(glasses, "#063147", roundedProfile(0.664, 0.574, 0.204), 0.099, 0.072);
    cutout(glasses, "#fff0be", roundedProfile(0.59, 0.52, 0.213), 0.136, 0.067);
    eye(glasses, -s * 0.036, 0, 0.173, 0.276, 0.32);
    block(glasses, ice, 0, -0.309, 0.119, 0.402, 0.029, 0.019, 0.007, 0.48);
    block(glasses, "#fff4c4", s * 0.174, 0.287, 0.119, 0.235, 0.043, 0.031, 0.009, 0.4);
    block(head, "#05517c", s * 0.749, 0.205, 0.265, 0.083, 0.135, 0.719, 0.037);
  }
  block(head, "#009fca", 0, 0.187, 0.708, 0.192, 0.118, 0.123, 0.026);
  cutout(
    head,
    "#ed7e00",
    polygon([
      [-0.124, -0.18],
      [-0.071, -0.086],
      [0.071, -0.086],
      [0.124, -0.18],
      [0.013, -0.424],
      [-0.013, -0.424]
    ]),
    0.781,
    0.214
  );
  block(head, gold, 0, -0.177, 0.881, 0.201, 0.133, 0.114, 0.054);
  return root;
}

function koala() {
  const silver = "#bbc9df";
  const fur = "#7f8ba5";
  const { root, head } = bust(silver, 1.144, "#536285");
  band(root, "#293049", 0.48, 1.326, 1.108, 0.156);
  band(root, white, 0.51, 1.366, 1.169, 0.068);
  block(root, ink, 0, 0.145, 0.446, 0.802, 0.26, 0.154, 0.039);
  block(root, silver, 0, 0.137, 0.504, 0.739, 0.202, 0.092, 0.026);
  block(root, ink, 0.174, 0.14, 0.55, 0.303, 0.128, 0.038, 0.015);
  block(root, "#637493", -0.172, 0.14, 0.55, 0.222, 0.089, 0.025, 0.011);
  block(root, "#445570", 0, 0.293, -0.455, 0.847, 0.535, 0.277, 0.092);
  block(root, silver, 0, 0.297, -0.598, 0.699, 0.381, 0.145, 0.062);
  for (let i = 0; i < 3; i++) {
    block(
      root,
      i === 2 ? ice : ink,
      0,
      0.222 + i * 0.078,
      -0.673,
      0.465,
      0.039,
      0.023,
      0.011,
      i === 2 ? 0.61 : 0
    );
  }
  // The deep blue inner shell leaves the face open instead of using a transparent visor.
  block(head, "#b2e2ff", 0, 0.05, -0.17, 1.761, 1.611, 1.144, 0.555);
  block(head, "#0d3772", 0, 0.037, -0.126, 1.717, 1.575, 1.162, 0.565);
  block(head, "#10264e", 0, -0.018, -0.056, 1.564, 1.442, 1.137, 0.554);
  block(head, fur, 0, -0.09, 0.189, 1.187, 1.072, 1.054, 0.398);
  for (const s of sides) {
    block(root, ice, 0.169 + s * 0.064, 0.141, 0.574, 0.059, 0.071, 0.023, 0.007, 0.85);
    block(root, "#8c9fb8", s * 0.655, 0.233, -0.006, 0.382, 0.135, 0.771, 0.066).rotation.z =
      s * 0.164;
    block(head, fur, s * 0.627, 0.127, 0.148, 0.63, 0.729, 0.499, 0.24).rotation.z = s * 0.457;
    orb(head, "#ece5e9", s * 0.683, 0.13, 0.364, 0.336, 0.402, 0.147);
    block(head, ink, s * 0.622, -0.139, 0.373, 0.29, 0.451, 0.382, 0.142);
    block(head, "#384663", s * 0.694, -0.139, 0.448, 0.16, 0.321, 0.267, 0.078);
    block(head, ice, s * 0.706, -0.135, 0.571, 0.044, 0.151, 0.047, 0.017, 0.96);
    eye(head, s * 0.269, -0.065, 0.706, 0.137, 0.182);
    block(head, "#465775", s * 0.284, 0.151, 0.707, 0.122, 0.046, 0.037, 0.014).rotation.z =
      -s * 0.31;
    block(head, ink, s * 0.139, -0.385, 0.686, 0.071, 0.038, 0.041, 0.013).rotation.z = s * 0.51;
  }
  block(head, ink, 0, -0.147, 0.725, 0.248, 0.408, 0.223, 0.108);
  block(head, ink, 0, -0.403, 0.683, 0.247, 0.036, 0.047, 0.013);
  for (const [x, y, z, size] of [
    [-0.296, 0.593, 0.384, 0.122],
    [0.186, 0.687, 0.32, 0.064],
    [0.35, 0.537, 0.425, 0.089]
  ] as const) {
    const star = group(head, x, y, z);
    star.rotation.x = -0.624;
    block(star, white, 0, 0, 0, size, size / 4, 0.039, 0.005, 0.84);
    block(star, white, 0, 0, 0.002, size / 4, size, 0.042, 0.005, 0.84);
  }
  return root;
}

function frog() {
  const green = "#62ad19";
  const lemon = "#d7dc42";
  const { root, head } = bust(green, 1.126, "#418d20");
  block(root, lemon, 0, 0.312, 0.369, 0.691, 0.624, 0.219, 0.109);
  block(head, green, 0, 0, 0, 1.624, 1.027, 1.116, 0.371);
  block(head, lemon, 0, -0.296, 0.159, 1.46, 0.477, 0.942, 0.231);
  block(head, green, 0, -0.001, 0.304, 1.514, 0.447, 0.746, 0.211);
  for (const s of sides) {
    block(head, green, s * 0.38, 0.393, 0.036, 0.658, 0.648, 0.755, 0.286);
    orb(head, "#fff5af", s * 0.373, 0.399, 0.385, 0.424, 0.425, 0.229);
    eye(head, s * 0.368, 0.421, 0.492, 0.234, 0.261);
    block(head, "#295613", s * 0.113, 0.007, 0.68, 0.039, 0.054, 0.026, 0.012);
    block(head, "#3b1368", s * 0.735, 0.384, 0.216, 0.097, 0.121, 0.895, 0.04);
    const lens = group(head, s * 0.374, 0.272, 0.645);
    const profile = polygon([
      [-0.318, 0.173],
      [0.318, 0.173],
      [0.285, -0.057],
      [0.163, -0.198],
      [-0.163, -0.198],
      [-0.285, -0.057]
    ]);
    cutout(lens, "#32104f", profile, 0, 0.091, 0.025);
    cutout(lens, "#150823", profile, 0.059, 0.048).scale.set(0.876, 0.81, 1);
    for (let i = 0; i < 3; i++) {
      block(lens, "#f440ff", 0, 0.094 - i * 0.093, 0.1, 0.469 - i * 0.09, 0.032, 0.03, 0.011, 0.6);
    }
    block(head, "#317b11", s * 0.797, -0.015, 0.114, 0.055, 0.147, 0.133, 0.023);
    block(head, "#317b11", s * 0.792, -0.127, -0.021, 0.045, 0.081, 0.091, 0.02);
    block(head, "#317b11", s * 0.367, 0.094, -0.549, 0.148, 0.134, 0.041, 0.019);
    block(head, "#317b11", s * 0.237, -0.056, -0.551, 0.086, 0.085, 0.039, 0.017);
  }
  block(head, "#4e1277", 0, 0.42, 0.66, 1.489, 0.083, 0.119, 0.033);
  // Slightly lopsided smile.
  block(head, "#213510", -0.241, -0.194, 0.633, 0.477, 0.046, 0.074, 0.019);
  block(head, "#213510", 0.191, -0.168, 0.645, 0.392, 0.043, 0.064, 0.013).rotation.z = 0.117;
  block(head, "#213510", -0.528, -0.164, 0.638, 0.159, 0.046, 0.071, 0.015).rotation.z = -0.402;
  block(head, "#213510", 0.449, -0.162, 0.647, 0.157, 0.048, 0.048, 0.017).rotation.z = -0.291;
  return root;
}

function monkey() {
  const fur = "#6b351b";
  const peach = "#ffb15e";
  const red = "#df1d1b";
  const { root, head } = bust("#ab1d1b", 1.096, "#811617");
  block(root, red, 0, 0.572, -0.147, 1.448, 0.505, 0.864, 0.18);
  block(root, ink, 0, 0.159, 0.443, 0.095, 0.318, 0.053, 0.02);
  block(root, "#afb4c7", 0, 0.134, 0.493, 0.087, 0.124, 0.071, 0.022);
  block(head, fur, 0, 0, 0, 1.339, 1.338, 1.14, 0.386);
  const tuft = polygon([
    [-0.433, 0.539],
    [-0.148, 0.79],
    [-0.142, 0.709],
    [0.107, 0.875],
    [0.056, 0.749],
    [0.349, 0.797],
    [0.231, 0.683],
    [0.474, 0.695],
    [0.393, 0.531]
  ]);
  cutout(head, "#7b401f", tuft, -0.019, 0.464, 0.021);
  for (const s of sides) {
    block(root, red, s * 0.323, 0.398, 0.337, 0.769, 0.178, 0.297, 0.08).rotation.z = s * 0.439;
    block(root, ink, s * 0.226, 0.201, 0.454, 0.055, 0.321, 0.058, 0.014);
    block(root, "#bdc0cc", s * 0.226, 0.061, 0.459, 0.071, 0.075, 0.068, 0.021);
    block(head, fur, s * 0.679, 0.013, -0.024, 0.519, 0.53, 0.315, 0.156);
    orb(head, peach, s * 0.762, 0.011, 0.094, 0.416, 0.433, 0.252);
    orb(head, "#ad5422", s * 0.773, 0.019, 0.175, 0.247, 0.279, 0.132);
    block(head, peach, s * 0.228, 0.071, 0.44, 0.539, 0.565, 0.358, 0.173).rotation.z = s * 0.543;
    block(head, white, s * 0.252, 0.089, 0.588, 0.207, 0.256, 0.088, 0.044);
    eye(head, s * 0.231, 0.093, 0.621, 0.162, 0.237);
  }
  block(head, peach, 0, -0.244, 0.538, 0.774, 0.56, 0.348, 0.172);
  block(head, "#ee9045", 0, -0.066, 0.688, 0.285, 0.134, 0.118, 0.048);
  for (const s of sides) {
    block(head, "#512211", s * 0.064, -0.081, 0.747, 0.036, 0.029, 0.021, 0.009).rotation.z =
      s * 0.34;
  }
  const smile = polygon([
    [-0.268, -0.213],
    [-0.214, -0.245],
    [0.214, -0.245],
    [0.268, -0.213],
    [0.206, -0.324],
    [0.117, -0.391],
    [-0.117, -0.391],
    [-0.206, -0.324]
  ]);
  cutout(head, "#34141d", smile, 0.692, 0.055, 0.009);
  block(head, "#fe6261", 0, -0.352, 0.721, 0.239, 0.078, 0.036, 0.017);
  band(head, "#a51218", 0.454, 1.334, 1.151, 0.202, 0.421);
  band(head, red, 0.471, 1.356, 1.171, 0.155, 0.423);
  ribbon(head, red, -0.655, 0.455, 0.084);
  return root;
}

function penguin() {
  const violet = "#5925a5";
  const plum = "#371365";
  const { root, head } = bust(ink, 1.019, "#291242");
  for (const s of sides) {
    block(root, plum, s * 0.315, 0.3, 0.358, 0.392, 0.554, 0.212, 0.089).rotation.z = s * 0.286;
    block(root, violet, s * 0.405, 0.481, 0.216, 0.717, 0.176, 0.481, 0.086).rotation.z = s * 0.334;
    block(root, gold, s * 0.206, 0.441, 0.448, 0.231, 0.052, 0.061, 0.023).rotation.z = s * 0.271;
  }
  block(root, gold, 0, 0.386, 0.472, 0.247, 0.248, 0.091, 0.044).rotation.z = Math.PI / 4;
  block(root, "#7936ff", 0, 0.386, 0.52, 0.169, 0.169, 0.077, 0.037, 0.55).rotation.z = Math.PI / 4;
  block(root, white, 0.012, 0.421, 0.562, 0.042, 0.041, 0.023, 0.007, 0.84);
  block(root, plum, 0, 0.298, -0.367, 1.09, 0.596, 0.294, 0.128);
  block(root, violet, 0, 0.533, -0.326, 1.332, 0.15, 0.447, 0.072);
  block(head, "#12172a", 0, 0, 0, 1.243, 1.118, 1.084, 0.407);
  block(head, white, 0, -0.168, 0.397, 0.748, 0.582, 0.385, 0.181);
  for (const s of sides) {
    block(head, white, s * 0.226, -0.015, 0.45, 0.476, 0.671, 0.301, 0.149).rotation.z = -s * 0.155;
    eye(head, s * 0.234, 0.032, 0.593, 0.178, 0.204);
    block(head, "#8134c7", s * 0.234, -0.013, 0.655, 0.087, 0.046, 0.011, 0.005, 0.35);
    block(head, "#ffc4bc", s * 0.324, -0.112, 0.601, 0.114, 0.056, 0.017, 0.008);
    const ear = group(head, s * 0.621, 0.034, 0.066);
    ear.rotation.y = s * 1.276;
    block(ear, plum, 0, 0.184, -0.071, 0.144, 0.51, 0.117, 0.056);
    block(ear, violet, 0, 0, 0, 0.47, 0.469, 0.242, 0.117);
    block(ear, "#cf49ff", 0, 0, 0.123, 0.323, 0.323, 0.093, 0.045, 0.45);
    block(ear, plum, 0, 0, 0.175, 0.226, 0.226, 0.049, 0.024);
    block(ear, "#fcbfff", 0, 0, 0.201, 0.107, 0.113, 0.034, 0.016, 0.91);
  }
  block(head, "#cb5709", 0, -0.127, 0.635, 0.191, 0.117, 0.148, 0.055);
  block(head, gold, 0, -0.066, 0.655, 0.242, 0.144, 0.245, 0.071);
  const hat = group(head, 0, 0.447);
  hat.rotation.z = -0.096;
  band(hat, "#3b1368", 0, 1.676, 1.437, 0.092, 0.675);
  band(hat, violet, 0.039, 1.686, 1.449, 0.027, 0.677);
  block(hat, "#401585", 0, 0.142, -0.007, 0.939, 0.341, 0.825, 0.168);
  band(hat, gold, 0.141, 0.963, 0.86, 0.043, 0.282);
  const tip = polygon([
    [-0.402, 0.167],
    [-0.268, 0.38],
    [-0.085, 0.559],
    [0.124, 0.641],
    [0.315, 0.635],
    [0.48, 0.549],
    [0.563, 0.327],
    [0.374, 0.389],
    [0.413, 0.174]
  ]);
  cutout(hat, "#4f209c", tip, -0.004, 0.565, 0.059);
  for (const [x, y, z, size] of [
    [-0.175, 0.364, 0.357, 0.112],
    [0.089, 0.424, 0.357, 0.136],
    [0.248, 0.617, 0.338, 0.065],
    [0.585, 0.279, 0, 0.163]
  ] as const) {
    const star = group(hat, x, y, z);
    block(star, gold, 0, 0, 0, size, size * 0.348, 0.062, 0.01, 0.32);
    block(star, gold, 0, 0, 0.001, size * 0.348, size, 0.068, 0.01, 0.32);
  }
  const staff = group(root, 0.706, 0.017, 0.456);
  staff.rotation.z = -0.183;
  block(staff, "#854117", 0, 0.381, 0, 0.102, 0.775, 0.104, 0.042);
  block(staff, gold, 0, 0.548, 0, 0.127, 0.063, 0.129, 0.019);
  block(staff, "#5a2a19", 0, 0.721, 0, 0.218, 0.132, 0.196, 0.05);
  block(staff, gold, 0, 0.767, 0, 0.254, 0.054, 0.217, 0.02);
  block(staff, "#2a1334", 0, 0.256, 0, 0.21, 0.218, 0.221, 0.104);
  const gem = new Mesh(new OctahedronGeometry(0.188), paint("#8a3fff", 0.62));
  gem.position.y = 0.937;
  gem.rotation.y = 0.229;
  gem.scale.y = 1.251;
  staff.add(gem);
  block(staff, "#ffeaff", 0, 0.946, 0.174, 0.087, 0.031, 0.028, 0.009, 0.88);
  block(staff, "#ffeaff", 0, 0.946, 0.179, 0.028, 0.135, 0.028, 0.009, 0.88);
  return root;
}

function shark() {
  const blue = "#1469ae";
  const steel = "#667b98";
  const porcelain = "#c8d8e6";
  const { root, head } = bust("#253453", 1.055, "#15467e");
  band(root, steel, 0.342, 1.173, 0.962, 0.201);
  block(root, "#33455e", 0, 0.213, 0.419, 0.763, 0.319, 0.187, 0.092);
  block(root, steel, 0, 0.21, 0.529, 0.384, 0.213, 0.091, 0.044);
  block(root, "#17395a", 0, 0.21, 0.58, 0.243, 0.147, 0.053, 0.026);
  block(root, ice, 0, 0.21, 0.601, 0.169, 0.091, 0.047, 0.018, 0.88);
  block(head, blue, 0, 0.037, -0.088, 1.489, 1.054, 1.143, 0.391);
  block(head, porcelain, 0, -0.241, 0.202, 1.331, 0.638, 1.274, 0.301);
  block(head, blue, 0, 0.15, 0.327, 1.368, 0.683, 0.922, 0.316);
  block(head, blue, 0, 0.075, 0.624, 0.723, 0.433, 0.626, 0.213);
  block(head, porcelain, 0, -0.112, 0.642, 1.092, 0.214, 0.604, 0.106);
  const fin = group(head, 0, 0.444, -0.114);
  fin.rotation.y = -1.792;
  const silhouette = polygon([
    [-0.412, 0.011],
    [-0.356, 0.258],
    [-0.455, 0.559],
    [-0.213, 0.514],
    [0.059, 0.373],
    [0.334, 0.049]
  ]);
  cutout(fin, blue, silhouette, 0, 0.176, 0.041);
  for (const s of sides) {
    const pauldron = group(root, s * 0.682, 0.325);
    pauldron.rotation.z = -s * 0.261;
    block(pauldron, blue, 0, 0.024, 0, 0.459, 0.519, 0.819, 0.188);
    block(pauldron, steel, 0, 0.049, 0.367, 0.342, 0.251, 0.163, 0.081);
    block(pauldron, ink, 0, 0.049, 0.433, 0.19, 0.147, 0.079, 0.038);
    block(pauldron, ice, 0, 0.049, 0.468, 0.126, 0.084, 0.047, 0.019, 0.71);
    block(head, "#132e52", s * 0.191, 0.064, 0.927, 0.056, 0.043, 0.041, 0.015);
  }
  // Separate sensor pod, ear hinge and metal fin on the cyborg side.
  const pod = group(head, -0.502, 0.124, 0.651);
  pod.rotation.y = -0.398;
  block(pod, ink, 0, 0, 0, 0.512, 0.479, 0.385, 0.161);
  block(pod, steel, 0, 0, 0.143, 0.457, 0.431, 0.218, 0.104);
  orb(pod, "#38152b", 0, 0, 0.238, 0.305, 0.305, 0.134);
  orb(pod, "#ff1323", 0, 0, 0.279, 0.212, 0.211, 0.126, 0.76);
  block(pod, "#ffedde", 0.02, 0.021, 0.335, 0.059, 0.076, 0.027, 0.013, 0.85);
  block(head, steel, -0.641, 0.144, 0.246, 0.275, 0.38, 0.836, 0.124);
  block(head, "#24324e", -0.754, 0.151, 0.096, 0.18, 0.343, 0.328, 0.089);
  block(head, steel, -0.832, 0.152, 0.093, 0.102, 0.199, 0.205, 0.049);
  cutout(
    head,
    steel,
    polygon([
      [-0.696, 0.178],
      [-0.762, 0.5],
      [-0.967, 0.729],
      [-0.702, 0.714],
      [-0.436, 0.588],
      [-0.353, 0.398]
    ]),
    0.092,
    0.218,
    0.034
  );
  const socket = group(head, 0.433, 0.14, 0.764);
  socket.rotation.y = 0.296;
  block(socket, "#00c8fd", 0, 0, 0, 0.233, 0.201, 0.14, 0.059, 0.391);
  eye(socket, -0.012, 0.004, 0.047, 0.144, 0.163);
  block(socket, blue, 0.028, 0.121, 0.018, 0.32, 0.118, 0.195, 0.056).rotation.z = 0.367;
  for (let i = 0; i < 3; i++) {
    block(head, "#0a487a", 0.736, 0.044, 0.112 - i * 0.118, 0.039, 0.194, 0.038, 0.017).rotation.x =
      -0.221;
  }
  const teeth = group(head, 0, -0.238, 0.756);
  block(teeth, ink, 0, 0, 0, 0.898, 0.197, 0.26, 0.097);
  for (let i = -3; i <= 3; i++) {
    const tooth = polygon([
      [-0.039, 0.068],
      [0, 0.001],
      [0.039, 0.068]
    ]);
    for (const s of sides) {
      const fang = cutout(teeth, white, tooth, 0.12, 0.038, 0.005);
      fang.position.x = i * 0.106 + s * 0.021;
      fang.rotation.z = s < 0 ? Math.PI : 0;
    }
  }
  return root;
}
