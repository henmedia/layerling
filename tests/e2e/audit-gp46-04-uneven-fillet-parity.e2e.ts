import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { unevenFilletSolid } from "@/lib/cadUnevenFillet";

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));

function makeStepBlock(cad: OcctKernel) {
  const base = cad.makeBox(30, 20, 10);
  const top = cad.translate(cad.makeBox(15, 20, 10), 0, 0, 10);
  const unified = cad.unifySameDomain(cad.fuse(base, top));
  return cad.isSolid(unified) ? unified : cad.getSubShapes(unified, "solid")[0];
}

describe("Audit gp46-04: unevenFilletSolid boolean skip parity", () => {
  it("preserves exact volumes and topology for pure outer, pure inner, and mixed outer+inner uneven fillets", async () => {
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    try {
      // Pure outer (netRemoved > 0, filled empty): box top edges
      const box = cad.makeBox(30, 20, 15);
      const topEdges = cad.getSubShapes(box, "edge").filter((e) => {
        const { first, last } = cad.curveParameters(e);
        return Math.abs(cad.curvePointAtParam(e, (first + last) / 2).z - 15) < 1e-3;
      });
      const outerOut = unevenFilletSolid(cad, box, topEdges, 2.0, 0.8);
      expect(cad.isValid(outerOut)).toBe(true);
      expect(cad.subShapeCount(outerOut, "face")).toBe(10);
      expect(cad.getVolume(outerOut)).toBeCloseTo(8966.8908, 3);

      // Pure inner (netRemoved < 0, taken empty): step block interior corner
      const stepInner = makeStepBlock(cad);
      const innerEdge = cad.getSubShapes(stepInner, "edge").filter((e) => {
        const { first, last } = cad.curveParameters(e);
        const m = cad.curvePointAtParam(e, (first + last) / 2);
        return Math.abs(m.x - 15) < 1e-3 && Math.abs(m.z - 10) < 1e-3;
      });
      expect(innerEdge).toHaveLength(1);
      const innerOut = unevenFilletSolid(cad, stepInner, innerEdge, 2.0, 0.8);
      expect(cad.isValid(innerOut)).toBe(true);
      expect(cad.subShapeCount(innerOut, "face")).toBe(9);
      expect(cad.getVolume(innerOut)).toBeCloseTo(9006.8673, 3);

      // Mixed outer + inner (netRemoved ~ 0, both taken and filled non-empty):
      const stepMixed = makeStepBlock(cad);
      const mixedEdges = cad.getSubShapes(stepMixed, "edge").filter((e) => {
        const { first, last } = cad.curveParameters(e);
        const m = cad.curvePointAtParam(e, (first + last) / 2);
        const isInner = Math.abs(m.x - 15) < 1e-3 && Math.abs(m.z - 10) < 1e-3;
        const isOuter = Math.abs(m.x - 30) < 1e-3 && Math.abs(m.z - 10) < 1e-3;
        return isInner || isOuter;
      });
      expect(mixedEdges).toHaveLength(2);
      const mixedOut = unevenFilletSolid(cad, stepMixed, mixedEdges, 2.0, 0.8);
      expect(cad.isValid(mixedOut)).toBe(true);
      expect(cad.subShapeCount(mixedOut, "face")).toBe(10);
      // Equal 2.0 x 0.8 mm fillet added on inner edge and removed on outer edge -> net volume ~ 9000.0
      expect(cad.getVolume(mixedOut)).toBeCloseTo(9000.0, 2);
    } finally {
      cad.releaseAll();
    }
  });
});
