import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { createSkadisGeometry, skadisArmPlan, skadisArmReach, skadisDepthForPlate, skadisMaxRound } from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

// Wall-System (PR #2447, @marcus040473): on a thin plate the rounding of the holder's arm ate a notch where the arm leaves the
// plate, because the strip that anchors the arm in the plate was thinner than the rounding (Antigravity round 20).

function inside(geometry: THREE.BufferGeometry, point: THREE.Vector3) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const raycaster = new THREE.Raycaster(point, new THREE.Vector3(1, 0.0003, 0.0007).normalize());
  return raycaster.intersectObject(mesh).length % 2 === 1;
}

describe("Wall-System holder on a thin plate", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  for (const style of ["shelf", "j", "double", "fork"] as const) {
    it(`the ${style} arm leaves a 1 mm plate without a notch underneath`, () => {
      const reach = skadisArmReach({ skadisHookStyle: style, skadisArm: 40 });
      const shape = { width: 40, height: 30, depth: skadisDepthForPlate(1, 0.2, reach), skadisClearance: 0.2, skadisHookStyle: style, skadisArm: 40, skadisRound: skadisMaxRound(0.2) };
      const arm = skadisArmPlan(shape);
      expect(arm.plate).toBeCloseTo(1);
      const geometry = createSkadisGeometry(shape);
      const x = style === "double" ? 40 / 4 : style === "fork" ? arm.gap / 2 + arm.prong / 2 : 0;
      // Just in front of the plate, at the arm's underside: material, as it is a little further along the arm.
      expect(inside(geometry, new THREE.Vector3(x, 0.05, arm.front + 2.5))).toBe(true);
      expect(inside(geometry, new THREE.Vector3(x, 0.05, arm.front + 0.1))).toBe(true);
    });
  }
});
