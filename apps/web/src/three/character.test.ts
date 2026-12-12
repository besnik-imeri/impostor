import { AVATARS, PLAYER_LIMITS } from "@impostor/domain";
import { Box3, Mesh, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";
import { character, lineup } from "./character";
import { disposeTree } from "./sculpt";

// Only the two canvas textures need a browser. Keep the actual platforms in the fit checks.
vi.mock(import("./finish"), async (importOriginal) => ({
  ...(await importOriginal()),
  contact: vi.fn(),
  glow: vi.fn()
}));

describe("arcade character geometry", () => {
  it.each(AVATARS)("bakes %s into a bounded bust with a separately movable head", (id) => {
    const model = character(id);
    try {
      const head = model.getObjectByName("head");
      expect(head?.parent).toBe(model);
      expect(head?.children.some((part) => part instanceof Mesh)).toBe(true);
      expect(model.children.some((part) => part instanceof Mesh)).toBe(true);

      let draws = 0;
      let triangles = 0;
      model.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        const { geometry, material } = part;
        draws += Array.isArray(material) ? geometry.groups.length : 1;
        const vertices = geometry.getAttribute("position").count;
        expect(vertices).toBeGreaterThan(0);
        for (const name of ["position", "normal", "color"]) {
          const attribute = geometry.getAttribute(name);
          expect(attribute.count).toBe(vertices);
          expect(attribute.array.every(Number.isFinite)).toBe(true);
        }
        triangles += (geometry.index?.count ?? vertices) / 3;
      });
      expect(draws).toBeLessThanOrEqual(4);
      expect(triangles).toBeLessThanOrEqual(24_000);

      const bounds = new Box3().setFromObject(model);
      expect(bounds.min.y).toBeCloseTo(0, 4);
      const size = bounds.getSize(new Vector3());
      expect(size.x).toBeGreaterThan(1.3);
      expect(size.y).toBeGreaterThan(1.7);
      expect(size.z).toBeGreaterThan(1);
      const envelope = new Box3(new Vector3(-1.25, -0.001, -1.25), new Vector3(1.25, 2.4, 1.25));
      expect(envelope.containsBox(bounds)).toBe(true);
    } finally {
      disposeTree(model);
    }
  });
});

describe("lineup framing", () => {
  it("preserves existing sculpts as seats fill or change", () => {
    const cast = lineup(["pixel-panda"]);
    try {
      const seat = cast.root.children[0]!;
      cast.update(["pixel-panda", "astro-koala", "pixel-panda"]);
      expect(cast.root.children).toHaveLength(3);
      expect(cast.root.children[0]).toBe(seat);
      cast.update(["pixel-panda", "neon-ninja"]);
      expect(cast.root.children).toHaveLength(2);
      expect(cast.root.children[0]).toBe(seat);
      expect(cast.fit(2)).toBeGreaterThan(0);
      cast.tick(1, 0, 0, 0);
    } finally {
      disposeTree(cast.root);
    }
  });

  it.each([1, PLAYER_LIMITS.min, 7, PLAYER_LIMITS.max])(
    "keeps %i players in frame across portrait and wide resizes",
    (count) => {
      const cast = lineup(AVATARS.slice(0, count));
      try {
        expect(cast.root.children).toHaveLength(count);
        cast.tick(0, 0, 1, 0.5);
        for (const player of cast.root.children) {
          expect(player.getObjectByName("head")?.rotation.y).toBeGreaterThan(0);
        }
        for (const aspect of [0.75, 2, 6, 1]) {
          const height = cast.fit(aspect);
          const width = height * aspect;
          expect(Number.isFinite(height)).toBe(true);
          const bounds = new Box3().setFromObject(cast.root, true);
          expect(bounds.min.x).toBeGreaterThanOrEqual(-width / 2);
          expect(bounds.max.x).toBeLessThanOrEqual(width / 2);
          expect(bounds.min.y).toBeGreaterThanOrEqual(-height / 2);
          expect(bounds.max.y).toBeLessThanOrEqual(height / 2);
          const rows = new Set(cast.root.children.map(({ position }) => position.y));
          expect(rows.size).toBe(count > 6 && aspect <= 2 ? 2 : 1);
          const size = bounds.getSize(new Vector3());
          expect(Math.max(size.x / width, size.y / height)).toBeGreaterThan(0.8);
        }
      } finally {
        disposeTree(cast.root);
      }
    }
  );
});
