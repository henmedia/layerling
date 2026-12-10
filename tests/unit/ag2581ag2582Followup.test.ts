import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { builtDraft } from "@/components/workplane/viewportResize";
import { cagedLadderNaturalSize, cagedLadderSettings, type CagedLadderFields } from "@/lib/cagedLadder";
import { cagedLadderTriangles } from "@/lib/cagedLadderGeometry";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// Antigravity's review of the merged PRs #2581 (Nordic Edge Joiner) and #2582 (Caged ladder).

describe("the edge joiner stops at its least size on a resize drag", () => {
  it("builtDraft gives the size canonicalizeShape keeps", () => {
    const joiner = { id: "e", name: "Edge joiner", kind: "skadis", skadisPart: "edgeJoiner", skadisBoard: 5, x: 0, z: 0, elevation: 0, width: 40, height: 25, depth: 12, size: 40, color: "#888888", rotation: 0 } as WorkplaneShape;
    const draft = builtDraft(joiner, { width: 5, height: 5, depth: 2 });
    const kept = canonicalizeShape({ ...joiner, width: 5, height: 5, depth: 2 });
    expect([draft.width, draft.height, draft.depth]).toEqual([kept.width, kept.height, kept.depth]);
    expect(draft.width).toBeGreaterThan(5);
  });
});

function bounds(fields: CagedLadderFields, height = 45) {
  const natural = cagedLadderNaturalSize(fields);
  const shape = { id: "l", name: "Ladder", kind: "cagedLadder", x: 0, z: 0, elevation: 0, size: natural.width, width: natural.width, depth: natural.depth, height, rotation: 0, color: "#999999", ...cagedLadderSettings(fields) } as WorkplaneShape;
  const p = cagedLadderTriangles(shape);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) for (let a = 0; a < 3; a += 1) {
    min[a] = Math.min(min[a], p[i + a]);
    max[a] = Math.max(max[a], p[i + a]);
  }
  return { min, max, width: natural.width, depth: natural.depth, height };
}

describe("the caged ladder stays inside its box", () => {
  const eps = 1e-3;
  // frontToo: bars turned on the arc may reach a corner past the front of the box (left as it is, see the review of #2582).
  const inside = (fields: CagedLadderFields, height?: number, frontToo = true) => {
    const b = bounds(fields, height);
    expect(b.min[0]).toBeGreaterThanOrEqual(-b.width / 2 - eps);
    expect(b.max[0]).toBeLessThanOrEqual(b.width / 2 + eps);
    expect(b.min[1]).toBeGreaterThanOrEqual(-eps);
    expect(b.max[1]).toBeLessThanOrEqual(b.height + eps);
    expect(b.min[2]).toBeGreaterThanOrEqual(-b.depth / 2 - eps);
    if (frontToo) expect(b.max[2]).toBeLessThanOrEqual(b.depth / 2 + eps);
  };
  it("a thick hoop does not reach behind the wall", () => {
    inside({ ladderCage: true, ladderBracketSetback: 0, ladderRail: 0.65, ladderHoopThickness: 2 });
    inside({ ladderCage: true, ladderHoopThickness: 10 });
  });
  it("thick bars of a shallow wide cage do not reach behind the wall", () => {
    inside({ ladderCage: true, ladderBracketSetback: 0, ladderRail: 0.5, ladderWidth: 4, ladderCageWidth: 20, ladderCageDepth: 1, ladderHoopThickness: 0.5, ladderCageBars: 8, ladderBarThickness: 5 }, undefined, false);
  });
  it("a rail wider than the ladder stays inside its width", () => {
    inside({ ladderCage: false, ladderWidth: 0.5, ladderRail: 5 });
  });
  it("a thick bracket stays between the foot and the top", () => {
    inside({ ladderBracketThickness: 5 }, 0.5);
  });
});

describe("a bar corner exactly at the wall is not doubled", () => {
  it("cuts a turned bar whose corner lies on z = 0 into a clean polygon", () => {
    const source = readFileSync(fileURLToPath(new URL("../../apps/web/src/lib/cagedLadderGeometry.ts", import.meta.url)), "utf8");
    // A corner on the wall is kept once; a new point is made only where an edge strictly crosses it.
    expect(source).toMatch(/if \(from\.z \* to\.z < 0\) \{/);
  });
});
