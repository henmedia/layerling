import { describe, expect, it } from "vitest";
import { qrOutlineArea, qrOutlines } from "@/lib/qrCode";

describe("Audit gp35-25: qrOutlines with zero or out-of-range bridge", () => {
  it("produces two clean closed squares on a diagonal touch when bridge is 0", () => {
    const diag = [
      [true, false],
      [false, true],
    ];
    const loops = qrOutlines(diag, 0);
    expect(loops).toHaveLength(2);
    for (const loop of loops) {
      expect(loop).toHaveLength(4);
      // Every edge must be axis-aligned (no diagonal slash across empty space).
      for (let i = 0; i < loop.length; i += 1) {
        const a = loop[i];
        const b = loop[(i + 1) % loop.length];
        expect(a.x === b.x || a.y === b.y).toBe(true);
      }
    }
    expect(qrOutlineArea(loops)).toBeCloseTo(2, 9);
  });

  it("handles checkerboard diagonal touches cleanly when bridge is 0", () => {
    const checker = [
      [true, false, true],
      [false, true, false],
      [true, false, true],
    ];
    const loops = qrOutlines(checker, 0);
    expect(loops).toHaveLength(5);
    expect(qrOutlineArea(loops)).toBeCloseTo(5, 9);
  });

  it("clamps negative or >= 0.5 bridge values safely", () => {
    const diag = [
      [true, false],
      [false, true],
    ];
    expect(qrOutlines(diag, -0.2)).toHaveLength(2);
    const large = qrOutlines(diag, 0.8);
    expect(large).toHaveLength(1);
    expect(qrOutlineArea(large)).toBeGreaterThan(2);
  });
});
