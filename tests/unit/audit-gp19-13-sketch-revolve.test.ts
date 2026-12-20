import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { buildSketchRevolveMesh, sketchProfileToRevolvePolygons } from "@/lib/sketchRevolve";
import type { SketchProfile } from "@/types/layerling";

describe("Audit gp19-13: sketchRevolve uses orderedCadSketchPaths", () => {
  let runtime: ManifoldToplevel;
  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  it("extracts the closed revolve profile despite a T-junction loose tail (including helical revolve)", () => {
    const revTail: SketchProfile = {
      points: [
        { id: "a", x: -20, z: 0 },
        { id: "b", x: -10, z: 0 },
        { id: "c", x: -10, z: 20 },
        { id: "d", x: -20, z: 20 },
        { id: "e", x: -5, z: 0 },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "line" },
        { id: "s2", startId: "b", endId: "c", kind: "line" },
        { id: "s3", startId: "c", endId: "d", kind: "line" },
        { id: "s4", startId: "d", endId: "a", kind: "line" },
        { id: "tail", startId: "b", endId: "e", kind: "line" },
      ],
    };
    const polys = sketchProfileToRevolvePolygons(revTail);
    expect(polys).toHaveLength(1);
    const mesh = buildSketchRevolveMesh(runtime, revTail, { sweepAngle: 720, pitch: 25, sides: 32, quality: 4 });
    expect(mesh.triangleCount).toBeGreaterThan(0);
    expect(mesh.width).toBeCloseTo(40, 1);
  });

  it("folds a zero-length side and splits a continuous-order figure-8 left of the axis", () => {
    const zeroSide: SketchProfile = {
      points: [
        { id: "a", x: -20, z: 0 },
        { id: "b", x: -10, z: 0 },
        { id: "b2", x: -10, z: 0 },
        { id: "c", x: -10, z: 20 },
        { id: "d", x: -20, z: 20 },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "line" },
        { id: "sz", startId: "b", endId: "b2", kind: "line" },
        { id: "s2", startId: "b2", endId: "c", kind: "line" },
        { id: "s3", startId: "c", endId: "d", kind: "line" },
        { id: "s4", startId: "d", endId: "a", kind: "line" },
      ],
    };
    expect(sketchProfileToRevolvePolygons(zeroSide)).toHaveLength(1);

    const fig8: SketchProfile = {
      points: [
        { id: "a", x: -20, z: 0 },
        { id: "b", x: -10, z: 0 },
        { id: "c", x: -10, z: 10 },
        { id: "d", x: -20, z: 10 },
        { id: "e", x: -5, z: 10 },
        { id: "f", x: -5, z: 20 },
      ],
      segments: ["ab", "bc", "ce", "ef", "fc", "cd", "da"].map((l, i) => ({
        id: `f${i}`,
        startId: l[0],
        endId: l[1],
        kind: "line" as const,
      })),
    };
    expect(sketchProfileToRevolvePolygons(fig8)).toHaveLength(2);
  });
});
