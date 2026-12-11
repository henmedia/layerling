import { describe, expect, it } from "vitest";
import {
  CONNECTOR_END_PLAY,
  CONNECTOR_WALL,
  MAX_CONNECTOR_CLEARANCE,
  MAX_CONNECTOR_COUNT,
  SPLIT_CONNECTOR_DEFAULTS,
  autoConnectorCount,
  connectorEdgeMargin,
  connectorFootprint,
  connectorPlacement,
  DOWEL_FILAMENT_DIAMETER,
  DOWEL_FILAMENT_WALL,
  filamentDowelEdgeMargin,
  filamentDowelLength,
  filamentDowelPlay,
  filamentDowels,
  connectorHoleRadius,
  connectorEndPlay,
  dovetailGrooveDepth,
  connectorPinGhost,
  dowelLength,
  normalizeSplitConnectorOptions,
  placeConnectorsOnPiece,
  placeSplitConnectors,
  plugHeight,
  sectionArea,
  splitConnectorDefaults,
  splitFramePoint,
  splitPlaneFrame,
  type SectionRing,
} from "@/lib/splitConnectors";
import { modelSplitPlane } from "@/lib/modelSplit";

/*
 * Where Split's connectors go on the cut face (Discussion #832), worked out on outlines given in the plane's frame: a
 * single box, two separate pieces, a ring round a hole, a piece too small for one and a tilted plane. Every connector
 * keeps its diameter and a wall from every edge and twice that from the others, and the same cut always gives the same.
 */

type Point = readonly [number, number];

/** A rectangle, counter-clockwise, `width` by `height` about (cx, cy). */
const rectangle = (width: number, height: number, cx = 0, cy = 0): SectionRing => [
  [cx - width / 2, cy - height / 2], [cx + width / 2, cy - height / 2], [cx + width / 2, cy + height / 2], [cx - width / 2, cy + height / 2],
];

/** A circle of `sides` corners, counter-clockwise, or clockwise for a hole. */
const circle = (radius: number, sides = 96, clockwise = false): SectionRing => Array.from({ length: sides }, (_, index) => {
  const angle = ((clockwise ? -index : index) / sides) * Math.PI * 2;
  return [radius * Math.cos(angle), radius * Math.sin(angle)] as const;
});

function distanceToEdges(rings: readonly SectionRing[], [x, y]: Point) {
  let nearest = Number.POSITIVE_INFINITY;
  for (const ring of rings) {
    ring.forEach(([ax, ay], index) => {
      const [bx, by] = ring[(index + 1) % ring.length];
      const dx = bx - ax;
      const dy = by - ay;
      const along = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      nearest = Math.min(nearest, Math.hypot(ax + along * dx - x, ay + along * dy - y));
    });
  }
  return nearest;
}

/** Every connector its diameter and a wall from every edge, and twice that from every other connector. */
function expectRoomAround(rings: readonly SectionRing[], points: readonly Point[], diameter = 5) {
  const margin = connectorEdgeMargin(diameter);
  for (const point of points) expect(distanceToEdges(rings, point)).toBeGreaterThanOrEqual(margin - 1e-3);
  points.forEach((point, index) => points.slice(index + 1).forEach((other) => {
    expect(Math.hypot(point[0] - other[0], point[1] - other[1])).toBeGreaterThanOrEqual(2 * margin - 1e-3);
  }));
}

describe("the connectors' settings", () => {
  it("start from none, 5 mm pins 6 mm deep and the built-in clearance", () => {
    expect(SPLIT_CONNECTOR_DEFAULTS).toMatchObject({ kind: "none", count: 0, diameter: 5, depth: 6, clearance: 0.2 });
    expect(splitConnectorDefaults(null)).toEqual(SPLIT_CONNECTOR_DEFAULTS);
  });

  it("hold every value within its field and keep the rest", () => {
    expect(normalizeSplitConnectorOptions({ kind: "Dowels", count: 40, diameter: 0.5, depth: 99, clearance: -1 })).toEqual({
      ...SPLIT_CONNECTOR_DEFAULTS, kind: "dowels", count: MAX_CONNECTOR_COUNT, diameter: 2, depth: 30, clearance: 0,
    });
    expect(normalizeSplitConnectorOptions({ kind: "screws", count: 2.6, diameter: "6,5", clearance: 0.9 })).toEqual({
      ...SPLIT_CONNECTOR_DEFAULTS, kind: "none", count: 3, diameter: 6.5, depth: 6, clearance: MAX_CONNECTOR_CLEARANCE,
    });
    const start = { ...SPLIT_CONNECTOR_DEFAULTS, kind: "plugs" as const, clearance: 0.15 };
    expect(normalizeSplitConnectorOptions({ depth: 8 }, start)).toEqual({ ...start, depth: 8 });
  });

  it("make a dowel shorter than both holes and a peg shorter than its hole, by the end play", () => {
    const options = { ...SPLIT_CONNECTOR_DEFAULTS, depth: 6 };
    expect(dowelLength(options)).toBeCloseTo(12 - 2 * CONNECTOR_END_PLAY, 9);
    expect(dowelLength(options) / 2).toBeLessThan(options.depth);
    expect(plugHeight(options)).toBeCloseTo(6 - CONNECTOR_END_PLAY, 9);
    expect(connectorHoleRadius({ diameter: 5, clearance: 0.2 })).toBeCloseTo(2.7, 9);
    expect(connectorEdgeMargin(5)).toBeCloseTo(5 + CONNECTOR_WALL, 9);
  });

  it("give a cut face at least two when left to its size, more on a larger one, at most eight", () => {
    expect(autoConnectorCount(40 * 40, 5)).toBe(2);
    expect(autoConnectorCount(100 * 100, 5)).toBe(4);
    expect(autoConnectorCount(1000 * 1000, 5)).toBe(8);
    expect(autoConnectorCount(0, 5)).toBe(0);
  });
});

describe("where connectors go on one box", () => {
  it("puts two in the middles of the halves of a long cut face", () => {
    const rings = [rectangle(60, 30)];
    const points = placeConnectorsOnPiece(rings, { diameter: 5, count: 0 });
    expect(points).toHaveLength(2);
    expect(points[0][0]).toBeCloseTo(-15, 1);
    expect(points[1][0]).toBeCloseTo(15, 1);
    points.forEach(([, y]) => expect(y).toBeCloseTo(0, 1));
    expectRoomAround(rings, points);
  });

  it("keeps clear of spots where a connector did not fit its half, and puts the second beside the first (Discussion #2609)", () => {
    const rings = [rectangle(60, 30)];
    const first = placeConnectorsOnPiece(rings, { diameter: 5, count: 2 });
    const avoid = [{ x: first[1][0], y: first[1][1] }];
    const again = placeConnectorsOnPiece(rings, { diameter: 5, count: 2, avoid, avoidRadius: 10 });
    expect(again).toHaveLength(2);
    again.forEach(([x, y]) => expect(Math.hypot(x - avoid[0].x, y - avoid[0].y)).toBeGreaterThanOrEqual(10));
    expectRoomAround(rings, again);
  });

  it("puts four in the quarters of a large square, and as many as asked", () => {
    const rings = [rectangle(100, 100)];
    const points = placeConnectorsOnPiece(rings, { diameter: 5, count: 0 });
    expect(points).toHaveLength(4);
    points.forEach(([x, y]) => {
      expect(Math.abs(x)).toBeCloseTo(25, 1);
      expect(Math.abs(y)).toBeCloseTo(25, 1);
    });
    expect(placeConnectorsOnPiece(rings, { diameter: 5, count: 1 })).toEqual([[0, 0]]);
    const nine = placeConnectorsOnPiece(rings, { diameter: 5, count: 9 });
    expect(nine).toHaveLength(9);
    expectRoomAround(rings, nine);
  });

  it("gives fewer than asked where there is less room, spread out for that many", () => {
    const rings = [rectangle(40, 40)];
    const points = placeConnectorsOnPiece(rings, { diameter: 5, count: MAX_CONNECTOR_COUNT });
    expect(points.length).toBeGreaterThan(1);
    expect(points.length).toBeLessThan(MAX_CONNECTOR_COUNT);
    expectRoomAround(rings, points);
  });

  it("gives one to a cut face with room for only one, in its middle", () => {
    expect(placeConnectorsOnPiece([rectangle(20, 20)], { diameter: 5, count: 0 })).toEqual([[0, 0]]);
    // The middle of a round face is the only spot, a hair inside its margin: the grid alone could miss it.
    const round = [circle(connectorEdgeMargin(5) + 0.05, 192)];
    expect(placeConnectorsOnPiece(round, { diameter: 5, count: 0 })).toEqual([[0, 0]]);
  });

  it("works the same out every time", () => {
    const rings = [rectangle(73, 41, 3, -2)];
    expect(placeConnectorsOnPiece(rings, { diameter: 4, count: 5 })).toEqual(placeConnectorsOnPiece(rings, { diameter: 4, count: 5 }));
  });
});

describe("pieces of a cut face", () => {
  it("gives two separate pieces their own, whatever order they come in", () => {
    const left = [rectangle(40, 30, -50, 0)];
    const right = [rectangle(40, 30, 50, 0)];
    const placed = placeSplitConnectors([right, left], { diameter: 5, count: 0 });
    expect(placed.faces).toBe(2);
    expect(placed.tooSmall).toBe(0);
    expect(placed.points).toHaveLength(4);
    expect(placed.points.filter(([x]) => x < 0)).toHaveLength(2);
    expect(placed.points.filter(([x]) => x > 0)).toHaveLength(2);
    expect(placeSplitConnectors([left, right], { diameter: 5, count: 0 })).toEqual(placed);
    expectRoomAround([...left, ...right], placed.points);
  });

  it("keeps out of the hole in the middle of a ring, a margin from both its edges", () => {
    const rings = [circle(30), circle(15, 96, true)];
    expect(sectionArea(rings)).toBeCloseTo(Math.PI * (900 - 225), -1);
    const points = placeConnectorsOnPiece(rings, { diameter: 5, count: 0 });
    expect(points).toHaveLength(2);
    points.forEach(([x, y]) => {
      const radius = Math.hypot(x, y);
      expect(radius).toBeGreaterThanOrEqual(15 + connectorEdgeMargin(5) - 1e-3);
      expect(radius).toBeLessThanOrEqual(30 - connectorEdgeMargin(5) + 1e-3);
    });
    // Opposite each other, as far apart as the ring allows.
    expect(Math.hypot(points[0][0] + points[1][0], points[0][1] + points[1][1])).toBeLessThan(3);
    // Four go round it, a quarter turn apart.
    const four = placeConnectorsOnPiece(rings, { diameter: 5, count: 4 });
    expect(four).toHaveLength(4);
    expectRoomAround(rings, four);
  });

  it("gives a piece too small for one none, and counts it", () => {
    const thin = [rectangle(30, 12, 0, 40)];
    const tooSmallRing = [circle(20), circle(15, 96, true)];
    expect(placeConnectorsOnPiece(thin, { diameter: 5, count: 0 })).toEqual([]);
    expect(placeConnectorsOnPiece(tooSmallRing, { diameter: 5, count: 3 })).toEqual([]);
    const placed = placeSplitConnectors([thin, [rectangle(60, 30)]], { diameter: 5, count: 0 });
    expect(placed).toMatchObject({ faces: 2, tooSmall: 1 });
    expect(placed.points).toHaveLength(2);
    expect(placed.points.every(([, y]) => Math.abs(y) < 15)).toBe(true);
    // A smaller diameter fits where the larger did not.
    expect(placeConnectorsOnPiece(thin, { diameter: 3, count: 0 }).length).toBeGreaterThan(0);
    expect(placeSplitConnectors([thin], { diameter: 5, count: 0 })).toEqual({ points: [], faces: 1, tooSmall: 1 });
  });
});

describe("a tilted plane", () => {
  it("has a right-handed frame across it, of whole axes when it is square to them", () => {
    expect(splitPlaneFrame([0, 1, 0])).toEqual({ u: [1, 0, 0], v: [0, 0, -1], n: [0, 1, 0] });
    expect(splitPlaneFrame([1, 0, 0])).toEqual({ u: [0, 1, 0], v: [0, 0, 1], n: [1, 0, 0] });
    const tilted = modelSplitPlane([[-30, -30, -30], [30, 30, 30]], "y", 0, [30, 20])!;
    const { u, v, n } = splitPlaneFrame(tilted.normal);
    const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    expect(dot(u, u)).toBeCloseTo(1, 12);
    expect(dot(v, v)).toBeCloseTo(1, 12);
    expect(dot(u, v)).toBeCloseTo(0, 12);
    expect(dot(u, n)).toBeCloseTo(0, 12);
    // u × v is the normal.
    expect([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]].map((value, index) => value - n[index]).every((value) => Math.abs(value) < 1e-12)).toBe(true);
  });

  it("places the connectors on the slanted section and back on the plane in the world", () => {
    // A 60 mm cube cut at 30 degrees through its middle: the section is 60 by 60 / cos 30 mm.
    const tilted = modelSplitPlane([[-30, -30, -30], [30, 30, 30]], "y", 0, [30, 0])!;
    const frame = splitPlaneFrame(tilted.normal);
    const long = 60 / Math.cos(Math.PI / 6);
    // The frame's u runs along x here, v down the slope.
    expect(frame.u).toEqual([1, 0, 0]);
    const rings = [rectangle(60, long)];
    const points = placeConnectorsOnPiece(rings, { diameter: 5, count: 0 });
    expect(points).toHaveLength(2);
    // Along the long way, down the slope.
    expect(Math.abs(points[0][0] - points[1][0])).toBeLessThan(1);
    expect(Math.abs(points[0][1] - points[1][1])).toBeGreaterThan(30);
    for (const point of points) {
      const world = splitFramePoint(frame, point, tilted.position);
      expect(world[0] * tilted.normal[0] + world[1] * tilted.normal[1] + world[2] * tilted.normal[2]).toBeCloseTo(tilted.position, 9);
      expect(world[0] * frame.u[0] + world[1] * frame.u[1] + world[2] * frame.u[2]).toBeCloseTo(point[0], 9);
      expect(world[0] * frame.v[0] + world[1] * frame.v[1] + world[2] * frame.v[2]).toBeCloseTo(point[1], 9);
      // Inside the cube.
      world.forEach((value) => expect(Math.abs(value)).toBeLessThan(30));
    }
  });
});

describe("filament as dowels (Discussion #1986)", () => {
  const filament = normalizeSplitConnectorOptions({ kind: "dowels", dowelFilament: true });
  const printed = normalizeSplitConnectorOptions({ kind: "dowels", diameter: 2 });
  // The cut face of a 3 mm plate split across: 80 mm long, 3 mm high.
  const plate = [rectangle(80, 3)];

  it("is off unless asked for, and counts with dowels only", () => {
    expect(SPLIT_CONNECTOR_DEFAULTS.dowelFilament).toBe(false);
    expect(filament.dowelFilament).toBe(true);
    expect(filamentDowels(filament)).toBe(true);
    expect(filamentDowels({ ...filament, kind: "plugs" })).toBe(false);
    expect(filamentDowels(printed)).toBe(false);
    expect(normalizeSplitConnectorOptions({ kind: "dowels", dowelFilament: "yes" }).dowelFilament).toBe(false);
  });

  it("makes the holes for 1.75 mm filament whatever the diameter says, with half a printed dowel's play", () => {
    expect(connectorFootprint({ ...filament, diameter: 8 })).toBe(DOWEL_FILAMENT_DIAMETER);
    expect(filamentDowelPlay(0.2)).toBeCloseTo(0.1, 9);
    expect(filamentDowelPlay(0)).toBeCloseTo(0.05, 9);
    expect(connectorHoleRadius({ ...filament, diameter: 8, clearance: 0.2 })).toBeCloseTo(0.875 + 0.1, 9);
    // The same settings without the switch, and plugs with it, keep their own diameter.
    expect(connectorHoleRadius({ ...filament, dowelFilament: false, diameter: 8, clearance: 0.2 })).toBeCloseTo(4.2, 9);
    expect(connectorHoleRadius({ ...filament, kind: "plugs", diameter: 8, clearance: 0.2 })).toBeCloseTo(4.2, 9);
  });

  it("keeps half the filament and a thin wall from the edges, so a 3 mm plate has room", () => {
    expect(filamentDowelEdgeMargin()).toBeCloseTo(DOWEL_FILAMENT_DIAMETER / 2 + DOWEL_FILAMENT_WALL, 9);
    expect(2 * filamentDowelEdgeMargin()).toBeLessThan(3);
    expect(connectorPlacement(filament)).toEqual({ diameter: DOWEL_FILAMENT_DIAMETER, count: 0, edgeMargin: filamentDowelEdgeMargin() });
    expect(connectorPlacement(printed)).toEqual({ diameter: 2, count: 0 });
  });

  it("fits a 3 mm plate, where the smallest printed dowel does not", () => {
    expect(placeConnectorsOnPiece(plate, connectorPlacement(printed))).toEqual([]);
    const points = placeConnectorsOnPiece(plate, connectorPlacement(filament));
    expect(points.length).toBeGreaterThanOrEqual(2);
    const margin = filamentDowelEdgeMargin();
    for (const point of points) {
      expect(distanceToEdges(plate, point)).toBeGreaterThanOrEqual(margin - 1e-3);
      // In the middle of the plate's thickness.
      expect(point[1]).toBeCloseTo(0, 3);
    }
    points.forEach((point, index) => points.slice(index + 1).forEach((other) => {
      expect(Math.hypot(point[0] - other[0], point[1] - other[1])).toBeGreaterThanOrEqual(2 * margin - 1e-3);
    }));
    // As many as asked, where they have room.
    expect(placeConnectorsOnPiece(plate, { ...connectorPlacement(filament), count: 4 })).toHaveLength(4);
    // A plate thinner than the filament and its walls still gets none.
    expect(placeConnectorsOnPiece([rectangle(80, 2.8)], connectorPlacement(filament))).toEqual([]);
  });

  it("treats a missing clearance as none", () => {
    expect(connectorEndPlay(Number.NaN)).toBe(0);
    expect(connectorEndPlay(-1)).toBe(0);
  });

  it("cuts the pieces to a loose dowel's length, down to the next half millimetre", () => {
    expect(filamentDowelLength({ depth: 6 })).toBe(11);
    expect(filamentDowelLength({ depth: 2 })).toBe(3);
    expect(filamentDowelLength({ depth: 4.3 })).toBe(8);
    for (const depth of [2, 3.5, 6, 10]) expect(filamentDowelLength({ depth, clearance: 0.2 })).toBeLessThanOrEqual(dowelLength({ depth, clearance: 0.2 }));
  });

  it("takes its number from the cut face's size when left to it, so a shorter cut gets fewer (Discussion #2251)", () => {
    // A 3 mm plate cut where it is 400 mm wide, and again where it is 320 mm wide.
    const placement = connectorPlacement(filament);
    expect(placeConnectorsOnPiece([rectangle(400, 3)], placement)).toHaveLength(4);
    expect(placeConnectorsOnPiece([rectangle(320, 3)], placement)).toHaveLength(3);
    // A number that is set stays, wherever the plane goes.
    expect(placeConnectorsOnPiece([rectangle(320, 3)], { ...placement, count: 4 })).toHaveLength(4);
  });

  it("shows its pin in the preview as the piece of filament, half in each half (Discussion #2251)", () => {
    expect(connectorPinGhost({ ...filament, depth: 6 })).toEqual({ radius: DOWEL_FILAMENT_DIAMETER / 2, above: 5.5, below: 5.5 });
    // A printed dowel as long as it is printed, a plug's peg only into the half that has its hole.
    expect(connectorPinGhost({ ...printed, diameter: 5, depth: 6 })).toEqual({ radius: 2.5, above: dowelLength({ depth: 6, clearance: printed.clearance }) / 2, below: dowelLength({ depth: 6, clearance: printed.clearance }) / 2 });
    expect(connectorPinGhost({ ...printed, kind: "plugs", diameter: 5, depth: 6 })).toEqual({ radius: 2.5, above: plugHeight({ depth: 6, clearance: printed.clearance }), below: 0 });
    // The others have no pin: a magnet is a pocket, a dovetail shows its tongue.
    for (const kind of ["none", "magnets", "dovetail", "lip"] as const) expect(connectorPinGhost({ ...printed, kind })).toBeNull();
  });
});

describe("the end play follows the clearance (Discussion #2387)", () => {
  it("is the full 0.3 mm at the usual clearance, less below it and none at 0", () => {
    expect(connectorEndPlay(0.2)).toBeCloseTo(CONNECTOR_END_PLAY, 9);
    expect(connectorEndPlay(0.5)).toBeCloseTo(CONNECTOR_END_PLAY, 9);
    expect(connectorEndPlay(0.1)).toBeCloseTo(0.15, 9);
    expect(connectorEndPlay(0)).toBe(0);
    expect(connectorEndPlay(-1)).toBe(0);
  });

  it("leaves a dovetail's groove as deep as the tongue is long at clearance 0", () => {
    expect(dovetailGrooveDepth({ dovetailDepth: 4, clearance: 0 })).toBe(4);
    expect(dovetailGrooveDepth({ dovetailDepth: 4, clearance: 0.2 })).toBeCloseTo(4 + CONNECTOR_END_PLAY, 9);
  });

  it("sizes pins and pegs the same way, a piece of filament keeps the full end play", () => {
    expect(dowelLength({ depth: 6, clearance: 0 })).toBe(12);
    expect(plugHeight({ depth: 6, clearance: 0 })).toBe(6);
    expect(filamentDowelLength({ depth: 6, clearance: 0 })).toBe(filamentDowelLength({ depth: 6, clearance: 0.2 }));
  });
});

