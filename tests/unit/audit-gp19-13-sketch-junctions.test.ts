import { describe, expect, it } from "vitest";
import { cadSketchRegions, orderedCadSketchPaths, sketchFinishProblems } from "@/lib/sketchCadProfile";
import { closedPathRegions, orderedPaths } from "@/lib/sketchPaths";
import type { SketchProfile } from "@/types/layerling";

function mk(pts: Record<string, [number, number]>, lines: string[]): SketchProfile {
  return {
    points: Object.entries(pts).map(([id, [x, z]]) => ({ id, x, z })),
    segments: lines.map((line, index) => ({ id: `s${index}`, startId: line[0], endId: line[1], kind: "line" })),
  };
}

describe("Audit gp19-13: non-simple closed Eulerian walks", () => {
  it("splits a figure-8 given in continuous Eulerian segment order into two simple closed loops", () => {
    const fig8 = mk(
      { a: [0, 0], b: [10, 0], c: [10, 10], d: [0, 10], e: [20, 10], f: [20, 20] },
      ["ab", "bc", "ce", "ef", "fc", "cd", "da"],
    );
    expect(sketchFinishProblems(fig8)).toEqual({ ambiguous: [], leftOut: 0 });
    const cadPaths = orderedCadSketchPaths(fig8);
    expect(cadPaths).toHaveLength(2);
    expect(cadPaths.map((p) => p.steps.length).sort()).toEqual([3, 4]);
    expect(cadSketchRegions(fig8)).toHaveLength(2);

    const dispPaths = orderedPaths(fig8);
    expect(dispPaths).toHaveLength(2);
    expect(dispPaths.map((p) => p.steps.length).sort()).toEqual([3, 4]);
    expect(closedPathRegions(dispPaths)).toHaveLength(2);
  });

  it("splits an equal-area opposite-winding bow-tie instead of cancelling signed area to zero", () => {
    const bowtie = mk(
      { o: [0, 0], a: [10, 0], b: [10, 10], c: [0, 10], d: [0, -10], e: [-10, -10], f: [-10, 0] },
      ["ab", "bc", "co", "od", "de", "ef", "fo", "oa"],
    );
    expect(orderedCadSketchPaths(bowtie)).toHaveLength(2);
    expect(cadSketchRegions(bowtie)).toHaveLength(2);
    expect(closedPathRegions(orderedPaths(bowtie))).toHaveLength(2);
  });

  it("keeps crossing squares intact without marking them ambiguous", () => {
    const crossing = mk(
      { a: [0, 0], b: [10, 0], c: [10, 10], d: [0, 10], e: [5, 5], f: [15, 5], g: [15, 15], h: [5, 15], p: [10, 5], q: [5, 10] },
      ["ab", "bp", "pc", "cq", "qd", "da", "ep", "pf", "fg", "gh", "hq", "qe"],
    );
    expect(sketchFinishProblems(crossing)).toEqual({ ambiguous: [], leftOut: 0 });
    expect(cadSketchRegions(crossing)).toHaveLength(2);
    expect(closedPathRegions(orderedPaths(crossing))).toHaveLength(2);
  });
});
