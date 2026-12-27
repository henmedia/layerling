import { readFileSync } from "node:fs";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { copySketchSelection, pasteSketchClipboard } from "@/lib/sketchClipboard";
import { applySketchFillet } from "@/lib/sketchFilletChamfer";
import { mirrorSketchSelection, SKETCH_MIRROR_VERTICAL } from "@/lib/sketchMirror";
import { joinOpenEnds } from "@/lib/sketchPointJoin";
import { splitSketchSegment } from "@/lib/sketchPointRefinement";
import { sketchProfileWithoutPoint } from "@/lib/sketchPointRemoval";
import { stretchedSketchProfile } from "@/lib/sketchResize";
import { removeSketchSegments } from "@/lib/sketchSegmentCurve";
import { builtSketchStroke, filledGrowPockets, flippedSketchStrokeSide, normalizeSketchStroke, orientedOpenPath, sampledPath, sketchLineKinds, steppedEdgeWall, strokeEdgeChamfer, strokedSketchProfile } from "@/lib/sketchStroke";
import { textStrokeForChoice } from "@/lib/textFillChoice";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { sketchStrokesEqual } from "@/lib/workplaneShapes";
import type { SketchProfile, SketchStroke, WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

function polyline(points: Array<[number, number]>, closed: boolean, stroke?: Partial<SketchStroke>): SketchProfile {
  const ids = points.map((_, index) => `p${index}`);
  const segments = ids.slice(0, closed ? ids.length : ids.length - 1).map((id, index) => ({
    id: `s${index}`,
    startId: id,
    endId: ids[(index + 1) % ids.length],
    kind: "line" as const,
  }));
  return {
    points: points.map(([x, z], index) => ({ id: ids[index], x, z })),
    segments,
    ...(stroke ? { stroke: { width: 2, align: "center", join: "miter", cap: "flat", ...stroke } } : {}),
  };
}

function area(profile: SketchProfile | null) {
  if (!profile) return 0;
  const byId = new Map(profile.points.map((point) => [point.id, point]));
  // Every loop's segments in order; shoelace over each, holes come out negative.
  return profile.segments.reduce((sum, segment) => {
    const a = byId.get(segment.startId)!;
    const b = byId.get(segment.endId)!;
    return sum + (a.x * b.z - b.x * a.z) / 2;
  }, 0);
}

const square = (stroke: Partial<SketchStroke>) => polyline([[0, 0], [10, 0], [10, 10], [0, 10]], true, stroke);

describe("sketch stroke (#154)", () => {
  it("leaves a sketch without a stroke alone", () => {
    expect(strokedSketchProfile(runtime, polyline([[0, 0], [10, 0], [10, 10]], true))).toBeNull();
  });

  it("turns a closed outline into a frame inside, outside or centred on the line", () => {
    expect(Math.abs(area(strokedSketchProfile(runtime, square({ width: 1, align: "outside" }))))).toBeCloseTo(12 * 12 - 100, 6);
    expect(Math.abs(area(strokedSketchProfile(runtime, square({ width: 1, align: "inside" }))))).toBeCloseTo(100 - 8 * 8, 6);
    expect(Math.abs(area(strokedSketchProfile(runtime, square({ width: 2, align: "center" }))))).toBeCloseTo(12 * 12 - 8 * 8, 6);
  });

  it("narrows a filled outline by the width all round, and swells its hole (#558)", () => {
    expect(Math.abs(area(strokedSketchProfile(runtime, square({ width: 1, align: "shrink" }))))).toBeCloseTo(8 * 8, 6);
    // Narrower by more than half the outline leaves nothing.
    expect(strokedSketchProfile(runtime, square({ width: 6, align: "shrink" }))).toBeNull();
    expect(normalizeSketchStroke({ width: 1, align: "shrink", join: "miter", cap: "flat" })?.align).toBe("shrink");
  });

  it("gives an open line a width, with flat, square or round ends", () => {
    const line = (cap: SketchStroke["cap"]) => Math.abs(area(strokedSketchProfile(runtime, polyline([[0, 0], [10, 0]], false, { width: 2, cap }))));
    expect(line("flat")).toBeCloseTo(20, 6);
    expect(line("square")).toBeCloseTo(24, 6);
    expect(line("round")).toBeCloseTo(20 + Math.PI, 1);
  });

  it("fills the corner of a bent line as chosen", () => {
    const bent = (join: SketchStroke["join"]) => Math.abs(area(strokedSketchProfile(runtime, polyline([[0, 0], [10, 0], [10, 10]], false, { width: 2, join }))));
    // Two 10 x 2 bars overlap in a 1 x 1 square at the corner; the outer corner adds 1 (miter),
    // half of it (bevel) or a quarter circle (round).
    expect(bent("miter")).toBeCloseTo(40 - 1 + 1, 6);
    expect(bent("bevel")).toBeCloseTo(40 - 1 + 0.5, 6);
    expect(bent("round")).toBeCloseTo(40 - 1 + Math.PI / 4, 1);
  });

  it("'Wider' keeps the area and grows it by the width all round (#215)", () => {
    // A 10 x 10 square widened by 1 with sharp corners is a 12 x 12 square; with round corners the corners are quarter circles.
    expect(area(strokedSketchProfile(runtime, square({ width: 1, align: "grow", join: "miter" })))).toBeCloseTo(144, 4);
    expect(area(strokedSketchProfile(runtime, square({ width: 1, align: "grow", join: "round" })))).toBeCloseTo(100 + 40 + Math.PI, 1);
    // An open line widened is the same as a centred stroke of that width.
    const open = (align: SketchStroke["align"]) => Math.abs(area(strokedSketchProfile(runtime, polyline([[0, 0], [10, 0]], false, { width: 2, align }))));
    expect(open("grow")).toBeCloseTo(open("center"), 6);
  });

  it("keeps a stroke's settings within range", () => {
    expect(normalizeSketchStroke({ width: -1 })).toBeUndefined();
    expect(normalizeSketchStroke({ width: 0.2, align: "sideways" })).toEqual({ width: 0.2, align: "center", join: "miter", cap: "flat" });
  });
});

describe("a stroke for a revolve (#347)", () => {
  const wall = (stroke: Partial<SketchStroke> = {}) => polyline([[-20, 0], [-20, -10], [-8, -20]], false, { width: 2, ...stroke });
  const xs = (profile: SketchProfile | null) => (profile?.points ?? []).map((point) => point.x);

  it("keeps a wall left of the axis as it is", () => {
    const stroked = strokedSketchProfile(runtime, wall(), { clipToRevolveSide: true });
    expect(stroked).not.toBeNull();
    expect(Math.max(...xs(stroked))).toBeLessThanOrEqual(0);
    expect(Math.abs(area(stroked))).toBeCloseTo(Math.abs(area(strokedSketchProfile(runtime, wall()))), 6);
  });

  it("cuts a wall that reaches across the axis off at the axis", () => {
    const across = polyline([[-6, 0], [4, 0]], false, { width: 4 });
    const free = strokedSketchProfile(runtime, across);
    const clipped = strokedSketchProfile(runtime, across, { clipToRevolveSide: true });
    expect(Math.max(...xs(free))).toBeCloseTo(4, 6);
    expect(Math.max(...xs(clipped))).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(area(clipped))).toBeCloseTo(6 * 4, 6);
  });

  it("leaves nothing when the whole line lies right of the axis", () => {
    expect(strokedSketchProfile(runtime, polyline([[5, 0], [15, 0]], false, { width: 2 }), { clipToRevolveSide: true })).toBeNull();
  });
});

/** A closed loop of `count` cubic curves round a circle of `radius` mm, as a traced drawing has them. */
function curvedLoop(count: number, radius: number): SketchProfile {
  const step = (2 * Math.PI) / count;
  const handle = (4 / 3) * Math.tan(step / 4) * radius;
  const points = Array.from({ length: count }, (_, index) => {
    const angle = index * step;
    return {
      id: `c${index}`,
      x: radius * Math.cos(angle),
      z: radius * Math.sin(angle),
      handleOut: { x: radius * Math.cos(angle) - handle * Math.sin(angle), z: radius * Math.sin(angle) + handle * Math.cos(angle) },
      handleIn: { x: radius * Math.cos(angle) + handle * Math.sin(angle), z: radius * Math.sin(angle) - handle * Math.cos(angle) },
    };
  });
  const segments = points.map((point, index) => ({ id: `cs${index}`, startId: point.id, endId: points[(index + 1) % count].id, kind: "bezier" as const }));
  return { points, segments };
}

describe("curves cut into straight pieces (#461)", () => {
  const loop = (profile: SketchProfile) => sampledPath(orderedCadSketchPaths(profile).find((path) => path.closed)!);

  it("cuts a long curve finely and a short one coarsely", () => {
    // 4 curves round 50 mm: a quarter is about 78 mm long and gets the most pieces; 600 of them are 0.5 mm long.
    expect(loop(curvedLoop(4, 50)).length).toBeGreaterThanOrEqual(4 * 28);
    expect(loop(curvedLoop(600, 50)).length).toBeLessThanOrEqual(600 * 5);
  });

  it("keeps every piece within 0.01 mm of the curve", () => {
    for (const [count, radius] of [[8, 20], [12, 30], [60, 40]] as const) {
      const profile = curvedLoop(count, radius);
      const polygon = loop(profile);
      const distanceToPolygon = (x: number, z: number) => Math.min(...polygon.map((a, index) => {
        const b = polygon[(index + 1) % polygon.length];
        const length2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2;
        const along = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / length2));
        return Math.hypot(x - (a.x + along * (b.x - a.x)), z - (a.z + along * (b.z - a.z)));
      }));
      let worst = 0;
      profile.segments.forEach((segment, index) => {
        const from = profile.points[index];
        const to = profile.points[(index + 1) % count];
        for (let step = 0; step <= 40; step += 1) {
          const t = step / 40;
          const u = 1 - t;
          worst = Math.max(worst, distanceToPolygon(
            u ** 3 * from.x + 3 * u ** 2 * t * from.handleOut!.x + 3 * u * t ** 2 * to.handleIn!.x + t ** 3 * to.x,
            u ** 3 * from.z + 3 * u ** 2 * t * from.handleOut!.z + 3 * u * t ** 2 * to.handleIn!.z + t ** 3 * to.z,
          ));
        }
        expect(segment.kind).toBe("bezier");
      });
      expect(worst).toBeLessThan(0.0101);
    }
  });

  it("makes far fewer edges for a traced drawing than the fixed 32 per curve did", () => {
    const stroked = strokedSketchProfile(runtime, { ...curvedLoop(568, 58), stroke: { width: 1, align: "inside", join: "round", cap: "round" } });
    expect(stroked).not.toBeNull();
    expect(stroked!.points.length).toBeLessThan((568 * 32) / 2);
  });
});

describe("a cutting edge on a wall (#982)", () => {
  const wall: SketchStroke = { width: 1.2, align: "outside", join: "round", cap: "flat", edge: 0.4 };

  it("keeps the edge through normalizing, and drops one that is no number above 0", () => {
    expect(normalizeSketchStroke(wall)?.edge).toBe(0.4);
    expect(normalizeSketchStroke({ ...wall, edge: 0 })?.edge).toBeUndefined();
    expect(normalizeSketchStroke({ ...wall, edge: "x" })).not.toHaveProperty("edge");
  });

  it("chamfers half of what the wall is wider than its edge from each side", () => {
    expect(strokeEdgeChamfer(wall, 15)).toBeCloseTo(0.4, 9);
    expect(strokeEdgeChamfer({ ...wall, align: "center", width: 2, edge: 1 }, 15)).toBeCloseTo(0.5, 9);
  });

  it("leaves the top flat without an edge, for an edge as wide as the wall, and for an area", () => {
    expect(strokeEdgeChamfer({ ...wall, edge: undefined }, 15)).toBe(0);
    expect(strokeEdgeChamfer({ ...wall, edge: 1.2 }, 15)).toBe(0);
    expect(strokeEdgeChamfer({ ...wall, align: "grow" }, 15)).toBe(0);
    expect(strokeEdgeChamfer(undefined, 15)).toBe(0);
  });

  it("never chamfers deeper than most of a low wall", () => {
    expect(strokeEdgeChamfer({ ...wall, width: 5, edge: 0.4 }, 1)).toBeCloseTo(0.9, 9);
  });
});

describe("a cutting edge in steps where the kernel cannot chamfer (#982)", () => {
  const square: SketchProfile = {
    points: [[-10, -10], [10, -10], [10, 10], [-10, 10]].map(([x, z], index) => ({ id: `q${index}`, x, z })),
    segments: [0, 1, 2, 3].map((index) => ({ id: `r${index}`, startId: `q${index}`, endId: `q${(index + 1) % 4}`, kind: "line" as const })),
    stroke: { width: 1.2, align: "outside", join: "miter", cap: "flat" },
  };

  it("stands 15 mm high and runs in to the edge on top, from both sides", () => {
    const wall = steppedEdgeWall(runtime, square, 15, 0.4)!;
    const ys: number[] = [];
    const topX: number[] = [];
    for (let index = 0; index < wall.positions.length; index += 3) {
      ys.push(wall.positions[index + 1]);
      if (Math.abs(wall.positions[index + 1] - 15) < 1e-4) topX.push(Math.max(Math.abs(wall.positions[index]), Math.abs(wall.positions[index + 2])));
    }
    expect(Math.min(...ys)).toBeCloseTo(0, 6);
    expect(Math.max(...ys)).toBeCloseTo(15, 6);
    // The wall stood from 10 to 11.2 out from the middle (its corners); its top is 0.4 mm narrower on each side.
    expect(Math.min(...topX)).toBeCloseTo(10.4, 4);
    expect(Math.max(...topX)).toBeCloseTo(10.8, 4);
  });

  it("faces outwards: its triangles enclose a positive volume, less than the wall without an edge", () => {
    const wall = steppedEdgeWall(runtime, square, 15, 0.4)!;
    const p = wall.positions;
    let volume = 0;
    for (let index = 0; index < wall.indices.length; index += 3) {
      const [a, b, c] = [wall.indices[index] * 3, wall.indices[index + 1] * 3, wall.indices[index + 2] * 3];
      volume += (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) / 6;
    }
    const full = (22.4 * 22.4 - 20 * 20) * 15;
    expect(volume).toBeGreaterThan(full * 0.95);
    expect(volume).toBeLessThan(full);
  });

  it("is null for a stroke that is no wall, for an open line, and for an edge as high as the wall", () => {
    expect(steppedEdgeWall(runtime, { ...square, stroke: { width: 1.2, align: "grow", join: "miter", cap: "flat" } }, 15, 0.4)).toBeNull();
    expect(steppedEdgeWall(runtime, { ...square, segments: square.segments.slice(0, 3) }, 15, 0.4)).toBeNull();
    expect(steppedEdgeWall(runtime, square, 0.4, 0.4)).toBeNull();
  });
});

describe("sketchLineKinds: when the position of the stroke counts (#3115)", () => {
  const areas = (profile: SketchProfile) => (["center", "inside", "outside", "grow", "shrink"] as const)
    .map((align) => area(strokedSketchProfile(runtime, { ...profile, stroke: { width: 1, align, join: "miter", cap: "flat" } })));

  it("an open line alone is centred whatever is chosen", () => {
    const line = polyline([[0, 0], [10, 15], [20, 0]], false);
    expect(sketchLineKinds(line)).toEqual({ closed: false, open: true });
    expect(new Set(areas(line).map((value) => value.toFixed(6))).size).toBe(1);
  });

  it("a square with a spur still has its closed outline, and there the position counts", () => {
    const square = polyline([[0, 0], [10, 0], [10, 10], [0, 10]], true);
    const spur: SketchProfile = {
      points: [...square.points, { id: "tip", x: 15, z: 0 }],
      segments: [...square.segments, { id: "spur", startId: "p1", endId: "tip", kind: "line" }],
    };
    expect(sketchLineKinds(spur)).toEqual({ closed: true, open: true });
    expect(new Set(areas(spur).map((value) => value.toFixed(3))).size).toBe(5);
  });

  it("an outline whose one side has shrunk to nothing is an open line", () => {
    const flat = polyline([[0, 0], [10, 0], [10, 1e-5]], true);
    expect(sketchLineKinds(flat)).toEqual({ closed: false, open: true });
    expect(new Set(areas(flat).map((value) => value.toFixed(6))).size).toBe(1);
  });

  it("an open line kept as Wider can still take a cutting edge, a closed outline cannot", () => {
    const stroke: SketchStroke = { width: 2, align: "grow", join: "miter", cap: "flat", edge: 0.4 };
    const line = { ...polyline([[0, 0], [10, 15], [20, 0]], false), stroke };
    expect(strokeEdgeChamfer(builtSketchStroke(line), 10)).toBeCloseTo(0.8, 9);
    expect(line.stroke.align).toBe("grow");
    expect(strokeEdgeChamfer(builtSketchStroke({ ...polyline([[0, 0], [10, 0], [10, 10]], true), stroke }), 10)).toBe(0);
  });

  it("an open line that crosses itself keeps its opening, also kept as Wider and without holes", () => {
    const stroke: SketchStroke = { width: 1, align: "grow", join: "miter", cap: "flat" };
    const loop = { ...polyline([[0, 0], [20, 0], [20, 20], [10, 20], [10, -10]], false), stroke, silhouette: true };
    if (sketchLineKinds(loop).closed) throw new Error("The crossing line counts as closed, so this test checks nothing");
    expect(filledGrowPockets(runtime, loop)).toBeNull();
  });

  it("an empty sketch has neither, so its stroke can be set ahead", () => {
    expect(sketchLineKinds({ points: [], segments: [] })).toEqual({ closed: false, open: false });
  });
});

describe("one-sided open sketch stroke (#3115)", () => {
  const boundsOf = (profile: SketchProfile | null) => {
    if (!profile) return null;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of profile.points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    return { minX, maxX, minZ, maxZ };
  };

  it("places a straight line strictly on left or right with exact area for flat, square and round caps", () => {
    const line = polyline([[0, 0], [10, 0]], false);
    const leftFlat = strokedSketchProfile(runtime, { ...line, stroke: { width: 2, align: "center", join: "miter", cap: "flat", side: "left" } });
    const rightFlat = strokedSketchProfile(runtime, { ...line, stroke: { width: 2, align: "center", join: "miter", cap: "flat", side: "right" } });
    expect(area(leftFlat)).toBeCloseTo(20, 6);
    expect(area(rightFlat)).toBeCloseTo(20, 6);
    // Going +x in sketch coords (+x right, +z down): left is -z (up), right is +z (down).
    expect(boundsOf(leftFlat)).toEqual({ minX: 0, maxX: 10, minZ: -2, maxZ: 0 });
    expect(boundsOf(rightFlat)).toEqual({ minX: 0, maxX: 10, minZ: 0, maxZ: 2 });

    const leftSquare = strokedSketchProfile(runtime, { ...line, stroke: { width: 2, align: "center", join: "miter", cap: "square", side: "left" } });
    expect(area(leftSquare)).toBeCloseTo(24, 6);
    expect(boundsOf(leftSquare)).toEqual({ minX: -1, maxX: 11, minZ: -2, maxZ: 0 });

    const leftRound = strokedSketchProfile(runtime, { ...line, stroke: { width: 2, align: "center", join: "miter", cap: "round", side: "left" } });
    expect(area(leftRound)).toBeCloseTo(20 + Math.PI, 1);
    const roundBounds = boundsOf(leftRound)!;
    expect(roundBounds.minZ).toBeGreaterThanOrEqual(-2 - 1e-6);
    expect(roundBounds.maxZ).toBeLessThanOrEqual(1e-6);
  });

  it("keeps every point on the chosen side across 120 random polylines incl. acute corners, short segments, and tight curves", () => {
    const segmentsProperlyCross = (a1: { x: number; z: number }, a2: { x: number; z: number }, b1: { x: number; z: number }, b2: { x: number; z: number }) => {
      const cross = (p: { x: number; z: number }, q: { x: number; z: number }, r: { x: number; z: number }) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
      const o1 = cross(a1, a2, b1), o2 = cross(a1, a2, b2), o3 = cross(b1, b2, a1), o4 = cross(b1, b2, a2);
      return ((o1 > 1e-9 && o2 < -1e-9) || (o1 < -1e-9 && o2 > 1e-9)) && ((o3 > 1e-9 && o4 < -1e-9) || (o3 < -1e-9 && o4 > 1e-9));
    };
    const isSimple = (coords: Array<[number, number]>) => {
      const pts = coords.map(([x, z]) => ({ x, z }));
      for (let i = 0; i < pts.length - 1; i += 1) {
        for (let j = i + 2; j < pts.length - 1; j += 1) {
          if (segmentsProperlyCross(pts[i], pts[i + 1], pts[j], pts[j + 1])) return false;
        }
      }
      return true;
    };
    const pointInLoops = (x: number, z: number, loops: Array<Array<{ x: number; z: number }>>) => {
      let inside = false;
      for (const loop of loops) {
        for (let i = 0, j = loop.length - 1; i < loop.length; j = i, i += 1) {
          const xi = loop[i].x, zi = loop[i].z, xj = loop[j].x, zj = loop[j].z;
          if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
        }
      }
      return inside;
    };
    const distToSeg = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
      const dx = bx - ax, dz = bz - az, lenSq = dx * dx + dz * dz;
      const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq)) : 0;
      return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
    };
    let seed = 3115;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const joins = ["miter", "round", "bevel"] as const;
    const caps = ["flat", "square", "round"] as const;
    const sides = ["left", "right"] as const;
    let tested = 0;
    for (let trial = 0; trial < 120; trial += 1) {
      const n = 3 + Math.floor(rand() * 4);
      const coords: Array<[number, number]> = [[0, 0]];
      let angle = rand() * Math.PI * 2;
      for (let k = 1; k < n; k += 1) {
        const len = rand() < 0.4 ? 0.2 + rand() * 1.2 : 2 + rand() * 12;
        angle += (rand() * 2 - 1) * (Math.PI * 0.94);
        const [px, pz] = coords[coords.length - 1];
        coords.push([px + Math.cos(angle) * len, pz + Math.sin(angle) * len]);
      }
      if (!isSimple(coords)) continue;
      const side = sides[trial % 2];
      const sideSign = side === "left" ? -1 : 1;
      const rayCrosses = (ox: number, oz: number, qx: number, qz: number, ax: number, az: number, bx: number, bz: number) => {
        const rdx = qx - ox, rdz = qz - oz, sdx = bx - ax, sdz = bz - az;
        const denom = rdx * sdz - rdz * sdx;
        if (Math.abs(denom) < 1e-12) return false;
        const t = ((ax - ox) * sdz - (az - oz) * sdx) / denom;
        const u = ((ax - ox) * rdz - (az - oz) * rdx) / denom;
        return t > 1e-9 && t < 1 - 1e-9 && u >= -1e-9 && u <= 1 + 1e-9;
      };
      const reachedByRay = (px: number, pz: number, w: number, join: SketchStroke["join"], cap: SketchStroke["cap"]) => {
        const segCount = coords.length - 1;
        const dirs = [], normals = [], lens = [];
        for (let k = 0; k < segCount; k += 1) {
          const dx = coords[k + 1][0] - coords[k][0], dz = coords[k + 1][1] - coords[k][1];
          const len = Math.hypot(dx, dz) || 1;
          lens.push(Math.hypot(dx, dz));
          dirs.push({ x: dx / len, z: dz / len });
          normals.push({ x: -(dz / len) * sideSign, z: (dx / len) * sideSign });
        }
        const blocked = (ox: number, oz: number, skipA: number, skipB: number) => {
          for (let j = 0; j < segCount; j += 1) {
            if (j === skipA || j === skipB) continue;
            if (rayCrosses(ox, oz, px, pz, coords[j][0], coords[j][1], coords[j + 1][0], coords[j + 1][1])) return true;
          }
          return false;
        };
        for (let k = 0; k < segCount; k += 1) {
          const u = (px - coords[k][0]) * dirs[k].x + (pz - coords[k][1]) * dirs[k].z;
          const v = (px - coords[k][0]) * normals[k].x + (pz - coords[k][1]) * normals[k].z;
          if (u >= -1e-6 && u <= lens[k] + 1e-6 && v >= 0 && v <= w + 1e-4) {
            const cu = Math.max(0, Math.min(lens[k], u));
            if (!blocked(coords[k][0] + dirs[k].x * cu, coords[k][1] + dirs[k].z * cu, k, -1)) return true;
          }
        }
        for (let k = 1; k + 1 < coords.length; k += 1) {
          const turn = dirs[k - 1].x * dirs[k].z - dirs[k - 1].z * dirs[k].x;
          if (turn * sideSign >= -1e-9) continue;
          const cx = coords[k][0], cz = coords[k][1];
          const dx = px - cx, dz = pz - cz;
          if (join === "round") {
            if (dx * dx + dz * dz <= (w + 1e-4) ** 2) {
              const nA = normals[k - 1], nB = normals[k];
              const cAB = nA.x * nB.z - nA.z * nB.x;
              const cAP = nA.x * dz - nA.z * dx;
              const cPB = dx * nB.z - dz * nB.x;
              if ((cAB >= 0 ? (cAP >= -1e-9 && cPB >= -1e-9) : (cAP <= 1e-9 && cPB <= 1e-9)) && !blocked(cx, cz, k - 1, k)) return true;
            }
          } else {
            const ob = { x: cx + normals[k - 1].x * w, z: cz + normals[k - 1].z * w };
            const oa = { x: cx + normals[k].x * w, z: cz + normals[k].z * w };
            const poly = [{ x: cx, z: cz }, ob, oa];
            if (join === "miter") {
              const bx = ob.x + oa.x - 2 * cx, bz = ob.z + oa.z - 2 * cz;
              const bLen = Math.hypot(bx, bz);
              const cosHalf = bLen / (2 * w);
              const mLen = cosHalf > 1e-6 ? w / cosHalf : Infinity;
              if (mLen <= w * 4 && bLen > 1e-9) poly.splice(2, 0, { x: cx + (bx / bLen) * mLen, z: cz + (bz / bLen) * mLen });
            }
            if (pointInLoops(px, pz, [poly]) && !blocked(cx, cz, k - 1, k)) return true;
          }
        }
        if (cap === "square" || cap === "round") {
          const half = w / 2;
          const u0 = (px - coords[0][0]) * dirs[0].x + (pz - coords[0][1]) * dirs[0].z;
          const v0 = (px - coords[0][0]) * normals[0].x + (pz - coords[0][1]) * normals[0].z;
          const in0 = cap === "square" ? (u0 >= -half - 1e-4 && u0 <= 1e-4 && v0 >= 0 && v0 <= w + 1e-4) : (u0 <= 1e-4 && Math.hypot(u0, v0 - half) <= half + 1e-4);
          if (in0 && !blocked(coords[0][0] + dirs[0].x * 1e-6, coords[0][1] + dirs[0].z * 1e-6, 0, -1)) return true;
          const ls = segCount - 1, last = coords.length - 1;
          const ue = (px - coords[last][0]) * dirs[ls].x + (pz - coords[last][1]) * dirs[ls].z;
          const ve = (px - coords[last][0]) * normals[ls].x + (pz - coords[last][1]) * normals[ls].z;
          const ine = cap === "square" ? (ue >= -1e-4 && ue <= half + 1e-4 && ve >= 0 && ve <= w + 1e-4) : (ue >= -1e-4 && Math.hypot(ue, ve - half) <= half + 1e-4);
          if (ine && !blocked(coords[last][0] - dirs[ls].x * 1e-6, coords[last][1] - dirs[ls].z * 1e-6, ls, -1)) return true;
        }
        return false;
      };
      const width = 1 + rand() * 4;
      const join = joins[trial % 3];
      const cap = caps[trial % 3];
      const stroked = strokedSketchProfile(runtime, {
        ...polyline(coords, false),
        stroke: { width, align: "center", join, cap, side },
      });
      if (!stroked) continue;
      tested += 1;
      const loops = orderedCadSketchPaths(stroked).filter((p) => p.closed).map((p) => p.points.map((pt) => ({ x: pt.x, z: pt.z })));
      const eps = 1e-6;
      for (let i = 0; i < coords.length - 1; i += 1) {
        const [ax, az] = coords[i], [bx, bz] = coords[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 1e-3) continue;
        const nx = (-(bz - az) / len) * sideSign, nz = ((bx - ax) / len) * sideSign;
        for (const frac of [0.2, 0.5, 0.8]) {
          const px = ax + (bx - ax) * frac - nx * eps;
          const pz = az + (bz - az) * frac - nz * eps;
          let nearOther = false;
          for (let j = 0; j < coords.length - 1; j += 1) {
            if (j !== i && distToSeg(px, pz, coords[j][0], coords[j][1], coords[j + 1][0], coords[j + 1][1]) < eps * 4) {
              nearOther = true;
              break;
            }
          }
          if (!nearOther && !reachedByRay(px, pz, width, join, cap)) expect(pointInLoops(px, pz, loops)).toBe(false);
        }
      }
    }
    expect(tested).toBeGreaterThan(40);

    // Tight curve whose radius (1 mm) is smaller than stroke width (4 mm): nothing sticks out on the convex side.
    const tightCurve: SketchProfile = {
      points: [
        { id: "c0", x: 0, z: 0, handleOut: { x: 0, z: -1.3 } },
        { id: "c1", x: 2, z: 0, handleIn: { x: 2, z: -1.3 } },
      ],
      segments: [{ id: "cs0", startId: "c0", endId: "c1", kind: "bezier" }],
      stroke: { width: 4, align: "center", join: "round", cap: "flat", side: "right" },
    };
    const curveStroked = strokedSketchProfile(runtime, tightCurve);
    expect(curveStroked).not.toBeNull();
    const curveLoops = orderedCadSketchPaths(curveStroked!).filter((p) => p.closed).map((p) => p.points.map((pt) => ({ x: pt.x, z: pt.z })));
    // Top of the arch is around (1, -0.975); slightly above it (outside the arch) must not be inside the right-side stroke.
    expect(pointInLoops(1, -1.05, curveLoops)).toBe(false);
  });

  it("makes left and right exact mirror images of each other, and keeps centred and old designs unchanged", () => {
    const v = polyline([[0, 0], [10, 15], [20, 0]], false);
    const vMirrored = polyline([[0, 0], [-10, 15], [-20, 0]], false);
    const left = strokedSketchProfile(runtime, { ...v, stroke: { width: 2, align: "center", join: "miter", cap: "flat", side: "left" } })!;
    const rightMirrored = strokedSketchProfile(runtime, { ...vMirrored, stroke: { width: 2, align: "center", join: "miter", cap: "flat", side: "right" } })!;
    expect(area(left)).toBeCloseTo(area(rightMirrored), 6);
    const lb = boundsOf(left)!;
    const rb = boundsOf(rightMirrored)!;
    expect(rb.minX).toBeCloseTo(-lb.maxX, 6);
    expect(rb.maxX).toBeCloseTo(-lb.minX, 6);
    expect(rb.minZ).toBeCloseTo(lb.minZ, 6);
    expect(rb.maxZ).toBeCloseTo(lb.maxZ, 6);

    // Old designs without `side` (even with align: "outside") remain centred and identical.
    const centered = strokedSketchProfile(runtime, { ...v, stroke: { width: 2, align: "center", join: "miter", cap: "flat" } })!;
    const oldOutside = strokedSketchProfile(runtime, { ...v, stroke: { width: 2, align: "outside", join: "miter", cap: "flat" } })!;
    expect(oldOutside.points).toEqual(centered.points);
    expect(area(left)).toBeLessThan(area(centered));
    expect(area(strokedSketchProfile(runtime, { ...v, stroke: { width: 2, align: "center", join: "miter", cap: "flat", side: "right" } }))).toBeGreaterThan(area(centered));
  });

  it("follows the first-drawn segment in profile.segments and keeps side stable across ordinary edits", () => {
    const leftStroke: SketchStroke = { width: 2, align: "center", join: "miter", cap: "flat", side: "left" };
    let seq = 0;
    const nextId = (prefix: string) => `${prefix}-${++seq}`;

    // Start with a -> b (UUID-like id that sorts AFTER later ids); left is z in [-2, 0].
    const lineAB: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 0 }],
      segments: [{ id: "zzz-first", startId: "a", endId: "b", kind: "line" }],
      stroke: leftStroke,
    };
    const b0 = boundsOf(strokedSketchProfile(runtime, lineAB))!;
    expect(b0.minZ).toBeCloseTo(-2, 6);
    expect(b0.maxZ).toBeCloseTo(0, 6);

    // Extend front twice (a -> c, then c -> d, as the Line tool does from the first point): side must stay z in [-2, 0].
    const extendedFront1: SketchProfile = {
      ...lineAB,
      points: [...lineAB.points, { id: "c", x: -10, z: 0 }],
      segments: [...lineAB.segments, { id: "aaa-second", startId: "a", endId: "c", kind: "line" }],
    };
    const extendedFront2: SketchProfile = {
      ...extendedFront1,
      points: [...extendedFront1.points, { id: "d", x: -20, z: 0 }],
      segments: [...extendedFront1.segments, { id: "000-third", startId: "c", endId: "d", kind: "line" }],
    };
    for (const extended of [extendedFront1, extendedFront2]) {
      const b = boundsOf(strokedSketchProfile(runtime, extended))!;
      expect(b.minZ).toBeCloseTo(-2, 6);
      expect(b.maxZ).toBeCloseTo(0, 6);
    }
    expect(orientedOpenPath(orderedCadSketchPaths(extendedFront2)[0], extendedFront2.segments).points.map((p) => p.id)).toEqual(["d", "c", "a", "b"]);

    // Extend back (b -> e, or even e -> b): side stays z in [-2, 0].
    const extendedBack: SketchProfile = {
      ...lineAB,
      points: [...lineAB.points, { id: "e", x: 20, z: 0 }],
      segments: [...lineAB.segments, { id: "000-back", startId: "e", endId: "b", kind: "line" }],
    };
    const bBack = boundsOf(strokedSketchProfile(runtime, extendedBack))!;
    expect(bBack.minZ).toBeCloseTo(-2, 6);
    expect(bBack.maxZ).toBeCloseTo(0, 6);

    // Split first segment: side stays z in [-2, 0].
    const split = splitSketchSegment(extendedFront2, "zzz-first", 0.5, nextId);
    expect(split.inserted).toBe(true);
    const bSplit = boundsOf(strokedSketchProfile(runtime, split.profile))!;
    expect(bSplit.minZ).toBeCloseTo(-2, 6);
    expect(bSplit.maxZ).toBeCloseTo(0, 6);

    // Remove first point (endpoint of first segment) when remaining segments were drawn backwards: side stays z in [-2, 0].
    const withoutB = sketchProfileWithoutPoint(extendedFront2, "b");
    const bWithoutB = boundsOf(strokedSketchProfile(runtime, withoutB))!;
    expect(bWithoutB.minZ).toBeCloseTo(-2, 6);
    expect(bWithoutB.maxZ).toBeCloseTo(0, 6);

    // Remove interior point `a` bridging `a->b` and `a->c`: side stays z in [-2, 0].
    const withoutA = sketchProfileWithoutPoint(extendedFront2, "a");
    const bWithoutA = boundsOf(strokedSketchProfile(runtime, withoutA))!;
    expect(bWithoutA.minZ).toBeCloseTo(-2, 6);
    expect(bWithoutA.maxZ).toBeCloseTo(0, 6);

    // Delete first segment directly (and cut/copy sub-part): remaining line keeps z in [-2, 0].
    const deletedFirst = removeSketchSegments(extendedFront2, ["zzz-first"]);
    const bDeleted = boundsOf(strokedSketchProfile(runtime, deletedFirst))!;
    expect(bDeleted.minZ).toBeCloseTo(-2, 6);
    expect(bDeleted.maxZ).toBeCloseTo(0, 6);

    // Copy & paste sub-part (only c->d) keeps z in [-2, 0].
    const clip = copySketchSelection(extendedFront2, { kind: "segment", id: "000-third" })!;
    const pasted = pasteSketchClipboard({ points: [], segments: [], stroke: leftStroke }, clip, { x: 0, z: 0 }, nextId);
    const bPasted = boundsOf(strokedSketchProfile(runtime, pasted.profile))!;
    expect(bPasted.minZ).toBeCloseTo(-2, 6);
    expect(bPasted.maxZ).toBeCloseTo(0, 6);

    // Fillet the first corner (both normal a->b->c and front-extended c<-a->b): side stays on the same side.
    const cornerL: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 0 }, { id: "c", x: 10, z: 10 }],
      segments: [{ id: "s1", startId: "a", endId: "b", kind: "line" }, { id: "s2", startId: "b", endId: "c", kind: "line" }],
      stroke: leftStroke,
    };
    const filletedL = applySketchFillet(cornerL, "b", 2, nextId)!.profile;
    expect(boundsOf(strokedSketchProfile(runtime, filletedL))!.minZ).toBeCloseTo(-2, 5);
    expect(boundsOf(strokedSketchProfile(runtime, filletedL))!.maxX).toBeCloseTo(12, 5);

    const frontCornerL: SketchProfile = {
      points: [{ id: "a", x: 10, z: 0 }, { id: "b", x: 10, z: 10 }, { id: "c", x: 0, z: 0 }],
      segments: [{ id: "s1", startId: "a", endId: "b", kind: "line" }, { id: "s2", startId: "a", endId: "c", kind: "line" }],
      stroke: leftStroke,
    };
    const filletedFront = applySketchFillet(frontCornerL, "a", 2, nextId)!.profile;
    expect(boundsOf(strokedSketchProfile(runtime, filletedFront))!.minZ).toBeCloseTo(-2, 5);
    expect(boundsOf(strokedSketchProfile(runtime, filletedFront))!.maxX).toBeCloseTo(12, 5);

    // Move points: side stays on the same side (left of a->b is above/negative z).
    const moved: SketchProfile = {
      ...extendedFront2,
      points: extendedFront2.points.map((p) => (p.id === "b" ? { ...p, x: 15, z: 0 } : p)),
    };
    const bMoved = boundsOf(strokedSketchProfile(runtime, moved))!;
    expect(bMoved.minZ).toBeCloseTo(-2, 6);
    expect(bMoved.maxZ).toBeCloseTo(0, 6);

    // Join open ends when dragging the earlier line's start onto a later line's start: earlier line keeps its direction.
    const twoJoin: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 0 },
        { id: "c", x: 0, z: 0 }, { id: "d", x: -10, z: 0 },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "line" },
        { id: "s2", startId: "c", endId: "d", kind: "line" },
      ],
      stroke: leftStroke,
    };
    const joined = joinOpenEnds(twoJoin, "a")!;
    const bJoined = boundsOf(strokedSketchProfile(runtime, joined))!;
    expect(bJoined.minZ).toBeCloseTo(-2, 6);
    expect(bJoined.maxZ).toBeCloseTo(0, 6);

    // Two separate open lines drawn in opposite directions each use their own direction.
    const twoLines: SketchProfile = {
      points: [
        { id: "a0", x: 0, z: 0 }, { id: "a1", x: 10, z: 0 },
        { id: "b0", x: 10, z: 20 }, { id: "b1", x: 0, z: 20 },
      ],
      segments: [
        { id: "sa", startId: "a0", endId: "a1", kind: "line" },
        { id: "sb", startId: "b0", endId: "b1", kind: "line" },
      ],
      stroke: leftStroke,
    };
    const both = strokedSketchProfile(runtime, twoLines)!;
    // Top line goes +x -> left is z in [-2, 0]; bottom line goes -x -> left is z in [20, 22].
    const b = boundsOf(both)!;
    expect(b.minZ).toBeCloseTo(-2, 6);
    expect(b.maxZ).toBeCloseTo(22, 6);
  });

  it("handles mirroring in sketch (before or after setting side) and negative stretch, keeping left/right mirror-symmetric", () => {
    let seq = 0;
    const nextId = (prefix: string) => `${prefix}-${++seq}`;
    const vNoSide: SketchProfile = {
      points: [{ id: "p0", x: 5, z: 0 }, { id: "p1", x: 10, z: 10 }, { id: "p2", x: 15, z: 0 }],
      segments: [{ id: "s0", startId: "p0", endId: "p1", kind: "line" }, { id: "s1", startId: "p1", endId: "p2", kind: "line" }],
    };
    const leftStroke: SketchStroke = { width: 2, align: "center", join: "miter", cap: "flat", side: "left" };
    const v: SketchProfile = { ...vNoSide, stroke: leftStroke };
    const origArea = area(strokedSketchProfile(runtime, v));

    // Mirror with `side` already set.
    const mirroredWithSide = mirrorSketchSelection(v, { kind: "multiple", pointIds: ["p0", "p1", "p2"], segmentIds: ["s0", "s1"] }, SKETCH_MIRROR_VERTICAL, nextId)!;
    expect(area(strokedSketchProfile(runtime, mirroredWithSide.profile))).toBeCloseTo(origArea * 2, 5);

    // Mirror BEFORE `side` is set, then set `side` afterwards: the two halves are still exact mirror images.
    const mirroredBeforeSide = mirrorSketchSelection(vNoSide, { kind: "multiple", pointIds: ["p0", "p1", "p2"], segmentIds: ["s0", "s1"] }, SKETCH_MIRROR_VERTICAL, nextId)!;
    const strokedAfterSide = strokedSketchProfile(runtime, { ...mirroredBeforeSide.profile, stroke: leftStroke })!;
    expect(area(strokedAfterSide)).toBeCloseTo(origArea * 2, 5);
    const sb = boundsOf(strokedAfterSide)!;
    expect(sb.minX).toBeCloseTo(-sb.maxX, 5);

    // Negative stretch swaps side; positive stretch keeps it.
    expect(stretchedSketchProfile(v, -1, 1).stroke?.side).toBe("right");
    expect(stretchedSketchProfile(v, 2, 2).stroke?.side).toBe("left");
    expect(flippedSketchStrokeSide("left")).toBe("right");
    expect(flippedSketchStrokeSide("right")).toBe("left");
    expect(flippedSketchStrokeSide(undefined)).toBeUndefined();
  });

  it("normalizes stroke.side, distinguishes it in sketchStrokesEqual, and round-trips .lyl byte-identically when omitted", async () => {
    expect(normalizeSketchStroke({ width: 2, align: "center", join: "miter", cap: "flat", side: "left" })).toEqual({ width: 2, align: "center", join: "miter", cap: "flat", side: "left" });
    expect(normalizeSketchStroke({ width: 2, align: "center", join: "miter", cap: "flat", side: "bogus" as never })).toEqual({ width: 2, align: "center", join: "miter", cap: "flat" });
    expect("side" in normalizeSketchStroke({ width: 2, align: "center", join: "miter", cap: "flat" })!).toBe(false);
    expect(sketchStrokesEqual(
      { width: 2, align: "center", join: "miter", cap: "flat", side: "left" },
      { width: 2, align: "center", join: "miter", cap: "flat", side: "right" },
    )).toBe(false);

    const makeShape = (stroke: SketchStroke): WorkplaneShape => ({
      id: "s1", name: "V", kind: "mesh", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 15, height: 6, rotation: 0,
      sketchProfile: { ...polyline([[0, 0], [10, 15], [20, 0]], false), stroke },
      sketchOperation: "extrude",
    });
    const makeInput = (stroke: SketchStroke) => {
      const shapes = [makeShape(stroke)];
      return {
        projectId: "p1",
        projectName: "Test",
        createdAt: 1_700_000_000_000,
        modifiedAt: 1_700_000_100_000,
        shapes,
        history: [editorHistoryEntry(shapes, [])],
        historyIndex: 0,
        assets: [],
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
      };
    };
    const bytes = await exportLylProject(makeInput({ width: 2, align: "center", join: "miter", cap: "flat", side: "left" }));
    const loaded = await importLylProject(bytes);
    expect(loaded.shapes[0].sketchProfile?.stroke).toEqual({ width: 2, align: "center", join: "miter", cap: "flat", side: "left" });

    // Without `side`, serialized JSON omits `side` and stays byte-identical on re-save.
    const noSideBytes = await exportLylProject(makeInput({ width: 2, align: "outside", join: "miter", cap: "flat" }));
    const loadedNoSide = await importLylProject(noSideBytes);
    expect(loadedNoSide.shapes[0].sketchProfile?.stroke).toEqual({ width: 2, align: "outside", join: "miter", cap: "flat" });
    expect("side" in loadedNoSide.shapes[0].sketchProfile!.stroke!).toBe(false);

    // Older or newer files with stroke width 0 or an unknown future stroke.side value still open cleanly.
    const zeroWidthBytes = await exportLylProject(makeInput({ width: 0, align: "center", join: "miter", cap: "flat" }));
    const loadedZero = await importLylProject(zeroWidthBytes);
    expect(loadedZero.shapes).toHaveLength(1);
    expect(normalizeSketchStroke(loadedZero.shapes[0].sketchProfile?.stroke)).toBeUndefined();

    const futureSideBytes = await exportLylProject(makeInput({ width: 2, align: "center", join: "miter", cap: "flat", side: "future-side" as never }));
    const loadedFuture = await importLylProject(futureSideBytes);
    expect(loadedFuture.shapes).toHaveLength(1);
    expect(normalizeSketchStroke(loadedFuture.shapes[0].sketchProfile?.stroke)).toEqual({ width: 2, align: "center", join: "miter", cap: "flat" });
  });

  it("wires Left / Centred / Right choices in SketchStrokePanel and ShapeInspector Fill", () => {
    const workspaceSrc = readFileSync("apps/web/src/components/SketchWorkspace.tsx", "utf8");
    const inspectorSrc = readFileSync("apps/web/src/components/workplane/ShapeInspector.tsx", "utf8");
    expect(workspaceSrc).toContain('const sideChoices: readonly StrokeSideChoice[] = ["left", "center", "right"]');
    expect(workspaceSrc).toContain('t("sketch.strokeSide")');
    expect(workspaceSrc).toContain('t("sketch.strokeSideHint")');
    expect(inspectorSrc).toContain('id: "sketchOpenSide"');
    expect(inspectorSrc).toContain('t("prop.sketchFill.left")');
    expect(inspectorSrc).toContain('t("prop.sketchFill.right")');

    // Text has no open lines, so textStroke never stores `side`.
    const textStroke = textStrokeForChoice("outer", { width: 2, align: "center", join: "miter", cap: "flat", side: "left" });
    expect(textStroke).toEqual({ width: 2, align: "outside", join: "miter", cap: "flat" });
    expect("side" in textStroke!).toBe(false);
  });

  it("clips tight U-curves and segmented U-shapes narrower than width with no leaks or floating islands (#3115 r3)", () => {
    const pointInLoops = (x: number, z: number, loops: Array<Array<{ x: number; z: number }>>) => {
      let inside = false;
      for (const loop of loops) {
        for (let i = 0, j = loop.length - 1; i < loop.length; j = i, i += 1) {
          const xi = loop[i].x, zi = loop[i].z, xj = loop[j].x, zj = loop[j].z;
          if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
        }
      }
      return inside;
    };

    // Finding 1a: Bezier U-curve p0=(0,0) handleOut=(0,8), p1=(3,0) handleIn=(3,8), width=6, side="left" (inside).
    const bezierU: SketchProfile = {
      points: [
        { id: "p0", x: 0, z: 0, handleOut: { x: 0, z: 8 } },
        { id: "p1", x: 3, z: 0, handleIn: { x: 3, z: 8 } },
      ],
      segments: [{ id: "s0", startId: "p0", endId: "p1", kind: "bezier" }],
      stroke: { width: 6, align: "center", join: "miter", cap: "flat", side: "left" },
    };
    const bezStroked = strokedSketchProfile(runtime, bezierU)!;
    expect(bezStroked).not.toBeNull();
    const bezLoops = orderedCadSketchPaths(bezStroked).filter((p) => p.closed).map((p) => p.points.map((pt) => ({ x: pt.x, z: pt.z })));
    expect(bezLoops).toHaveLength(1);
    // For z >= 0 (inside the U legs), every vertex stays strictly between the two legs.
    const legPts = bezStroked.points.filter((p) => p.z >= 0);
    expect(Math.min(...legPts.map((p) => p.x))).toBeGreaterThanOrEqual(-0.02);
    expect(Math.max(...legPts.map((p) => p.x))).toBeLessThanOrEqual(3.02);
    expect(pointInLoops(1.5, 3, bezLoops)).toBe(true);
    expect(pointInLoops(-0.5, 3, bezLoops)).toBe(false);
    expect(pointInLoops(3.5, 3, bezLoops)).toBe(false);
    expect(pointInLoops(5, 2, bezLoops)).toBe(false);

    // Finding 1b: 6-segment polyline U narrower than width.
    const polyU = polyline([[0, 0], [0, 3], [0, 6], [1.5, 6], [3, 6], [3, 3], [3, 0]], false, { width: 6, join: "miter", cap: "flat", side: "left" });
    const polyStroked = strokedSketchProfile(runtime, polyU)!;
    expect(polyStroked).not.toBeNull();
    const polyLoops = orderedCadSketchPaths(polyStroked).filter((p) => p.closed).map((p) => p.points.map((pt) => ({ x: pt.x, z: pt.z })));
    expect(polyLoops).toHaveLength(1);
    const polyBounds = boundsOf(polyStroked)!;
    expect(polyBounds.minX).toBeGreaterThanOrEqual(-1e-6);
    expect(polyBounds.maxX).toBeLessThanOrEqual(3 + 1e-6);
    expect(area(polyStroked)).toBeCloseTo(18, 2);
  });

  it("clips round and square end caps when an open line's ends touch (#3115 r3)", () => {
    const pointInLoops = (x: number, z: number, loops: Array<Array<{ x: number; z: number }>>) => {
      let inside = false;
      for (const loop of loops) {
        for (let i = 0, j = loop.length - 1; i < loop.length; j = i, i += 1) {
          const xi = loop[i].x, zi = loop[i].z, xj = loop[j].x, zj = loop[j].z;
          if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
        }
      }
      return inside;
    };
    const openSquareCoords: Array<[number, number]> = [[0, 0], [20, 0], [20, 20], [0, 20], [0, 0]];
    for (const cap of ["flat", "square", "round"] as const) {
      const stroked = strokedSketchProfile(runtime, polyline(openSquareCoords, false, { width: 4, join: "miter", cap, side: "right" }))!;
      expect(stroked).not.toBeNull();
      expect(area(stroked)).toBeCloseTo(256, 1);
      const loops = orderedCadSketchPaths(stroked).filter((p) => p.closed).map((p) => p.points.map((pt) => ({ x: pt.x, z: pt.z })));
      expect(pointInLoops(-1, 2, loops)).toBe(false);
      expect(pointInLoops(2, -1, loops)).toBe(false);
    }
  });

  it("handles exact 180-degree foldbacks with a round join and matches centred for miter/bevel (#3115 r3)", () => {
    const pointInLoops = (x: number, z: number, loops: Array<Array<{ x: number; z: number }>>) => {
      let inside = false;
      for (const loop of loops) {
        for (let i = 0, j = loop.length - 1; i < loop.length; j = i, i += 1) {
          const xi = loop[i].x, zi = loop[i].z, xj = loop[j].x, zj = loop[j].z;
          if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
        }
      }
      return inside;
    };
    const foldCoords: Array<[number, number]> = [[0, 0], [10, 0], [0, 0]];
    for (const side of ["left", "right"] as const) {
      const roundStroked = strokedSketchProfile(runtime, polyline(foldCoords, false, { width: 4, join: "round", cap: "flat", side }))!;
      expect(roundStroked).not.toBeNull();
      expect(area(roundStroked)).toBeCloseTo(80 + 8 * Math.PI, 0);
      const roundLoops = orderedCadSketchPaths(roundStroked).filter((p) => p.closed).map((p) => p.points.map((pt) => ({ x: pt.x, z: pt.z })));
      expect(pointInLoops(11, 0, roundLoops)).toBe(true);
      expect(pointInLoops(13.5, 0, roundLoops)).toBe(true);

      for (const join of ["miter", "bevel"] as const) {
        const flatStroked = strokedSketchProfile(runtime, polyline(foldCoords, false, { width: 4, join, cap: "flat", side }))!;
        const centeredStroked = strokedSketchProfile(runtime, polyline(foldCoords, false, { width: 4, join, cap: "flat" }))!;
        expect(area(flatStroked)).toBeCloseTo(80, 4);
        const flatLoops = orderedCadSketchPaths(flatStroked).filter((p) => p.closed).map((p) => p.points.map((pt) => ({ x: pt.x, z: pt.z })));
        expect(pointInLoops(11, 0, flatLoops)).toBe(false);
        expect(boundsOf(flatStroked)!.maxX).toBeCloseTo(boundsOf(centeredStroked)!.maxX, 5);
      }
    }
  });

  it("never deletes or moves a handle used by another curve in preserveOpenPathDirections (#3115 r3)", () => {
    // Exact repro from review (no stroke / no side): s1 (p2->p1) and s2 (p2->p3) share p2.handleOut.
    const sketch: SketchProfile = {
      points: [
        { id: "p0", x: 0, z: 0 },
        { id: "p1", x: 10, z: 0, handleIn: { x: 12, z: 4 } },
        { id: "p2", x: 20, z: 0, handleOut: { x: 18, z: 6 } },
        { id: "p3", x: 30, z: 10, handleIn: { x: 26, z: 12 } },
      ],
      segments: [
        { id: "s0", startId: "p0", endId: "p1", kind: "line" },
        { id: "s1", startId: "p2", endId: "p1", kind: "bezier" },
        { id: "s2", startId: "p2", endId: "p3", kind: "bezier" },
        { id: "s3", startId: "p3", endId: "p2", kind: "line" },
      ],
    };
    const afterDelete = removeSketchSegments(sketch, ["s0"]);
    const p2After = afterDelete.points.find((p) => p.id === "p2")!;
    expect(p2After.handleOut).toEqual({ x: 18, z: 6 });

    // Random sketches with curves and branches (no stroke.side): delete, cut, copy, remove point
    // must preserve the exact sampled shape of every remaining curve segment.
    const curveShape = (profile: SketchProfile, segId: string) => {
      const seg = profile.segments.find((s) => s.id === segId);
      if (!seg || (seg.kind ?? "line") === "line") return null;
      const from = profile.points.find((p) => p.id === seg.startId)!;
      const to = profile.points.find((p) => p.id === seg.endId)!;
      const h1 = from.handleOut;
      const h2 = to.handleIn;
      const pts: Array<[number, number]> = [];
      for (let k = 0; k <= 8; k += 1) {
        const t = k / 8;
        const u = 1 - t;
        if (!h1 || !h2) {
          pts.push([from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t]);
        } else {
          pts.push([
            u ** 3 * from.x + 3 * u ** 2 * t * h1.x + 3 * u * t ** 2 * h2.x + t ** 3 * to.x,
            u ** 3 * from.z + 3 * u ** 2 * t * h1.z + 3 * u * t ** 2 * h2.z + t ** 3 * to.z,
          ]);
        }
      }
      return pts;
    };
    const sameCurve = (a: Array<[number, number]>, b: Array<[number, number]>) => {
      const fwd = a.every(([x, z], i) => Math.hypot(x - b[i][0], z - b[i][1]) < 1e-9);
      if (fwd) return true;
      return a.every(([x, z], i) => Math.hypot(x - b[b.length - 1 - i][0], z - b[b.length - 1 - i][1]) < 1e-9);
    };

    let seed = 918273;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let trial = 0; trial < 80; trial += 1) {
      const nPts = 4 + Math.floor(rand() * 4);
      const points: SketchProfile["points"] = Array.from({ length: nPts }, (_, i) => {
        const x = (rand() - 0.5) * 40;
        const z = (rand() - 0.5) * 40;
        return {
          id: `p${i}`,
          x,
          z,
          ...(rand() < 0.85 ? { handleOut: { x: x + (rand() - 0.5) * 10, z: z + (rand() - 0.5) * 10 } } : {}),
          ...(rand() < 0.85 ? { handleIn: { x: x + (rand() - 0.5) * 10, z: z + (rand() - 0.5) * 10 } } : {}),
        };
      });
      const nSegs = nPts + Math.floor(rand() * 3);
      const segments: SketchProfile["segments"] = [];
      for (let i = 0; i < nSegs; i += 1) {
        const a = Math.floor(rand() * nPts);
        let b = Math.floor(rand() * nPts);
        if (b === a) b = (a + 1) % nPts;
        if (segments.some((s) => (s.startId === `p${a}` && s.endId === `p${b}`) || (s.startId === `p${b}` && s.endId === `p${a}`))) continue;
        segments.push({ id: `s${i}`, startId: `p${a}`, endId: `p${b}`, kind: rand() < 0.65 ? "bezier" : "line" });
      }
      if (segments.length < 2) continue;
      const base: SketchProfile = { points, segments };
      const checkPreserved = (after: SketchProfile) => {
        for (const seg of after.segments) {
          const beforePts = curveShape(base, seg.id);
          if (!beforePts) continue;
          const afterPts = curveShape(after, seg.id);
          expect(afterPts).not.toBeNull();
          expect(sameCurve(beforePts, afterPts!)).toBe(true);
        }
      };
      // Delete first segment
      checkPreserved(removeSketchSegments(base, [segments[0].id]));
      // Cut (delete half the segments)
      checkPreserved(removeSketchSegments(base, segments.filter((_, idx) => idx % 2 === 0).map((s) => s.id)));
      // Copy subset of segments
      const copied = copySketchSelection(base, { kind: "multiple", pointIds: [], segmentIds: segments.slice(1).map((s) => s.id) });
      if (copied) {
        for (const seg of copied.segments) {
          const beforePts = curveShape(base, seg.id);
          if (!beforePts) continue;
          const afterPts = curveShape({ points: copied.points, segments: copied.segments }, seg.id);
          expect(afterPts).not.toBeNull();
          expect(sameCurve(beforePts, afterPts!)).toBe(true);
        }
      }
      // Remove a point
      checkPreserved(sketchProfileWithoutPoint(base, points[0].id));
    }
  });

  it("follows the ray rule on spiral (w=2.5 and w=4), serpentine (w=2 and w=1), and findings 2 & 3 (#3115 r4)", () => {
    const pointInLoops = (x: number, z: number, loops: Array<Array<{ x: number; z: number }>>) => {
      let inside = false;
      for (const loop of loops) {
        for (let i = 0, j = loop.length - 1; i < loop.length; j = i, i += 1) {
          const xi = loop[i].x, zi = loop[i].z, xj = loop[j].x, zj = loop[j].z;
          if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
        }
      }
      return inside;
    };
    const loopsOf = (profile: SketchProfile | null) => (profile ? orderedCadSketchPaths(profile).filter((p) => p.closed).map((p) => p.points.map((pt) => ({ x: pt.x, z: pt.z }))) : []);
    const ringArea = (loop: Array<{ x: number; z: number }>) => loop.reduce((sum, p, i) => {
      const q = loop[(i + 1) % loop.length];
      return sum + (p.x * q.z - q.x * p.z) * 0.5;
    }, 0);

    // 2-turn Archimedean spiral (pitch 3 mm, 80 chords) with width 2.5 (< pitch): 1 outer loop, full thickness, areas within 1%.
    const spiral: Array<[number, number]> = Array.from({ length: 81 }, (_, i) => {
      const t = (4 * Math.PI * i) / 80;
      const r = 2 + (3 / (2 * Math.PI)) * t;
      return [r * Math.cos(t), r * Math.sin(t)];
    });
    const spLeft = strokedSketchProfile(runtime, polyline(spiral, false, { width: 2.5, join: "round", cap: "flat", side: "left" }))!;
    const spRight = strokedSketchProfile(runtime, polyline(spiral, false, { width: 2.5, join: "round", cap: "flat", side: "right" }))!;
    expect(loopsOf(spLeft)).toHaveLength(1);
    expect(loopsOf(spRight)).toHaveLength(1);
    expect(Math.abs(area(spLeft) - 197.0) / 197.0).toBeLessThan(0.01);
    expect(Math.abs(area(spRight) - 118.5) / 118.5).toBeLessThan(0.01);
    // Full 2.5 mm thickness on inner turn outward (r=3.5 -> r=5.9 at t=pi) and outer turn inward (r=6.5 -> r=4.1 at t=3pi).
    expect(pointInLoops(-5.9, 0, loopsOf(spLeft))).toBe(true);
    expect(pointInLoops(-4.1, 0, loopsOf(spRight))).toBe(true);

    // Spiral with width 4 (wider than pitch 3): welds cleanly with no hairline slits (1 outer loop + 1 inner hole).
    for (const side of ["left", "right"] as const) {
      const spWide = strokedSketchProfile(runtime, polyline(spiral, false, { width: 4, join: "round", cap: "flat", side }))!;
      const wideLoops = loopsOf(spWide);
      const outerLoops = wideLoops.filter((l) => ringArea(l) > 0);
      expect(outerLoops).toHaveLength(1);
      expect(wideLoops.length).toBeLessThanOrEqual(2);
    }

    // Serpentine with width 2 and width 1: 1 loop, full thickness on every leg.
    const serp: Array<[number, number]> = [[0, 0], [40, 0], [40, 3], [0, 3], [0, 6], [40, 6]];
    for (const side of ["left", "right"] as const) {
      const s2 = strokedSketchProfile(runtime, polyline(serp, false, { width: 2, join: "round", cap: "flat", side }))!;
      expect(loopsOf(s2)).toHaveLength(1);
      expect(Math.abs(area(s2) - 212.283) / 212.283).toBeLessThan(0.01);
      const s1 = strokedSketchProfile(runtime, polyline(serp, false, { width: 1, join: "round", cap: "flat", side }))!;
      expect(loopsOf(s1)).toHaveLength(1);
      expect(Math.abs(area(s1) - 125.571) / 125.571).toBeLessThan(0.01);
    }

    // Finding 2 trigger: vertex (6.25, 1) near 100 mm segment keeps vertex material and never leaks a detached miter spike.
    const f2: Array<[number, number]> = [[0, 0], [100, 0], [100, 20], [0, 20], [6.25, 1], [15, 20]];
    for (const join of ["round", "miter"] as const) {
      const res = strokedSketchProfile(runtime, polyline(f2, false, { width: 6, join, cap: "flat", side: "left" }))!;
      const loops = loopsOf(res);
      expect(boundsOf(res)!.minZ).toBeGreaterThanOrEqual(-6 - 1e-4);
      expect(pointInLoops(6.25, 0.6, loops)).toBe(true);
      expect(pointInLoops(6.25, 0.9, loops)).toBe(true);
      expect(pointInLoops(6.25, -12, loops)).toBe(false);
    }

    // Finding 3 triggers: open endpoint above segment 0 never gouges notches out of allowed strip.
    const hook: Array<[number, number]> = [[0, 0], [20, 0], [20, 0.4], [10, 0.4]];
    const hookStroked = strokedSketchProfile(runtime, polyline(hook, false, { width: 8, join: "round", cap: "flat", side: "right" }))!;
    const hookLoops = loopsOf(hookStroked);
    expect(pointInLoops(8, 4.5, hookLoops)).toBe(true);
    expect(pointInLoops(7.5, 6, hookLoops)).toBe(true);
    expect(pointInLoops(7, 7.5, hookLoops)).toBe(true);

    const randTrig: Array<[number, number]> = [[0, 0], [3.89, 5.03], [-0.61, -1.32], [1.28, 0.78]];
    const randStroked = strokedSketchProfile(runtime, polyline(randTrig, false, { width: 6.51, join: "round", cap: "flat", side: "right" }))!;
    expect(pointInLoops(4.47, 0.46, loopsOf(randStroked))).toBe(true);

    // S-bend and short chords (0.2 mm).
    const sBend: Array<[number, number]> = [[0, 0], [10, 0], [10, 4], [0, 4], [0, 8], [10, 8]];
    expect(loopsOf(strokedSketchProfile(runtime, polyline(sBend, false, { width: 3, join: "round", cap: "flat", side: "left" })))).toHaveLength(1);
    const shortChords: Array<[number, number]> = Array.from({ length: 20 }, (_, i) => [i * 0.2, Math.sin(i * 0.4) * 0.6]);
    expect(loopsOf(strokedSketchProfile(runtime, polyline(shortChords, false, { width: 2, join: "round", cap: "flat", side: "left" })))).toHaveLength(1);
  });
});
