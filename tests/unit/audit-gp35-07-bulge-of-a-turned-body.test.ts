import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { quaternionForShape } from "@/components/workplane/ViewportOverlays";
import { bulgeHandlePatch } from "@/components/workplane/viewportResize";
import { shapedBulgeDragPatch } from "@/lib/shapedCylinder";
import type { WorkplaneShape } from "@/types/layerling";

const body = (fields: Partial<WorkplaneShape> = {}) => ({ id: "a", name: "a", kind: "shapedCylinder", x: 7, z: -3, elevation: 0, rotation: 0, color: "#fff", size: 40, width: 40, depth: 40, height: 20, shapedTop: 4, shapedBottom: 0, shapedBottomMode: "own", ...fields }) as WorkplaneShape;
/** The middle of the face at the upper or lower end of the body's own height, in the world. */
const face = (shape: WorkplaneShape, end: 1 | -1) => new THREE.Vector3(0, (end * shape.height) / 2, 0).applyQuaternion(quaternionForShape(shape)).add(new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z));

describe("a face of a shaped cylinder pulled at its dot (gp35-07)", () => {
  it.each([{ rotationX: 180 }, { rotationX: 90 }, { rotationX: 35, rotation: 20 }, { rotationZ: 90, mirrorY: true }, { rotationX: 180, mirrorY: true }])("holds the other face of a turned body: %o", (turned) => {
    for (const side of ["top", "bottom"] as const) for (const moved of [-3, 2, 6]) {
      const before = body({ shapedBottom: 2, ...turned });
      const after = { ...before, ...bulgeHandlePatch(before, side, moved) } as WorkplaneShape;
      expect(after.height).not.toBeCloseTo(before.height, 3);
      const upper = (side === "top") === !before.mirrorY;
      expect(face(after, upper ? -1 : 1).distanceTo(face(before, upper ? -1 : 1))).toBeLessThan(1e-3);
      // The pulled face goes along the body's height by what the height gained.
      expect(face(after, upper ? 1 : -1).distanceTo(face(before, upper ? 1 : -1))).toBeCloseTo(Math.abs(after.height - before.height), 3);
    }
  });

  it("leaves an upright body standing as before, turned about the vertical or not", () => {
    for (const fields of [{}, { rotation: 33 }, { mirrorY: true }]) for (const side of ["top", "bottom"] as const) {
      expect(bulgeHandlePatch(body(fields), side, 3)).toEqual(shapedBulgeDragPatch(body(fields), side, 3));
    }
  });
});
