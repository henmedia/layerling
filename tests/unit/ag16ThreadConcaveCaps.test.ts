import { describe, expect, it } from "vitest";
import { createThreadGeometry, threadNaturalFootprint, threadNaturalHeight, threadSettings, type ThreadShapeFields } from "@/lib/threadGeometry";

/*
 * Zipped by angle, the flat faces round a wing or star outline joined a point of the bore or the collar to all of the
 * outline up to its next point, and off the axis that ran past a wing's hub: a wing nut with a collar or a wide play,
 * and a large wing screw with a collar, had triangles in their end faces that looked into the body (round 16). Those
 * faces now fall back to a triangulation as an outline with a hole, as the screw's drive face did already.
 */

function geometry(fields: ThreadShapeFields) {
  const settings = threadSettings(fields);
  const footprint = threadNaturalFootprint(settings);
  return createThreadGeometry({ ...fields, width: footprint.width, depth: footprint.depth, height: threadNaturalHeight(settings) });
}

/** Flat triangles whose winding opposes the net area of their level: folded-over triangles cancel out of the net. */
function turnedFlatTriangles(fields: ThreadShapeFields) {
  const p = geometry(fields).getAttribute("position").array as Float32Array;
  const levels = new Map<number, number[]>();
  for (let at = 0; at < p.length; at += 9) {
    if (p[at + 1] !== p[at + 4] || p[at + 4] !== p[at + 7]) continue;
    const twice = (p[at + 5] - p[at + 2]) * (p[at + 6] - p[at]) - (p[at + 3] - p[at]) * (p[at + 8] - p[at + 2]);
    if (Math.abs(twice) > 1e-9) levels.set(p[at + 1], [...(levels.get(p[at + 1]) ?? []), twice]);
  }
  let turned = 0;
  for (const areas of levels.values()) {
    const net = Math.sign(areas.reduce((total, area) => total + area, 0));
    turned += areas.filter((area) => Math.sign(area) !== net).length;
  }
  return turned;
}

/** Edges used by other than exactly one triangle each way: zero for a closed, consistently wound mesh. */
function openEdges(fields: ThreadShapeFields) {
  const p = geometry(fields).getAttribute("position").array as Float32Array;
  const key = (at: number) => `${p[at]},${p[at + 1]},${p[at + 2]}`;
  const edges = new Map<string, number>();
  for (let at = 0; at < p.length; at += 9) {
    const corners = [key(at), key(at + 3), key(at + 6)];
    if (new Set(corners).size < 3) continue;
    for (let side = 0; side < 3; side += 1) {
      const from = corners[side];
      const to = corners[(side + 1) % 3];
      edges.set(`${from}|${to}`, (edges.get(`${from}|${to}`) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const [edge, count] of edges) {
    const [from, to] = edge.split("|");
    if (count !== (edges.get(`${to}|${from}`) ?? 0)) open += 1;
  }
  return open;
}

const M2 = { threadDiameter: 2, threadPitch: 0.4 };
const M4 = { threadDiameter: 4, threadPitch: 0.7 };
const M6 = { threadDiameter: 6, threadPitch: 1 };
const M20 = { threadDiameter: 20, threadPitch: 2.5 };

describe("end faces round a wing or star outline (round 16)", () => {
  const cases: [string, ThreadShapeFields][] = [
    ["M2 wing nut, play 1.2", { threadRole: "nut", threadHead: "wing", ...M2, threadClearance: 1.2 }],
    ["M4 wing nut, play 1.5", { threadRole: "nut", threadHead: "wing", ...M4, threadClearance: 1.5 }],
    ["M6 wing nut with a collar", { threadRole: "nut", threadHead: "wing", ...M6, threadCollarHeight: 2 }],
    ["M20 wing screw with a collar", { threadRole: "screw", threadHead: "wing", ...M20, threadCollarHeight: 2 }],
    ["M20 wing screw with a collar and a hex drive", { threadRole: "screw", threadHead: "wing", ...M20, threadCollarHeight: 2, threadDrive: "hex" }],
  ];

  it.each(cases)("%s has no turned triangles and stays closed", (_, fields) => {
    expect(turnedFlatTriangles(fields)).toBe(0);
    expect(openEdges(fields)).toBe(0);
  });

  it("leaves the usual heads as they were", () => {
    for (const threadHead of ["hex", "square", "flange", "wing", "knob"] as const) {
      expect(turnedFlatTriangles({ threadRole: "nut", threadHead, ...M6 }), threadHead).toBe(0);
      expect(openEdges({ threadRole: "nut", threadHead, ...M6 }), threadHead).toBe(0);
    }
  });
});
