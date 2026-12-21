import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { planSplitConnectors } from "@/lib/manifoldSplit";
import { readSplitConnectorMemory, rememberSplitConnectors, SPLIT_CONNECTORS_STORAGE_KEY } from "@/lib/splitConnectorMemory";
import {
  MAX_CONNECTOR_SPOTS,
  SPLIT_CONNECTOR_DEFAULTS,
  addConnectorTallies,
  connectorSpotsWithout,
  connectorSpotsOnPlanes,
  normalizeSplitConnectorOptions,
  placeConnectorsAtSpots,
  placeSplitDovetails,
  splitPlaneFrame,
  splitSpotsOnPlane,
  spotsOnPiece,
  toggleConnectorSpot,
  type SectionRing,
} from "@/lib/splitConnectors";

/*
 * Connectors placed by hand (Discussion #2695): spots set on the split plane decide where the dowels, plugs, magnets or
 * dovetail tongues of the piece they lie on go, instead of the even spread. A spot is never moved: one without room gets
 * nothing and is counted.
 */

const rectangle = (x0: number, y0: number, x1: number, y1: number): SectionRing => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

describe("connector spots set by hand", () => {
  it("are none to begin with, keep three finite numbers each and stop at the most allowed", () => {
    expect(SPLIT_CONNECTOR_DEFAULTS.spots).toEqual([]);
    expect(normalizeSplitConnectorOptions({ spots: [[1, 2, 3], { x: 4, y: 5, z: 6 }] }).spots).toEqual([[1, 2, 3], [4, 5, 6]]);
    expect(normalizeSplitConnectorOptions({ spots: [[1, 2], [1, "2", 3], [Number.NaN, 0, 0], null, "a", [0.12345, 0, -0.0001]] }).spots).toEqual([[0.123, 0, 0]]);
    expect(normalizeSplitConnectorOptions({ spots: "none" }).spots).toEqual([]);
    const many = Array.from({ length: MAX_CONNECTOR_SPOTS + 5 }, (_, index) => [index, 0, 0]);
    expect(normalizeSplitConnectorOptions({ spots: many }).spots).toHaveLength(MAX_CONNECTOR_SPOTS);
    // A change of another setting keeps the spots.
    const set = normalizeSplitConnectorOptions({ kind: "dowels", spots: [[1, 0, 1]] });
    expect(normalizeSplitConnectorOptions({ count: 3 }, set).spots).toEqual([[1, 0, 1]]);
  });

  it("are not remembered for the next split", () => {
    const store = new Map<string, string>();
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) };
    rememberSplitConnectors({ spots: [[1, 2, 3]] }, storage);
    expect(store.has(SPLIT_CONNECTORS_STORAGE_KEY)).toBe(false);
    rememberSplitConnectors({ kind: "dowels", spots: [[1, 2, 3]] }, storage);
    expect(readSplitConnectorMemory(storage)).toEqual({ kind: "dowels" });
    store.set(SPLIT_CONNECTORS_STORAGE_KEY, JSON.stringify({ spots: [[1, 2, 3]], count: 2 }));
    expect(readSplitConnectorMemory(storage)).toEqual({ count: 2 });
  });

  it("are set by a click and taken away by a click on them", () => {
    const options = normalizeSplitConnectorOptions({ kind: "dowels", diameter: 5 });
    const one = toggleConnectorSpot(options, [10, 0, 10]);
    expect(one).toEqual([[10, 0, 10]]);
    // Within the dowel's radius and a millimetre the click takes it away again; further off it sets a second one.
    expect(toggleConnectorSpot({ ...options, spots: one! }, [12, 0, 11])).toEqual([]);
    expect(toggleConnectorSpot({ ...options, spots: one! }, [14, 0, 10])).toEqual([[10, 0, 10], [14, 0, 10]]);
    const full = { ...options, spots: Array.from({ length: MAX_CONNECTOR_SPOTS }, (_, index): [number, number, number] => [index * 20, 0, 0]) };
    expect(toggleConnectorSpot(full, [5000, 0, 0])).toBeNull();
    expect(toggleConnectorSpot(options, [Number.NaN, 0, 0])).toBeNull();
  });

  it("are taken away by a click on their cross after the plane was moved (Antigravity round 1)", () => {
    // Set on the plane at y 0, which then moved to y 10: the cross is drawn at y 10, and a click there takes the spot away.
    const options = normalizeSplitConnectorOptions({ kind: "dowels", spots: [[10, 0, 10]] });
    expect(toggleConnectorSpot(options, [10, 10, 10], [{ normal: [0, 1, 0], position: 10 }])).toEqual([]);
    // Without the planes the click 10 mm away would have set a second spot.
    expect(toggleConnectorSpot(options, [10, 10, 10])).toHaveLength(2);
  });

  it("each belong to the nearest plane and are drawn on it", () => {
    const frame = splitPlaneFrame([0, 1, 0]);
    const spots: Array<[number, number, number]> = [[10, 2, 5], [20, 18, 5]];
    // One plane: every spot, dropped onto it, in the plane's frame (u along x, v against z for a cut across y).
    expect(splitSpotsOnPlane(spots, frame, 0)).toEqual([[10, -5], [20, -5]]);
    // Planes at 0 and 20: half way between them, at 10, the next plane takes over.
    expect(splitSpotsOnPlane(spots, frame, 0, { above: 10, below: Infinity })).toEqual([[10, -5]]);
    expect(splitSpotsOnPlane(spots, frame, 20, { above: Infinity, below: 10 })).toEqual([[20, -5]]);
    expect(splitSpotsOnPlane([[0, 10, 0]], frame, 0, { above: 10, below: Infinity })).toEqual([]);
    expect(splitSpotsOnPlane([[0, 10, 0]], frame, 20, { above: Infinity, below: 10 })).toEqual([[0, 0]]);
    expect(connectorSpotsOnPlanes(spots, [{ normal: [0, 1, 0], position: 0 }, { normal: [0, 1, 0], position: 20 }])).toEqual([[10, 0, 5], [20, 20, 5]]);
    expect(connectorSpotsOnPlanes(spots, [])).toEqual([]);
  });

  it("put a connector where there is room and never move one that has none", () => {
    const piece = [rectangle(0, 0, 60, 20)];
    expect(spotsOnPiece(piece, [[10, 10], [70, 10]])).toEqual([[10, 10]]);
    // A 5 mm dowel keeps its middle 3.7 mm from the edge and 6.2 mm from the spot before.
    expect(placeConnectorsAtSpots(piece, [[10, 10], [3.7, 10], [3, 10], [14, 10], [20, 10]], { diameter: 5 })).toEqual([[10, 10], [3.7, 10], [20, 10]]);
    // A hole in the piece is no material.
    const ring = [rectangle(0, 0, 40, 40), [[10, 10], [10, 30], [30, 30], [30, 10]] as SectionRing];
    expect(placeConnectorsAtSpots(ring, [[20, 20], [5, 20]], { diameter: 3 })).toEqual([[5, 20]]);
  });

  it("run a dovetail's tongue through the spot on its piece, and keep the other piece spread", () => {
    const options = normalizeSplitConnectorOptions({ kind: "dovetail", dovetailAutoTurn: false, dovetailTurn: 0 });
    const left = [rectangle(0, 0, 60, 30)];
    const right = [rectangle(100, 0, 160, 30)];
    const auto = placeSplitDovetails([left, right], options);
    const spotted = placeSplitDovetails([left, right], options, null, [[30, 20]]);
    expect(spotted.spotsOnFace).toBe(1);
    expect(spotted.spotsWithoutRoom).toBe(0);
    const onLeft = spotted.tongues.filter((tongue) => Math.max(...tongue.segments.map(([, end]) => end)) <= 60 || Math.min(...tongue.segments.map(([start]) => start)) <= -100);
    expect(onLeft).toHaveLength(1);
    expect(Math.abs(onLeft[0].offset)).toBe(20);
    // The right piece's tongues are where they were without the spot.
    expect(spotted.tongues.length - 1).toBe(auto.tongues.length / 2);
    // A spot too near the edge for a tongue gets none, and the piece then has none either.
    const tooNear = placeSplitDovetails([left], options, null, [[30, 2]]);
    expect(tooNear.spotsOnFace).toBe(1);
    expect(tooNear.spotsWithoutRoom).toBe(1);
    expect(tooNear.tongues).toHaveLength(0);
    // Off every piece: counted, and the pieces keep their spread.
    const off = placeSplitDovetails([left], options, null, [[80, 10]]);
    expect(off.spotsOnFace).toBe(0);
    expect(connectorSpotsWithout(off, 1)).toBe(1);
    expect(off.tongues.length).toBe(placeSplitDovetails([left], options).tongues.length);
  });

  it("add up over the cuts and bodies, a spot on none of them counted once", () => {
    // Two bodies under one plane, three spots: one on each body (the first without room), one on neither.
    const first = { placed: 0, faces: 1, tooSmall: 0, tooThin: 0, spotsOnFace: 1, spotsWithoutRoom: 1 };
    const second = { placed: 1, faces: 1, tooSmall: 0, tooThin: 0, spotsOnFace: 1, spotsWithoutRoom: 0 };
    const both = addConnectorTallies(first, second);
    expect(both).toMatchObject({ spotsOnFace: 2, spotsWithoutRoom: 1 });
    expect(connectorSpotsWithout(both, 3)).toBe(2);
    expect(connectorSpotsWithout(both, 0)).toBe(0);
    expect(addConnectorTallies({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 }, { placed: 1, faces: 1, tooSmall: 0, tooThin: 0 })).not.toHaveProperty("spotsOnFace");
  });

  it("place dowels on a real cut where the part is thick, and leave out a spot where it is thin", { timeout: 120_000 }, async () => {
    const runtime = await Module();
    runtime.setup();
    // Above the plane y = 0: 20 mm thick for x 0 to 30, only 3 mm for x 30 to 60. Below it 20 mm everywhere.
    const thick = runtime.Manifold.cube([30, 20, 20]);
    const thin = runtime.Manifold.cube([30, 3, 20]).translate([30, 0, 0]);
    const above = runtime.Manifold.union(thick, thin);
    const below = runtime.Manifold.cube([60, 20, 20]).translate([0, -20, 0]);
    const created: { delete?: () => void }[] = [];
    // World (x, y, z) lies at (x, -z) in the frame of a cut across y.
    const options = normalizeSplitConnectorOptions({ kind: "dowels", spots: [[15, 0, 10], [45, 0, 10], [1, 0, 10], [80, 0, 10]] });
    const plan = planSplitConnectors(runtime, above, below, [0, 1, 0], 0, options, created);
    expect(plan.points).toEqual([[15, -10]]);
    // The spot at x 1 is too near the edge, the one at x 80 off the face: two without a connector, one too thin.
    expect(plan.tally).toEqual({ placed: 1, faces: 1, tooSmall: 0, tooThin: 1, spotsOnFace: 3, spotsWithoutRoom: 1 });
    expect(connectorSpotsWithout(plan.tally, 4)).toBe(2);
    // Without spots the same cut spreads them as before, and says nothing of spots.
    const spread = planSplitConnectors(runtime, above, below, [0, 1, 0], 0, normalizeSplitConnectorOptions({ kind: "dowels" }), created);
    expect(spread.tally).not.toHaveProperty("spotsOnFace");
    expect(spread.points.length).toBeGreaterThan(0);
    // A dovetail through the spot in the thick part.
    const dovetail = planSplitConnectors(runtime, above, below, [0, 1, 0], 0, normalizeSplitConnectorOptions({ kind: "dovetail", spots: [[15, 0, 10]] }), created);
    expect(dovetail.tally.placed).toBe(1);
    expect(dovetail.tally.spotsWithoutRoom).toBe(0);
    created.forEach((item) => item.delete?.());
    [thick, thin, above, below].forEach((solid) => solid.delete());
  });
});
