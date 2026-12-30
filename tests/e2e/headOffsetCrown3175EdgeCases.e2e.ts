import { beforeAll, describe, expect, it } from "vitest";
import type { OcctKernel } from "occt-wasm";
import { offsetSolid } from "@/lib/cadShell";
import { initHeadCrownKernel, makeHead, measureMesh } from "./helpers/headCrown3175Harness";

/*
 * Issue #3175 round-2 edge cases: large (+10/-10) offsets on the default oval head.
 * Narrow-neck and crown-volume/evolute cases live in sibling headOffsetCrown3175NarrowNeck.e2e.ts
 * and headOffsetCrown3175CrownVolume.e2e.ts so CI runs them in parallel.
 */

describe("Issue #3175 round-2 edge cases: large offsets on default head", () => {
  let cad: OcctKernel;
  const editorStd = { linearDeflection: 0.05, angularDeflection: 0.16 };

  beforeAll(async () => {
    cad = await initHeadCrownKernel();
  });

  it("offsets default head cleanly at -10 (round/sharp) and +10 sharp with full volume and closed mesh", () => {
    const def = makeHead(cad, { width: 150, depth: 190, height: 230 }, "head-3175-r2");
    const beforeHandles = cad.shapeCount;
    try {
      const defInRound = offsetSolid(cad, def, 10, true, "round");
      const defInSharp = offsetSolid(cad, def, 10, true, "sharp");
      const defOutRound = offsetSolid(cad, def, 10, false, "round");
      const defOutSharp = offsetSolid(cad, def, 10, false, "sharp");
      try {
        const mInRound = measureMesh(cad, defInRound, editorStd);
        const mInSharp = measureMesh(cad, defInSharp, editorStd);
        const mOutSharp = measureMesh(cad, defOutSharp, editorStd);
        for (const [tag, h, m] of [
          ["def -10 round", defInRound, mInRound],
          ["def -10 sharp", defInSharp, mInSharp],
          ["def +10 sharp", defOutSharp, mOutSharp],
        ] as const) {
          expect(cad.isValid(h), `${tag} valid`).toBe(true);
          expect(cad.subShapeCount(h, "solid"), `${tag} solid count`).toBe(1);
          expect(m.openEdges, `${tag} open edges`).toBe(0);
          expect(m.crownWorst, `${tag} std crown`).toBeLessThan(20);
          expect(m.midWorst, `${tag} std mid`).toBeLessThan(15);
        }
        expect(mInSharp.ymin).toBeCloseTo(10, 1);
        expect(mInSharp.ymax).toBeCloseTo(220, 1);
        expect(Math.abs(cad.getVolume(defInSharp) - cad.getVolume(defInRound)) / cad.getVolume(defInRound)).toBeLessThan(1e-3);

        expect(mOutSharp.ymin).toBeCloseTo(-10, 1);
        expect(mOutSharp.ymax).toBeCloseTo(240, 1);
        expect(mOutSharp.neckWorst).toBeGreaterThan(75);
        expect(cad.getVolume(defOutSharp)).toBeGreaterThan(cad.getVolume(defOutRound));
      } finally {
        cad.release(defInRound);
        cad.release(defInSharp);
        cad.release(defOutRound);
        cad.release(defOutSharp);
      }
      expect(cad.shapeCount).toBe(beforeHandles);
    } finally {
      cad.release(def);
    }
  }, 300_000);
});
