import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { checkedHoleCut, checkedHoleCuts } from "@/lib/cadFuzzyCut";

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));

describe("Audit gp8-06: batched disjoint hole cuts match sequential cuts", () => {
  it("produces the same volume, bounds, and face/edge counts on a plate with countersunk holes", async () => {
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    const mark = cad.checkpoint();
    try {
      const makePlate = () => cad.translate(cad.makeBox(80, 50, 8), -40, -25, 0);
      const makeHoles = () => {
        const holes = [];
        for (let i = 0; i < 12; i += 1) {
          const x = (i % 4 - 1.5) * 16;
          const y = (Math.floor(i / 4) - 1) * 14;
          holes.push(cad.translate(cad.makeCylinder(2, 10), x, y, -1));
          holes.push(cad.translate(cad.makeCone(2, 3.75, 2.5), x, y, 5.5));
        }
        return holes;
      };

      const isValid = (k: OcctKernel, s: number) => k.isValid(s);
      let seq = makePlate();
      const seqMerges = {};
      for (const h of makeHoles()) seq = checkedHoleCut(cad, seq, h, isValid, seqMerges);

      const batchMerges = {};
      const batched = checkedHoleCuts(cad, makePlate(), makeHoles(), isValid, batchMerges);

      expect(Math.abs(cad.getVolume(batched) - cad.getVolume(seq))).toBeLessThan(1e-3);
      expect(cad.subShapeCount(batched, "face")).toBe(cad.subShapeCount(seq, "face"));
      expect(cad.subShapeCount(batched, "edge")).toBe(cad.subShapeCount(seq, "edge"));
      const bSeq = cad.getBoundingBox(seq);
      const bBat = cad.getBoundingBox(batched);
      expect(Math.abs(bBat.xmin - bSeq.xmin)).toBeLessThan(1e-4);
      expect(Math.abs(bBat.xmax - bSeq.xmax)).toBeLessThan(1e-4);
      expect(Math.abs(bBat.ymin - bSeq.ymin)).toBeLessThan(1e-4);
      expect(Math.abs(bBat.ymax - bSeq.ymax)).toBeLessThan(1e-4);
      expect(Math.abs(bBat.zmin - bSeq.zmin)).toBeLessThan(1e-4);
      expect(Math.abs(bBat.zmax - bSeq.zmax)).toBeLessThan(1e-4);
    } finally {
      cad.releaseSince(mark);
    }
  });
});
