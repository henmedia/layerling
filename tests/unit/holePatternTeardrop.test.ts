import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  HOLE_PATTERN_MIN_WALL,
  holeFootprintPolygon,
  holeFootprintSize,
  holePatternHasAngle,
  holePatternWall,
  holeTiltRadians,
  normalizeHolePattern,
  type Point2,
} from "@/lib/holePattern";
import { holePatternShapes, isRoundWallFace, readHolePatternFace, readPerforableFace } from "@/lib/holePatternShapes";
import { meshForShape } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The teardrop as a hole form of the hole pattern: the teardrop shape lying along the hole's axis with its point up, on
 * every standing face, on sloped ones, and on a round wall that stands upright.
 */

const settings = normalizeHolePattern({ form: "teardrop", size: 6, spacing: 10, arrangement: "grid", margin: 2, depth: 5 });
const tipHeight = 3 + 3 * Math.SQRT2;

function trianglesOf(geometry: THREE.BufferGeometry) {
  return Array.from((geometry.index ? geometry.toNonIndexed() : geometry).getAttribute("position").array as Float32Array);
}

function boxTriangles(w: number, h: number, d: number) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  geometry.translate(0, h / 2, 0);
  return trianglesOf(geometry);
}

/** The hole's distinct corners in the world. */
function corners(shape: WorkplaneShape) {
  const mesh = meshForShape(shape);
  const seen = new Map<string, THREE.Vector3>();
  for (const vertex of mesh.vertices) {
    const point = new THREE.Vector3(vertex[0], vertex[1], vertex[2]);
    seen.set(point.toArray().map((value) => value.toFixed(3)).join(), point);
  }
  return [...seen.values()];
}

/** Along `up`: the hole's whole reach, and how far the middle of its corners lies below the middle of that reach. */
function pointing(points: THREE.Vector3[], up: THREE.Vector3) {
  const along = points.map((point) => point.dot(up));
  const low = Math.min(...along);
  const high = Math.max(...along);
  const mean = along.reduce((sum, value) => sum + value, 0) / along.length;
  const top = points.filter((_, index) => along[index] > high - 1e-3);
  const side = top[0].clone().addScaledVector(up, -top[0].dot(up));
  const topSpread = Math.max(...points.map((point, index) => (along[index] > high - 1e-3 ? point.clone().addScaledVector(up, -along[index]) : side).distanceTo(side)));
  return { reach: high - low, below: (low + high) / 2 - mean, topPoints: top.length, topSpread };
}

function insideConvex(polygon: readonly Point2[], point: Point2, slack: number) {
  return polygon.every((a, index) => {
    const b = polygon[(index + 1) % polygon.length];
    const length = Math.hypot(b.u - a.u, b.v - a.v);
    // Counter-clockwise: inside lies to the left of every edge.
    return length < 1e-9 || ((b.u - a.u) * (point.v - a.v) - (b.v - a.v) * (point.u - a.u)) / length > -slack;
  });
}

describe("hole pattern: the teardrop form", () => {
  it("is kept as a form, takes its room from the diameter and its point, and neither turns nor slopes", () => {
    expect(settings.form).toBe("teardrop");
    expect(holeFootprintSize(settings).width).toBe(6);
    expect(holeFootprintSize(settings).height).toBeCloseTo(tipHeight, 6);
    expect(holePatternHasAngle("teardrop")).toBe(false);
    expect(holeTiltRadians({ ...settings, holeTilt: 20 })).toBe(0);
    // Rows may not come closer than the point's height and the least wall.
    const tight = normalizeHolePattern({ ...settings, spacing: 1 });
    expect(tight.spacing).toBeGreaterThanOrEqual(tipHeight + HOLE_PATTERN_MIN_WALL - 1e-6);
    expect(holePatternWall(tight)).toBeGreaterThanOrEqual(HOLE_PATTERN_MIN_WALL - 1e-3);
  });

  const faces: [string, THREE.Vector3, { x: number; y: number; z: number }][] = [
    ["front", new THREE.Vector3(0, 0, 1), { x: 0, y: 20, z: 10 }],
    ["back", new THREE.Vector3(0, 0, -1), { x: 0, y: 20, z: -10 }],
    ["right", new THREE.Vector3(1, 0, 0), { x: 30, y: 20, z: 0 }],
    ["left", new THREE.Vector3(-1, 0, 0), { x: -30, y: 20, z: 0 }],
  ];

  it.each(faces)("points up on the %s face, goes into the body and stays inside the room it was fitted with", (_name, normal, point) => {
    const read = readPerforableFace(boxTriangles(60, 40, 20), point, normal);
    if (!read.ok) throw new Error(read.reason);
    const plan = holePatternShapes(read.face, settings, "Hole");
    expect(plan.holes.length).toBeGreaterThan(3);
    const footprint = holeFootprintPolygon(settings);
    const { workplane } = read.face;
    const origin = new THREE.Vector3().copy(workplane.origin as THREE.Vector3);
    const u = new THREE.Vector3().copy(workplane.xAxis as THREE.Vector3);
    const v = new THREE.Vector3().copy(workplane.zAxis as THREE.Vector3);
    for (const hole of plan.holes) {
      expect(hole.kind).toBe("teardrop");
      expect(hole.hole).toBe(true);
      const points = corners(hole);
      const up = pointing(points, new THREE.Vector3(0, 1, 0));
      expect(up.reach).toBeCloseTo(tipHeight, 2);
      // The round part holds most corners, so their middle lies low; the top is the two ends of the point's edge.
      expect(up.below).toBeGreaterThan(0.3);
      expect(up.topPoints).toBe(2);
      // Along the face's normal: 5 deep, and a little out of the face.
      const out = points.map((corner) => corner.clone().sub(origin).dot(normal));
      expect(Math.min(...out)).toBeCloseTo(-5, 2);
      expect(Math.max(...out)).toBeCloseTo(0.2, 2);
      const local = points.map((corner) => ({ u: corner.clone().sub(origin).dot(u), v: corner.clone().sub(origin).dot(v) }));
      const middle = {
        u: (Math.min(...local.map((p) => p.u)) + Math.max(...local.map((p) => p.u))) / 2,
        v: (Math.min(...local.map((p) => p.v)) + Math.max(...local.map((p) => p.v))) / 2,
      };
      for (const p of local) expect(insideConvex(footprint, { u: p.u - middle.u, v: p.v - middle.v }, 0.04)).toBe(true);
    }
  });

  it("points up a sloped face", () => {
    const geometry = new THREE.BoxGeometry(60, 40, 20);
    geometry.rotateX(-Math.PI / 6);
    geometry.translate(0, 30, 0);
    const normal = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 6);
    const centre = new THREE.Vector3(0, 30, 0).addScaledVector(normal, 10);
    const read = readPerforableFace(trianglesOf(geometry), centre, normal);
    if (!read.ok) throw new Error(read.reason);
    const upOnFace = new THREE.Vector3(0, 1, 0).projectOnPlane(normal).normalize();
    const plan = holePatternShapes(read.face, settings, "Hole");
    expect(plan.holes.length).toBeGreaterThan(3);
    for (const hole of plan.holes) {
      const result = pointing(corners(hole), upOnFace);
      expect(result.below).toBeGreaterThan(0.2);
    }
  });

  function cylinder(lying: boolean) {
    const geometry = new THREE.CylinderGeometry(25, 25, 50, 96, 1, false);
    if (lying) geometry.rotateZ(Math.PI / 2);
    geometry.translate(0, 25, 0);
    return trianglesOf(geometry);
  }

  it("points up round a wall that stands upright", () => {
    const read = readHolePatternFace(cylinder(false), { x: 0, y: 25, z: 25 }, { x: 0, y: 0, z: 1 });
    if (!read.ok || !isRoundWallFace(read.face)) throw new Error("no round wall");
    const plan = holePatternShapes(read.face, { ...settings, depth: 4 }, "Hole");
    expect(plan.holes.length).toBeGreaterThan(8);
    for (const hole of plan.holes) {
      const result = pointing(corners(hole), new THREE.Vector3(0, 1, 0));
      expect(result.reach).toBeCloseTo(tipHeight, 2);
      expect(result.below).toBeGreaterThan(0.3);
      expect(result.topPoints).toBe(2);
    }
    // The same wall with its axis told the other way round: up is still up.
    const { round } = read.face;
    const turned = { ...read.face, workplane: read.face.workplane, round: { ...round, axis: { x: -round.axis.x, y: -round.axis.y, z: -round.axis.z }, around: { x: -round.around.x, y: -round.around.y, z: -round.around.z }, outline: { ...round.outline, triangles: round.outline.triangles.map((triangle) => triangle.map((p) => ({ u: -p.u, v: -p.v }))), edges: round.outline.edges.map(([a, b]) => [{ u: -a.u, v: -a.v }, { u: -b.u, v: -b.v }]), start: -round.outline.start } } };
    const other = holePatternShapes(turned as typeof read.face, { ...settings, depth: 4 }, "Hole");
    expect(other.holes.length).toBeGreaterThan(8);
    for (const hole of other.holes) expect(pointing(corners(hole), new THREE.Vector3(0, 1, 0)).below).toBeGreaterThan(0.3);
  });

  it("makes none on a round wall lying down, and says so", () => {
    const read = readHolePatternFace(cylinder(true), { x: 0, y: 25, z: 25 }, { x: 0, y: 0, z: 1 });
    if (!read.ok || !isRoundWallFace(read.face)) throw new Error("no round wall");
    const plan = holePatternShapes(read.face, settings, "Hole");
    expect(plan.holes).toHaveLength(0);
    expect(plan.wall?.noTeardrop).toBe(true);
    expect(holePatternShapes(read.face, { ...settings, form: "round" }, "Hole").holes.length).toBeGreaterThan(0);
  });
});
