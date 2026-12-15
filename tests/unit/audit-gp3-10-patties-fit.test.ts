import { describe, expect, it } from "vitest";
import { DEFAULT_PATTIES, PATTIES_PRESETS, normalizePatties, pattiesPlan, type PattiesLoop } from "@/lib/pattiesPattern";
import { pattiesMotifFromRings } from "@/lib/pattiesMotifShapes";

const SQUAT_HEXAGON = [[19.233, -7.317251], [19.233, -3.148751], [14, -1.0645], [8.767, -3.148751], [8.767, -7.317251], [14, -9.4015]];
const TURNED_HEXAGON = SQUAT_HEXAGON.map(([x, y]) => [-y, x]);

describe("Audit gp3-10: patties own-figure fit regression & equivalence", () => {
  it("produces consistent sizes and placements for #2715 and #2415 test figures", () => {
    const ring = (points: [number, number][]) => points.map(([x, y]) => ({ x, y }));
    const rect = (x0: number, y0: number, x1: number, y1: number) => ring([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    const motifs = {
      bar: pattiesMotifFromRings([rect(-8, -100, 8, 100)], false)!,
      dots: pattiesMotifFromRings([rect(-95, -10, -75, 10), rect(75, -10, 95, 10)], false)!,
      disc: pattiesMotifFromRings([rect(-80, -50, 20, 50), rect(70, -8, 90, 8)], false)!,
    };
    const expectedCounts: Record<string, number[]> = {
      bar: [6, 649, 33, 767],
      dots: [968, 870, 66, 948],
      disc: [210, 254, 66, 287],
    };
    for (const [name, motifLoops] of Object.entries(motifs)) {
      const combos = [[0, 0, false], [60, 0, false], [0, 40, false], [60, 0, true]] as const;
      combos.forEach(([turn, bulge, cutEdge], idx) => {
        const { figures } = pattiesPlan(normalizePatties({ pattern: "motif", motif: "custom", motifLoops, count: 6, gap: 0.4, bulge, turn, cutEdge }), 80, 80);
        expect(figures.length, `${name}[${idx}]`).toBe(expectedCounts[name][idx]);
      });
    }

    // #2715 turned hexagon cases keep honeycomb interlocking and exact figure counts
    const planHex = (outline: number[][], turn: number) => {
      const motifLoops = pattiesMotifFromRings([outline.map(([x, y]) => ({ x, y }))], true)!;
      const settings = normalizePatties({ ...DEFAULT_PATTIES, ...PATTIES_PRESETS.motif, pattern: "motif", motif: "custom", motifLoops, mode: "pieces", count: 6, gap: 1, bulge: 0, turn });
      return pattiesPlan(settings, 100, 100).figures as PattiesLoop[];
    };
    const turnedBySetting = planHex(SQUAT_HEXAGON, 90);
    const drawnTurned = planHex(TURNED_HEXAGON, 0);
    expect(turnedBySetting.length).toBe(drawnTurned.length);
    expect(turnedBySetting.length).toBeGreaterThan(40);
  });
});
