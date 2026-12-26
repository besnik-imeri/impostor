import * as T from "three";

// The white contours of /arcade/wordmark-hq.webp in its original pixel space.
// Each run alternates horizontal and vertical destinations, beginning with X.
// Keep the narrow steps, the slab serifs of the I and the descender of the p.
function trace(x: number, y: number, runs: number[], offset = 0) {
  const scale = 0.001785;
  const point = () => new T.Vector2((x + offset - 1048) * scale, (277 - y) * scale);
  const points = [point()];
  for (const [i, to] of runs.entries()) {
    if (i % 2 === 0) x = to;
    else y = to;
    points.push(point());
  }
  return points;
}

function letter(outline: T.Vector2[], counter?: T.Vector2[]) {
  const shape = new T.Shape(outline);
  if (counter) shape.holes.push(new T.Path(counter.reverse()));
  return shape;
}

function lettering() {
  function o(offset: number) {
    return letter(
      trace(
        929,
        147,
        [
          1073, 167, 1091, 186, 1107, 359, 1090, 376, 1073, 396, 929, 376, 913, 359, 895, 186, 911,
          167, 929
        ],
        offset
      ),
      trace(977, 205, [1022, 222, 1036, 324, 1022, 340, 977, 324, 963, 222, 977], offset)
    );
  }
  return [
    letter(
      trace(
        93,
        56,
        [
          293, 82, 308, 116, 241, 373, 255, 388, 302, 447, 95, 388, 142, 373, 163, 133, 142, 116,
          82, 82, 93
        ]
      )
    ),
    letter(
      trace(
        328,
        147,
        [
          439, 168, 453, 186, 471, 168, 480, 147, 588, 167, 605, 186, 619, 396, 547, 230, 535, 214,
          515, 230, 505, 396, 439, 230, 426, 214, 406, 230, 396, 396, 328
        ]
      )
    ),
    letter(
      trace(653, 147, [828, 167, 846, 186, 863, 325, 844, 343, 826, 362, 721, 464, 653]),
      trace(721, 206, [777, 224, 793, 282, 777, 299, 721])
    ),
    o(0),
    letter(
      trace(
        1169,
        146,
        [
          1338, 202, 1211, 239, 1303, 261, 1322, 281, 1343, 354, 1326, 373, 1308, 395, 1140, 333,
          1259, 322, 1271, 304, 1259, 291, 1181, 273, 1162, 255, 1138, 186, 1151, 166, 1169
        ]
      )
    ),
    letter(
      trace(
        1426,
        77,
        [
          1489, 146, 1558, 202, 1487, 321, 1499, 338, 1558, 396, 1452, 378, 1437, 361, 1421, 202,
          1368, 146, 1426
        ]
      )
    ),
    o(689),
    letter(
      trace(
        1827,
        147,
        [1890, 186, 1909, 168, 1922, 147, 2013, 218, 1929, 236, 1912, 255, 1890, 395, 1827]
      )
    )
  ];
}

// Spill onto the separate lightbox, tracing the same stepped outlines as
// the metalwork. Draw once, with a warm top rail and a cool lower rail.
export function backlight(c: CanvasRenderingContext2D, w: number, h: number, scale: number) {
  c.save();
  c.translate(w * 0.5, h * 0.5);
  c.scale((w * scale) / 4.28, (-h * scale) / 0.72);
  c.beginPath();
  for (const shape of lettering()) {
    for (const contour of [shape, ...shape.holes]) {
      const points = contour.getPoints();
      c.moveTo(points[0]!.x, points[0]!.y);
      for (const pt of points) c.lineTo(pt.x, pt.y);
      c.closePath();
    }
  }
  c.fillStyle = "#170e2b";
  for (const [tint, y] of [
    ["#ff1667", -6],
    ["#008aff", 10]
  ] as const) {
    c.shadowColor = tint;
    c.shadowOffsetY = y;
    for (const radius of [40, 17]) {
      c.shadowBlur = radius;
      c.fill("evenodd");
    }
  }
  c.restore();
}

// A narrow white highlight with a wider pearlescent shoulder. Sliding the
// strip through the caps' local UVs keeps it continuous across all eight letters.
function glint() {
  const size = 256;
  const data = new Uint8Array(size * 4);
  for (let i = 0; i < size; i++) {
    const x = Math.abs(i / size - 0.5);
    const core = 1 - T.MathUtils.smoothstep(x, 0.006, 0.017);
    const shoulder = 1 - T.MathUtils.smoothstep(x, 0.01, 0.056);
    const value = 156 + core * 56 + shoulder * 43;
    data.set([value, value, value, 255], i * 4);
  }
  const strip = new T.DataTexture(data, size, 1);
  strip.magFilter = strip.minFilter = T.LinearFilter;
  strip.needsUpdate = true;
  return strip;
}

export function makeWordmark(parent: T.Object3D) {
  const shapes = lettering();
  const sweep = glint();
  // The illuminated blue base slopes down towards the marquee. The projecting
  // pink lip and chamfered white caps keep their relief even viewed dead-on.
  const layers = [
    {
      name: "Blue acrylic",
      back: 0,
      front: 0.086,
      bevel: 0.007,
      offset: 0.002,
      drop: 0.066,
      rise: 0.04,
      top: "#03faff",
      bottom: "#0048c6",
      emissive: "#00adff",
      intensity: 0.48
    },
    {
      name: "Rose bezel",
      back: 0.072,
      front: 0.128,
      bevel: 0.006,
      offset: 0.008,
      drop: 0.028,
      rise: 0.027,
      top: "#ff3b76",
      bottom: "#ac0049",
      emissive: "#ff005e",
      intensity: 0.57
    },
    {
      name: "Opal caps",
      back: 0.119,
      front: 0.179,
      bevel: 0.023,
      offset: -0.022,
      drop: 0.005,
      rise: 0.005,
      top: "#ffffff",
      bottom: "#5486fa",
      emissive: "#fff1ff",
      intensity: 0.31
    }
  ];
  for (const [index, layer] of layers.entries()) {
    const { back, front, bevel, offset, rise, drop } = layer;
    const caps = index === layers.length - 1;
    const geometry = new T.ExtrudeGeometry(shapes, {
      depth: front - back - 2 * bevel,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: offset,
      bevelSegments: 2
    });
    const position = geometry.getAttribute("position");
    const normal = geometry.getAttribute("normal");
    const uv = geometry.getAttribute("uv");
    const colors = new Float32Array(position.count * 3);
    const bottom = new T.Color(layer.bottom);
    const top = new T.Color(layer.top);
    const color = new T.Color();
    for (let i = 0; i < position.count; i++) {
      const z = position.getZ(i) + back + bevel;
      const depth = (z - back) / (front - back);
      const x = position.getX(i);
      const y = position.getY(i) - drop + rise * depth;
      position.setXYZ(i, x, y, z);
      uv.setXY(i, (x - y * 0.34) / 5 + 0.5, 0.5);
      // Tint the upper and left cuts warm, with a much cooler return below.
      const edge = normal.getY(i) * 0.6 - normal.getX(i) * 0.28;
      const shade = caps ? 0.78 + y * 1.26 + edge * 1.5 : depth + edge * 0.23;
      color.lerpColors(bottom, top, T.MathUtils.clamp(shade, 0, 1)).toArray(colors, i * 3);
    }
    geometry.computeVertexNormals();
    geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: caps ? 0.14 : 0.29,
      roughness: caps ? 0.26 : 0.22,
      emissive: layer.emissive,
      emissiveIntensity: layer.intensity,
      map: caps ? sweep : null
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.name = layer.name;
    parent.add(mesh);
  }
  return (time: number, look: number, hover = 0, portrait = false) => {
    const auto = 0.54 - Math.min(1, (time % 6.4) / 2.25) * 1.08;
    sweep.offset.x = T.MathUtils.lerp(auto, -look * (portrait ? 0.68 : 0.85), hover);
  };
}
