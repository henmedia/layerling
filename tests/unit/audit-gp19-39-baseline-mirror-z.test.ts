import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { textBaselineKeepShift, textLetterSizePatch } from "@/lib/nameTag";
import { loadTextFonts } from "@/lib/textFonts";
import { createTextGeometry } from "@/lib/textGeometry";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  await loadTextFonts();
});

const text = (overrides: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "t",
  name: "Text",
  kind: "text",
  color: "#ffffff",
  x: 0,
  z: 0,
  elevation: 0,
  rotation: 0,
  width: 60,
  depth: 12,
  height: 1.2,
  size: 60,
  text: "TEXT",
  font: "Sans",
  ...overrides,
} as WorkplaneShape);

function worldAxisRange(shape: WorkplaneShape, axis: THREE.Vector3) {
  const geom = createTextGeometry(shape);
  geom.computeBoundingBox();
  const box = geom.boundingBox!;
  const centerY = (box.min.y + box.max.y) / 2;
  const mx = shape.mirrorX ? -1 : 1;
  const my = shape.mirrorY ? -1 : 1;
  const mz = shape.mirrorZ ? -1 : 1;
  const euler = new THREE.Euler(
    THREE.MathUtils.degToRad(shape.rotationX ?? 0),
    THREE.MathUtils.degToRad(shape.rotation ?? 0),
    THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
    "XYZ",
  );
  const pos = geom.attributes.position;
  let min = Infinity;
  let max = -Infinity;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.set(pos.getX(i) * mx, (pos.getY(i) - centerY) * my, pos.getZ(i) * mz).applyEuler(euler);
    v.x += shape.x;
    v.y += (shape.elevation ?? 0) + shape.height / 2;
    v.z += shape.z;
    const proj = v.dot(axis);
    if (proj < min) min = proj;
    if (proj > max) max = proj;
  }
  geom.dispose();
  return { min, max };
}

describe("Audit gp19-39: textBaselineKeepShift respects mirrorZ", () => {
  it.each([
    ["mirrorZ unrotated", { mirrorZ: true, rotation: 0 }],
    ["mirrorZ rotated 30 deg", { mirrorZ: true, rotation: 30 }],
    ["mirrorX + mirrorZ rotated 30 deg", { mirrorX: true, mirrorZ: true, rotation: 30 }],
    ["unmirrored unrotated (invariance)", { rotation: 0 }],
  ])("%s", (_label, patch) => {
    const before = text(patch);
    const afterBase = { ...before, text: "Dp", ...textLetterSizePatch({ ...before, text: "Dp" }, 12) } as WorkplaneShape;
    const shift = textBaselineKeepShift(before, afterBase);
    expect(shift).not.toBeNull();
    const after = { ...afterBase, x: before.x + shift!.x, z: before.z + shift!.z };

    // Shape's own +z axis (baseline / descender side) in world space.
    const zAxis = new THREE.Vector3(0, 0, before.mirrorZ ? -1 : 1).applyEuler(new THREE.Euler(0, THREE.MathUtils.degToRad(before.rotation ?? 0), 0, "XYZ"));
    const beforeRange = worldAxisRange(before, zAxis);
    const afterRange = worldAxisRange(after, zAxis);

    // Cap top (-z in shape frame) stays put; descender ('p') extends beyond the old baseline (+z in shape frame).
    expect(afterRange.min).toBeCloseTo(beforeRange.min, 2);
    expect(afterRange.max).toBeGreaterThan(beforeRange.max + 1);
  });
});
