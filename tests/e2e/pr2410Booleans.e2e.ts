import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

/*
 * Review of PR #2410: grouping with a box frame or a cylinder slice as a hole took the cube or the whole cylinder of
 * the fast paths, so the cut removed a solid block instead of the frame's bars or the slice.
 */
beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function solid(kind: WorkplaneShape["kind"], id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind, color: "#cf101b", x: 0, z: 0, elevation: 0, rotation: 0, width: 40, depth: 40, size: 40, height: 20, ...extra } as WorkplaneShape;
}

function volume(positions: ArrayLike<number>) {
  let six = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.prototype.slice.call(positions, i, i + 9) as number[];
    six += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return Math.abs(six) / 6;
}

describe("holes made of a box frame or a cylinder slice", () => {
  it("cuts only the bars of a box frame out of the plate", async () => {
    // 30 x 30 x 20 frame with the default 2 mm bars: 1152 mm3 of bars, inside the 40 x 40 x 20 box.
    const plate = solid("box", "plate");
    const frame = solid("box", "frame", { width: 30, depth: 30, size: 30, hole: true, boxFrame: true });
    const result = await buildGroupedShapeFromSelection([plate, frame], 200_000);
    expect(result.group?.importedMesh).toBeTruthy();
    expect(volume(result.group!.importedMesh!.positions)).toBeCloseTo(40 * 40 * 20 - 1152, -2);
  });

  it("cuts only the slice of a cylinder out of the plate", async () => {
    const plate = solid("box", "plate");
    const slice = solid("cylinder", "slice", { width: 30, depth: 30, size: 30, hole: true, cylinderAngle: 90 });
    const result = await buildGroupedShapeFromSelection([plate, slice], 200_000);
    expect(result.group?.importedMesh).toBeTruthy();
    const cut = 40 * 40 * 20 - volume(result.group!.importedMesh!.positions);
    expect(cut).toBeGreaterThan(3300);
    expect(cut).toBeLessThan(3700);
  });

  it("cuts a box frame from a cylinder slice without the whole block", async () => {
    const slice = solid("cylinder", "slice", { width: 30, depth: 30, size: 30, cylinderAngle: 90 });
    const frame = solid("box", "frame", { width: 30, depth: 30, size: 30, hole: true, boxFrame: true });
    const result = await buildGroupedShapeFromSelection([slice, frame], 200_000);
    expect(result.group?.importedMesh).toBeTruthy();
    // The slice is about 3534 mm3; the frame's bars take only a part of it.
    const left = volume(result.group!.importedMesh!.positions);
    expect(left).toBeGreaterThan(2700);
    expect(left).toBeLessThan(3534);
  });
});
