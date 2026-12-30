import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { MeshBVH } from "three-mesh-bvh";
import { createShapeObject, rebuildShapes, tapeShapeTopologyKey, turnTagsShown } from "@/components/workplane/viewportShapeObjects";
import { followTapeEdges, tapeEdgesOfShape, withTapeTopologyKeys } from "@/components/workplane/viewportTape";
import { tapeSegmentLengths, type TapeModel, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { PROFILE_BAR_TYPES, profileBarScaledPatch, profileBarStartFields, type ProfileBarType } from "@/lib/profileBar";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { matchTapeEdges } from "@/lib/tapeFollow";
import { normalizeSavedTape } from "@/lib/tapeStore";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #3165: the 17.55 mm across the slot of a 33 mm profile were gone when the bar was made 36 mm wide. The slot
 * does not grow in step with the bar, so its corner lay at other parts of the size. The lengths wanted here come from the
 * measures of the shapes, not from the code that follows the corners.
 */

const start = (kind: string, more: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!, { x: 0, z: 0 }), id: "a", ...more,
});

const bar = (type: ProfileBarType, width: number, height: number, more: Partial<WorkplaneShape> = {}) => start("profileBar", {
  width, height, depth: 60, ...profileBarStartFields(type, width, height), ...more,
});

function lengths(model: TapeModel, shapes: WorkplaneShape[]) {
  const state = {
    scene: new THREE.Scene(), shapeLayer: new THREE.Group(), helperLayer: new THREE.Group(), shapeRecords: new Map(),
    sectionPlane: null, officialShapeLayerActive: false, needsRender: false,
  } as unknown as ThreeState;
  rebuildShapes(state, shapes, []);
  return tapeSegmentLengths(state, model).map((entry) => entry.length);
}

const partsOf = (shape: WorkplaneShape, point: THREE.Vector3): [number, number, number] => [point.x / shape.width!, point.y / shape.height, point.z / shape.depth!];

/** A measurement between two places given in millimetres from the middle of the body. */
function measured(shape: WorkplaneShape, from: THREE.Vector3, to: THREE.Vector3, kind: "vertex" | "edge" | "surface" = "vertex"): TapeModel {
  return {
    points: [from, to].map((place, index) => ({ id: `p${index}`, x: 0, y: 0, z: 0, attachment: { shapeId: shape.id, kind, normalized: partsOf(shape, place) } })),
    segments: [{ id: "s", startId: "p0", endId: "p1" }],
    startPointId: null,
    hover: null,
  };
}

function follow(model: TapeModel, before: WorkplaneShape[], after: WorkplaneShape[]): { model: TapeModel; moved: number } {
  const byId = (shapes: WorkplaneShape[]) => new Map(shapes.map((shape) => [shape.id, shape]));
  const { places, edges } = followTapeEdges(model, byId(before), byId(after));
  return {
    moved: places.size,
    model: {
      ...model,
      points: model.points.map((point) => (places.has(point.id) ? { ...point, attachment: { ...point.attachment!, normalized: places.get(point.id)! } } : point)),
      segments: model.segments.map((segment) => (edges.has(segment.id) ? { ...segment, edge: { ...segment.edge!, normalizedPoints: edges.get(segment.id)! } } : segment)),
    },
  };
}

/** Three places, without the minus of a nought that is a rounding below zero. */
const inThousandths = (value: number) => (Math.round(value * 1000) / 1000 + 0).toFixed(3);

/** The corners of a body on its front, as they are drawn. */
const frontCorners = (shape: WorkplaneShape) => tapeEdgesOfShape(shape)
  .flatMap((path) => [path[0], path[path.length - 1]])
  .filter((point) => Math.abs(point.z - shape.depth! / 2) < 1e-4);

/** The front corner right of the middle nearest to a place, and its mirror image on the left. */
function pair(shape: WorkplaneShape, x: number, y: number) {
  const right = frontCorners(shape).reduce((best, point) => (Math.hypot(point.x - x, point.y - y) < Math.hypot(best.x - x, best.y - y) ? point : best));
  expect(Math.hypot(right.x - x, right.y - y)).toBeLessThan(1e-3);
  return [right.clone().setX(-right.x), right] as const;
}

const scaled = (shape: WorkplaneShape, x: number, y: number): WorkplaneShape => ({
  ...shape, width: shape.width! * x, height: shape.height * y, depth: shape.depth! * x, ...profileBarScaledPatch({ ...shape, width: shape.width! }, x, y),
});

describe("a measurement goes with the corner it was put on when the body changes (Discussion #3165)", () => {
  it("reads the slot of a 33 mm profile again at 36 mm, and as before when it is taken back", () => {
    const before = bar("slotted", 33, 33);
    const lip = before.height / 2 - before.profileBarFlange!;
    const model = measured(before, ...pair(before, 17.55 / 2, lip));
    expect(lengths(model, [before])[0]).toBeCloseTo(17.55, 3);

    const after = scaled(before, 36 / 33, 36 / 33);
    const there = follow(model, [before], [after]);
    expect(there.moved).toBe(2);
    expect(lengths(there.model, [after])[0]).toBeCloseTo(18.6, 3);
    const back = follow(there.model, [after], [before]);
    expect(lengths(back.model, [before])[0]).toBeCloseTo(17.55, 3);
  });

  it("finds them again once picking has sorted the triangles of the drawn body", () => {
    for (const type of PROFILE_BAR_TYPES) {
      const before = bar(type, 32, 32);
      // The drawn body and the edges looked up for the measurement share one geometry; the search tree reorders it in place.
      createShapeObject(before, true).traverse((child) => {
        if (child instanceof THREE.Mesh) new MeshBVH(child.geometry);
      });
      expect(matchTapeEdges(tapeEdgesOfShape(before), tapeEdgesOfShape({ ...before, width: 36 })), type).not.toBeNull();
    }
  });

  it.each([1.02, 1.3, 2, 0.6])("keeps reading the web of an I beam when only the width changes, times %s", (factor) => {
    const before = bar("i", 20, 20, { profileBarRadius: 0 });
    const model = measured(before, ...pair(before, before.profileBarWeb! / 2, 10 - before.profileBarFlange!));
    const after = { ...before, width: 20 * factor };
    const there = follow(model, [before], [after]);
    expect(lengths(there.model, [after])[0]).toBeCloseTo(before.profileBarWeb!, 3);
  });

  it("follows a web that is itself made thicker", () => {
    const before = bar("i", 20, 20, { profileBarRadius: 0 });
    const model = measured(before, ...pair(before, before.profileBarWeb! / 2, 10 - before.profileBarFlange!));
    const after = { ...before, profileBarWeb: 5 };
    expect(lengths(follow(model, [before], [after]).model, [after])[0]).toBeCloseTo(5, 3);
  });

  it.each(PROFILE_BAR_TYPES)("finds every corner of the profile %s again", (type) => {
    const before = bar(type, 30, 30);
    for (const after of [scaled(before, 1.1, 1.1), { ...before, width: 33 }, { ...before, height: 34 }, { ...before, depth: 90 }]) {
      const match = matchTapeEdges(tapeEdgesOfShape(before), tapeEdgesOfShape(after));
      expect(match).not.toBeNull();
      const wanted = new Set(frontCorners(after).map((point) => `${inThousandths(point.x)},${inThousandths(point.y)}`));
      const found = new Set(frontCorners(before).map((point) => match!.point(point, true)!).map((point) => `${inThousandths(point.x)},${inThousandths(point.y)}`));
      expect(found).toEqual(wanted);
    }
  });

  it("keeps its part of the way along a straight edge, and a whole edge measured", () => {
    const before = bar("i", 20, 20, { profileBarRadius: 0 });
    const after = { ...before, width: 40, depth: 90 };
    const y = 10 - before.profileBarFlange!;
    const at = (part: number, depth: number) => new THREE.Vector3(before.profileBarWeb! / 2, y, (part - 0.5) * depth);
    const quarter = follow(measured(before, at(0.25, 60), at(1, 60), "edge"), [before], [after]);
    expect(lengths(quarter.model, [after])[0]).toBeCloseTo(67.5, 3);

    const model = measured(before, at(0, 60), at(1, 60), "edge");
    model.segments[0].edge = { key: "k", shapeId: "a", normalizedPoints: [partsOf(before, at(0, 60)), partsOf(before, at(1, 60))] };
    const whole = follow(model, [before], [after]).model;
    expect(whole.segments[0].edge!.normalizedPoints[0][0] * 40).toBeCloseTo(before.profileBarWeb! / 2, 3);
    expect(lengths(whole, [after])[0]).toBeCloseTo(90, 3);
  });

  it("reads the wall of a tube from rim to rim when the tube grows and the wall stays", () => {
    const before = start("tube");
    const after = { ...before, width: before.width! * 1.5, depth: before.depth! * 1.5 };
    const radii = (shape: WorkplaneShape) => [...new Set(tapeEdgesOfShape(shape).map((path) => new THREE.Box3().setFromPoints(path).max.x.toFixed(3)))].map(Number).sort((a, b) => a - b);
    const [inner, outer] = radii(before);
    const model = measured(before, new THREE.Vector3(inner, before.height / 2, 0), new THREE.Vector3(outer, before.height / 2, 0), "edge");
    const [innerNow, outerNow] = radii(after);
    const there = follow(model, [before], [after]);
    expect(there.moved).toBe(2);
    expect(lengths(there.model, [after])[0]).toBeCloseTo(outerNow - innerNow, 3);
  });

  it("scales with a plain box, and leaves the other body of a measurement where it is", () => {
    const before = start("box", { width: 20, depth: 20, height: 20 });
    const other = start("box", { id: "b", width: 20, depth: 20, height: 20, x: 60 });
    const corner = (x: number) => new THREE.Vector3(x, 10, 10);
    const model = measured(before, corner(-10), corner(10));
    model.points.push({ id: "q", x: 0, y: 0, z: 0, attachment: { shapeId: "b", kind: "vertex", normalized: [-0.5, 0.5, 0.5] } });
    model.segments.push({ id: "t", startId: "p1", endId: "q" });
    const after = { ...before, width: 30 };
    const there = follow(model, [before, other], [after, other]);
    expect(lengths(there.model, [after, other]).map((length) => Math.round(length * 1000) / 1000)).toEqual([30, 35]);
  });

  it("does the same for a body turned and mirrored", () => {
    const placed = { rotation: 30, rotationX: 20, rotationZ: -40, mirrorX: true, x: 12, z: -7, elevation: 5 };
    const before = bar("i", 20, 20, { profileBarRadius: 0, ...placed });
    const model = measured(before, ...pair(before, before.profileBarWeb! / 2, 10 - before.profileBarFlange!));
    const after = { ...before, width: 40 };
    expect(lengths(follow(model, [before], [after]).model, [after])[0]).toBeCloseTo(before.profileBarWeb!, 3);
  });
});

describe("what is left to the check of before", () => {
  it("knows no corner of one profile on another", () => {
    for (const from of PROFILE_BAR_TYPES) for (const to of PROFILE_BAR_TYPES) {
      if (from === to) continue;
      expect(matchTapeEdges(tapeEdgesOfShape(bar(from, 30, 30)), tapeEdgesOfShape(bar(to, 30, 30))), `${from} to ${to}`).toBeNull();
    }
  });

  it("says nothing about a point on a face, a body that only moved, and a group", () => {
    const before = bar("i", 20, 20);
    const place = new THREE.Vector3(3, 10, 0);
    expect(follow(measured(before, place, place, "surface"), [before], [{ ...before, width: 40 }]).moved).toBe(0);
    const corners = pair(before, 10, 10);
    expect(follow(measured(before, ...corners), [before], [{ ...before, x: 40, color: "#00ff00" }]).moved).toBe(0);
    expect(tapeEdgesOfShape({ ...before, groupedShapes: [before] })).toEqual([]);
  });
});

describe("what the review by Antigravity turned up", () => {
  const at = (...place: number[]) => new THREE.Vector3(...place);
  const box = (x: number, z: number, wide = 2) => {
    const [a, b, c, d] = [at(x, 0, z), at(x + wide, 0, z), at(x + wide, 0, z + 2), at(x, 0, z + 2)];
    return [[a, b], [b, c], [d, c], [a, d]];
  };

  it("tells the two arcs of a keyhole apart, whatever order its triangles lie in", () => {
    const before = start("keyhole");
    const after = { ...before, depth: before.depth! * 1.5 };
    createShapeObject(after, true).traverse((child) => { if (child instanceof THREE.Mesh) new MeshBVH(child.geometry); });
    const [was, is] = [tapeEdgesOfShape(before), tapeEdgesOfShape(after)];
    const match = matchTapeEdges(was, is)!;
    was.filter((path) => path.length > 3 && path[0].distanceTo(path[path.length - 1]) > 0.01).forEach((path) => {
      const moved = match.edge(path)!;
      const top = (points: readonly THREE.Vector3[]) => Math.sign(points[Math.floor(points.length / 2)].z - points[0].z);
      expect(moved.length).toBe(path.length);
      expect(top(moved)).toBe(top(path));
    });
  });

  it("tells holes of one form by their order, and gives no answer when that changes", () => {
    const before = [...box(0, 0), ...box(10, 0)];
    const moved = matchTapeEdges(before, [...box(13, 0), ...box(9, 0)])!;
    expect(moved.point(at(0, 0, 0), true)!.x).toBe(9);
    expect(moved.point(at(10, 0, 0), true)!.x).toBe(13);
    expect(matchTapeEdges(before, [...box(0, 0), ...box(0, 10)])).toBeNull();
  });

  it("tells two edges that leave a corner to the same side by their slope, and gives no answer when that changes", () => {
    const fork = (a: THREE.Vector3, b: THREE.Vector3) => [[at(0, 0, 0), a], [at(0, 0, 0), b]];
    expect(matchTapeEdges(fork(at(2, 1, 10), at(3, 5, 1)), fork(at(3, 5, 0.1), at(2, 1, 1)))!.point(at(2, 1, 10), true)!.toArray()).toEqual([2, 1, 1]);
    expect(matchTapeEdges(fork(at(1, 1, 10), at(2, 1, 1)), fork(at(2, 1, 10), at(1, 1, 1)))).toBeNull();
  });

  it("still finds every corner of a star, a heart, a gear and a ladder of touching parts", () => {
    for (const kind of ["star", "heart", "gear", "cagedLadder"]) {
      const before = start(kind);
      expect(matchTapeEdges(tapeEdgesOfShape(before), tapeEdgesOfShape({ ...before, width: before.width! * 1.1 })), kind).not.toBeNull();
    }
  });

  it("knows no lobe of a turning knob on a fluted one", () => {
    const lobed = start("turningKnob", { turningKnobGrip: "lobed" } as Partial<WorkplaneShape>);
    expect(matchTapeEdges(tapeEdgesOfShape(lobed), tapeEdgesOfShape({ ...lobed, turningKnobGrip: "fluted" } as WorkplaneShape))).toBeNull();
  });

  it("follows a body whose tag is shown turned over", () => {
    const before = bar("l", 30, 30, { profileBarRadius: 0 });
    const after = { ...before, width: 40 };
    const straight = tapeEdgesOfShape({ ...before }).map((path) => path.map((point) => point.toArray()));
    turnTagsShown(null, ["a"]);
    try {
      expect(tapeEdgesOfShape(before).map((path) => path.map((point) => point.toArray()))).toEqual(straight);
      expect(matchTapeEdges(tapeEdgesOfShape(before), tapeEdgesOfShape(after))).not.toBeNull();
    } finally {
      turnTagsShown(null, []);
    }
  });

  it("keeps the form of every shape with a saved measurement, and writes it to one saved without", () => {
    for (const asset of toolbarShapeAssets) {
      const shape = makeShapeFromAsset(asset, { x: 0, z: 0 });
      expect(tapeShapeTopologyKey(shape).length, asset.id).toBeLessThanOrEqual(200);
    }
    const before = bar("slotted", 33, 33);
    const key = tapeShapeTopologyKey(before);
    expect(tapeShapeTopologyKey({ ...before, profileBarSlot: (before.profileBarSlot ?? 8) + 1 } as WorkplaneShape)).not.toBe(key);
    const model = withTapeTopologyKeys(measured(before, at(16, 16, 0), at(-16, 16, 0)), () => before);
    expect(model.points[0].attachment!.topologyKey).toBe(key);
    expect(withTapeTopologyKeys(model, () => bar("i", 33, 33))).toBe(model);
    expect(normalizeSavedTape(JSON.parse(JSON.stringify(model)))!.points[0].attachment!.topologyKey).toBe(key);
  });
});

/*
 * Discussion #3234: a box made with Hollow is a mesh, hollowed again at every new size with the wall it had. A measurement
 * inside it was gone afterwards, or, after a small change, stayed with a wrong number.
 */
describe("a measurement inside a hollowed body goes along (Discussion #3234)", () => {
  type Box = [number, number, number];
  const faces = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]];
  /** The triangles of a box between two corners, without the sides named by their place in `faces`. */
  const boxOf = (from: Box, to: Box, without: number[] = []) => faces.flatMap((face, side) => {
    if (without.includes(side)) return [];
    const [a, b, c, d] = face.map((corner) => [corner & 1 ? to[0] : from[0], corner & 2 ? to[1] : from[1], corner & 4 ? to[2] : from[2]]);
    return [...a, ...b, ...c, ...a, ...c, ...d];
  });
  const TOP = 3;

  /** A hollowed box standing on y = 0, open at the top or closed all round. */
  function hollowed(width: number, height: number, depth: number, wall: number, closed = false, more: Partial<WorkplaneShape> = {}, ground = wall): WorkplaneShape {
    const [x, z] = [width / 2, depth / 2];
    const ceiling = closed ? height - wall : height;
    const rim = closed ? [] : [
      [-x, -z, x, -z + wall], [-x, z - wall, x, z], [-x, -z + wall, -x + wall, z - wall], [x - wall, -z + wall, x, z - wall],
    ].flatMap(([x0, z0, x1, z1]) => [x0, height, z0, x1, height, z1, x1, height, z0, x0, height, z0, x0, height, z1, x1, height, z1]);
    const positions = [
      ...boxOf([-x, 0, -z], [x, height, z], closed ? [] : [TOP]),
      ...boxOf([-x + wall, ground, -z + wall], [x - wall, ceiling, z - wall], closed ? [] : [TOP]),
      ...rim,
    ];
    const feature = { kind: "shell" as const, amount: wall, edgeCount: 0, openings: closed ? "none" as const : "top" as const };
    return {
      id: "a", name: "Box", kind: "mesh", x: 0, z: 0, elevation: 0, rotation: 0, color: "#4a90e2", size: Math.max(width, depth), width, height, depth,
      importedMesh: { positions, normals: [], baseWidth: width, baseHeight: height, baseDepth: depth, triangleCount: positions.length / 9 },
      edgeTreatments: [feature], edgeTreatmentHistory: [{ id: "h", createdAt: 1, feature, before: start("box", { width, height, depth }) }],
      ...more,
    } as unknown as WorkplaneShape;
  }

  /** Across the floor inside, from corner to corner at the front. */
  const floor = (body: WorkplaneShape, wall: number) => [-1, 1].map((side) => new THREE.Vector3(
    side * (body.width! / 2 - wall), wall - body.height / 2, body.depth! / 2 - wall,
  )) as [THREE.Vector3, THREE.Vector3];

  it.each([
    ["wider", hollowed(80, 30, 40, 2), 76],
    ["a little wider", hollowed(61, 30, 40, 2), 57],
    ["with a thicker wall", hollowed(60, 30, 40, 3), 54],
    ["another size and wall", hollowed(90, 50, 70, 2.5), 85],
  ])("reads the floor of an open box %s", (_, after, wanted) => {
    const before = hollowed(60, 30, 40, 2);
    const model = measured(before, ...floor(before, 2));
    expect(lengths(model, [before])[0]).toBeCloseTo(56, 3);
    const there = follow(model, [before], [after]);
    expect(there.moved).toBe(2);
    expect(lengths(there.model, [after])[0]).toBeCloseTo(wanted, 3);
    expect(lengths(follow(there.model, [after], [before]).model, [before])[0]).toBeCloseTo(56, 3);
  });

  it("tells the hollow of a closed box from the box, though both have one middle", () => {
    const [before, after] = [hollowed(60, 30, 40, 2, true), hollowed(80, 30, 40, 2, true)];
    const there = follow(measured(before, ...floor(before, 2)), [before], [after]);
    expect(lengths(there.model, [after])[0]).toBeCloseTo(76, 3);
  });

  it.each([[4, 1], [1, 4], [2, 5]])("keeps to the hollow of a closed box whose own floor goes from %s to %s mm (Antigravity, round 1)", (from, to) => {
    const [before, after] = [hollowed(60, 30, 40, 2, true, {}, from), hollowed(60, 30, 40, 2, true, {}, to)];
    const inside = floor(before, 2).map((place) => place.setY(from - 15)) as [THREE.Vector3, THREE.Vector3];
    const there = follow(measured(before, ...inside), [before], [after]);
    expect(there.moved).toBe(2);
    expect(there.model.points[0].attachment!.normalized[1] * 30).toBeCloseTo(to - 15, 3);
    expect(lengths(there.model, [after])[0]).toBeCloseTo(56, 3);
  });

  it("takes a point on the flat of a D along with the flat, not round the circle (Antigravity, round 1)", () => {
    const d = (flat: number) => {
      const turn = 2 * Math.PI - flat;
      const rim = Array.from({ length: 41 }, (_, index) => new THREE.Vector3(20 * Math.cos(flat / 2 + turn * index / 40), 0, 20 * Math.sin(flat / 2 + turn * index / 40)));
      return [[...rim, rim[0].clone()]];
    };
    const [wide, narrow] = [Math.PI / 5, Math.PI / 10];
    const moved = matchTapeEdges(d(wide), d(narrow))!.point(new THREE.Vector3(20 * Math.cos(wide / 2), 0, 0), false)!;
    expect(moved.x).toBeCloseTo(20 * Math.cos(narrow / 2), 3);
  });

  it("knows a body with kept bands at another size as another form, however fine its mesh (Antigravity, round 1)", () => {
    const chamfer = { kind: "chamfer" as const, amount: 4, edgeCount: 1 };
    const banded = hollowed(60, 30, 40, 2, false, { edgeResizeMode: "preserve", edgeTreatments: [chamfer], edgeTreatmentHistory: undefined } as unknown as Partial<WorkplaneShape>);
    expect(tapeShapeTopologyKey({ ...banded, width: 80 })).not.toBe(tapeShapeTopologyKey(banded));
    const plain = hollowed(60, 30, 40, 2);
    expect(tapeShapeTopologyKey({ ...plain, width: 80 })).toBe(tapeShapeTopologyKey(plain));
  });

  it("leaves a body alone that is only stretched until it is hollowed again, and goes along then", () => {
    const before = hollowed(60, 30, 40, 2);
    const stretched = { ...before, width: 80, size: 80 };
    const model = measured(before, ...floor(before, 2));
    expect(follow(model, [before], [stretched]).moved).toBe(0);
    const there = follow(model, [stretched], [hollowed(80, 30, 40, 2)]);
    expect(lengths(there.model, [hollowed(80, 30, 40, 2)])[0]).toBeCloseTo(76, 3);
  });

  it("goes with the bands kept along treated edges", () => {
    // The mesh stays the same here; what lies within the zone of the chamfer keeps its measure when the body is resized.
    const chamfer = { kind: "chamfer" as const, amount: 4, edgeCount: 1 };
    const before = hollowed(60, 30, 40, 2, false, {
      edgeResizeMode: "preserve", edgeTreatments: [chamfer], edgeTreatmentHistory: [{ id: "c", createdAt: 1, feature: chamfer, before: start("box") }],
    } as unknown as Partial<WorkplaneShape>);
    const after = { ...before, width: 80, size: 80 };
    const there = follow(measured(before, ...floor(before, 2)), [before], [after]);
    expect(there.moved).toBe(2);
    expect(lengths(there.model, [after])[0]).toBeCloseTo(76, 3);
  });

  it("gives no answer for a wall of hundreds of pockets of one form, instead of running out of memory", () => {
    const cube = (x: number, size: number) => {
      const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => new THREE.Vector3(x + (n & 1) * size, (n >> 1 & 1) * size, (n >> 2) * size));
      return [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]].map(([a, b]) => [corners[a], corners[b]]);
    };
    const row = (count: number, size: number) => Array.from({ length: count }, (_, index) => cube(index * 5, size)).flat();
    expect(matchTapeEdges(row(20, 2), row(20, 3))).not.toBeNull();
    expect(matchTapeEdges(row(2000, 2), row(2000, 3))).toBeNull();
  });

  it("knows no edges of an imported mesh, which is only stretched", () => {
    expect(tapeEdgesOfShape({ ...hollowed(60, 30, 40, 2), edgeTreatments: undefined, edgeTreatmentHistory: undefined })).toEqual([]);
  });
});
