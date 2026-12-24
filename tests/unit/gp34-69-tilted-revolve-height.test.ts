import { readFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { quaternionForShape } from "@/lib/geometryRotation";
import { revolveAxisOffset, revolveAxisShift } from "@/lib/revolveAxis";
import { placedLikeExisting } from "@/lib/sketchPlacement";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/* GP34: a revolve on a side wall, its sketch drawn higher: Finish kept its middle over the plate, not its foot on the wall. */
const profile = (height: number, radius = 10): SketchProfile => ({
  points: [[0, 0], [-radius, 0], [-radius, -height], [0, -height]].map(([x, z], index) => ({ id: `p${index}`, x, z })),
  segments: [0, 1, 2, 3].map((index) => ({ id: `s${index}`, kind: "line" as const, startId: `p${index}`, endId: `p${(index + 1) % 4}` })),
});
const revolve = (height: number, patch: Partial<WorkplaneShape>): WorkplaneShape => ({
  id: "r", name: "R", kind: "mesh", color: "#fff", x: 20, z: 5, elevation: 7, rotation: 0, width: 20, depth: 20, height, size: 20,
  sketchProfile: profile(height), sketchOperation: "revolve", sketchRevolve: { startAngle: 0, sweepAngle: 360, sides: 64, quality: 5 }, ...patch,
} as WorkplaneShape);
/** Where the axis comes out of the body's foot. */
function foot(shape: WorkplaneShape) {
  const turn = quaternionForShape(shape);
  const axis = revolveAxisOffset(shape.sketchProfile!, shape.sketchRevolve);
  return new THREE.Vector3(axis.x, -shape.height / 2, axis.z).applyQuaternion(turn).add(new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z));
}
/** As Finish does it: put like the old body, then the axis put back. */
function finished(before: WorkplaneShape, after: WorkplaneShape) {
  const placed = placedLikeExisting(after, before);
  const shift = revolveAxisShift(before, { profile: before.sketchProfile!, settings: before.sketchRevolve! }, { profile: after.sketchProfile!, settings: after.sketchRevolve! });
  return { ...placed, x: placed.x + shift.x, z: placed.z + shift.z, elevation: (placed.elevation ?? 0) + shift.y };
}

describe("a tilted revolve finished at another height (gp34-69)", () => {
  it.each([[{ rotationZ: -90 }], [{ rotationX: 90, rotation: 25 }], [{ rotationX: 40, rotationZ: 15 }]])("keeps its foot where it stood, %j", (tilt) => {
    for (const sweepAngle of [360, 90]) {
      const sketchRevolve = { startAngle: 0, sweepAngle, sides: 64, quality: 5 };
      const before = revolve(20, { ...tilt, sketchRevolve });
      for (const [height, radius] of [[30, 10], [12, 14]]) {
        const after = finished(before, revolve(height, { sketchRevolve, sketchProfile: profile(height, radius), x: 0, z: 0, elevation: 0 }));
        expect(foot(after).distanceTo(foot(before))).toBeLessThan(1e-9);
      }
    }
  });

  it("leaves an upright one and one of the same height at x, z and elevation", () => {
    const upright = placedLikeExisting(revolve(30, {}), revolve(20, { rotation: 37 }));
    expect([upright.x, upright.z, upright.elevation]).toEqual([20, 5, 7]);
    const same = placedLikeExisting(revolve(20, {}), revolve(20, { rotationZ: -90 }));
    expect([same.x, same.z, same.elevation]).toEqual([20, 5, 7]);
  });

  it("the pitch set in the panel, which changes a helix's height, keeps the foot too", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const at = editor.indexOf("const revolvedShapeWithSettings = useCallback");
    expect(editor.slice(at, editor.indexOf("\n  }, []);", at))).toContain("const base = placeKeepingBase(pose, height);");
  });
});
