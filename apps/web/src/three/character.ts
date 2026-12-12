import * as T from "three";
import { heroModel } from "./hero-models";
import { castModel } from "./cast-models";
import { bake, disposeTree, group } from "./sculpt";
import { contact, disk, glow } from "./finish";

export function character(id: string) {
  const toy = heroModel(id) ?? castModel(id);
  if (!toy) throw new Error("No 3D model for this portrait");
  return bake(toy);
}

// A small ring of faceted arcade sparks behind the public round reveal.
function sparks(root: T.Group) {
  const count = 21;
  const bits = new T.InstancedMesh(
    new T.OctahedronGeometry(0.06),
    new T.MeshBasicMaterial(),
    count
  );
  bits.frustumCulled = false;
  const palette = [0xffd953, 0x56faff, 0xff4487, 0xb496ff];
  for (let i = 0; i < count; i++) bits.setColorAt(i, new T.Color(palette[i % 4]!));
  root.add(bits);
  const transform = new T.Object3D();
  return (time: number) => {
    for (let i = 0; i < count; i++) {
      const step = (i * 2 * Math.PI) / count;
      const radius = 1 + (i % 3) * 0.125 + Math.sin(time * 1.35 + i) * 0.04;
      transform.position.set(
        Math.sin(step) * radius * 1.3,
        Math.cos(step) * radius,
        -0.7 + Math.sin(time + i) * 0.34
      );
      transform.rotation.set(time * 0.4, step + time, -step);
      transform.scale.set(0.6, 0.9 + 0.55 * Math.sin(time * 2 + i), 0.6);
      transform.updateMatrix();
      bits.setMatrixAt(i, transform.matrix);
    }
    bits.instanceMatrix.needsUpdate = true;
  };
}

export function lineup(avatars: string[], reveal = false) {
  const root = new T.Group();
  const sparkle = reveal ? sparks(root) : undefined;
  function makeSeat(id: string, i: number) {
    const anchor = group(root);
    const turntable = group(anchor);
    const model = character(id);
    turntable.add(model);
    const ring = i % 2 ? "#ff349e" : "#22dffd";
    disk(anchor, 0, -0.125, 0, 1.08, 0.22, "#110d2a");
    disk(anchor, 0, -0.105, 0, 1.093, 0.055, ring, 1.09);
    disk(anchor, 0, -0.025, 0, 1.027, 0.049, "#2b2c57");
    contact(anchor, 0, 0.005, 0, 2.1, 1.82);
    glow(anchor, ring, 0, -0.102, 1.065, 2.67, 0.33, 0.32);
    glow(anchor, ring, 0, 0.87, -1.23, 3.8, 2.63, 0.24);
    const head = model.getObjectByName("head");
    const yaw = id === "retro-rex" ? 0.55 : id === "neon-ninja" ? 0.25 : -0.23;
    return { id, anchor, turntable, head, yaw };
  }
  const models = avatars.map(makeSeat);
  // Appending a guest shouldn't rebuild the other players' geometry or textures.
  function update(ids: string[]) {
    for (let i = models.length - 1; i >= 0; i--) {
      const current = models[i]!;
      if (current.id === ids[i]) continue;
      root.remove(current.anchor);
      disposeTree(current.anchor);
      if (i >= ids.length) models.pop();
      else models[i] = makeSeat(ids[i]!, i);
    }
    for (let i = models.length; i < ids.length; i++) models.push(makeSeat(ids[i]!, i));
  }
  function fit(aspect: number) {
    const n = models.length;
    const cols = n > 6 && aspect < 5.4 ? Math.ceil(n / 2) : n;
    const rows = Math.ceil(n / cols);
    for (const [i, { anchor }] of models.entries()) {
      const row = Math.floor(i / cols);
      const count = Math.min(cols, n - row * cols);
      anchor.position.set(
        ((i % cols) - (count - 1) / 2) * 2.34,
        ((rows - 1) / 2 - row) * 2.8 - 0.995,
        0
      );
    }
    return Math.max(rows * 2.83, (cols * 2.34 + 0.2) / aspect);
  }
  function tick(time: number, turn: number, look: number, tilt: number) {
    sparkle?.(time);
    for (const [i, { turntable, head, yaw }] of models.entries()) {
      turntable.rotation.y = yaw + turn + look * 0.33 + Math.sin(time * 0.85 + i) * 0.088;
      if (head) {
        head.rotation.x = tilt * 0.115 + Math.sin(time * 1.72 + i) * 0.027;
        head.rotation.y = look * 0.22 + Math.sin(time * 1.05 + i) * 0.055;
      }
    }
  }
  return { root, fit, tick, update };
}
