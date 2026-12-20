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
  MIN_SNAP_CLEARANCE,
  SNAP_DIMPLE_PLAY,
  SNAP_PRELOAD,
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
 * Split's grip fins, worked out on outlines in the plane's frame: their settings and limits, the measures of fins, bumps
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

describe("the grip fins' settings", () => {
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

describe("the grip fins' MCP arguments", () => {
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
    expect(measures.gap).toBeCloseTo(1.3, 6);
    expect(measures.width).toBeCloseTo(3.7, 6);
    expect(measures.foot).toBeCloseTo(2 * 8 + SNAP_TIP, 6);
    expect(measures.slotWidth).toBeCloseTo(4.1, 6);
    expect(measures.mouthWidth).toBeCloseTo(5.1, 6);
    expect(measures.slotDepth).toBeCloseTo(8.3, 6);
    expect(measures.slotLength).toBeCloseTo(18.6, 6);
  });

  it("gives the bump the clearance and the hold, so it catches by the hold behind the wall, near the fin's tip", () => {
    expect(measures.bumpHeight).toBeCloseTo(0.5, 6);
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
      // Its slope at the foot stays under 45 degrees up to a height of 0.6 mm; a higher bump, whose foot may not grow
      // past the fin's tip, is steeper - 67 degrees at the highest.
      const slope = (Math.asin(each.bumpRadius / each.bumpSphere) * 180) / Math.PI;
      expect(slope).toBeLessThanOrEqual(each.bumpHeight <= 0.6 + 1e-9 ? 45 + 1e-6 : 68);
    }
  });

  it("seats the bump on its dimple's edge with the fin still bent by a good half of its hold", () => {
    expect(SNAP_PRELOAD).toBeGreaterThan(0.5);
    expect(SNAP_PRELOAD).toBeLessThan(0.8);
    // 0.18 mm as set: more than a printer is off by.
    expect(measures.preload).toBeCloseTo(0.18, 6);
    for (const snapDepth of [MIN_SNAP_DEPTH, 8, MAX_SNAP_DEPTH]) for (const snapHold of [MIN_SNAP_HOLD, 0.25, MAX_SNAP_HOLD]) for (const clearance of [0, 0.2, 0.5]) {
      const each = snapFinMeasures({ ...snaps, snapDepth, snapHold, clearance });
      // Where the slot's wall cuts the balls: the dimple's edge towards the mouth lies where the bump's own does with the
      // fin bent by the preload, worked out here from the balls alone.
      const toWall = each.bumpSphere - each.hold;
      const dimpleEdge = Math.sqrt(each.dimpleSphere ** 2 - toWall ** 2) - each.seat;
      const bumpEdge = (bent: number) => Math.sqrt(each.bumpSphere ** 2 - (toWall + bent) ** 2);
      expect(bumpEdge(each.preload)).toBeCloseTo(dimpleEdge, 6);
      // Unbent the bump does not fit; it never bends as far as its hold, or it would not be in its dimple at all.
      expect(bumpEdge(0)).toBeGreaterThan(dimpleEdge + 0.05);
      expect(each.preload).toBeGreaterThan(0.1);
      expect(each.preload).toBeLessThanOrEqual(SNAP_PRELOAD * snapHold + 1e-9);
      // A bump that prints a tenth low still presses, but for the shallowest hold on its own.
      if (snapHold > MIN_SNAP_HOLD) expect(each.preload).toBeGreaterThan(0.1 + 0.02);
      // The dimple stays in the slot: not past its floor, and no wider than the slot is long at that depth.
      expect(each.bumpAt + each.seat + each.dimpleEdge).toBeLessThanOrEqual(each.slotDepth + 1e-9);
      // Round, against the slot's 45 degree ends: its rim keeps off them, which takes root two times its half width.
      expect(Math.SQRT2 * each.dimpleEdge).toBeLessThanOrEqual(each.slotLength / 2 - (each.bumpAt + each.seat));
      expect(each.dimpleReach).toBeCloseTo(snapHold + SNAP_DIMPLE_PLAY, 9);
      expect(each.dimpleSphere).toBeCloseTo(each.bumpSphere + SNAP_DIMPLE_PLAY, 9);
    }
  });

  it("says how long a cut face must be along the fins: twice the length, the tip, the end play and two walls", () => {
    expect(measures.faceLength).toBeCloseTo(21, 6);
    expect(measures.roomWidth).toBeCloseTo(5.1, 6);
    // A deep hold's dimples reach past the mouth's chamfer: the room grows with them.
    const deep = snapFinMeasures({ ...snaps, snapHold: 0.5, clearance: 0 });
    expect(deep.roomWidth).toBeCloseTo(deep.slotWidth + 2 * 0.55, 6);
    expect(deep.roomWidth).toBeGreaterThan(deep.mouthWidth);
  });

  it("leaves the fins room to bend: the gap takes both tips, which swing further than the bumps, and more", () => {
    for (const snapDepth of [MIN_SNAP_DEPTH, 8, MAX_SNAP_DEPTH]) for (const snapHold of [MIN_SNAP_HOLD, 0.25, 0.4, MAX_SNAP_HOLD]) {
      for (const snapThickness of [MIN_SNAP_THICKNESS, 1.2, MAX_SNAP_THICKNESS]) {
        const each = snapFinMeasures({ ...snaps, snapDepth, snapHold, snapThickness });
        // A fin's slope at its bump is at least 1.5 times the bend over the way there (a fin of even width): the tip,
        // 1.6 mm on, swings that much further.
        const tip = snapHold * (1 + (1.5 * 1.6) / each.bumpAt);
        expect(each.tipBend).toBeGreaterThanOrEqual(tip);
        expect(each.gap).toBeGreaterThanOrEqual(2 * each.tipBend + 0.4 - 1e-9);
        expect(each.gap).toBeGreaterThanOrEqual(snapThickness);
      }
    }
    // The shortest fins with the deepest hold, whose tips each swing 0.744 mm as a narrowing fin: still 0.4 mm between them.
    expect(snapFinMeasures({ ...snaps, snapDepth: 7, snapHold: 0.5 }).gap).toBeGreaterThan(2 * 0.744 + 0.4);
    // And 0.4 mm of hold on fins as set, where the tips met before with a bump a tenth too high.
    expect(snapFinMeasures({ ...snaps, snapHold: 0.4 }).gap).toBeGreaterThan(2 * (0.4 + 0.1) * 1.4 + 0.1);
  });

  it("bends the fins well under what PLA takes as set, more when they are shorter, thicker or hold more", () => {
    expect(measures.strain).toBeCloseTo((1.5 * 1.2 * 0.3) / 6.4 ** 2, 9);
    // A printer that makes the bump a tenth too high still stays under what PLA takes.
    expect(snapFinMeasures({ ...snaps, snapHold: snaps.snapHold + 0.1 }).strain).toBeLessThan(0.9 * SNAP_FIT_STRAIN_PLA);
    expect(snapFinMeasures({ ...snaps, snapDepth: 7 }).strain).toBeGreaterThan(measures.strain);
    expect(snapFinMeasures({ ...snaps, snapThickness: 1.6 }).strain).toBeGreaterThan(measures.strain);
    expect(snapFinMeasures({ ...snaps, snapHold: 0.5 }).strain).toBeGreaterThan(measures.strain);
  });

  it("goes just past what PETG and ABS take only at the shortest, thickest fins with the deepest hold, where the panel says so", () => {
    const worst = snapFinMeasures({ ...snaps, snapDepth: MIN_SNAP_DEPTH, snapThickness: MAX_SNAP_THICKNESS, snapHold: MAX_SNAP_HOLD });
    expect(worst.strain).toBeGreaterThan(SNAP_FIT_STRAIN_TOUGH);
    expect(worst.strain).toBeLessThan(1.05 * SNAP_FIT_STRAIN_TOUGH);
    // One step back on any of the three and they take it.
    expect(snapFinMeasures({ ...snaps, snapDepth: 7.5, snapThickness: MAX_SNAP_THICKNESS, snapHold: MAX_SNAP_HOLD }).strain).toBeLessThan(SNAP_FIT_STRAIN_TOUGH);
    expect(snapFinMeasures({ ...snaps, snapDepth: MIN_SNAP_DEPTH, snapThickness: 1.5, snapHold: MAX_SNAP_HOLD }).strain).toBeLessThan(SNAP_FIT_STRAIN_TOUGH);
    expect(snapFinMeasures({ ...snaps, snapDepth: MIN_SNAP_DEPTH, snapThickness: MAX_SNAP_THICKNESS, snapHold: 0.45 }).strain).toBeLessThan(SNAP_FIT_STRAIN_TOUGH);
    // The shortest fins as otherwise set stay under what PLA takes.
    expect(snapFinMeasures({ ...snaps, snapDepth: MIN_SNAP_DEPTH }).strain).toBeLessThan(SNAP_FIT_STRAIN_PLA);
  });

  it("never closes without play: a clearance of 0 counts as a tenth, as the fins press on the slot besides", () => {
    const tight = snapFinMeasures({ ...snaps, clearance: 0 });
    expect(tight.clearance).toBe(MIN_SNAP_CLEARANCE);
    expect(tight.slotWidth).toBeCloseTo(tight.width + 2 * MIN_SNAP_CLEARANCE, 9);
    expect(tight.slotDepth).toBeGreaterThan(tight.depth + 0.1);
    expect(tight.slotLength).toBeGreaterThan(tight.foot + 0.2);
    expect(tight.bumpHeight).toBeCloseTo(0.3 + MIN_SNAP_CLEARANCE, 9);
    // A wider clearance is taken as set.
    expect(snapFinMeasures({ ...snaps, clearance: 0.3 }).clearance).toBe(0.3);
    // Fit printer reckons with the slot as it is made.
    expect(splitFitConnectorReach({ ...snaps, clearance: 0 })).toBeCloseTo(tight.slotDepth, 9);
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

  it("up a face that leans too, as far as a dovetail's tongues do; only within about 10 degrees does it count as upright", () => {
    const leaning = (degrees: number) => splitPlaneFrame([Math.cos((degrees * Math.PI) / 180), -Math.sin((degrees * Math.PI) / 180), 0]);
    const runsUp = (degrees: number) => {
      const frame = leaning(degrees);
      // A face far longer across than up: the long way would be across.
      const angle = snapFinAngle(frame, [[rectangle(80, 20)], [rectangle(20, 80)]].find(([ring]) => {
        const long = ring[1][0] - ring[0][0] > 40 ? frame.u : frame.v;
        return Math.abs(long[1]) < 0.5;
      })!);
      const [a, b] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
      return Math.abs(a * frame.u[1] + b * frame.v[1]);
    };
    for (const degrees of [0, 8, -8]) expect(snapUprightAngle(leaning(degrees))).not.toBeNull();
    for (const degrees of [12, -12, 25, -25, 45]) expect(snapUprightAngle(leaning(degrees))).toBeNull();
    // Leaning either way up to 30 degrees the fins still run up the face: across it they would lie nearly flat in the air.
    for (const degrees of [0, 8, 15, -15, 25, -25]) expect(runsUp(degrees)).toBeGreaterThan(0.85);
    // Past that the face lies, and they run its long way.
    expect(runsUp(45)).toBeLessThan(0.1);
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

  it("never gives fewer for asking more, and fills a face with straight sides with all the rooms it takes", () => {
    // Faces where spreading by shares left a room out: now every number up to what fits comes whole.
    for (const [width, height, angle, fits] of [[16, 44, 90, 4], [40, 44, 90, 10], [60, 30, 90, 8], [45, 22, 90, 6], [37.5, 22, 90, 5], [100, 21.1, 0, 8]] as const) {
      const rooms = Math.floor((angle === 90 ? width : height) / (2 * margins.across)) * Math.floor((angle === 90 ? height : width) / (2 * margins.along));
      expect(rooms).toBe(fits);
      let before = 0;
      for (let count = 1; count <= fits + 2; count += 1) {
        const points = placeSnapsOnPiece([rectangle(width, height)], { ...snaps, count }, angle);
        expect(points).toHaveLength(Math.min(count, fits));
        expect(points.length).toBeGreaterThanOrEqual(before);
        before = points.length;
        expectApart(points, angle);
        for (const point of points) expect(snapFitsPiece([rectangle(width, height)], angle, point, measures)).toBe(true);
      }
    }
  });

  it("packs the rooms on a round face, where spread over its box they would reach past the rim", () => {
    // A disc 40 mm across takes four side by side about its middle, where five spread over its box would not fit.
    const four = placeSnapsOnPiece([circle(20)], { ...snaps, count: 4 }, 90);
    expect(four).toHaveLength(4);
    expectApart(four, 90);
    for (const point of four) expect(snapFitsPiece([circle(20)], 90, point, measures)).toBe(true);
    // Never fewer for asking more, on round faces and an L too.
    const ell: SectionRing = [[0, 0], [60, 0], [60, 22], [22, 22], [22, 60], [0, 60]];
    for (const rings of [[circle(20)], [circle(30)], [ell]]) {
      let before = 0;
      for (let count = 1; count <= 10; count += 1) {
        const points = placeSnapsOnPiece(rings, { ...snaps, count }, 90);
        expect(points.length).toBeGreaterThanOrEqual(before);
        expect(points.length).toBeLessThanOrEqual(count);
        before = points.length;
        expectApart(points, 90);
        for (const point of points) expect(snapFitsPiece(rings, 90, point, measures)).toBe(true);
      }
      expect(before).toBeGreaterThanOrEqual(4);
    }
  });

  it("answers at once for a face with no room, and soon for one where the number asked does not fit", () => {
    const timed = (rings: SectionRing[], count: number) => {
      const start = performance.now();
      const points = placeSnapsOnPiece(rings, { ...snaps, count }, 90);
      return { points, took: performance.now() - start };
    };
    // Too low for the fins: no spreading is tried. The limits leave room for a slow, busy machine, as CI's are.
    const low = timed([rectangle(300, 17)], 8);
    expect(low.points).toEqual([]);
    expect(low.took).toBeLessThan(200);
    // A thin ring 300 mm across: its box has room, the ring itself has none.
    const ring = timed([circle(150, 200), circle(146, 200, true)], 4);
    expect(ring.points).toEqual([]);
    expect(ring.took).toBeLessThan(5000);
    // Sixteen asked of a face that takes two.
    const small = timed([rectangle(16, 22)], 16);
    expect(small.points).toHaveLength(2);
    expect(small.took).toBeLessThan(5000);
  });

  it("keeps away from spots where the other half had no room, by a whole room", () => {
    const first = placeSnapsOnPiece([rectangle(30, 40)], { ...snaps, count: 1 }, 90);
    const again = placeSnapsOnPiece([rectangle(30, 40)], { ...snaps, count: 1, avoid: first.map(([x, y]) => ({ x, y })) }, 90);
    expect(again).toHaveLength(1);
    expect(Math.abs(again[0][0] - first[0][0])).toBeGreaterThanOrEqual(2 * margins.across - 1e-6);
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
