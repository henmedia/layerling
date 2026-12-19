import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CONNECTOR_WALL,
  MAX_SNAP_DEPTH,
  MAX_SNAP_HOLD,
  MAX_SNAP_THICKNESS,
  MIN_SNAP_DEPTH,
  MIN_SNAP_HOLD,
  MIN_SNAP_THICKNESS,
  SNAP_DIMPLE_PLAY,
  SNAP_SEAT,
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
  snapEdgeMargins,
  snapFinAngle,
  snapFinMeasures,
  snapFitsPiece,
  snapUprightAngle,
  snapOutlines,
  splitPlaneFrame,
  toggleConnectorSpot,
  type SectionRing,
} from "@/lib/splitConnectors";
import { splitFitConnectorNeedsOneDirection, splitFitConnectorOverhang, splitFitConnectorReach } from "@/lib/splitFit";
import { readSplitConnectorMemory, rememberSplitConnectors } from "@/lib/splitConnectorMemory";
import { SNAP_FIT_STRAIN_PLA, SNAP_FIT_STRAIN_TOUGH } from "@/lib/snapFit";

/*
 * Split's snap fins, worked out on outlines in the plane's frame: their settings and limits, the measures of fins, bumps
 * and slot, which way they run, and where they go on a piece of the cut face - each with its slot's room and a whole
 * wall inside the piece, clear of the others'. The solids and how they fit are in the e2e test.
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

/** Every two snaps' rooms, walls included, apart along the fins or across them. */
function expectApart(points: ReadonlyArray<readonly [number, number]>, angle: number, each = margins) {
  points.forEach((point, index) => points.slice(index + 1).forEach((other) => {
    const [s, t] = alongTongues(angle, point);
    const [otherS, otherT] = alongTongues(angle, other);
    expect(Math.abs(s - otherS) >= 2 * each.along - 1e-6 || Math.abs(t - otherT) >= 2 * each.across - 1e-6).toBe(true);
  }));
}

/** Every snap's room and whole wall inside a rectangle `width` by `height` about the origin, fins running `angle`. */
function expectInside(points: ReadonlyArray<readonly [number, number]>, width: number, height: number, angle: number) {
  for (const point of points) {
    const [s, t] = alongTongues(angle, point);
    const [alongRoom, acrossRoom] = angle === 0 ? [width / 2, height / 2] : [height / 2, width / 2];
    expect(Math.abs(s) + measures.slotLength / 2 + CONNECTOR_WALL).toBeLessThanOrEqual(alongRoom + 0.02);
    expect(Math.abs(t) + measures.roomWidth / 2 + CONNECTOR_WALL).toBeLessThanOrEqual(acrossRoom + 0.02);
  }
}

describe("the snap fins' settings", () => {
  it("are a connector kind of their own, last in the row, placed by hand like the pegs", () => {
    expect(SPLIT_CONNECTOR_KINDS.at(-1)).toBe("snaps");
    expect(connectorKindTakesSpots("snaps")).toBe(true);
    expect(normalizeSplitConnectorOptions({ kind: " Snaps " }).kind).toBe("snaps");
  });

  it("start from fins 8 mm long and 1.2 mm thick with a hold of 0.25 mm", () => {
    expect(SPLIT_CONNECTOR_DEFAULTS).toMatchObject({ snapDepth: 8, snapThickness: 1.2, snapHold: 0.25 });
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

describe("the snap fins' MCP arguments", () => {
  it("name the same ranges and start values as the panel", () => {
    const tools = readFileSync(new URL("../../scripts/layerling-mcp-tools.mjs", import.meta.url), "utf8");
    const described = (name: string) => tools.match(new RegExp(`${name}: \\{ type: "number", description: "([^"]*)"`))?.[1] ?? "";
    expect(described("snapDepth")).toContain(`${MIN_SNAP_DEPTH} to ${MAX_SNAP_DEPTH}, default ${SPLIT_CONNECTOR_DEFAULTS.snapDepth}`);
    expect(described("snapThickness")).toContain(`${MIN_SNAP_THICKNESS} to ${MAX_SNAP_THICKNESS}, default ${SPLIT_CONNECTOR_DEFAULTS.snapThickness}`);
    expect(described("snapHold")).toContain(`${MIN_SNAP_HOLD} to ${MAX_SNAP_HOLD}, default ${SPLIT_CONNECTOR_DEFAULTS.snapHold}`);
    // 21 mm by default, as the measures say.
    expect(described("snapDepth")).toContain(`${measures.faceLength} mm by default`);
    // Spots by hand are offered for snaps too.
    expect(tools).toMatch(/connectorSpots:.*Only with dowels, plugs, dovetail, magnets or snaps/);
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

  it("gives the bump the clearance and the hold, so it catches by the hold behind the wall, near the fin's tip", () => {
    expect(measures.bumpHeight).toBeCloseTo(0.45, 6);
    expect(measures.bumpAt).toBeCloseTo(6.4, 6);
    // The ball's cap of that height has the foot's radius on the fin.
    const reach = Math.sqrt(measures.bumpSphere ** 2 - (measures.bumpSphere - measures.bumpHeight) ** 2);
    expect(reach).toBeCloseTo(measures.bumpRadius, 6);
  });

  it("keeps the bump on its fin and its slope printable, whatever is set", () => {
    for (const snapDepth of [MIN_SNAP_DEPTH, MAX_SNAP_DEPTH]) for (const snapHold of [MIN_SNAP_HOLD, MAX_SNAP_HOLD]) for (const clearance of [0, 0.2, 0.5]) {
      const each = snapFinMeasures({ ...snaps, snapDepth, snapHold, clearance });
      // Less than half a ball, so it lets go again when pulled.
      expect(each.bumpHeight).toBeLessThan(each.bumpRadius);
      // Its foot ends before the fin's tip, and where the fin is still wider than the foot along it.
      expect(each.bumpAt + each.bumpRadius).toBeLessThan(each.depth);
      expect(SNAP_TIP / 2 + (each.depth - each.bumpAt)).toBeGreaterThan(each.bumpRadius);
      // Up to the bump the clearance and the hold give as set, its slope at the foot stays under 45 degrees.
      if (each.bumpHeight <= 0.6) expect(each.bumpRadius / each.bumpSphere).toBeLessThanOrEqual(Math.SQRT1_2 + 1e-9);
    }
  });

  it("seats the bump on its dimple's slope: the dimple a little larger and deeper, so the fin stays lightly bent", () => {
    expect(SNAP_DIMPLE_PLAY).toBeGreaterThan(0);
    expect(SNAP_SEAT).toBeGreaterThan(SNAP_DIMPLE_PLAY);
    for (const snapHold of [MIN_SNAP_HOLD, 0.25, MAX_SNAP_HOLD]) for (const clearance of [0, 0.2, 0.5]) {
      const each = snapFinMeasures({ ...snaps, snapHold, clearance });
      // Where the slot's wall cuts both balls: the bump's half width there, and the dimple's edge towards the mouth.
      const toWall = each.bumpSphere - each.hold;
      const dimpleEdge = Math.sqrt((each.bumpSphere + SNAP_DIMPLE_PLAY) ** 2 - toWall ** 2) - SNAP_SEAT;
      const bumpEdge = (bent: number) => Math.sqrt(each.bumpSphere ** 2 - (toWall + bent) ** 2);
      // Unbent the bump does not fit: it must bend in, but by less than a third of its hold.
      expect(bumpEdge(0)).toBeGreaterThan(dimpleEdge);
      expect(bumpEdge(each.hold / 3)).toBeLessThan(dimpleEdge);
      expect(each.dimpleReach).toBeCloseTo(snapHold + SNAP_DIMPLE_PLAY, 9);
    }
  });

  it("says how long a cut face must be along the fins: twice the length, the tip, the end play and two walls", () => {
    expect(measures.faceLength).toBeCloseTo(21, 6);
    expect(measures.roomWidth).toBeCloseTo(5, 6);
    // A deep hold's dimples reach past the mouth's chamfer: the room grows with them.
    const deep = snapFinMeasures({ ...snaps, snapHold: 0.5, clearance: 0 });
    expect(deep.roomWidth).toBeCloseTo(deep.slotWidth + 2 * 0.55, 6);
    expect(deep.roomWidth).toBeGreaterThan(deep.mouthWidth);
  });

  it("leaves the fins room to bend: the gap takes both holds and more, whatever is set", () => {
    for (const snapHold of [MIN_SNAP_HOLD, 0.25, MAX_SNAP_HOLD]) {
      for (const snapThickness of [MIN_SNAP_THICKNESS, 1.2, MAX_SNAP_THICKNESS]) {
        const each = snapFinMeasures({ ...snaps, snapHold, snapThickness });
        expect(each.gap).toBeGreaterThan(2 * snapHold + 0.3);
        expect(each.gap).toBeGreaterThanOrEqual(snapThickness);
      }
    }
  });

  it("bends the fins well under what PLA takes as set, more when they are shorter, thicker or hold more", () => {
    expect(measures.strain).toBeCloseTo((1.5 * 1.2 * 0.25) / 6.4 ** 2, 9);
    // Room for a printer that makes the bump a tenth too high.
    expect(snapFinMeasures({ ...snaps, snapHold: snaps.snapHold + 0.1 }).strain).toBeLessThan(0.8 * SNAP_FIT_STRAIN_PLA);
    expect(snapFinMeasures({ ...snaps, snapDepth: 7 }).strain).toBeGreaterThan(measures.strain);
    expect(snapFinMeasures({ ...snaps, snapThickness: 1.6 }).strain).toBeGreaterThan(measures.strain);
    expect(snapFinMeasures({ ...snaps, snapHold: 0.5 }).strain).toBeGreaterThan(measures.strain);
  });

  it("stays within what PETG and ABS take at every setting the panel allows", () => {
    const worst = snapFinMeasures({ ...snaps, snapDepth: MIN_SNAP_DEPTH, snapThickness: MAX_SNAP_THICKNESS, snapHold: MAX_SNAP_HOLD });
    expect(worst.strain).toBeLessThan(1.3 * SNAP_FIT_STRAIN_TOUGH);
    expect(snapFinMeasures({ ...snaps, snapDepth: MIN_SNAP_DEPTH }).strain).toBeLessThan(SNAP_FIT_STRAIN_PLA);
  });

  it("closes without play at clearance 0", () => {
    const tight = snapFinMeasures({ ...snaps, clearance: 0 });
    expect(tight.slotWidth).toBe(tight.width);
    expect(tight.slotDepth).toBe(tight.depth);
    expect(tight.slotLength).toBe(tight.foot);
    expect(tight.bumpHeight).toBeCloseTo(0.25, 9);
  });

  it("is what a click on a spot's cross is measured by", () => {
    expect(connectorFootprint(snaps)).toBeCloseTo(measures.mouthWidth, 9);
    expect(toggleConnectorSpot({ ...snaps, spots: [[0, 0, 0]] }, [1, 0, 0])).toEqual([]);
    // A click a little way along the fins still takes the snap away; one a snap's room off sets another.
    expect(toggleConnectorSpot({ ...snaps, spots: [[0, 0, 0]] }, [0, 3.9, 0])).toEqual([]);
    expect(toggleConnectorSpot({ ...snaps, spots: [[0, 0, 0]] }, [10, 0, 0])).toHaveLength(2);
    // Settings left out fall back to the start values, never to no number at all.
    expect(connectorFootprint({ ...snaps, snapDepth: undefined, snapThickness: undefined, snapHold: undefined })).toBeCloseTo(measures.mouthWidth, 9);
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

  it("up a face only while it leans less than about 10 degrees: the lean comes off the fins' 45 degree slopes", () => {
    const leaning = (degrees: number) => splitPlaneFrame([Math.cos((degrees * Math.PI) / 180), -Math.sin((degrees * Math.PI) / 180), 0]);
    expect(snapUprightAngle(leaning(0))).not.toBeNull();
    expect(snapUprightAngle(leaning(8))).not.toBeNull();
    expect(snapUprightAngle(leaning(12))).toBeNull();
    expect(snapUprightAngle(leaning(25))).toBeNull();
    // Past that they run the face's long way, as on one that lies.
    expect(snapFinAngle(leaning(25), [[rectangle(80, 20)]])).toBe(0);
  });

  it("the long way of a face that lies", () => {
    const frame = splitPlaneFrame([0, 1, 0]);
    expect(snapFinAngle(frame, [[rectangle(80, 20)]])).toBe(0);
    expect(snapFinAngle(frame, [[rectangle(20, 80)]])).toBe(90);
  });
});

describe("where the snaps go on a piece", () => {
  it("two on a face with room, side by side across the fins, each with its room and wall inside", () => {
    const points = placeSnapsOnPiece([rectangle(30, 40)], snaps, 90);
    expect(points).toHaveLength(2);
    expectInside(points, 30, 40, 90);
    // Side by side, a snap's room apart.
    expect(Math.abs(points[0][0] - points[1][0])).toBeGreaterThanOrEqual(2 * margins.across - 1e-6);
  });

  it("as many as asked where they fit, fewer where they do not, none on a face too low", () => {
    expect(placeSnapsOnPiece([rectangle(120, 30)], { ...snaps, count: 4 }, 90)).toHaveLength(4);
    expect(placeSnapsOnPiece([rectangle(120, 30)], { ...snaps, count: 1 }, 90)).toHaveLength(1);
    // 20 mm across takes two rooms of 7.4 mm side by side and no third.
    const crowded = placeSnapsOnPiece([rectangle(20, 30)], { ...snaps, count: 6 }, 90);
    expect(crowded).toHaveLength(2);
    expectInside(crowded, 20, 30, 90);
    expectApart(crowded, 90);
    // 8 mm fins need their 18.6 mm slot and a wall at each end.
    expect(placeSnapsOnPiece([rectangle(60, 20)], snaps, 90)).toEqual([]);
    expect(placeSnapsOnPiece([rectangle(60, 22)], snaps, 90).length).toBeGreaterThan(0);
  });

  it("gives a face with room for one snap one, however many were asked", () => {
    // A round rod 24 mm across: one snap up its middle, no room for two.
    for (const count of [0, 1, 2, 3]) {
      const points = placeSnapsOnPiece([circle(12)], { ...snaps, count }, 90);
      expect(points).toHaveLength(1);
      expect(snapFitsPiece([circle(12)], 90, points[0], measures)).toBe(true);
    }
    // More on a wider one never means fewer.
    const wide = [1, 2, 3, 4].map((count) => placeSnapsOnPiece([circle(16)], { ...snaps, count }, 90).length);
    wide.slice(1).forEach((placed, index) => expect(placed).toBeGreaterThanOrEqual(wide[index]));
  });

  it("keeps the snaps' rooms apart on a crowded face, whatever their size", () => {
    for (const [width, height, count, options] of [
      [40, 60, 12, snaps],
      [80, 40, 8, { ...snaps, snapThickness: MAX_SNAP_THICKNESS, snapHold: MAX_SNAP_HOLD }],
      [70, 70, 8, { ...snaps, snapDepth: MAX_SNAP_DEPTH }],
    ] as const) {
      const each = snapEdgeMargins(snapFinMeasures(options));
      for (const angle of [0, 90]) {
        const points = placeSnapsOnPiece([rectangle(width, height)], { ...options, count }, angle);
        expect(points.length).toBeGreaterThan(0);
        expectApart(points, angle, each);
        for (const point of points) expect(snapFitsPiece([rectangle(width, height)], angle, point, snapFinMeasures(options))).toBe(true);
      }
    }
  });

  it("gives the same answer every time, and a face the same on both sides snaps that are nearly so", () => {
    const first = placeSnapsOnPiece([rectangle(50, 40)], snaps, 90);
    expect(placeSnapsOnPiece([rectangle(50, 40)], snaps, 90)).toEqual(first);
    expect(first).toHaveLength(2);
    // The shares are worked out on a grid: within half a millimetre.
    expect(Math.abs(first[0][0] + first[1][0])).toBeLessThan(0.5);
    expect(Math.abs(first[0][1] - first[1][1])).toBeLessThan(0.5);
  });

  it("keeps clear of a hole in the face, a small one too", () => {
    /** The nearest the hole's rim comes to the snap's slot, a rectangle along the fins. */
    const gap = (point: readonly [number, number], hole: readonly [number, number], radius: number) => {
      const [s, t] = alongTongues(90, [hole[0] - point[0], hole[1] - point[1]]);
      return Math.hypot(Math.max(0, Math.abs(s) - measures.slotLength / 2), Math.max(0, Math.abs(t) - measures.roomWidth / 2)) - radius;
    };
    const points = placeSnapsOnPiece([rectangle(60, 60), circle(12, 96, true)], { ...snaps, count: 2 }, 90);
    expect(points.length).toBeGreaterThan(0);
    for (const point of points) expect(gap(point, [0, 0], 12)).toBeGreaterThan(CONNECTOR_WALL - 0.05);
    // A 1.2 mm hole anywhere on a 40 mm face: a wall is kept between it and every slot.
    const small = (cx: number, cy: number): SectionRing => circle(0.6, 24, true).map(([x, y]) => [x + cx, y + cy] as const);
    for (let cx = -15; cx <= 15; cx += 3) for (let cy = -15; cy <= 15; cy += 3) {
      for (const point of placeSnapsOnPiece([rectangle(40, 40), small(cx, cy)], snaps, 90)) {
        expect(gap(point, [cx, cy], 0.6)).toBeGreaterThan(CONNECTOR_WALL - 0.05);
      }
    }
    // And a spot set by hand over one is left out.
    expect(placeSnapsAtSpots([rectangle(40, 40), small(1, 4)], [[0, 0]], snaps, 90)).toEqual([]);
    expect(placeSnapsAtSpots([rectangle(40, 40), small(15, 15)], [[0, 0]], snaps, 90)).toEqual([[0, 0]]);
  });

  it("the number left to the face: one for every 1500 mm², at least two, at most four - all are pressed in at once", () => {
    expect(autoSnapCount(0)).toBe(0);
    expect(autoSnapCount(400)).toBe(2);
    expect(autoSnapCount(6000)).toBe(4);
    expect(autoSnapCount(1e6)).toBe(4);
  });
});

describe("snaps set by hand", () => {
  it("go at their spots where the room and a whole wall fit, and are left out where they do not - never moved", () => {
    const rings = [rectangle(30, 40)];
    expect(placeSnapsAtSpots(rings, [[5, 3]], snaps, 90)).toEqual([[5, 3]]);
    // Too near the side, and too near the top.
    expect(placeSnapsAtSpots(rings, [[13, 0]], snaps, 90)).toEqual([]);
    expect(placeSnapsAtSpots(rings, [[0, 12]], snaps, 90)).toEqual([]);
    // The same wall as a snap spread by the face keeps: 1.2 mm beyond the room, not half of it.
    const edge = 15 - margins.across;
    expect(placeSnapsAtSpots(rings, [[edge, 0]], snaps, 90)).toEqual([[edge, 0]]);
    expect(placeSnapsAtSpots(rings, [[edge + 0.3, 0]], snaps, 90)).toEqual([]);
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
    // Pressed straight in: the view draws no arrows along it.
    expect(outline.pressed).toBe(true);
  });
});
