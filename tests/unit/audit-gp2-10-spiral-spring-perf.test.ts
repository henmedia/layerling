import { describe, expect, it } from "vitest";
import {
  spiralSpringDepth,
  spiralSpringGap,
  spiralSpringInnerLimits,
  spiralSpringProfileLoops,
  spiralSpringSettings,
  spiralSpringTurnLimits,
  spiralSpringWireLimits,
} from "@/lib/spiralSpringGeometry";

describe("Audit gp2-10: spiralSpringGeometry closed-form naturalWidth", () => {
  it("matches outline extent exactly across ends, widths, turns and wire sizes", () => {
    for (const springEnds of ["eye", "tab", "none"] as const) {
      for (const width of [10, 30, 50, 120, 200]) {
        for (const springTurns of [1, 5, 15, 30]) {
          for (const springWire of [0.4, 1.0, 2.5]) {
            const c = { width, depth: width, springWire, springTurns, springInner: 8, springEnds };
            const s = spiralSpringSettings(c, width);
            const wl = spiralSpringWireLimits(width, springEnds);
            const tl = spiralSpringTurnLimits(width, s.wire, springEnds);
            const il = spiralSpringInnerLimits(width, s.wire, s.turns, springEnds);
            const gap = spiralSpringGap(c, width);
            const depth = spiralSpringDepth(c, width);
            const loops = spiralSpringProfileLoops(c);
            expect(wl.max).toBeGreaterThanOrEqual(wl.min);
            expect(tl.max).toBeGreaterThanOrEqual(1);
            expect(il.max).toBeGreaterThanOrEqual(il.min);
            expect(gap).toBeGreaterThan(0);
            expect(depth).toBeGreaterThan(0);
            expect(loops.length).toBeGreaterThan(0);
            // Outer loop must fill [-width/2, +width/2] in x.
            let minX = loops[0].x;
            let maxX = loops[0].x;
            for (const seg of loops[0].segments) {
              minX = Math.min(minX, seg.x);
              maxX = Math.max(maxX, seg.x);
              if (seg.kind === "arc") {
                const low = Math.min(seg.start, seg.end);
                const high = Math.max(seg.start, seg.end);
                for (let q = Math.ceil(low / (Math.PI / 2)); q * (Math.PI / 2) <= high; q += 1) {
                  const x = seg.cx + seg.rx * Math.cos(q * (Math.PI / 2));
                  minX = Math.min(minX, x);
                  maxX = Math.max(maxX, x);
                }
              }
            }
            expect(maxX - minX).toBeCloseTo(width, 4);
          }
        }
      }
    }
  });
});
