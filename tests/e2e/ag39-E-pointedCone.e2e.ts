import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";

/*
 * Antigravity round 39, point 12: a cone that comes to a point (a drill tip, a cone with top radius 0). Its side is cut
 * in two halves round the axis, and only those two meet at the tip: the tip was no corner, the two cut lines ran into
 * one chain from rim to rim over the tip, and Make exact failed or put a chord across the base.
 */

let cad: OcctKernel;
beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
});

const COARSE = { linearDeflection: 0.05, angularDeflection: 0.3 };

function faceKinds(shape: ShapeHandle) {
  const out: Record<string, number> = {};
  for (const face of cad.getSubShapes(shape, "face")) out[cad.surfaceType(face)] = (out[cad.surfaceType(face)] ?? 0) + 1;
  return out;
}

const parts = {
  pointedCone: () => cad.makeCone(10, 0, 20),
  pointedConeDown: () => cad.makeCone(0, 8, 12),
  // A cylinder with a drill tip under it.
  drillTip: () => cad.fuse(cad.makeCylinder(5, 20), cad.translate(cad.makeCone(0, 5, 3), 0, 0, -3)),
} satisfies Record<string, () => ShapeHandle>;

describe("Make exact on a cone with a point", () => {
  for (const [name, make] of Object.entries(parts) as [keyof typeof parts, () => ShapeHandle][]) {
    it(`rebuilds ${name} with a cone side of the same volume`, () => {
      const source = make();
      const mesh = cad.tessellate(source, COARSE);
      const exact = exactSolidFromMesh(cad, mesh.positions, mesh.indices);
      expect(exact).not.toBeNull();
      const { solid, report } = exact!;
      expect(cad.isSolid(solid)).toBe(true);
      expect(cad.isValid(solid)).toBe(true);
      expect(Math.abs(cad.getVolume(solid) / cad.getVolume(source) - 1)).toBeLessThan(0.002);
      expect(report.facets).toBe(0);
      expect(report.cone).toBeGreaterThan(0);
      expect(faceKinds(solid).cone ?? 0).toBeGreaterThan(0);
    });
  }
});
