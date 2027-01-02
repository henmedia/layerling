import { describe, expect, it } from "vitest";
import {
  bentTubeNaturalDimensions,
  bentTubeOuterProfilePoints,
  bentTubeSelfIntersects,
  bentTubeSettings,
  bentTubeStations,
  buildBentTubeMesh,
  minBentTubeBendRadius,
  normalizedBentTubeFields,
  uChannelLidProfilePoints,
  uChannelProfilePoints,
  uChannelRidge,
} from "@/lib/bentTubeGeometry";
import { bentTubeEndPatch, bentTubeEnds } from "@/lib/bentTubeEnds";
import { newUChannelLid, uChannelLidFields, withoutShapesAndTheirLids, withUChannelLidFollowing, withUChannelLidsFollowing } from "@/lib/bentTubeLid";
import { withoutLinksOutside } from "@/lib/newDesignFromSelection";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { BentTubeSegment, WorkplaneShape } from "@/types/layerling";

type P = [number, number];

function segmentDistance(p: P, a: P, b: P) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function inside(p: P, poly: P[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
function crosses(a: P, b: P, c: P, d: P) {
  const o = (p: P, q: P, r: P) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}
/** Smallest distance between two polygons' outlines; -1 when they cross or one lies in the other. */
function gap(a: P[], b: P[]) {
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) if (crosses(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return -1;
  if (inside(a[0], b) || inside(b[0], a)) return -1;
  let best = Infinity;
  for (const p of a) for (let j = 0; j < b.length; j++) best = Math.min(best, segmentDistance(p, b[j], b[(j + 1) % b.length]));
  for (const p of b) for (let i = 0; i < a.length; i++) best = Math.min(best, segmentDistance(p, a[i], a[(i + 1) % a.length]));
  return best;
}
function area(poly: P[]) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) { const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length]; s += x1 * y2 - x2 * y1; }
  return s / 2;
}
function simple(poly: P[]) {
  for (let i = 0; i < poly.length; i++) for (let j = i + 2; j < poly.length; j++) {
    if (i === 0 && j === poly.length - 1) continue;
    if (crosses(poly[i], poly[(i + 1) % poly.length], poly[j], poly[(j + 1) % poly.length])) return false;
  }
  return true;
}

const SIZES: Array<[number, number, number]> = [[20, 10, 1.5], [10, 6, 1], [30, 15, 2.5], [8, 4, 0.8]];

describe("the U channel and its lid, section by section", () => {
  it("are simple outlines, counter-clockwise, open on top", () => {
    for (const [w, h, t] of SIZES) {
      const channel = uChannelProfilePoints(w, h, t) as P[];
      expect(simple(channel)).toBe(true);
      expect(area(channel)).toBeGreaterThan(0);
      for (const play of [0, 0.2, 0.5]) {
        const lid = uChannelLidProfilePoints(w, h, t, play, false) as P[];
        expect(simple(lid)).toBe(true);
        expect(area(lid)).toBeGreaterThan(0);
        expect(area(uChannelLidProfilePoints(w, h, t, play) as P[])).toBeCloseTo(area(lid), 9);
      }
    }
  });

  it("the lid on the channel: apart by the play, the hook under the ridge", () => {
    for (const [w, h, t] of SIZES) {
      const channel = uChannelProfilePoints(w, h, t) as P[];
      const r = uChannelRidge(h, t);
      for (const play of [0.1, 0.2, 0.3, 0.5]) {
        const lid = uChannelLidProfilePoints(w, h, t, play, false) as P[];
        // Plate on the sides' tops (they touch), everything else at least about the play apart.
        const lowered = lid.map(([a, b]) => [a, b + 1e-3] as P);
        expect(gap(channel, lowered), `${w}x${h} play ${play}`).toBeGreaterThanOrEqual(0);
        // The hook reaches in under the ridge: its tip nearer the side than the ridge's outer point.
        const hookTip = Math.min(...lid.filter(([a]) => a > 0).map(([a]) => a));
        expect(hookTip).toBeLessThan(w / 2 + r);
        // Lifted, the hook meets the ridge: the lid cannot come off without springing the skirt.
        const lifted = lid.map(([a, b]) => [a, b + r] as P);
        expect(gap(channel, lifted)).toBe(-1);
      }
    }
  });
});

const PATHS: Record<string, BentTubeSegment[]> = {
  straight: [{ length: 60, bendAngle: 0, bendRadius: 0, roll: 0 }],
  tightBend: [{ length: 20, bendAngle: 90, bendRadius: 0, roll: 0 }, { length: 20, bendAngle: 0, bendRadius: 0, roll: 0 }],
  sCurve: [{ length: 10, bendAngle: 90, bendRadius: 0, roll: 0 }, { length: 5, bendAngle: 90, bendRadius: 0, roll: 180 }, { length: 10, bendAngle: 0, bendRadius: 0, roll: 0 }],
  letterS: [
    { length: 5, bendAngle: 180, bendRadius: 0, roll: 0 },
    { length: 0, bendAngle: 180, bendRadius: 0, roll: 180 },
    { length: 5, bendAngle: 0, bendRadius: 0, roll: 0 },
  ],
  upAndOver: [{ length: 15, bendAngle: 60, bendRadius: 0, roll: 90 }, { length: 10, bendAngle: -60, bendRadius: 0, roll: 0 }, { length: 15, bendAngle: 0, bendRadius: 0, roll: 0 }],
};

function channel(w: number, h: number, t: number, segments: BentTubeSegment[]): WorkplaneShape {
  return { id: "ch", kind: "bentTube", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, color: "#888", hole: false, rotation: 0,
    bentTubeProfile: "uChannel", bentTubeSize: h, bentTubeProfileWidth: w, bentTubeWall: t, bentTubeSegments: segments } as unknown as WorkplaneShape;
}

describe("the printed lid is the assembled lid turned over, along the channel's own path", () => {
  for (const [name, segments] of Object.entries(PATHS)) {
    it(`${name}: every section of the turned-over printed lid lies on the assembled lid's`, () => {
      const shape = channel(20, 10, 1.5, segments);
      const settings = bentTubeSettings(shape);
      // Tightest bends: at the smallest radius the lid allows.
      expect(Math.min(...settings.segments.map((s) => s.bendRadius))).toBeCloseTo(minBentTubeBendRadius("uChannel", 10, 32, 20, 1.5), 9);
      const lidSettings = bentTubeSettings(uChannelLidFields(shape, 0.2));
      const channelStations = bentTubeStations(settings);
      const lidStations = bentTubeStations(lidSettings);
      expect(lidStations.length).toBe(channelStations.length);
      const assembled = uChannelLidProfilePoints(20, 10, 1.5, 0.2, false);
      const printed = bentTubeOuterProfilePoints(lidSettings);
      channelStations.forEach((station, index) => {
        const lid = lidStations[index];
        printed.forEach(([a, b], corner) => {
          const p = [0, 1, 2].map((k) => lid.point[k] + lid.u[k] * a + lid.v[k] * b);
          // Turned over about the X axis through the start: (x, y, z) -> (x, -y, -z).
          const turned = [p[0], -p[1], -p[2]];
          const [aa, bb] = assembled[corner];
          const q = [0, 1, 2].map((k) => station.point[k] + station.u[k] * aa + station.v[k] * bb);
          for (let k = 0; k < 3; k++) expect(turned[k]).toBeCloseTo(q[k], 6);
        });
      });
    });
  }

  it("both parts build closed meshes and do not run into themselves", () => {
    for (const segments of Object.values(PATHS)) {
      const shape = channel(20, 10, 1.5, segments);
      for (const fields of [shape, uChannelLidFields(shape, 0.3)]) {
        const mesh = buildBentTubeMesh(bentTubeSettings(fields));
        const edges = new Map<string, number>();
        for (let i = 0; i < mesh.indices.length; i += 3) {
          for (let k = 0; k < 3; k++) {
            const a = mesh.indices[i + k], b = mesh.indices[i + (k + 1) % 3];
            const key = `${a},${b}`;
            edges.set(key, (edges.get(key) ?? 0) + 1);
          }
        }
        for (const [key, count] of edges) {
          const [a, b] = key.split(",");
          expect(count).toBe(1);
          expect(edges.get(`${b},${a}`)).toBe(1);
        }
        expect(bentTubeSelfIntersects(fields)).toBe(false);
      }
    }
  });
});

describe("a U channel as a default and over MCP", () => {
  it("is kept as asked for and made at its own size", () => {
    const entry = normalizeShapeCustomizations({ bentTube: { bentTubeProfile: "uChannel", bentTubeInnerProfile: "uChannel", bentTubeSize: 12, bentTubeProfileWidth: 20 } }).bentTube!;
    expect(entry.bentTubeProfile).toBe("uChannel");
    expect(entry.bentTubeInnerProfile).toBeUndefined();
    const made = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "bentTube")!, undefined, entry);
    expect(made.bentTubeProfile).toBe("uChannel");
    expect(made.height).toBeCloseTo(12, 6);
  });
});

describe("the lid follows its channel in the editor", () => {
  function channelShape(fields: Partial<WorkplaneShape> = {}): WorkplaneShape {
    const normalized = normalizedBentTubeFields({ bentTubeProfile: "uChannel", bentTubeProfileWidth: 20, bentTubeSize: 10, bentTubeWall: 1.5, ...fields });
    const natural = bentTubeNaturalDimensions(normalized);
    return {
      id: "channel", name: "Bent tube", kind: "bentTube", x: 0, z: 0, elevation: 0, rotation: 0, color: "#888888",
      ...fields, ...normalized, width: natural.width, depth: natural.depth, height: natural.height, size: natural.size,
    } as WorkplaneShape;
  }
  const other = { ...channelShape(), id: "other" };

  it("takes the channel's new path and size, and stays where it lies", () => {
    const channel = channelShape();
    const lid = { ...newUChannelLid(channel, 0.2), x: 70, z: 40 };
    const changed = channelShape({ bentTubeSize: 14, bentTubeSegments: [{ length: 10, bendAngle: 90, bendRadius: 0, roll: 0 }, { length: 5, bendAngle: 90, bendRadius: 0, roll: 180 }, { length: 10, bendAngle: 0, bendRadius: 0, roll: 0 }] });
    const next = withUChannelLidFollowing([changed, lid, other], "channel");
    const followed = next.find((shape) => shape.id === lid.id)!;
    expect(followed.bentTubeSize).toBe(14);
    expect(followed.bentTubeSegments!.length).toBe(3);
    // Its start keeps its place, so only its box's centre moves, by a few millimetres; it stays on the floor.
    expect(Math.abs(followed.x - 70)).toBeLessThan(10);
    expect(Math.abs(followed.z - 40)).toBeLessThan(10);
    expect(followed.elevation).toBe(lid.elevation);
    expect(next.find((shape) => shape.id === "other")).toBe(other);
  });

  it("goes back to the channel's measure when pulled on its own", () => {
    const channel = channelShape();
    const lid = newUChannelLid(channel, 0.2);
    const pulled = { ...lid, bentTubeSize: 30, width: lid.width * 2 };
    const back = withUChannelLidFollowing([channel, pulled], lid.id).find((shape) => shape.id === lid.id)!;
    expect(back.bentTubeSize).toBe(lid.bentTubeSize);
    expect(back.width).toBeCloseTo(lid.width, 9);
  });

  it("belongs to the copy of its channel, and to no channel when copied alone", () => {
    const channel = channelShape();
    const lid = newUChannelLid(channel, 0.2);
    const [channelCopy, lidCopy] = cloneWorkplaneShapesWithFreshIds([channel, lid], "copy");
    expect(lidCopy.bentTubeLid).toEqual({ of: channelCopy.id, play: 0.2 });
    const [alone] = cloneWorkplaneShapesWithFreshIds([lid], "copy");
    expect(alone.bentTubeLid).toEqual({ play: 0.2 });
    // Still drawn as a lid, and left alone when the first channel changes or goes.
    expect(bentTubeSettings(alone).lidPlay).toBe(0.2);
    const all = [channel, lid, channelCopy, lidCopy, alone];
    expect(withoutShapesAndTheirLids(all, new Set(["channel"]))).toEqual([channelCopy, lidCopy, alone]);
    expect(withUChannelLidFollowing([alone], alone.id)).toEqual([alone]);
  });

  it("lies clear in front of a turned channel", () => {
    for (const rotation of [0, 90, 180, -90, 30]) {
      const channel = channelShape({ rotation, x: 12, z: -7, bentTubeSegments: [{ length: 150, bendAngle: 0, bendRadius: 0, roll: 0 }] });
      const lid = newUChannelLid(channel, 0.2);
      // Along the channel's own depth, where the two boxes keep 5 mm between them.
      const turn = (rotation * Math.PI) / 180;
      const dx = lid.x - channel.x, dz = lid.z - channel.z;
      expect(dx * Math.sin(turn) + dz * Math.cos(turn)).toBeCloseTo(channel.depth / 2 + 5 + lid.depth / 2, 6);
      expect(dx * Math.cos(turn) - dz * Math.sin(turn)).toBeCloseTo(0, 6);
    }
  });

  it("follows whatever step changed the channel or the lid, and only then", () => {
    const channel = channelShape();
    const lid = newUChannelLid(channel, 0.2);
    const before = [channel, lid, other];
    const lidIn = (shapes: WorkplaneShape[]) => shapes.find((shape) => shape.id === lid.id)!;
    // Moved, the two are left alone.
    const movedOnly = [{ ...channel, x: 50 }, { ...lid, z: 90 }, other];
    expect(withUChannelLidsFollowing(before, movedOnly)).toBe(movedOnly);
    // Pulled to twice its width, the channel stretches the lid the same.
    const wide = lidIn(withUChannelLidsFollowing(before, [{ ...channel, width: channel.width * 2 }, lid, other]));
    expect(wide.width).toBeCloseTo(lid.width * 2, 6);
    expect(wide.depth).toBeCloseTo(lid.depth, 6);
    // The lid pulled on its own goes back.
    expect(lidIn(withUChannelLidsFollowing(before, [channel, { ...lid, width: lid.width * 2 }, other])).width).toBeCloseTo(lid.width, 6);
    // Mirrored in any direction, the channel needs a mirrored lid, still lying plate down.
    for (const mirror of [{ mirrorX: true }, { mirrorY: true }, { mirrorZ: true }]) {
      const followed = lidIn(withUChannelLidsFollowing(before, [{ ...channel, ...mirror }, lid, other]));
      expect([followed.mirrorX, followed.mirrorY, followed.mirrorZ]).toEqual([true, undefined, undefined]);
      expect(newUChannelLid({ ...channel, ...mirror }, 0.2).mirrorX).toBe(true);
    }
  });

  it("leaves a locked lid alone, and lets go of one whose edges were worked on once the settings change", () => {
    const channel = channelShape();
    const lid = newUChannelLid(channel, 0.2);
    const bigger = channelShape({ bentTubeSize: 14 });
    const locked = { ...lid, locked: true };
    expect(withUChannelLidsFollowing([channel, locked], [bigger, locked])[1]).toBe(locked);
    expect(withoutShapesAndTheirLids([channel, locked], new Set(["channel"]))).toEqual([locked]);
    const treated = { ...lid, kind: "mesh", edgeTreatments: [{}] } as unknown as WorkplaneShape;
    expect(withUChannelLidsFollowing([channel, treated], [{ ...channel, x: 9 }, treated])[1]).toBe(treated);
    expect(withUChannelLidsFollowing([channel, treated], [bigger, treated])[1].bentTubeLid).toEqual({ play: 0.2 });
  });

  it("stays on the plate when it was tilted", () => {
    const channel = channelShape();
    const lid = newUChannelLid(channel, 0.2);
    const wide = channelShape({ bentTubeProfileWidth: 40 });
    for (const [rotationX, rotationZ] of [[180, 0], [90, 0], [0, 90]]) {
      // On edge, half its depth (or width) lies below its middle.
      const below = (shape: WorkplaneShape) => (rotationX === 90 ? shape.depth : rotationZ === 90 ? shape.width : shape.height) / 2;
      const lowest = (shape: WorkplaneShape) => shape.elevation! + shape.height / 2 - below(shape);
      const tilted = { ...lid, rotationX, rotationZ, elevation: below(lid) - lid.height / 2 };
      const followed = withUChannelLidsFollowing([channel, tilted], [wide, tilted])[1];
      expect(followed.bentTubeProfileWidth).toBe(40);
      expect(followed.depth).toBeGreaterThan(lid.depth + 5);
      expect(lowest(followed)).toBeCloseTo(0, 6);
    }
  });

  it("takes only its looks from the channel, and loses the link in a design without it", () => {
    const channel = channelShape({ hole: true, taperTopScale: 0.5, extrudeTwist: 30, color: "#123456" } as Partial<WorkplaneShape>);
    const lid = newUChannelLid(channel, 0.2);
    expect(lid.color).toBe("#123456");
    expect([lid.hole, lid.extrudeTwist, lid.taperTopScale]).toEqual([undefined, undefined, undefined]);
    expect(withoutLinksOutside([lid])[0].bentTubeLid).toEqual({ play: 0.2 });
    expect(withoutLinksOutside([channel, lid])[1].bentTubeLid).toEqual({ of: "channel", play: 0.2 });
  });

  it("goes with its channel: when the channel takes another profile or is deleted", () => {
    const channel = channelShape();
    const lid = newUChannelLid(channel, 0.2);
    const round = { ...channel, bentTubeProfile: "round" as const };
    expect(withUChannelLidFollowing([round, lid], "channel").map((shape) => shape.id)).toEqual(["channel"]);
    expect(withoutShapesAndTheirLids([channel, lid, other], new Set(["channel"])).map((shape) => shape.id)).toEqual(["other"]);
    // The lid alone can go and leaves the channel.
    expect(withoutShapesAndTheirLids([channel, lid], new Set([lid.id])).map((shape) => shape.id)).toEqual(["channel"]);
  });

  it("keeps a following lid's start fixed when the channel's open end is pulled", () => {
    const corner = [{ length: 25, bendAngle: 90, bendRadius: 15, roll: 0 }, { length: 25, bendAngle: 0, bendRadius: 15, roll: 0 }];
    const channel = channelShape({ bentTubeSegments: corner });
    const lid = newUChannelLid(channel, 0.2);
    const startOf = (shape: WorkplaneShape) => bentTubeEnds({ ...shape, bentTubeLid: { play: 0.2 } }).find((e) => e.key === "tube-start")!.point;
    const beforeStart = startOf(lid);
    const pulledChannel = { ...channel, ...bentTubeEndPatch(channel, "tube-end", 60)!.patch } as WorkplaneShape;
    const followed = withUChannelLidFollowing([pulledChannel, lid], channel.id).find((shape) => shape.id === lid.id)!;
    const afterStart = startOf(followed);
    expect(afterStart.distanceTo(beforeStart)).toBeLessThan(1e-6);
  });
});
