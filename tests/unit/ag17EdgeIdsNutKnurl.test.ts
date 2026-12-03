import { describe, expect, it } from "vitest";
import { pickedEdgeChains } from "@/lib/cadChainStart";
import { cornerEdgeCandidates, edgesTouchingEnds } from "@/lib/cadCornerEdges";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";
import { createKnurlGeometry } from "@/lib/knurlGeometry";
import { createThreadGeometry, threadBuildPlan, threadCollarDiameterLimits, threadNaturalFootprint, threadNaturalHeight, threadSettings, type ThreadShapeFields } from "@/lib/threadGeometry";

/*
 * Runde 17, points 3 and 4.
 * - The edge list leaves out edges without a polyline (a cone's tip, a sphere's pole) but keeps each edge's kernel id,
 *   so from the first such gap on, an id is not the index: the chain and corner helpers looked up the wrong edge.
 * - A free nut thinner than about 1.33 mm had a collar wider than its flats, and the top face turned over.
 * - A flat crossed knurl (one row of the grid) had rings only at its foot and top, so the chamfer cones cut the whole
 *   grip down to the diameter less twice the chamfer.
 */

function edge(id: number, points: number[], extra: Partial<CadModifierEdge> = {}): CadModifierEdge {
  return { id, points, selectable: true, owner: 0, ...extra } as CadModifierEdge;
}

describe("edge ids with gaps (Runde 17, point 3)", () => {
  // Id 0 was left out (no polyline): the list starts at id 1, so index and id differ by one.
  const edges = [
    edge(1, [1, 0, 0, 1, 0.5, 0, 1, 1, 0]),
    edge(2, [10, 0, 0, 10, 0.5, 0, 10, 1, 0]),
    edge(3, [1, 0, 0, 5, 0, 0, 10, 0, 0]),
  ];

  it("finds the picked edge by its id, not by its place in the list", () => {
    expect(pickedEdgeChains(edges, [3])).toEqual([{ picked: [3], others: [] }]);
  });

  it("finds the edges at the ends of the picked one", () => {
    expect(edgesTouchingEnds(edges, [3]).sort()).toEqual([1, 2]);
    expect(cornerEdgeCandidates(edges, [3], 1).others.sort()).toEqual([1, 2]);
  });

  it("is unchanged where ids and places agree", () => {
    const dense = edges.map((entry, index) => ({ ...entry, id: index }));
    expect(edgesTouchingEnds(dense, [2]).sort()).toEqual([0, 1]);
    expect(pickedEdgeChains(dense, [2])).toEqual([{ picked: [2], others: [] }]);
  });
});

function nutOptions(fields: ThreadShapeFields) {
  const settings = threadSettings(fields);
  const footprint = threadNaturalFootprint(settings);
  return { ...fields, width: footprint.width, depth: footprint.depth, height: threadNaturalHeight(settings) };
}

/** Triangles of the flat end faces (bottom, top, the step to the collar) that look into the body. */
function turnedEndFaces(fields: ThreadShapeFields) {
  const options = nutOptions(fields);
  const plan = threadBuildPlan(options);
  const p = createThreadGeometry(options).getAttribute("position").array as Float32Array;
  const levels = new Map<number, number>([[0, -1], [Math.fround(plan.height), 1], [Math.fround(plan.bodyHeight), 1]]);
  let turned = 0;
  for (let at = 0; at < p.length; at += 9) {
    if (p[at + 1] !== p[at + 4] || p[at + 4] !== p[at + 7] || !levels.has(p[at + 1])) continue;
    const up = (p[at + 5] - p[at + 2]) * (p[at + 6] - p[at]) - (p[at + 3] - p[at]) * (p[at + 8] - p[at + 2]);
    if (Math.abs(up) > 1e-9 && Math.sign(up) !== levels.get(p[at + 1])) turned += 1;
  }
  return turned;
}

describe("collar of a small nut (Runde 17, point 4a)", () => {
  it("stays within the flats, so the collar's top face never turns over", () => {
    for (const diameter of [1, 1.1, 1.2, 1.3]) {
      const fields: ThreadShapeFields = { threadRole: "nut", threadDiameter: diameter, threadPitch: diameter * 0.25, threadQuality: 24, threadCollarHeight: 1.5 };
      expect(turnedEndFaces(fields), `d=${diameter}`).toBe(0);
      const settings = threadSettings(fields);
      expect(settings.collarDiameter, `d=${diameter}`).toBeLessThan(diameter * 1.6);
    }
  });

  it("keeps the walled minimum of every nut from 1.4 mm up", () => {
    for (const diameter of [1.4, 1.5, 2, 3, 5, 8, 12, 20]) {
      const settings = threadSettings({ threadRole: "nut", threadDiameter: diameter, threadPitch: diameter * 0.15, threadCollarHeight: 2 });
      expect(threadCollarDiameterLimits(settings).min, `d=${diameter}`).toBeGreaterThanOrEqual(diameter * 1.3 + 0.4);
    }
  });
});

function maxDiameter(geometry: ReturnType<typeof createKnurlGeometry>) {
  const p = geometry.getAttribute("position").array as Float32Array;
  let max = 0;
  for (let at = 0; at < p.length; at += 3) max = Math.max(max, Math.hypot(p[at], p[at + 2]));
  return 2 * max;
}

/** Directed half-edges without a partner on a 1e-4 mm grid: holes in the surface. */
function openEdges(geometry: ReturnType<typeof createKnurlGeometry>) {
  const p = geometry.getAttribute("position").array as Float32Array;
  const key = (at: number) => `${Math.round(p[at] * 1e4)},${Math.round(p[at + 1] * 1e4)},${Math.round(p[at + 2] * 1e4)}`;
  const count = new Map<string, number>();
  for (let at = 0; at < p.length; at += 9) {
    const corners = [key(at), key(at + 3), key(at + 6)];
    if (new Set(corners).size < 3) continue;
    for (let i = 0; i < 3; i += 1) {
      const from = corners[i];
      const to = corners[(i + 1) % 3];
      count.set(`${from}|${to}`, (count.get(`${from}|${to}`) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const [edgeKey, n] of count) {
    const [from, to] = edgeKey.split("|");
    if ((count.get(`${to}|${from}`) ?? 0) !== n) open += 1;
  }
  return open;
}

describe("flat chamfered crossed knurl (Runde 17, point 4b)", () => {
  it("keeps its full diameter between the two chamfers", () => {
    const cases = [
      { width: 40, height: 2, count: 12, angle: 15, chamfer: 0.8 },
      { width: 30, height: 2, count: 16, angle: 20, chamfer: 0.8 },
      { width: 20, height: 1.5, count: 12, angle: 20, chamfer: 0.6 },
    ];
    for (const { width, height, count, angle, chamfer } of cases) {
      const geometry = createKnurlGeometry({ kind: "knurl", width, depth: width, height, knurlPattern: "diamond", knurlCount: count, knurlAngle: angle, knurlChamfer: chamfer } as never);
      expect(maxDiameter(geometry), `${width}x${height}`).toBeGreaterThan(width - 0.4);
      expect(openEdges(geometry), `${width}x${height}`).toBe(0);
    }
  });
});
