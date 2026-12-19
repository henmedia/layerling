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

function mkPairs(pts: Record<string, [number, number]>, pairs: ReadonlyArray<[string, string]>): SketchProfile {
  return {
    points: Object.entries(pts).map(([id, [x, z]]) => ({ id, x, z })),
    segments: pairs.map(([startId, endId], index) => ({ id: `s${index}`, startId, endId, kind: "line" })),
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

  it("keeps a hole touching the outer outline at one vertex as a single pinched wire", () => {
    const touchingHole = mk(
      { A: [0, 0], B: [20, 0], T: [20, 10], C: [20, 20], D: [0, 20], E: [12, 6], F: [12, 14] },
      ["AB", "BT", "TE", "EF", "FT", "TC", "CD", "DA"],
    );
    expect(sketchFinishProblems(touchingHole)).toEqual({ ambiguous: [], leftOut: 0 });
    const cadPaths = orderedCadSketchPaths(touchingHole);
    expect(cadPaths).toHaveLength(1);
    expect(cadPaths[0].closed).toBe(true);
    const regions = cadSketchRegions(touchingHole);
    expect(regions).toHaveLength(1);
    expect(regions[0].holes).toEqual([]);

    const dispPaths = orderedPaths(touchingHole);
    expect(dispPaths).toHaveLength(1);
    expect(dispPaths[0].closed).toBe(true);
    const dispRegions = closedPathRegions(dispPaths);
    expect(dispRegions).toHaveLength(1);
    expect(dispRegions[0].holes).toEqual([]);
  });

  it("allows a single closed walk formed by four paths between two points", () => {
    const fourPaths = mk(
      { u: [0, 0], v: [20, 0], a: [10, 12], b: [10, 4], c: [10, -4], d: [10, -12] },
      ["dv", "va", "au", "uc", "cv", "vb", "bu", "ud"],
    );
    expect(sketchFinishProblems(fourPaths)).toEqual({ ambiguous: [], leftOut: 0 });
    const cadPaths = orderedCadSketchPaths(fourPaths);
    expect(cadPaths).toHaveLength(1);
    expect(cadPaths[0].closed).toBe(true);
    expect(cadSketchRegions(fourPaths)).toHaveLength(1);

    const dispPaths = orderedPaths(fourPaths);
    expect(dispPaths).toHaveLength(1);
    expect(dispPaths[0].closed).toBe(true);
  });

  it("keeps a figure-8 hole inside a separate outer outline as a single pinched hole wire", () => {
    const fig8Hole = mk(
      { A: [0, 0], B: [50, 0], C: [50, 50], D: [0, 50], p: [25, 25], a: [15, 20], b: [20, 35], c: [35, 30], d: [30, 15] },
      ["AB", "BC", "CD", "DA", "ab", "bp", "pc", "cd", "dp", "pa"],
    );
    expect(sketchFinishProblems(fig8Hole)).toEqual({ ambiguous: [], leftOut: 0 });
    const cadPaths = orderedCadSketchPaths(fig8Hole);
    expect(cadPaths).toHaveLength(2);
    const regions = cadSketchRegions(fig8Hole);
    expect(regions).toHaveLength(1);
    expect(regions[0].holes).toHaveLength(1);

    const dispPaths = orderedPaths(fig8Hole);
    expect(dispPaths).toHaveLength(2);
  });

  it("keeps a figure-8 intact when a separate triangle hole shares an outer corner of one lobe", () => {
    const profile = mkPairs(
      {
        a1: [0, 0],
        a2: [50, 0],
        a3: [50, 50],
        a4: [0, 50],
        b1: [100, 50],
        b2: [100, 100],
        b3: [50, 100],
        h1: [66.199, 68.627],
        h2: [87.506, 87.876],
      },
      [
        ["a2", "a1"],
        ["a3", "b1"],
        ["a2", "a3"],
        ["a1", "a4"],
        ["b1", "b2"],
        ["h2", "b1"],
        ["a3", "a4"],
        ["b2", "b3"],
        ["b1", "h1"],
        ["a3", "b3"],
        ["h1", "h2"],
      ],
    );
    expect(sketchFinishProblems(profile)).toEqual({ ambiguous: [], leftOut: 0 });
    const cadPaths = orderedCadSketchPaths(profile);
    expect(cadPaths).toHaveLength(2);
    expect(cadPaths.map((p) => p.steps.length).sort((a, b) => a - b)).toEqual([3, 8]);
    const regions = cadSketchRegions(profile);
    expect(regions).toHaveLength(1);
    expect(regions[0].holes).toEqual([]);

    const dispPaths = orderedPaths(profile);
    expect(dispPaths).toHaveLength(2);
    const dispRegions = closedPathRegions(dispPaths);
    expect(dispRegions).toHaveLength(1);
    expect(dispRegions[0].holes).toEqual([]);
  });

  it("keeps a figure-8 intact when a separate hole geometrically touches a lobe corner without sharing a point id", () => {
    const profile = mkPairs(
      {
        a1: [0, 0],
        a2: [50, 0],
        a3: [50, 50],
        a4: [0, 50],
        b1: [100, 50],
        b2: [100, 100],
        b3: [50, 100],
        h0: [100, 50],
        h1: [66.199, 68.627],
        h2: [87.506, 87.876],
      },
      [
        ["a2", "a1"],
        ["a3", "b1"],
        ["a2", "a3"],
        ["a1", "a4"],
        ["b1", "b2"],
        ["h2", "h0"],
        ["a3", "a4"],
        ["b2", "b3"],
        ["h0", "h1"],
        ["a3", "b3"],
        ["h1", "h2"],
      ],
    );
    expect(sketchFinishProblems(profile)).toEqual({ ambiguous: [], leftOut: 0 });
    const cadPaths = orderedCadSketchPaths(profile);
    expect(cadPaths).toHaveLength(2);
    expect(cadPaths.map((p) => p.steps.length).sort((a, b) => a - b)).toEqual([3, 8]);
    const regions = cadSketchRegions(profile);
    expect(regions).toHaveLength(1);
    expect(regions[0].holes).toEqual([]);

    const dispPaths = orderedPaths(profile);
    expect(dispPaths).toHaveLength(2);
    const dispRegions = closedPathRegions(dispPaths);
    expect(dispRegions).toHaveLength(1);
    expect(dispRegions[0].holes).toEqual([]);
  });
});
