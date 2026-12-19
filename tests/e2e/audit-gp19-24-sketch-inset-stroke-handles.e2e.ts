import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { buildInsetSketchSolid } from "@/lib/cadSketchInset";
import { buildStrokedSketchSolid, chamferTopEdges } from "@/lib/cadSketchStroke";
import type { SketchProfile } from "@/types/layerling";

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));

function makeRect(prefix: string, x0: number, z0: number, x1: number, z1: number) {
  return {
    points: [
      { id: `${prefix}0`, x: x0, z: z0 },
      { id: `${prefix}1`, x: x1, z: z0 },
      { id: `${prefix}2`, x: x1, z: z1 },
      { id: `${prefix}3`, x: x0, z: z1 },
    ],
    segments: [
      { id: `${prefix}s0`, startId: `${prefix}0`, endId: `${prefix}1`, kind: "line" as const },
      { id: `${prefix}s1`, startId: `${prefix}1`, endId: `${prefix}2`, kind: "line" as const },
      { id: `${prefix}s2`, startId: `${prefix}2`, endId: `${prefix}3`, kind: "line" as const },
      { id: `${prefix}s3`, startId: `${prefix}3`, endId: `${prefix}0`, kind: "line" as const },
    ],
  };
}

describe("Audit gp19-24: cadSketchInset and cadSketchStroke release intermediate OCCT handles", () => {
  it("leaves only the returned solid handle live (and 0 on null) across inset, stroke, and chamferTopEdges", async () => {
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });

    const outer = makeRect("o", -20, -15, 20, 15);
    const hole = makeRect("h", -6, -5, 6, 5);
    const twoA = makeRect("a", -30, -10, -10, 10);
    const twoB = makeRect("b", 10, -10, 30, 10);

    const singleProfile: SketchProfile = { points: outer.points, segments: outer.segments };
    const holeProfile: SketchProfile = { points: [...outer.points, ...hole.points], segments: [...outer.segments, ...hole.segments] };
    const multiProfile: SketchProfile = { points: [...twoA.points, ...twoB.points], segments: [...twoA.segments, ...twoB.segments] };

    // 1. buildInsetSketchSolid
    for (const [name, prof, inset] of [
      ["inset-single", singleProfile, { distance: 2, radius: 1 }],
      ["inset-hole", holeProfile, { distance: 2, radius: 0 }],
      ["inset-multi", multiProfile, { distance: 2, radius: 0 }],
      ["inset-too-deep-null", singleProfile, { distance: 50, radius: 0 }],
    ] as const) {
      cad.releaseAll();
      const before = cad.shapeCount;
      const res = buildInsetSketchSolid(cad, prof, inset, 10);
      if (res !== null) {
        expect(cad.isValid(res), name).toBe(true);
        expect(cad.getVolume(res), name).toBeGreaterThan(0);
        expect(cad.shapeCount - before, name).toBe(1);
        cad.release(res);
      } else {
        expect(cad.shapeCount - before, name).toBe(0);
      }
    }

    // 2. buildStrokedSketchSolid + chamferTopEdges
    for (const [name, prof, stroke] of [
      ["stroke-inside-hole", holeProfile, { width: 2, align: "inside" as const, join: "round" as const, cap: "round" as const }],
      ["stroke-center-multi", multiProfile, { width: 2, align: "center" as const, join: "miter" as const, cap: "butt" as const }],
      ["stroke-grow-hole", holeProfile, { width: 1.5, align: "grow" as const, join: "round" as const, cap: "round" as const }],
      ["stroke-shrink-too-deep-null", singleProfile, { width: 50, align: "shrink" as const, join: "round" as const, cap: "round" as const }],
    ] as const) {
      cad.releaseAll();
      const before = cad.shapeCount;
      const res = buildStrokedSketchSolid(cad, prof, stroke, 10);
      if (res !== null) {
        expect(cad.isValid(res), name).toBe(true);
        expect(cad.getVolume(res), name).toBeGreaterThan(0);
        expect(cad.shapeCount - before, name).toBe(1);

        // Also test chamferTopEdges on the stroked solid
        const beforeChamfer = cad.shapeCount;
        const cham = chamferTopEdges(cad, res, 10, 0.5);
        if (cham !== null) {
          expect(cad.isValid(cham), `${name}-chamfer`).toBe(true);
          expect(cad.getVolume(cham), `${name}-chamfer`).toBeGreaterThan(0);
          expect(cad.shapeCount - beforeChamfer, `${name}-chamfer`).toBe(1);
          cad.release(cham);
        } else {
          expect(cad.shapeCount - beforeChamfer, `${name}-chamfer`).toBe(0);
        }
        cad.release(res);
      } else {
        expect(cad.shapeCount - before, name).toBe(0);
      }
    }
  });
});
