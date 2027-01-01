import path from "node:path";
import { pathToFileURL } from "node:url";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { holePatternCenters, normalizeHolePattern, rectangleOutline, type HolePatternSettings } from "@/lib/holePattern";
import { holePatternShapes, readPerforableFace } from "@/lib/holePatternShapes";
import { quaternionForShape } from "@/lib/geometryRotation";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A hole pattern on a plate that is turned lies on it as on the same plate standing straight: the rows along its sides
 * and as many holes, each turned with the plate.
 */
beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await getManifoldRuntime();
});

const body = (kind: string, fields: Partial<WorkplaneShape>) =>
  canonicalizeShape({ ...makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.kind === kind)!, { x: 7, z: -4, elevation: 3 }), ...fields, id: "plate" } as WorkplaneShape);
const plate = (turn: Partial<WorkplaneShape> = {}) => body("box", { width: 60, depth: 36, size: 60, height: 5, ...turn });

/** The holes in the plate's own frame: place, and the corners of each as the rest of its turn. */
function holesOn(shape: WorkplaneShape, patch: Partial<HolePatternSettings>) {
  const turn = quaternionForShape(shape);
  const middle = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(turn);
  const { vertices, faces } = meshForShape(shape);
  const read = readPerforableFace(faces.flatMap((face) => face.flatMap((corner) => vertices[corner])), middle.clone().addScaledVector(up, shape.height / 2), up);
  if (!read.ok) throw new Error(read.reason);
  const plan = holePatternShapes(read.face, normalizeHolePattern({ form: "round", size: 4, spacing: 7, margin: 2, ...patch }), "Hole");
  const back = turn.clone().invert();
  return plan.holes.map((hole) => {
    const points = meshForShape(hole).vertices.map((vertex) => new THREE.Vector3(...vertex).sub(middle).applyQuaternion(back));
    const box = new THREE.Box3().setFromPoints(points);
    return [box.min.x, box.max.x, box.min.z, box.max.z].map((value) => Math.round(value * 100) / 100 + 0).join(" ");
  }).sort();
}
/** Equal up to a hundredth, in any order. */
function expectSame(got: string[], want: string[]) {
  expect(got).toHaveLength(want.length);
  const left = want.map((line) => line.split(" ").map(Number));
  for (const line of got) {
    const at = left.findIndex((other) => line.split(" ").map(Number).every((value, index) => Math.abs(value - other[index]) < 0.03));
    expect(at, line).toBeGreaterThanOrEqual(0);
    left.splice(at, 1);
  }
}

const PATTERNS: Record<string, Partial<HolePatternSettings>> = {
  "grid": { arrangement: "grid" },
  "staggered hexagons": { arrangement: "staggered", form: "hexagon" },
  "slots": { arrangement: "grid", form: "slot", size: 10, height: 3, spacing: 13, rowSpacing: 6 },
  "a number of holes": { arrangement: "grid", perRow: 6, rowCount: 3 },
  "cut off by the edge": { arrangement: "staggered", form: "hexagon", margin: 0 },
  "squares in the corners": { arrangement: "corners", form: "square" },
  "squares along the edge": { arrangement: "perimeter", form: "square", perimeterBy: "count", perimeterCount: 12 },
};
const TURNS: [string, Partial<WorkplaneShape>][] = [
  ["30° on the plane", { rotation: 30 }],
  ["-10° on the plane", { rotation: -10 }],
  ["turned and tilted", { rotation: 25, rotationX: 35, rotationZ: -10 }],
];

describe.each(Object.entries(PATTERNS))("hole pattern on a turned plate: %s", (_, patch) => {
  it.each(TURNS)("%s", (_name, turn) => {
    const straight = holesOn(plate(), patch);
    expect(straight.length).toBeGreaterThan(3);
    expectSame(holesOn(plate(turn), patch), straight);
  });
});

describe("hole pattern: what stays as it was", () => {
  it("keeps a teardrop's point up and a slope level on a face that stands or leans", () => {
    const leaning = plate({ rotation: 25, rotationX: 60 });
    for (const patch of [{ form: "teardrop" }, { holeTilt: 20 }] as Partial<HolePatternSettings>[]) {
      const turn = quaternionForShape(leaning);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(turn);
      const middle = new THREE.Vector3(leaning.x, (leaning.elevation ?? 0) + leaning.height / 2, leaning.z);
      const { vertices, faces } = meshForShape(leaning);
      const read = readPerforableFace(faces.flatMap((face) => face.flatMap((corner) => vertices[corner])), middle.addScaledVector(up, leaning.height / 2), up);
      if (!read.ok) throw new Error(read.reason);
      const { holes } = holePatternShapes(read.face, normalizeHolePattern({ form: "round", size: 4, spacing: 7, margin: 2, ...patch }), "Hole");
      // The holes' own x axis is level, as the face's frame has it.
      expect(holes.length).toBeGreaterThan(3);
      for (const hole of holes) expect(Math.abs(new THREE.Vector3(1, 0, 0).applyQuaternion(quaternionForShape(hole)).y)).toBeLessThan(1e-3);
    }
  });

  it("lays the rows along the plane on a face that is no rectangle", () => {
    const rows = new Set(holesOn(body("wedge", { width: 40, depth: 30, size: 40, height: 20 }), { arrangement: "grid", size: 3, spacing: 6 }).map((line) => line.split(" ")[2]));
    expect(rows.size).toBeLessThan(8);
  });
});

describe("square holes along the edge of a plate with slanted sides", () => {
  const ring = (sides: [number, number][], patch: Partial<HolePatternSettings>) => holePatternCenters(
    { loops: [sides.map(([u, v]) => ({ u, v }))] },
    normalizeHolePattern({ form: "square", size: 4, spacing: 7, margin: 2, arrangement: "perimeter", perimeterBy: "count", perimeterCount: 12, ...patch }),
  ).centers;
  const around = (count: number) => Array.from({ length: count }, (_, index): [number, number] => [30 * Math.cos((2 * Math.PI * (index + 0.25)) / count), 30 * Math.sin((2 * Math.PI * (index + 0.25)) / count)]);

  it.each([3, 5, 6, 8])("are all there on a plate with %i sides", (count) => {
    expect(ring(around(count), {})).toHaveLength(12);
    expect(ring(around(count), { form: "rectangle", height: 3, holeAngle: 20 })).toHaveLength(12);
  });

  it("stay where they were on straight sides", () => {
    const { loops: [straight] } = rectangleOutline(-30, -18, 30, 18);
    const centers = ring(straight.map(({ u, v }) => [u, v]), {});
    expect(Math.max(...centers.map(({ u }) => u))).toBeCloseTo(26, 3);
    expect(Math.max(...centers.map(({ v }) => v))).toBeCloseTo(14, 3);
  });
});
