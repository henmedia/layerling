import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { pathSelfCrossings, orderedCadSketchPaths, sketchFinishProblems } from "@/lib/sketchCadProfile";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

describe("Audit gp46-14: Self-crossing single outline detection in sketchFinishProblems", () => {
  it("finds all 5 crossings of a pentagram and marks their coordinates", () => {
    const r = 20;
    const points: SketchPoint[] = Array.from({ length: 5 }, (_, i) => {
      const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      return { id: `p${i}`, x: r * Math.cos(a), z: r * Math.sin(a) };
    });
    const segments: SketchSegment[] = [0, 2, 4, 1, 3].map((from, idx, arr) => ({
      id: `s${idx}`,
      startId: points[from].id,
      endId: points[arr[(idx + 1) % 5]].id,
      kind: "line",
    }));
    const problems = sketchFinishProblems({ points, segments });
    expect(problems.ambiguous).toEqual([]);
    expect(problems.crossings).toHaveLength(5);
    // Every crossing of a regular pentagram of radius 20 sits on the inner pentagon circle (~7.639 mm).
    for (const spot of problems.crossings!) {
      expect(Math.hypot(spot.x, spot.z)).toBeCloseTo(r * (3 - Math.sqrt(5)) / 2, 2);
    }
  });

  it("finds the crossing of a bowtie and a self-looping Bezier outline", () => {
    const bowtie: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 10, z: 10 },
        { id: "c", x: 10, z: 0 },
        { id: "d", x: 0, z: 10 },
      ],
      segments: [
        { id: "s0", startId: "a", endId: "b", kind: "line" },
        { id: "s1", startId: "b", endId: "c", kind: "line" },
        { id: "s2", startId: "c", endId: "d", kind: "line" },
        { id: "s3", startId: "d", endId: "a", kind: "line" },
      ],
    };
    const bowProb = sketchFinishProblems(bowtie);
    expect(bowProb.crossings).toHaveLength(1);
    expect(bowProb.crossings![0].x).toBeCloseTo(5, 4);
    expect(bowProb.crossings![0].z).toBeCloseTo(5, 4);

    // Closed 3-point outline where one cubic Bezier loops over itself.
    const loopedBezier: SketchProfile = {
      points: [
        { id: "p0", x: 0, z: 0, mode: "split", handleOut: { x: 40, z: 20 } },
        { id: "p1", x: 20, z: 0, mode: "split", handleIn: { x: -20, z: 20 } },
        { id: "p2", x: 10, z: -20 },
      ],
      segments: [
        { id: "b0", startId: "p0", endId: "p1", kind: "bezier" },
        { id: "b1", startId: "p1", endId: "p2", kind: "line" },
        { id: "b2", startId: "p2", endId: "p0", kind: "line" },
      ],
    };
    const bezProb = sketchFinishProblems(loopedBezier);
    expect(bezProb.crossings?.length).toBeGreaterThanOrEqual(1);
    // Symmetric loop crosses on the symmetry axis x = 10.
    expect(bezProb.crossings!.some((spot) => Math.abs(spot.x - 10) < 0.1 && spot.z > 0)).toBe(true);
  });

  it("still detects a self-crossing outline when an open spur is attached", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 10, z: 10 },
        { id: "c", x: 10, z: 0 },
        { id: "d", x: 0, z: 10 },
        { id: "e", x: 20, z: 10 },
      ],
      segments: [
        { id: "s0", startId: "a", endId: "b", kind: "line" },
        { id: "s1", startId: "b", endId: "c", kind: "line" },
        { id: "s2", startId: "c", endId: "d", kind: "line" },
        { id: "s3", startId: "d", endId: "a", kind: "line" },
        { id: "sp", startId: "b", endId: "e", kind: "line" },
      ],
    };
    const prob = sketchFinishProblems(profile);
    expect(prob.crossings).toHaveLength(1);
    expect(prob.crossings![0].x).toBeCloseTo(5, 4);
    expect(prob.crossings![0].z).toBeCloseTo(5, 4);
  });

  it("never refuses valid corner-touching holes, figure-8s, or separate overlapping outlines", () => {
    // Corner-touching hole (pinched wire).
    const touchingHole: SketchProfile = {
      points: [
        { id: "o0", x: 0, z: 0 }, { id: "o1", x: 30, z: 0 }, { id: "o2", x: 30, z: 30 }, { id: "o3", x: 0, z: 30 },
        { id: "h1", x: 10, z: 2 }, { id: "h2", x: 10, z: 12 }, { id: "h3", x: 2, z: 12 },
      ],
      segments: [
        { id: "os0", startId: "o0", endId: "o1", kind: "line" }, { id: "os1", startId: "o1", endId: "o2", kind: "line" },
        { id: "os2", startId: "o2", endId: "o3", kind: "line" }, { id: "os3", startId: "o3", endId: "o0", kind: "line" },
        { id: "hs0", startId: "o0", endId: "h1", kind: "line" }, { id: "hs1", startId: "h1", endId: "h2", kind: "line" },
        { id: "hs2", startId: "h2", endId: "h3", kind: "line" }, { id: "hs3", startId: "h3", endId: "o0", kind: "line" },
      ],
    };
    expect(sketchFinishProblems(touchingHole)).toEqual({ ambiguous: [], leftOut: 0 });
    expect(orderedCadSketchPaths(touchingHole).flatMap(pathSelfCrossings)).toEqual([]);

    // Two separate overlapping squares.
    const overlapping: SketchProfile = {
      points: [
        { id: "a0", x: 0, z: 0 }, { id: "a1", x: 20, z: 0 }, { id: "a2", x: 20, z: 20 }, { id: "a3", x: 0, z: 20 },
        { id: "b0", x: 10, z: 10 }, { id: "b1", x: 30, z: 10 }, { id: "b2", x: 30, z: 30 }, { id: "b3", x: 10, z: 30 },
      ],
      segments: [
        { id: "sa0", startId: "a0", endId: "a1", kind: "line" }, { id: "sa1", startId: "a1", endId: "a2", kind: "line" },
        { id: "sa2", startId: "a2", endId: "a3", kind: "line" }, { id: "sa3", startId: "a3", endId: "a0", kind: "line" },
        { id: "sb0", startId: "b0", endId: "b1", kind: "line" }, { id: "sb1", startId: "b1", endId: "b2", kind: "line" },
        { id: "sb2", startId: "b2", endId: "b3", kind: "line" }, { id: "sb3", startId: "b3", endId: "b0", kind: "line" },
      ],
    };
    expect(sketchFinishProblems(overlapping)).toEqual({ ambiguous: [], leftOut: 0 });
  });

  it("wires crossing marks into LayerlingEditor via setSketchOpenEnds and status.sketchCrossings", () => {
    const editorSrc = readFileSync(
      fileURLToPath(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url)),
      "utf8",
    );
    // Only where the build failed: outlines that cross themselves are turned round an axis and inlaid all the same.
    const anchor = editorSrc.indexOf("const markOpenEnds = (message: string) => {");
    expect(anchor).toBeGreaterThan(-1);
    expect(editorSrc.split("status.sketchCrossings").length).toBe(2);
    const snippet = editorSrc.slice(anchor, anchor + 800);
    expect(snippet).toContain("problems.crossings?.length");
    expect(snippet).toContain("setSketchOpenEnds({ profile: sketchProfile, points: problems.crossings })");
    expect(snippet).toContain("status.sketchCrossings");
  });
});
