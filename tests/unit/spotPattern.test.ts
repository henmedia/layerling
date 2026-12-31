import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { isRoundWallFace, readHolePatternFace } from "@/lib/holePatternShapes";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import {
  checkSpots,
  DEFAULT_SPOT_PATTERN,
  faceAgain,
  faceOfSpot,
  layOutSpots,
  MAX_EDGE_SPOTS,
  normalizeSpotPattern,
  pickOnFace,
  planSpots,
  reopenedPattern,
  resolveSpotPattern,
  roundEdgesOf,
  settledPattern,
  spotArrangementsOn,
  spotsToMake,
  type SpotPattern,
} from "@/lib/spotPattern";
import { THREAD_INSERT_SIZES } from "@/lib/threadInsert";
import { faceWithSpotFromCorner, makeThreadInsertHole, measureThreadInsert, type ThreadInsertFace } from "@/lib/threadInsertGeometry";

/*
 * Several spots in one go for the thread insert, the magnet pocket and the drilling jig (Discussion #3241): where a row, a
 * circle and a ring along the edge put them, on flat faces and on round walls, on the other side as well, and which of
 * them the part has no material for.
 */
const m3 = THREAD_INSERT_SIZES.find((size) => size.name === "M3")!;
type Vec = { x: number; y: number; z: number };
const up: Vec = { x: 0, y: 1, z: 0 };

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function trianglesOf(geometry: THREE.BufferGeometry, lift = 0) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.translate(0, lift, 0);
  return Float64Array.from(flat.getAttribute("position").array as Float32Array);
}
const box = (w: number, h: number, d: number) => trianglesOf(new THREE.BoxGeometry(w, h, d), h / 2);
/** A plate drawn from above by an outline and openings, as the editor's extrusions stand: its top at `height`. */
function plate(outline: THREE.Shape, height: number, segments = 24) {
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: height, bevelEnabled: false, curveSegments: segments });
  geometry.rotateX(-Math.PI / 2);
  return trianglesOf(geometry);
}
const disc = (radius: number, hole = 0) => {
  const shape = new THREE.Shape().absarc(0, 0, radius, 0, Math.PI * 2, false);
  if (hole) shape.holes.push(new THREE.Path().absarc(0, 0, hole, 0, Math.PI * 2, true));
  return shape;
};
const rounded = (w: number, d: number, r: number) => {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -d / 2).lineTo(w / 2 - r, -d / 2).absarc(w / 2 - r, -d / 2 + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(w / 2, d / 2 - r).absarc(w / 2 - r, d / 2 - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-w / 2 + r, d / 2).absarc(-w / 2 + r, d / 2 - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-w / 2, -d / 2 + r).absarc(-w / 2 + r, -d / 2 + r, r, Math.PI, Math.PI * 1.5, false);
  return shape;
};
function faceAt(triangles: Float64Array, point: Vec, normal: Vec): ThreadInsertFace {
  const read = readHolePatternFace(triangles, point, normal);
  if (!read.ok) throw new Error(read.reason);
  return read.face;
}
const pattern = (patch: Partial<SpotPattern>) => normalizeSpotPattern({ ...DEFAULT_SPOT_PATTERN, ...patch });
const round3 = (value: number) => Math.round(value * 1000) / 1000 + 0;
const spotsOf = (face: ThreadInsertFace, patch: Partial<SpotPattern>, others: ThreadInsertFace[] = []) => {
  const settings = pattern(patch);
  const plan = planSpots(face, "bottomLeft", settings, m3, others);
  return { plan, settings, checked: checkSpots(plan, m3, settings), at: plan.spots.map(({ workplane: { origin: o } }) => [round3(o.x), round3(o.y), round3(o.z)]) };
};

describe("a row of spots", () => {
  const top = () => faceAt(box(100, 20, 40), { x: 0, y: 20, z: 5 }, up);

  it("spreads three evenly between the edges, along the longer side through the picked spot", () => {
    const { at, checked } = spotsOf(top(), { arrangement: "row", rowMargin: 10 });
    expect(at).toEqual([[-40, 20, 5], [0, 20, 5], [40, 20, 5]]);
    expect(checked.every((spot) => spot.trouble === null)).toBe(true);
    const deep = faceAt(box(40, 20, 100), { x: 0, y: 20, z: 0 }, up);
    // Up the face as it is looked at is away from the viewer: -z on a level face.
    expect(spotsOf(deep, { arrangement: "row", rowMargin: 10 }).at).toEqual([[0, 20, 40], [0, 20, 0], [0, 20, -40]]);
  });

  it("keeps a set distance, about the picked spot or from it on", () => {
    const face = faceAt(box(100, 20, 40), { x: -30, y: 20, z: 0 }, up);
    expect(spotsOf(face, { arrangement: "row", rowBy: "spacing", rowSpacing: 15, rowFrom: "start" }).at).toEqual([[-30, 20, 0], [-15, 20, 0], [0, 20, 0]]);
    expect(spotsOf(face, { arrangement: "row", rowBy: "spacing", rowSpacing: 15, rowCount: 2 }).at).toEqual([[-37.5, 20, 0], [-22.5, 20, 0]]);
  });

  it("runs at an angle against the clock, as the face is looked at", () => {
    const { at } = spotsOf(top(), { arrangement: "row", rowBy: "spacing", rowSpacing: 10, rowAngle: 30, rowFrom: "start", rowCount: 2 });
    expect(at[1][0]).toBeCloseTo(10 * Math.cos(Math.PI / 6), 3);
    expect(at[1][2]).toBeCloseTo(5 - 5, 3);
  });

  it("follows the longer side of a part that stands turned on the plate", () => {
    const turned = trianglesOf(new THREE.BoxGeometry(100, 20, 40).rotateY(Math.PI / 6), 10);
    const { at, checked } = spotsOf(faceAt(turned, { x: 0, y: 20, z: 0 }, up), { arrangement: "row", rowMargin: 10 });
    expect(at[2][0]).toBeCloseTo(40 * Math.cos(Math.PI / 6), 2);
    expect(at[2][2]).toBeCloseTo(-40 * Math.sin(Math.PI / 6), 2);
    expect(checked.every((spot) => !spot.trouble)).toBe(true);
  });

  it("ends where the outline does on a face that is no rectangle, and says so where there is no room", () => {
    const face = faceAt(plate(disc(30), 20, 96), { x: 0, y: 20, z: 18 }, up);
    const { at } = spotsOf(face, { arrangement: "row", rowAngle: 0, rowMargin: 4, rowCount: 2 });
    // The chord of a 30 mm circle at 18 from its middle is 24 either way.
    expect(at[0][0]).toBeCloseTo(-20, 1);
    expect(at[1][0]).toBeCloseTo(20, 1);
    expect(planSpots(face, "bottomLeft", pattern({ arrangement: "row", rowMargin: 40 }), m3).layout.problem).toBe("noRoom");
    // A U seen from above: a row across its two legs stays on the one it was picked on.
    const bay = new THREE.Shape([[-30, -20], [30, -20], [30, 20], [10, 20], [10, -10], [-10, -10], [-10, 20], [-30, 20]].map(([x, y]) => new THREE.Vector2(x, y)));
    const leg = faceAt(plate(bay, 20), { x: 20, y: 20, z: -10 }, up);
    expect(spotsOf(leg, { arrangement: "row", rowAngle: 0, rowMargin: 4, rowCount: 2 }).at.map((place) => place[0])).toEqual([14, 26]);
  });

  it("marks the ones too near the edge and too near each other, and leaves them out only when asked to", () => {
    const wide = spotsOf(top(), { arrangement: "row", rowBy: "spacing", rowSpacing: 24, rowCount: 5 });
    expect(wide.checked.map((spot) => spot.trouble)).toEqual(["wall", null, null, null, "wall"]);
    expect(spotsToMake(wide.checked, false)).toBeNull();
    expect(spotsToMake(wide.checked, true)).toHaveLength(3);
    const past = spotsOf(top(), { arrangement: "row", rowBy: "spacing", rowSpacing: 60, rowCount: 3 });
    expect(past.checked.map((spot) => spot.trouble)).toEqual(["off", null, "off"]);
    // M3: a 4 mm hole and its 1.6 mm wall make 5.6 from middle to middle, that much exactly being enough.
    expect(spotsOf(top(), { arrangement: "row", rowBy: "spacing", rowSpacing: 5.6 }).checked.every((spot) => !spot.trouble)).toBe(true);
    const tight = { arrangement: "row", rowBy: "spacing", rowSpacing: 5.5, rowCount: 4 } as const;
    expect(spotsOf(top(), tight).checked.map((spot) => spot.trouble)).toEqual(["close", "close", "close", "close"]);
    expect(spotsOf(top(), { ...tight, leaveOut: true }).checked.map((spot) => spot.trouble)).toEqual([null, "close", null, "close"]);
  });
});

describe("a circle of spots", () => {
  it("goes round the picked spot, the first to the right, against the clock", () => {
    const face = faceAt(box(80, 20, 80), { x: 5, y: 20, z: 5 }, up);
    const { at } = spotsOf(face, { arrangement: "circle", circleDiameter: 40, circleCount: 4 });
    expect(at).toEqual([[25, 20, 5], [5, 20, -15], [-15, 20, 5], [5, 20, 25]]);
    expect(spotsOf(face, { arrangement: "circle", circleDiameter: 40, circleCount: 3, circleSpan: 180, circleStart: 90 }).at).toEqual([[5, 20, -15], [-15, 20, 5], [5, 20, 25]]);
  });

  it("suggests the middle of a ring's wall, about the middle of the ring", () => {
    const face = faceAt(plate(disc(40, 25), 20, 96), { x: 30, y: 20, z: 4 }, up);
    expect(roundEdgesOf(face)).toHaveLength(2);
    const open = resolveSpotPattern(face, pattern({ arrangement: "circle" }), m3);
    expect(open.circleCenter).toBe("round");
    expect(open.circleDiameter).toBeCloseTo(65, 1);
    const { at, checked } = spotsOf(face, { arrangement: "circle", circleCount: 6 });
    for (const [x, , z] of at) expect(Math.hypot(x, z)).toBeCloseTo(32.5, 1);
    expect(checked.every((spot) => !spot.trouble)).toBe(true);
  });

  it("lays bolts about the bore of a square flange, and about the picked spot beside a small hole", () => {
    const flange = new THREE.Shape([new THREE.Vector2(-40, -40), new THREE.Vector2(40, -40), new THREE.Vector2(40, 40), new THREE.Vector2(-40, 40)]);
    flange.holes.push(new THREE.Path().absarc(0, 0, 20, 0, Math.PI * 2, true));
    const face = faceAt(plate(flange, 20, 48), { x: 30, y: 20, z: 3 }, up);
    const open = resolveSpotPattern(face, pattern({ arrangement: "circle" }), m3);
    expect(open.circleCenter).toBe("round");
    expect(open.circleDiameter).toBeCloseTo(60, 1);
    const drilled = new THREE.Shape([new THREE.Vector2(-40, -40), new THREE.Vector2(40, -40), new THREE.Vector2(40, 40), new THREE.Vector2(-40, 40)]);
    drilled.holes.push(new THREE.Path().absarc(-30, 0, 3, 0, Math.PI * 2, true));
    expect(resolveSpotPattern(faceAt(plate(drilled, 20, 48), { x: 10, y: 20, z: 3 }, up), pattern({ arrangement: "circle" }), m3).circleCenter).toBe("spot");
  });

  it("stays about the picked spot where the only round edge is a hole far from it", () => {
    const shape = rounded(120, 80, 2);
    shape.holes.push(new THREE.Path().absarc(-50, 0, 4, 0, Math.PI * 2, true));
    const face = faceAt(plate(shape, 20), { x: 10, y: 20, z: 0 }, up);
    expect(resolveSpotPattern(face, pattern({ arrangement: "circle" }), m3).circleCenter).toBe("spot");
    expect(spotsOf(face, { arrangement: "circle", circleDiameter: 30 }).checked.every((spot) => !spot.trouble)).toBe(true);
  });

  it("goes round a cylinder's outside wall, each spot straight out of it", () => {
    const face = faceAt(trianglesOf(new THREE.CylinderGeometry(20, 20, 40, 96), 20), { x: 0, y: 20, z: 20 }, { x: 0, y: 0, z: 1 });
    expect(isRoundWallFace(face)).toBe(true);
    const { plan, checked } = spotsOf(face, { arrangement: "circle", circleCount: 4 });
    const places = plan.spots.map(({ workplane: { origin: o, normal: n } }) => [o.x, o.y, o.z, n.x, n.z].map((value) => Math.round(value) + 0));
    expect(places).toEqual([[0, 20, 20, 0, 1], [20, 20, 0, 1, 0], [0, 20, -20, 0, -1], [-20, 20, 0, -1, 0]]);
    expect(checked.map((spot) => spot.trouble)).toEqual([null, null, null, null]);
    // A row up the wall by itself, and round it at a set distance: the wall closes, so it has no edges to spread between.
    expect(spotsOf(face, { arrangement: "row", rowMargin: 8 }).at.map((place) => place.map(Math.round))).toEqual([[0, 8, 20], [0, 20, 20], [0, 32, 20]]);
    expect(planSpots(face, "bottomLeft", pattern({ arrangement: "row", rowAngle: 0 }), m3).layout.problem).toBe("noEnds");
    expect(spotArrangementsOn(face)).toEqual(["single", "row", "circle"]);
    // Corners stay without effect on a wall, as they were.
    expect(spotsOf(face, { arrangement: "corners" }).at).toHaveLength(1);
  });

  it("blocks holes in a thin round bar that run together towards its axis, though they have room on its wall", () => {
    const bar = faceAt(trianglesOf(new THREE.CylinderGeometry(9, 9, 40, 96), 20), { x: 0, y: 20, z: 9 }, { x: 0, y: 0, z: 1 });
    const { checked } = spotsOf(bar, { arrangement: "circle", circleCount: 6 });
    expect(checked.every((spot) => spot.trouble === "meets")).toBe(true);
    expect(spotsOf(bar, { arrangement: "circle", circleCount: 2 }).checked.every((spot) => !spot.trouble)).toBe(true);
  });

  it("sees a spot in an opening of a wall as off it", () => {
    // Half a tube: past its cut edges there is no wall.
    const half = trianglesOf(new THREE.CylinderGeometry(20, 20, 40, 48, 1, true, -Math.PI / 2, Math.PI), 20);
    const { checked } = spotsOf(faceAt(half, { x: 0, y: 20, z: 20 }, { x: 0, y: 0, z: 1 }), { arrangement: "circle", circleCount: 4 });
    expect(checked[2].trouble).toBe("off");
  });
});

describe("spots along the edge", () => {
  it("goes round the corners of a rounded box at a set distance from its edge, evenly", () => {
    const face = faceAt(plate(rounded(100, 60, 15), 20), { x: 0, y: 20, z: 0 }, up);
    const { at, checked, plan } = spotsOf(face, { arrangement: "edge", edgeCount: 10, edgeDistance: 6 });
    expect(at).toHaveLength(10);
    expect(plan.layout.corners).toBe(0);
    // The first lies in the middle of the upper side; the ring is the same mirrored left to right and top to bottom.
    expect(at[0]).toEqual([0, 20, -24]);
    const mirrored = (sign: number, other: number) => at.map(([x, , z]) => `${(sign * x + 0).toFixed(1)},${(other * z + 0).toFixed(1)}`.replace(/-0\.0/g, "0.0")).sort();
    expect(mirrored(-1, 1)).toEqual(mirrored(1, 1));
    expect(mirrored(1, -1)).toEqual(mirrored(1, 1));
    expect(checked.every((spot) => !spot.trouble && Math.abs(spot.result.edgeDistance - 6) < 0.05)).toBe(true);
  });

  it("puts one on every corner of a square plate, and starts elsewhere without", () => {
    const face = faceAt(box(60, 20, 60), { x: 0, y: 20, z: 0 }, up);
    const corners = spotsOf(face, { arrangement: "edge", edgeCount: 8, edgeDistance: 8 });
    expect(corners.plan.layout.onCorners).toBe(true);
    expect(new Set(corners.at.map((place) => `${place[0]},${place[2]}`))).toEqual(new Set(["-22,-22", "0,-22", "22,-22", "22,0", "22,22", "0,22", "-22,22", "-22,0"]));
    expect(spotsOf(face, { arrangement: "edge", edgeCount: 4, edgeDistance: 8, edgeCorners: false, edgeStart: 10 }).at.map((place) => place.map(Math.round))).toEqual([[10, 20, -22], [22, 20, 10], [-10, 20, 22], [-22, 20, -10]]);
    const spaced = spotsOf(face, { arrangement: "edge", edgeBy: "spacing", edgeSpacing: 22, edgeDistance: 8 });
    expect(spaced.at).toHaveLength(8);
  });

  it("suggests the middle of a rim, and stops at the most it lays out", () => {
    const rim = rounded(100, 60, 15);
    rim.holes.push(new THREE.Path(rounded(80, 40, 5).getPoints(24)));
    const face = faceAt(plate(rim, 20), { x: 45, y: 20, z: 0 }, up);
    expect(resolveSpotPattern(face, pattern({ arrangement: "edge" }), m3).edgeDistance).toBeCloseTo(5, 1);
    expect(planSpots(face, "bottomLeft", pattern({ arrangement: "edge", edgeBy: "spacing", edgeSpacing: 2 }), m3).layout.problem).toBe("tooMany");
    expect(planSpots(face, "bottomLeft", pattern({ arrangement: "edge", edgeCount: 500 }), m3).spots).toHaveLength(MAX_EDGE_SPOTS);
    expect(planSpots(face, "bottomLeft", pattern({ arrangement: "edge", edgeDistance: 31 }), m3).layout.problem).toBe("noRoom");
  });
});

describe("the same on another side", () => {
  it("makes them again straight through on the opposite side, facing the other way", () => {
    const face = faceAt(box(100, 20, 40), { x: 10, y: 20, z: 5 }, up);
    const { plan, checked, at } = spotsOf(face, { arrangement: "row", rowMargin: 10, side: "opposite" });
    expect(at.slice(3)).toEqual([[-40, 0, 5], [0, 0, 5], [40, 0, 5]]);
    expect(plan.spots[3].workplane.normal.y).toBeCloseTo(-1, 6);
    expect(checked.every((spot) => !spot.trouble)).toBe(true);
    // The hole of such a spot stands in the far side: its foot 5.7 up, its top a little below the part.
    const hole = makeThreadInsertHole(faceOfSpot(plan.spots[3]), m3);
    expect((hole.elevation ?? 0) + hole.height).toBeCloseTo(m3.L, 3);
    expect(hole.x).toBeCloseTo(-40, 3);
  });

  it("blocks holes that would meet in the middle of a thin part", () => {
    const thin = faceAt(box(60, 10, 40), { x: 0, y: 10, z: 0 }, up);
    expect(measureThreadInsert(thin, m3).allowed).toBe(true);
    expect(spotsOf(thin, { side: "opposite" }).checked.map((spot) => spot.trouble)).toEqual(["meets", "meets"]);
    // 11.8 mm is two 5.7 mm holes and the 0.4 mm that has to stay between them.
    expect(spotsOf(faceAt(box(60, 11.8, 40), { x: 0, y: 11.8, z: 0 }, up), { side: "opposite" }).checked.map((spot) => spot.trouble)).toEqual([null, null]);
    expect(spotsOf(faceAt(box(60, 11.7, 40), { x: 0, y: 11.7, z: 0 }, up), { side: "opposite" }).checked.map((spot) => spot.trouble)).toEqual(["meets", "meets"]);
  });

  it("lets holes in two faces that look at each other across a gap be: they run away from each other", () => {
    // A bracket like a C, drawn from the side: two flanges 10 thick, 30 of air between them.
    const outline = new THREE.Shape().moveTo(-30, 0).lineTo(30, 0).lineTo(30, 10).lineTo(-20, 10).lineTo(-20, 40).lineTo(30, 40).lineTo(30, 50).lineTo(-30, 50).closePath() as THREE.Shape;
    const geometry = new THREE.ExtrudeGeometry(outline, { depth: 40, bevelEnabled: false });
    const bracket = Float64Array.from((geometry.index ? geometry.toNonIndexed() : geometry).getAttribute("position").array as Float32Array);
    const below = faceAt(bracket, { x: 5, y: 10, z: 20 }, up);
    const above = faceAt(bracket, { x: 5, y: 40, z: 20 }, { x: 0, y: -1, z: 0 });
    const { checked } = spotsOf(below, { side: "faces" }, [above]);
    expect(checked.map((spot) => spot.trouble)).toEqual([null, null]);
  });

  it("makes them on other faces as far from the same corner, spread over that face", () => {
    const triangles = box(100, 40, 60);
    const front = faceWithSpotFromCorner(faceAt(triangles, { x: 0, y: 20, z: 30 }, { x: 0, y: 0, z: 1 }), "bottomLeft", 50, 12);
    const right = faceAt(triangles, { x: 50, y: 20, z: 0 }, { x: 1, y: 0, z: 0 });
    const { at, checked } = spotsOf(front, { arrangement: "row", rowMargin: 10, side: "faces" }, [right]);
    expect(at.slice(0, 3)).toEqual([[-40, 12, 30], [0, 12, 30], [40, 12, 30]]);
    // 50 from the left of a side 60 wide, seen from the right: the row is laid through that spot at the same height.
    expect(at.slice(3).map((place) => [place[0], place[1], Math.abs(place[2])])).toEqual([[50, 12, 20], [50, 12, 0], [50, 12, 20]]);
    expect(checked.every((spot) => !spot.trouble)).toBe(true);
    // 80 from the left is past the end of a side 60 wide: a row between the edges is spread there all the same.
    const far = faceWithSpotFromCorner(front, "bottomLeft", 80, 12);
    expect(spotsOf(far, { arrangement: "row", rowMargin: 10, side: "faces" }, [right]).at.slice(3).map((place) => Math.abs(place[2]))).toEqual([20, 0, 20]);
    // A side higher than wide takes the row the way it runs on the first face, not up its own longer side.
    const tall = box(100, 40, 36);
    const first = faceWithSpotFromCorner(faceAt(tall, { x: 0, y: 20, z: 18 }, { x: 0, y: 0, z: 1 }), "bottomLeft", 50, 12);
    const narrow = faceAt(tall, { x: 50, y: 20, z: 0 }, { x: 1, y: 0, z: 0 });
    const carried = spotsOf(first, { arrangement: "row", side: "faces" }, [narrow]);
    expect(carried.at.slice(3).map((place) => [place[1], Math.abs(place[2])])).toEqual([[12, 8], [12, 0], [12, 8]]);
    // One spot 80 from the left lies beside it, and is said to.
    expect(spotsOf(far, { side: "faces" }, [right]).checked.map((spot) => spot.trouble)).toEqual([null, "off"]);
    expect(pickOnFace(front, { point: { x: 10, y: 5, z: 30 }, normal: { x: 0, y: 0, z: 1 } })).toBe(true);
    expect(pickOnFace(front, { point: { x: 50, y: 5, z: 3 }, normal: { x: 1, y: 0, z: 0 } })).toBe(false);
  });

  /** Bodies side by side, each its own box [x, z, w, d, from, to]. */
  const boxes = (...parts: [number, number, number, number, number, number][]) => {
    const all = parts.map(([x, z, w, d, low, high]) => trianglesOf(new THREE.BoxGeometry(w, high - low, d).translate(x, 0, z), (low + high) / 2));
    const body = new Float64Array(all.reduce((sum, part) => sum + part.length, 0));
    all.reduce((start, part) => { body.set(part, start); return start + part.length; }, 0);
    return body;
  };
  const corners: [number, number][] = [[-40, -25], [40, -25], [-40, 25], [40, 25]];

  it("reaches every foot of a table straight below its corners, though all end at one height", () => {
    const table = boxes([0, 0, 100, 70, 40, 50], ...corners.map(([x, z]): [number, number, number, number, number, number] => [x, z, 16, 16, 0, 40]));
    const picked = faceWithSpotFromCorner(faceAt(table, { x: 0, y: 50, z: 0 }, up), "bottomLeft", 10, 10);
    const { checked } = spotsOf(picked, { arrangement: "corners", side: "opposite" });
    expect(checked.map((spot) => spot.trouble)).toEqual(Array(8).fill(null));
    expect(new Set(checked.slice(4).map((spot) => spot.face)).size).toBe(4);
  });

  it("tells posts of one height apart, so the next one can take the same spots", () => {
    const posts = boxes(...corners.map(([x, z]): [number, number, number, number, number, number] => [x, z, 20, 20, 0, 30]));
    const first = faceAt(posts, { x: -40, y: 30, z: 25 }, up);
    expect(pickOnFace(first, { point: { x: -31, y: 30, z: 16 }, normal: up })).toBe(true);
    expect(pickOnFace(first, { point: { x: 40, y: 30, z: 25 }, normal: up })).toBe(false);
    const second = faceAt(posts, { x: 40, y: 30, z: 25 }, up);
    const { checked, at } = spotsOf(first, { arrangement: "single", side: "faces" }, [second]);
    expect(at).toEqual([[-40, 30, 25], [40, 30, 25]]);
    expect(checked.every((spot) => !spot.trouble)).toBe(true);
  });

  it("finds a chosen face again on the changed body, and no other in its place", () => {
    const right = faceAt(box(100, 40, 40), { x: 50, y: 20, z: 0 }, { x: 1, y: 0, z: 0 });
    const wider = faceAgain(box(140, 40, 40), right.workplane);
    expect(wider?.workplane.origin.x).toBeCloseTo(70, 3);
    // Moved so far that the left side stands nearest to where the right one was: that one looks the other way.
    const moved = box(100, 40, 40).map((value, index) => (index % 3 === 0 ? value + 110 : value));
    expect(faceAgain(moved, right.workplane)).toBeNull();
  });

  it("goes half a turn round a wall for its other side", () => {
    const wall = faceAt(trianglesOf(new THREE.CylinderGeometry(20, 20, 40, 96), 20), { x: 0, y: 12, z: 20 }, { x: 0, y: 0, z: 1 });
    const { at } = spotsOf(wall, { side: "opposite" });
    expect(at.map((place) => place.map(Math.round))).toEqual([[0, 12, 20], [0, 12, -20]]);
  });
});

describe("the settings", () => {
  it("are held within their limits, and what is no number keeps its default", () => {
    const wild = normalizeSpotPattern({ arrangement: "spiral" as never, rowCount: 0, circleCount: 1e9, circleSpan: -4, rowSpacing: Number.NaN, edgeDistance: -3, rowMargin: 0, circleDiameter: null, side: "up" as never });
    expect(wild).toMatchObject({ arrangement: "single", rowCount: 2, circleCount: 72, circleSpan: 1, rowSpacing: null, edgeDistance: 0.5, rowMargin: 0, circleDiameter: null, side: "none", leaveOut: false });
    expect(normalizeSpotPattern({ rowCount: 2.6 }).rowCount).toBe(3);
  });

  it("keep the spots where they are for another size once they are written down", () => {
    const face = faceAt(box(100, 20, 60), { x: 0, y: 20, z: 0 }, up);
    const drill = { name: "jig", d3: 9, L: 0.1, W: 0.01 };
    for (const patch of [{ arrangement: "edge" }, { arrangement: "row" }, { arrangement: "circle" }] as Partial<SpotPattern>[]) {
      const open = pattern(patch);
      const places = layOutSpots(face, "bottomLeft", open, m3).places;
      expect(layOutSpots(face, "bottomLeft", settledPattern(open, resolveSpotPattern(face, open, m3)), drill).places).toEqual(places);
      // Left open they follow the hole's size: that is what "suggested" means.
      if (patch.arrangement === "edge") expect(layOutSpots(face, "bottomLeft", open, drill).places).not.toEqual(places);
    }
    // Back in the insert's window, what was not touched since is the tool's again.
    const row = pattern({ arrangement: "row" });
    const settled = settledPattern(row, resolveSpotPattern(face, row, m3));
    expect(settled.rowMargin).toBeGreaterThan(0);
    expect(reopenedPattern(settled, row, settled)).toEqual(row);
    expect(reopenedPattern({ ...settled, rowMargin: 14, rowCount: 5 }, row, settled)).toEqual({ ...row, rowMargin: 14, rowCount: 5 });
    expect(settledPattern(DEFAULT_SPOT_PATTERN, resolveSpotPattern(face, DEFAULT_SPOT_PATTERN, m3))).toEqual(DEFAULT_SPOT_PATTERN);
  });

  it("leave the single spot as it was", () => {
    const face = faceAt(box(40, 20, 30), { x: 4, y: 20, z: -3 }, up);
    const plan = planSpots(face, "bottomLeft", DEFAULT_SPOT_PATTERN, m3);
    expect(plan.spots).toHaveLength(1);
    expect(checkSpots(plan, m3, DEFAULT_SPOT_PATTERN)[0].result).toEqual(measureThreadInsert(face, m3));
    expect(layOutSpots(face, "bottomLeft", pattern({ arrangement: "corners" }), m3).places).toHaveLength(4);
  });

  it("are laid out and checked quickly on a large body", () => {
    const sphere = trianglesOf(new THREE.SphereGeometry(200, 240, 200), 0).map((value, index) => (index % 3 === 1 ? value - 400 : value));
    const top = box(400, 20, 400);
    const body = new Float64Array(sphere.length + top.length);
    body.set(top);
    body.set(sphere, top.length);
    const face = faceAt(body, { x: 0, y: 20, z: 0 }, up);
    const started = performance.now();
    const { checked } = spotsOf(face, { arrangement: "edge", edgeCount: 100, side: "opposite" });
    expect(checked).toHaveLength(200);
    expect(performance.now() - started).toBeLessThan(4000);
  });
});
