import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { manifoldMeshToPositions } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { outlineOffsetPlan } from "@/lib/outlineOffset";
import { loadTextFonts } from "@/lib/textFonts";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

describe("Audit gp35-55: straightTop rejects footless meshes and outlineOffsetPlan rejects textHasEdge", () => {
  let runtime: Awaited<ReturnType<typeof manifoldModule>>;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    await loadTextFonts();
  }, 60_000);

  const dummyProfile: SketchProfile = {
    points: [
      { id: "p0", x: -10, z: -10, mode: "corner" },
      { id: "p1", x: 10, z: -10, mode: "corner" },
      { id: "p2", x: 10, z: 10, mode: "corner" },
      { id: "p3", x: -10, z: 10, mode: "corner" },
    ],
    segments: [
      { id: "s0", kind: "line", startId: "p0", endId: "p1" },
      { id: "s1", kind: "line", startId: "p1", endId: "p2" },
      { id: "s2", kind: "line", startId: "p2", endId: "p3" },
      { id: "s3", kind: "line", startId: "p3", endId: "p0" },
    ],
  };

  it("rejects an extruded mesh whose bottom (foot) triangles were removed while top and walls remain", () => {
    // Cylinder extruded along Y (height 6, radius 10) -> valid straight extrusion.
    const cyl = runtime.Manifold.cylinder(6, 10, 10, 32, false).rotate([-90, 0, 0]);
    const rawPositions = manifoldMeshToPositions(cyl.getMesh());
    cyl.delete();

    // Verify all coordinates span y in [0, 6]
    let minY = Infinity;
    for (let i = 1; i < rawPositions.length; i += 3) minY = Math.min(minY, rawPositions[i]);

    const makeSketchShape = (positions: number[]): WorkplaneShape => ({
      id: "sk",
      name: "Sketch",
      kind: "mesh",
      color: "#888888",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      width: 20,
      depth: 20,
      size: 20,
      height: 6,
      sketchProfile: dummyProfile,
      sketchOperation: "extrude",
      importedMesh: {
        positions,
        baseWidth: 20,
        baseDepth: 20,
        baseHeight: 6,
        triangleCount: positions.length / 9,
        sourceFormat: "json",
      },
    } as WorkplaneShape);

    const closed = makeSketchShape(rawPositions);
    expect(outlineOffsetPlan(runtime, closed, 0.2, false, "round")).not.toBeNull();

    // Strip ONLY foot faces (all three vertices at y === minY); top and walls remain.
    const noFoot: number[] = [];
    for (let i = 0; i < rawPositions.length; i += 9) {
      const y0 = rawPositions[i + 1];
      const y1 = rawPositions[i + 4];
      const y2 = rawPositions[i + 7];
      const isFoot = Math.abs(y0 - minY) < 1e-4 && Math.abs(y1 - minY) < 1e-4 && Math.abs(y2 - minY) < 1e-4;
      if (!isFoot) for (let k = 0; k < 9; k++) noFoot.push(rawPositions[i + k]);
    }
    expect(noFoot.length).toBeLessThan(rawPositions.length);

    const openFoot = makeSketchShape(noFoot);
    expect(outlineOffsetPlan(runtime, openFoot, 0.2, false, "round")).toBeNull();
  });

  it("rejects text with a 0.05 mm textEdge chamfer instead of stripping the chamfer", () => {
    const baseText = {
      id: "t1",
      name: "Text",
      kind: "text",
      color: "#cf101b",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      width: 30,
      depth: 16,
      size: 30,
      height: 4,
      text: "HI",
    } as WorkplaneShape;

    // Plain inside-stroked text without textEdge still works.
    const plain = { ...baseText, textStroke: { align: "inside" as const, width: 0.4, join: "round" as const, cap: "flat" as const } };
    expect(outlineOffsetPlan(runtime, plain, 0.2, false, "round")).not.toBeNull();

    // 0.05 mm chamfer on top (inside grow) and bottom (outside shrink) must be rejected.
    const topChamfer: WorkplaneShape = { ...plain, textEdge: { kind: "chamfer", size: 0.05 } };
    expect(outlineOffsetPlan(runtime, topChamfer, 0.2, false, "round")).toBeNull();

    const bottomChamfer: WorkplaneShape = {
      ...baseText,
      textStroke: { align: "outside", width: 0.4, join: "round", cap: "flat" },
      textEdge: { kind: "chamfer", size: 0.05, side: "bottom" },
    };
    expect(outlineOffsetPlan(runtime, bottomChamfer, 0.2, true, "round")).toBeNull();
  });
});
