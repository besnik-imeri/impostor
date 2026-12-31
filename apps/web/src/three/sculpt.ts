import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const child = new T.Group();
  child.position.set(x, y, z);
  parent.add(child);
  return child;
}

export function paint(color: string, glow = 0) {
  return new T.MeshStandardMaterial({
    color,
    roughness: 0.46,
    metalness: 0.09,
    emissive: color,
    emissiveIntensity: glow
  });
}

export function mesh<G extends T.BufferGeometry, M extends T.Material>(
  parent: T.Object3D,
  geometry: G,
  material: M,
  x: number,
  y: number,
  z: number
) {
  const obj = new T.Mesh(geometry, material);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

export function block(
  parent: T.Object3D,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  bevel = 0.023,
  glow = 0
) {
  const box =
    bevel > 0
      ? new RoundedBoxGeometry(w, h, d, bevel > 0.065 ? 3 : 1, bevel)
      : new T.BoxGeometry(w, h, d);
  return mesh(parent, box, paint(color, glow), x, y, z);
}

export function orb(
  parent: T.Object3D,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  glow = 0
) {
  const obj = mesh(parent, new T.SphereGeometry(0.5, 24, 16), paint(color, glow), x, y, z);
  obj.scale.set(w, h, d);
  return obj;
}

// Bake the small colored parts of a sculpt into a few draws. Keep articulated
// heads separate so they can look around without rebuilding any geometry.
export function bake(root: T.Group) {
  const head = root.getObjectByName("head");
  if (head && head.parent !== root) root.attach(head);
  root.updateWorldMatrix(true, true);
  for (const part of [root, head]) {
    if (!part) continue;
    const batches = new Map<number, T.BufferGeometry[]>();
    const inverse = part.matrixWorld.clone().invert();
    part.traverseVisible((obj) => {
      if (!(obj instanceof T.Mesh) || !(obj.material instanceof T.MeshStandardMaterial)) return;
      if (part === root && head?.getObjectById(obj.id)) return;
      const mat = obj.material;
      const geo: T.BufferGeometry = obj.geometry.index
        ? obj.geometry.toNonIndexed()
        : obj.geometry.clone();
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, obj.matrixWorld));
      for (const name of Object.keys(geo.attributes)) {
        if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
      }
      const colors = new Float32Array(geo.getAttribute("position").count * 3);
      const color = mat.color.clone().multiplyScalar(1 + mat.emissiveIntensity * 0.75);
      for (let j = 0; j < colors.length; j += 3) color.toArray(colors, j);
      geo.setAttribute("color", new T.BufferAttribute(colors, 3));
      const key = mat.emissiveIntensity > 0.65 ? 1 : 0;
      const list = batches.get(key) ?? [];
      list.push(geo);
      batches.set(key, list);
      obj.geometry.dispose();
      mat.dispose();
    });
    for (const obj of [...part.children]) if (obj !== head) part.remove(obj);
    for (const [lit, geos] of batches) {
      const combined = mergeGeometries(geos)!;
      const material = lit
        ? new T.MeshBasicMaterial({ vertexColors: true })
        : new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.09, roughness: 0.46 });
      mesh(part, combined, material, 0, 0, 0);
      geos.forEach((g) => g.dispose());
    }
  }
  return root;
}

export function disposeTree(root: T.Object3D) {
  root.traverse((obj) => {
    if (
      obj instanceof T.Mesh ||
      obj instanceof T.Sprite ||
      obj instanceof T.Line ||
      obj instanceof T.Points
    ) {
      if (obj instanceof T.InstancedMesh) obj.dispose();
      if (!(obj instanceof T.Sprite)) obj.geometry.dispose();
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        mat.map?.dispose();
        mat.dispose();
      }
    }
  });
  root.clear();
}
