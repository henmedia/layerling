import { describe, expect, it } from "vitest";
import {
  CONNECTOR_WALL,
  MAX_SNAP_DEPTH,
  MAX_SNAP_HOLD,
  MAX_SNAP_THICKNESS,
  MIN_SNAP_DEPTH,
  MIN_SNAP_HOLD,
  MIN_SNAP_THICKNESS,
  SNAP_TIP,
  SPLIT_CONNECTOR_DEFAULTS,
  SPLIT_CONNECTOR_KINDS,
  alongTongues,
  autoSnapCount,
  connectorFootprint,
  connectorKindTakesSpots,
  normalizeSplitConnectorOptions,
  placeSnapsAtSpots,
  placeSnapsOnPiece,
  snapDepthsToTry,
  snapEdgeMargins,
  snapFinAngle,
  snapFinMeasures,
  snapOutlines,
  splitPlaneFrame,
  toggleConnectorSpot,
  type SectionRing,
} from "@/lib/splitConnectors";
import { splitFitConnectorNeedsOneDirection, splitFitConnectorOverhang, splitFitConnectorReach } from "@/lib/splitFit";
import { readSplitConnectorMemory, rememberSplitConnectors } from "@/lib/splitConnectorMemory";
import { SNAP_FIT_STRAIN_PLA } from "@/lib/snapFit";

/*
 * Split's snap fins, worked out on outlines in the plane's frame: their settings and limits, the measures of fins, bumps
 * and slot, which way they run, and where they go on a piece of the cut face - each with its slot's mouth and a wall
 * inside the piece. The solids and how they fit are in the e2e test.
 */

const rectangle = (width: number, height: number, cx = 0, cy = 0): SectionRing => [
  [cx - width / 2, cy - height / 2], [cx + width / 2, cy - height / 2], [cx + width / 2, cy + height / 2], [cx - width / 2, cy + height / 2],
];
const circle = (radius: number, sides = 96, clockwise = false): SectionRing => Array.from({ length: sides }, (_, index) => {
  const angle = ((clockwise ? -index : index) / sides) * Math.PI * 2;
  return [radius * Math.cos(angle), radius * Math.sin(angle)] as const;
});

const snaps = { ...SPLIT_CONNECTOR_DEFAULTS, kind: "snaps" as const };
const measures = snapFinMeasures(snaps);
const margins = snapEdgeMargins(measures);

/** Every snap's slot mouth and wall inside a rectangle `width` by `height` about the origin, fins running `angle`. */
function expectInside(points: ReadonlyArray<readonly [number, number]>, width: number, height: number, angle: number) {
  for (const point of points) {
    const [s, t] = alongTongues(angle, point);
    const [alongRoom, acrossRoom] = angle === 0 ? [width / 2, height / 2] : [height / 2, width / 2];
    expect(Math.abs(s) + measures.slotLength / 2 + CONNECTOR_WALL / 2).toBeLessThanOrEqual(alongRoom + 1e-6);
    expect(Math.abs(t) + measures.mouthWidth / 2 + CONNECTOR_WALL / 2).toBeLessThanOrEqual(acrossRoom + 1e-6);
  }
}

describe("the snap fins' settings", () => {
  it("are a connector kind of their own, last in the row, placed by hand like the pegs", () => {
    expect(SPLIT_CONNECTOR_KINDS.at(-1)).toBe("snaps");
    expect(connectorKindTakesSpots("snaps")).toBe(true);
    expect(normalizeSplitConnectorOptions({ kind: " Snaps " }).kind).toBe("snaps");
  });

  it("start from fins 8 mm long and 1.2 mm thick with a hold of 0.3 mm", () => {
    expect(SPLIT_CONNECTOR_DEFAULTS).toMatchObject({ snapDepth: 8, snapThickness: 1.2, snapHold: 0.3 });
  });

  it("are held within their ranges, and a mistyped one keeps its start", () => {
    expect(normalizeSplitConnectorOptions({ snapDepth: 1, snapThickness: 0.1, snapHold: 0 })).toMatchObject({ snapDepth: MIN_SNAP_DEPTH, snapThickness: MIN_SNAP_THICKNESS, snapHold: MIN_SNAP_HOLD });
    expect(normalizeSplitConnectorOptions({ snapDepth: 99, snapThickness: 99, snapHold: 99 })).toMatchObject({ snapDepth: MAX_SNAP_DEPTH, snapThickness: MAX_SNAP_THICKNESS, snapHold: MAX_SNAP_HOLD });
    expect(normalizeSplitConnectorOptions({ snapDepth: "abc", snapThickness: null, snapHold: "0,4" })).toMatchObject({ snapDepth: 8, snapThickness: 1.2, snapHold: 0.4 });
  });

  it("are remembered by the browser like the other connectors' settings", () => {
    const store = new Map<string, string>();
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) };
    rememberSplitConnectors({ kind: "snaps", snapDepth: 10, snapHold: 0.4 }, storage);
    expect(readSplitConnectorMemory(storage)).toEqual({ kind: "snaps", snapDepth: 10, snapHold: 0.4 });
  });

  it("count for Fit printer: the fins stand out of their piece, the slot reaches into the other, and crossing cuts are allowed", () => {
    expect(splitFitConnectorOverhang(snaps)).toBe(8);
    expect(splitFitConnectorReach(snaps)).toBeCloseTo(8.3, 6);
    expect(splitFitConnectorNeedsOneDirection("snaps")).toBe(false);
  });
});

describe("the measures of a snap", () => {
  it("as set: two fins and a gap, a foot twice the length and the tip, a slot wider by the clearance", () => {
    expect(measures.gap).toBeCloseTo(1.2, 6);
    expect(measures.width).toBeCloseTo(3.6, 6);
    expect(measures.foot).toBeCloseTo(2 * 8 + SNAP_TIP, 6);
    expect(measures.slotWidth).toBeCloseTo(4, 6);
    expect(measures.mouthWidth).toBeCloseTo(5, 6);
    expect(measures.slotDepth).toBeCloseTo(8.3, 6);
    expect(measures.slotLength).toBeCloseTo(18.6, 6);
  });

  it("gives the bump the clearance and the hold, so it catches by the hold behind the wall", () => {
    expect(measures.bumpHeight).toBeCloseTo(0.5, 6);
    expect(measures.bumpAt).toBeCloseTo(5.5, 6);
    // The ball's cap of that height has the foot's radius on the fin.
    const reach = Math.sqrt(measures.bumpSphere ** 2 - (measures.bumpSphere - measures.bumpHeight) ** 2);
    expect(reach).toBeCloseTo(measures.bumpRadius, 6);
  });

  it("leaves the fins room to bend: the gap takes both holds and more, whatever is set", () => {
    for (const snapHold of [MIN_SNAP_HOLD, 0.3, MAX_SNAP_HOLD]) {
      for (const snapThickness of [MIN_SNAP_THICKNESS, 1.2, MAX_SNAP_THICKNESS]) {
        const each = snapFinMeasures({ ...snaps, snapHold, snapThickness });
        expect(each.gap).toBeGreaterThan(2 * snapHold + 0.3);
        expect(each.gap).toBeGreaterThanOrEqual(snapThickness);
      }
    }
  });

  it("bends the fins less than PLA takes as set, more when they are shorter, thicker or hold more", () => {
    expect(measures.strain).toBeLessThan(SNAP_FIT_STRAIN_PLA);
    expect(measures.strain).toBeCloseTo((1.5 * 1.2 * 0.3) / 5.5 ** 2, 9);
    expect(snapFinMeasures({ ...snaps, snapDepth: 6 }).strain).toBeGreaterThan(measures.strain);
    expect(snapFinMeasures({ ...snaps, snapThickness: 2 }).strain).toBeGreaterThan(measures.strain);
    expect(snapFinMeasures({ ...snaps, snapHold: 0.5 }).strain).toBeGreaterThan(measures.strain);
  });

  it("closes without play at clearance 0", () => {
    const tight = snapFinMeasures({ ...snaps, clearance: 0 });
    expect(tight.slotWidth).toBe(tight.width);
    expect(tight.slotDepth).toBe(tight.depth);
    expect(tight.slotLength).toBe(tight.foot);
    expect(tight.bumpHeight).toBeCloseTo(0.3, 9);
  });

  it("is what a click on a spot's cross is measured by", () => {
    expect(connectorFootprint(snaps)).toBeCloseTo(measures.mouthWidth, 9);
    expect(toggleConnectorSpot({ ...snaps, spots: [[0, 0, 0]] }, [1, 0, 0])).toEqual([]);
    expect(toggleConnectorSpot({ ...snaps, spots: [[0, 0, 0]] }, [10, 0, 0])).toHaveLength(2);
  });
});

describe("which way the fins run", () => {
  it("up a standing cut face, whichever way the face is longer", () => {
    // The plane across x: its frame has the world's y, up, as one of its axes.
    const frame = splitPlaneFrame([1, 0, 0]);
    const angle = snapFinAngle(frame, [[rectangle(80, 20)]]);
    const [a, b] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
    const up = a * frame.u[1] + b * frame.v[1];
    expect(Math.abs(up)).toBeCloseTo(1, 6);
  });

  it("the long way of a face that lies", () => {
    const frame = splitPlaneFrame([0, 1, 0]);
    expect(snapFinAngle(frame, [[rectangle(80, 20)]])).toBe(0);
    expect(snapFinAngle(frame, [[rectangle(20, 80)]])).toBe(90);
  });
});

describe("where the snaps go on a piece", () => {
  it("two on a face with room, side by side across the fins, each with its mouth and wall inside", () => {
    const points = placeSnapsOnPiece([rectangle(30, 40)], snaps, 90);
    expect(points).toHaveLength(2);
    expectInside(points, 30, 40, 90);
    // Side by side, a snap's room apart.
    expect(Math.abs(points[0][0] - points[1][0])).toBeGreaterThanOrEqual(2 * margins.across - 1e-6);
  });

  it("as many as asked where they fit, fewer where they do not, none on a face too low", () => {
    expect(placeSnapsOnPiece([rectangle(120, 30)], { ...snaps, count: 4 }, 90)).toHaveLength(4);
    expect(placeSnapsOnPiece([rectangle(120, 30)], { ...snaps, count: 1 }, 90)).toHaveLength(1);
    const crowded = placeSnapsOnPiece([rectangle(20, 30)], { ...snaps, count: 6 }, 90);
    expect(crowded.length).toBeGreaterThan(0);
    expect(crowded.length).toBeLessThan(6);
    expectInside(crowded, 20, 30, 90);
    // 8 mm fins need their 18.6 mm slot and a wall at each end.
    expect(placeSnapsOnPiece([rectangle(60, 20)], snaps, 90)).toEqual([]);
    expect(placeSnapsOnPiece([rectangle(60, 22)], snaps, 90).length).toBeGreaterThan(0);
  });

  it("gives the same answer every time, and a face the same on both sides snaps that are nearly so", () => {
    const first = placeSnapsOnPiece([rectangle(50, 40)], snaps, 90);
    expect(placeSnapsOnPiece([rectangle(50, 40)], snaps, 90)).toEqual(first);
    expect(first).toHaveLength(2);
    // The shares are worked out on a grid: within half a millimetre.
    expect(Math.abs(first[0][0] + first[1][0])).toBeLessThan(0.5);
    expect(Math.abs(first[0][1] - first[1][1])).toBeLessThan(0.5);
  });

  it("keeps clear of a hole in the face", () => {
    const points = placeSnapsOnPiece([rectangle(60, 60), circle(12, 96, true)], { ...snaps, count: 2 }, 90);
    expect(points.length).toBeGreaterThan(0);
    for (const [a, b] of points) {
      // No corner of the slot's mouth in the hole.
      for (const da of [-1, 1]) for (const db of [-1, 1]) {
        expect(Math.hypot(a + (da * measures.mouthWidth) / 2, b + (db * measures.slotLength) / 2)).toBeGreaterThan(12);
      }
    }
  });

  it("the number left to the face: one for every 1500 mm², at least two, at most eight", () => {
    expect(autoSnapCount(0)).toBe(0);
    expect(autoSnapCount(400)).toBe(2);
    expect(autoSnapCount(6000)).toBe(4);
    expect(autoSnapCount(1e6)).toBe(8);
  });

  it("tries shorter fins only when the number is left to the face", () => {
    expect(snapDepthsToTry({ count: 0, snapDepth: 8 })).toEqual([8, 7, 6, 5]);
    expect(snapDepthsToTry({ count: 2, snapDepth: 8 })).toEqual([8]);
    expect(snapDepthsToTry({ count: 0, snapDepth: 5 })).toEqual([5]);
  });
});

describe("snaps set by hand", () => {
  it("go at their spots where the mouth and wall fit, and are left out where they do not - never moved", () => {
    const rings = [rectangle(30, 40)];
    expect(placeSnapsAtSpots(rings, [[5, 3]], snaps, 90)).toEqual([[5, 3]]);
    // Too near the side, and too near the top.
    expect(placeSnapsAtSpots(rings, [[13, 0]], snaps, 90)).toEqual([]);
    expect(placeSnapsAtSpots(rings, [[0, 12]], snaps, 90)).toEqual([]);
  });

  it("keep a snap's room from the spot kept before", () => {
    const rings = [rectangle(60, 40)];
    expect(placeSnapsAtSpots(rings, [[0, 0], [3, 0], [10, 0]], snaps, 90)).toEqual([[0, 0], [10, 0]]);
  });
});

describe("a snap's outline for the preview", () => {
  it("is the fins' foot on the plane and their tip above it, risen by their length along the normal", () => {
    const frame = splitPlaneFrame([1, 0, 0]);
    const outline = snapOutlines(frame, 3, [0, 0], 0, snaps);
    expect(outline.foot).toHaveLength(4);
    expect(outline.top).toHaveLength(4);
    expect(outline.rise).toEqual([8, 0, 0]);
    for (const corner of [...outline.foot, ...outline.top]) expect(corner[0]).toBeCloseTo(3, 9);
    const span = (corners: readonly (readonly number[])[], axis: number) => Math.max(...corners.map((corner) => corner[axis])) - Math.min(...corners.map((corner) => corner[axis]));
    const spans = (corners: readonly (readonly number[])[]) => [span(corners, 1), span(corners, 2)].sort((a, b) => a - b);
    expect(spans(outline.foot)[0]).toBeCloseTo(measures.width, 6);
    expect(spans(outline.foot)[1]).toBeCloseTo(measures.foot, 6);
    expect(spans(outline.top)[0]).toBeCloseTo(SNAP_TIP, 6);
    expect(spans(outline.top)[1]).toBeCloseTo(measures.width, 6);
  });
});
