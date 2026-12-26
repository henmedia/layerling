import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { profileArcPoint, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { eggLoop, eggPlan, eggWholeOutline, type EggFields } from "@/lib/eggPlan";
import { openMeshEdges } from "@/lib/cadInnerCorners";
import { shellSolid } from "@/lib/cadShell";
import type { ShellOpenings } from "@/types/layerling";

const Z_TO_Y = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

function rotY(deg: number) {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0];
}

describe("Audit gp35-79: filleted turned bodies keep working in shellByRevolution", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  const turn = (raw: ShapeHandle, degY = 0) => {
    const up = cad.transform(raw, Z_TO_Y);
    cad.release(raw);
    if (!degY) return up;
    const turned = cad.transform(up, rotY(degY));
    cad.release(up);
    return turned;
  };

  const filletBottom = (solid: ShapeHandle, radius: number) => {
    const edges = cad.getSubShapes(solid, "edge");
    const bottom = edges.filter((edge) => {
      const box = cad.getBoundingBox(edge, false);
      return Math.abs(box.ymin) < 0.05 && Math.abs(box.ymax) < 0.05;
    });
    const res = cad.fillet(solid, bottom, radius);
    edges.forEach((edge) => cad.release(edge));
    cad.release(solid);
    return res;
  };

  const makeHalfSphere = (w: number, h: number, degY = 0) => {
    const rx = w / 2;
    return turn(profileExtrusionSolid(cad, {
      kind: "revolution",
      loops: [{ x: 0, z: 0, segments: [{ kind: "line", x: rx, z: 0 }, { kind: "arc", ...profileArcPoint({ cx: 0, cz: 0, rx, rz: h }, Math.PI / 2), cx: 0, cz: 0, rx, rz: h, start: 0, end: Math.PI / 2 }, { kind: "line", x: 0, z: 0 }] }],
      height: h,
    }), degY);
  };

  const makeParaboloid = (w: number, h: number, degY = 0) => {
    const r = w / 2;
    return turn(profileExtrusionSolid(cad, {
      kind: "revolution",
      loops: [{ x: 0, z: 0, segments: [{ kind: "line", x: r, z: 0 }, { kind: "bezier", x: 0, z: h, controls: [{ x: r / 2, z: h }] }, { kind: "line", x: 0, z: 0 }] }],
      height: h,
    }), degY);
  };

  const makeEgg = (fields: EggFields, degY = 0) => {
    const plan = eggPlan(fields);
    return turn(profileExtrusionSolid(cad, { kind: "revolution", loops: [eggLoop(eggWholeOutline(plan))], height: plan.eggHeight }), degY);
  };

  const rotate = (solid: ShapeHandle, degY: number) => {
    if (!degY) return solid;
    const turned = cad.transform(solid, rotY(degY));
    cad.release(solid);
    return turned;
  };

  it("hollows filleted half-spheres, paraboloids, and flat-base eggs cleanly (unrotated and rotated) without leaking handles", () => {
    const cases: Array<[string, () => ShapeHandle, number, ShellOpenings, number]> = [
      ["halfSphere-fillet-closed 0deg", () => filletBottom(makeHalfSphere(40, 24, 0), 1.5), 1.6, "none", 5914.92],
      ["halfSphere-fillet-closed 25deg", () => rotate(filletBottom(makeHalfSphere(40, 24, 0), 1.5), 25), 1.6, "none", 5914.92],
      ["paraboloid-fillet-bottom 0deg", () => filletBottom(makeParaboloid(36, 32, 0), 1.2), 1.5, "bottom", 4089.47],
      ["egg-base-fillet-bottom 0deg", () => filletBottom(makeEgg({ eggBase: 0.45 }, 0), 1.2), 1.5, "bottom", 11075.73],
    ];

    for (const [label, build, wall, openings, expectedVol] of cases) {
      const solid = build();
      const before = cad.shapeCount;
      try {
        let result: ShapeHandle;
        try {
          result = shellSolid(cad, solid, wall, openings, "round");
        } catch (err) {
          throw new Error(`${label} failed: ${err instanceof Error ? err.message : String(err)}`);
        }
        try {
          expect(cad.isValid(result), label).toBe(true);
          expect(openMeshEdges(cad, result), `${label} open edges`).toBe(0);
          expect(Math.abs(cad.getVolume(result) - expectedVol), `${label} volume`).toBeLessThan(0.5);
        } finally {
          cad.release(result);
        }
        expect(cad.shapeCount, `${label} handle leak`).toBe(before);
      } finally {
        cad.release(solid);
      }
    }
  }, 120_000);
});
