import { describe, expect, it } from "vitest";
import { transformMesh } from "@/lib/editorMeshCore";
import { pipeFittingFieldsOf, pipeFittingPlan, pipeFittingResolvedPatch } from "@/lib/pipeFittingPlan";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

const PIPE_FITTING_ASSET = { id: "pipeFitting", name: "Pipe fitting", src: "", kind: "pipeFitting" as const, color: "#5b7c99" };

function endAWorldPosition(shape: WorkplaneShape): [number, number, number] {
  const plan = pipeFittingPlan(pipeFittingFieldsOf(shape));
  return transformMesh({ name: "endA", vertices: [[plan.xOffset, 0, 0]], faces: [] }, shape).vertices[0];
}

describe("Audit gp47-01: pipeFittingAnchorKeepPatch keeps end A stationary when rotated or mirrored", () => {
  const base = makeShapeFromAsset(PIPE_FITTING_ASSET, { x: 10, z: 20, elevation: 5 });

  it.each<[string, Partial<WorkplaneShape>]>([
    ["upright", {}],
    ["yaw 45 deg", { rotation: 45 }],
    ["flat on build plate (rotationX 90)", { rotationX: 90 }],
    ["tipped sideways (rotationZ 90)", { rotationZ: 90 }],
    ["3D tilted", { rotationX: 35, rotation: 50, rotationZ: -25 }],
    ["mirrored vertically (mirrorY)", { mirrorY: true }],
    ["mirrored X and flat", { mirrorX: true, rotationX: 90 }],
    ["mirrored Y and tipped", { mirrorY: true, rotationZ: 45 }],
  ])("%s keeps end A fixed when end A and end B lengths change", (_label, pose) => {
    const shape: WorkplaneShape = { ...base, ...pose };
    const before = endAWorldPosition(shape);
    const patch = pipeFittingResolvedPatch(shape, { pipeFittingEndALength: 45, pipeFittingEndBLength: 40 });
    const after = endAWorldPosition({ ...shape, ...patch });
    expect(Math.hypot(after[0] - before[0], after[1] - before[1], after[2] - before[2])).toBeLessThan(1e-3);
  });

  it("keeps end A fixed when only end A length changes (dxLocal === 0) on a flat elbow", () => {
    const shape: WorkplaneShape = { ...base, rotationX: 90 };
    const before = endAWorldPosition(shape);
    const patch = pipeFittingResolvedPatch(shape, { pipeFittingEndALength: 50 });
    const after = endAWorldPosition({ ...shape, ...patch });
    expect(Math.hypot(after[0] - before[0], after[1] - before[1], after[2] - before[2])).toBeLessThan(1e-3);
  });
});
