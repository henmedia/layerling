import { beforeAll, describe, expect, it } from "vitest";
import { JoinType, type OcctKernel } from "occt-wasm";
import { offsetSurfaceFolded } from "@/lib/cadOffsetFold";
import { offsetSolid } from "@/lib/cadShell";
import { HEAD_CROWN_CASES, initHeadCrownKernel, makeHead } from "./helpers/headCrown3175Harness";

/*
 * Issue #3175: Folded raw OCCT offset detection and clean-offset pass-through.
 * Kept in its own file so it runs in parallel with headOffsetCrown3175.e2e.ts.
 */

describe("Issue #3175: oval head folded offset detection", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initHeadCrownKernel();
  });

  it("flags folded raw OCCT offsets and leaves clean offsets and ordinary solids untouched", () => {
    const rep = makeHead(cad, HEAD_CROWN_CASES[0].extra);
    const def = makeHead(cad, HEAD_CROWN_CASES[2].extra);
    const flatTop = makeHead(cad, { width: 150, depth: 190, height: 230, headTop: 0.3 });
    const box = cad.makeBox(40, 30, 20);
    const beforeHandles = cad.shapeCount;
    try {
      const rawRepFold = cad.offset(rep, 3, 1e-6, JoinType.Intersection);
      const rawDefFold = cad.offset(def, 3, 1e-6, JoinType.Intersection);
      const cleanRepSharp = offsetSolid(cad, rep, 3, false, "sharp");
      const cleanRepIn = offsetSolid(cad, rep, 3, true, "sharp");
      const flatTopSharp = offsetSolid(cad, flatTop, 3, false, "sharp");
      const grownBox = offsetSolid(cad, box, 2, false, "sharp");
      try {
        expect(offsetSurfaceFolded(cad, rep, rawRepFold, 3)).toBe(true);
        expect(offsetSurfaceFolded(cad, def, rawDefFold, 3)).toBe(true);
        expect(offsetSurfaceFolded(cad, rep, cleanRepSharp, 3)).toBe(false);
        expect(offsetSurfaceFolded(cad, rep, cleanRepIn, 3)).toBe(false);
        expect(offsetSurfaceFolded(cad, flatTop, flatTopSharp, 3)).toBe(false);
        expect(offsetSurfaceFolded(cad, box, grownBox, 2)).toBe(false);
        // Flat-top head takes the direct single-offset path (3 faces, no splice).
        expect(cad.subShapeCount(flatTopSharp, "face")).toBe(3);
      } finally {
        cad.release(rawRepFold);
        cad.release(rawDefFold);
        cad.release(cleanRepSharp);
        cad.release(cleanRepIn);
        cad.release(flatTopSharp);
        cad.release(grownBox);
      }
      expect(cad.shapeCount).toBe(beforeHandles);
    } finally {
      cad.release(rep);
      cad.release(def);
      cad.release(flatTop);
      cad.release(box);
    }
  }, 120_000);
});
