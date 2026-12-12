import {
  Group,
  MathUtils,
  Mesh,
  Object3D,
  PerspectiveCamera,
  Raycaster,
  SphereGeometry,
  Vector2,
  Vector3
} from "three";
import { describe, expect, it } from "vitest";
import { gripProjection, screenProjection } from "./stage";

describe("arcade screen projection", () => {
  it.each([
    { layout: "desktop", width: 1341, height: 1101, distance: 13, scale: 0.65, h: 1.2 },
    { layout: "phone", width: 386, height: 725, distance: 18, scale: 0.758, h: 3.36 }
  ])(
    "keeps the $layout cutout tangent to the tilted joystick during a turn",
    ({ width, height, distance, scale, h }) => {
      const camera = new PerspectiveCamera(26, width / height, 0.1, 65);
      camera.position.z = distance + 0.605;
      camera.updateMatrixWorld();
      const cabinet = new Group();
      const pivot = new Group();
      pivot.position.set(-1.765, -h - 0.2, 1.5);
      pivot.scale.setScalar(scale);
      cabinet.add(pivot);
      const grip = new Mesh(new SphereGeometry(0.5));
      grip.position.y = 0.46;
      grip.scale.setScalar(0.548);
      pivot.add(grip);

      const raycaster = new Raycaster();
      for (const turn of [0, 0.5, -0.75]) {
        cabinet.rotation.y = turn;
        cabinet.scale.setScalar(1 - Math.abs(turn) * 0.25);
        pivot.rotation.z = 0.14 + turn * 0.33;
        cabinet.updateMatrixWorld();
        const { cx, cy, major, minor, angle } = gripProjection(camera, grip, width, height);
        const center = grip.getWorldPosition(new Vector3());
        const radius = 0.5 * grip.getWorldScale(new Vector3()).x;
        // Each ray through the projected outline must just graze the sphere.
        for (let i = 0; i < 8; i++) {
          const t = (i * Math.PI) / 4;
          const point = new Vector2(major * Math.cos(t), minor * Math.sin(t)).rotateAround(
            new Vector2(),
            angle
          );
          const ndc = new Vector2(
            (2 * (cx + point.x)) / width - 1,
            1 - (2 * (cy + point.y)) / height
          );
          raycaster.setFromCamera(ndc, camera);
          expect(raycaster.ray.distanceToPoint(center)).toBeCloseTo(radius, 6);
        }
      }
    }
  );

  it.each([
    { layout: "desktop", field: 7.04, width: 1341, height: 1101, distance: 13, h: 1.2 },
    { layout: "phone", field: 5.54, width: 386, height: 725, distance: 18, h: 3.36 }
  ])(
    "aligns the $layout links with the glass and start switch during a turn",
    ({ field, width, height, distance, h }) => {
      const unit = field / width;
      const camera = new PerspectiveCamera(
        MathUtils.radToDeg(2 * Math.atan((height * unit) / (2 * distance))),
        width / height,
        0.1,
        65
      );
      camera.position.z = distance + 0.605;
      camera.updateMatrixWorld();
      const cabinet = new Group();
      const glass = new Object3D();
      const start = new Object3D();
      cabinet.add(glass, start);
      glass.position.z = 0.605;
      start.position.set(0, -h - 0.905, 2.121);
      for (const turn of [0, -0.5, 0.75]) {
        cabinet.rotation.y = turn;
        cabinet.position.y = Math.abs(turn) * 0.22;
        cabinet.scale.setScalar(1 - Math.abs(turn) * 0.25);
        cabinet.updateMatrixWorld();
        for (const plane of [glass, start]) {
          const matrix = screenProjection(camera, plane, width, height, unit);
          const halfWidth = plane === glass ? 2.105 : 1.525;
          const halfHeight = plane === glass ? h : 0.1995;
          for (const x of [-halfWidth, halfWidth]) {
            for (const y of [-halfHeight, halfHeight]) {
              const css = new Vector3(x / unit, -y / unit, 0).applyMatrix4(matrix);
              const ndc = plane.localToWorld(new Vector3(x, y, 0)).project(camera);
              expect(css.x).toBeCloseTo((ndc.x * width) / 2, 5);
              expect(css.y).toBeCloseTo((-ndc.y * height) / 2, 5);
              if (!turn && plane === glass) {
                expect(css.x).toBeCloseTo(x / unit, 5);
                expect(css.y).toBeCloseTo(-y / unit, 5);
              }
            }
          }
        }
      }
    }
  );
});
