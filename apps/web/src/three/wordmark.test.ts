import { Box3, Group, Mesh, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { disposeTree } from "./sculpt";
import { makeWordmark } from "./wordmark";

describe("marquee lettering", () => {
  it("fits the marquee and keeps all eight letter faces and three open counters", () => {
    const sign = new Group();
    makeWordmark(sign);
    try {
      const bounds = new Box3().setFromObject(sign, true);
      expect(bounds.getCenter(new Vector3()).x).toBeCloseTo(0, 2);
      expect(bounds.getCenter(new Vector3()).y).toBeCloseTo(0, 2);
      expect(bounds.getSize(new Vector3()).x).toBeCloseTo(3.48, 1);
      expect(bounds.getSize(new Vector3()).y).toBeCloseTo(0.82, 1);
      expect(bounds.min.z).toBeCloseTo(0);
      expect(bounds.max.z).toBeCloseTo(0.18);
      const ray = new Raycaster(new Vector3(0, 0, 1), new Vector3(0, 0, -1));
      for (const x of [-1.52, -1.23, -0.643, -0.216, 0.344, 0.729, 1.015, 1.446]) {
        ray.ray.origin.x = x;
        const [hit] = ray.intersectObject(sign);
        expect(hit?.point.z).toBeCloseTo(bounds.max.z);
      }
      for (const x of [-0.53, -0.086, 1.145]) {
        ray.ray.origin.x = x;
        expect(ray.intersectObject(sign)).toHaveLength(0);
      }
    } finally {
      disposeTree(sign);
    }
  });

  it("sweeps the highlight without rebuilding the three beveled layers", () => {
    const sign = new Group();
    const tick = makeWordmark(sign);
    try {
      const layers = sign.children.filter((child) => child instanceof Mesh);
      expect(layers).toHaveLength(3);
      for (const { geometry } of layers) {
        for (const name of ["position", "normal", "uv", "color"]) {
          expect(geometry.getAttribute(name).array.every(Number.isFinite)).toBe(true);
        }
      }
      const strip = layers.find(({ material }) => material.map)?.material.map;
      tick(0, 0);
      const start = strip.offset.x;
      tick(1, 0);
      expect(strip.offset.x).toBeLessThan(start);
      tick(0, 0);
      expect(strip.offset.x).toBe(start);
      layers.forEach((layer, i) => expect(sign.children[i]).toBe(layer));
    } finally {
      disposeTree(sign);
    }
  });
});
