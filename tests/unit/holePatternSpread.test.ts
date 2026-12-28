import manifoldModule from "manifold-3d";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { HolePatternPanel } from "@/components/workplane/HolePatternPanel";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import {
  HOLE_PATTERN_MIN_WALL,
  holePatternMinSpacing,
  holePatternWall,
  holeRoomPolygon,
  normalizeHolePattern,
  segmentSegmentDistance,
  type HolePatternSettings,
  type Point2,
} from "@/lib/holePattern";
import { holePatternCustomFootprint, holePatternShapes, isRoundWallFace, normalizeHolePatternOn, readHolePatternFace } from "@/lib/holePatternShapes";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A spread in size and in turn (Discussion #2262): every hole of a random arrangement in a size and a turn of its own.
 * At 0 the holes are the ones the seed always gave. The largest hole that can come out, whichever way it lies, keeps the
 * margin to the edge and the least wall to every other one.
 */

beforeAll(async () => {
  const kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});

function make(kind: string, patch: Partial<WorkplaneShape>): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  const made = makeShapeFromAsset({ ...asset, name: kind }, { x: 0, z: 0, elevation: 0 }, { width: patch.width!, depth: patch.depth!, height: patch.height! });
  return canonicalizeShape({ ...made, size: Math.max(patch.width!, patch.depth!), ...patch });
}

const plate = make("box", { width: 120, depth: 80, height: 5 });

function readFace(shape: WorkplaneShape, point: THREE.Vector3, normal: THREE.Vector3) {
  const mesh = meshForShape(shape);
  const read = readHolePatternFace(new Float64Array(mesh.faces.flatMap((face) => face.flatMap((index) => mesh.vertices[index]))), point, normal);
  if (!read.ok) throw new Error(`no face: ${read.reason}`);
  return read.face;
}
const top = () => readFace(plate, new THREE.Vector3(1, 5, 1), new THREE.Vector3(0, 1, 0));

const random = (patch: Partial<HolePatternSettings> = {}) =>
  normalizeHolePattern({ form: "rectangle", size: 8, height: 4, spacing: 1, margin: 2, arrangement: "random", randomCount: 40, randomSeed: 7, ...patch });

/** Seen from above: the outline of a shape on the face, from its own vertices at that height. */
function outlineAt(shape: WorkplaneShape, height: number): Point2[] {
  const mesh = meshForShape(shape);
  const points: Point2[] = [];
  for (const face of mesh.faces) for (let i = 0; i < face.length; i += 1) {
    const a = mesh.vertices[face[i]], b = mesh.vertices[face[(i + 1) % face.length]];
    if ((a[1] - height) * (b[1] - height) > 0 || a[1] === b[1]) continue;
    const t = (height - a[1]) / (b[1] - a[1]);
    points.push({ u: a[0] + (b[0] - a[0]) * t, v: a[2] + (b[2] - a[2]) * t });
  }
  const middle = { u: points.reduce((sum, p) => sum + p.u, 0) / points.length, v: points.reduce((sum, p) => sum + p.v, 0) / points.length };
  return points.sort((a, b) => Math.atan2(a.v - middle.v, a.u - middle.u) - Math.atan2(b.v - middle.v, b.u - middle.u));
}
const gap = (a: Point2[], b: Point2[]) => Math.min(...a.flatMap((p, i) => b.map((q, j) => segmentSegmentDistance(p, a[(i + 1) % a.length], q, b[(j + 1) % b.length]))));
const place = ({ x, z, width, depth, height, elevation, rotation }: WorkplaneShape) => ({ x, z, width, depth, height, elevation, rotation });

async function tree(): Promise<WorkplaneShape> {
  const trunk = make("cylinder", { width: 3, depth: 3, height: 6 });
  const crown = make("cone", { width: 9, depth: 9, height: 10, topRadius: 0, baseRadius: 4.5, elevation: 5 });
  return canonicalizeShape({ ...(await buildGroupedShapeFromSelection([trunk, crown], 400_000)).group!, name: "Tree" });
}

describe("a random arrangement with a spread in size and turn (Discussion #2262)", () => {
  it("gives the same holes as before at 0, and ignores a spread where the holes are not at random", () => {
    const plain = holePatternShapes(top(), random(), "Hole").holes.map(place);
    expect(plain.length).toBeGreaterThan(30);
    expect(random({ randomSizeSpread: 0, randomTurnSpread: 0 })).toEqual(random());
    expect(holePatternShapes(top(), { ...random(), randomSizeSpread: 0, randomTurnSpread: 0 }, "Hole").holes.map(place)).toEqual(plain);
    const spread = { randomSizeSpread: 40, randomTurnSpread: 90 };
    for (const arrangement of ["grid", "staggered", "perimeter", "corners"] as const) {
      expect(holePatternShapes(top(), random({ ...spread, arrangement }), "Hole").holes.map(place)).toEqual(holePatternShapes(top(), random({ arrangement }), "Hole").holes.map(place));
    }
  });

  it("keeps both within their limits, and while another arrangement or form is chosen", () => {
    expect(random({ randomSizeSpread: 500, randomTurnSpread: 500 })).toMatchObject({ randomSizeSpread: 80, randomTurnSpread: 180 });
    expect(random({ randomSizeSpread: -5, randomTurnSpread: NaN })).toEqual(random());
    expect(normalizeHolePattern({ ...random({ randomSizeSpread: 30, randomTurnSpread: 45 }), arrangement: "grid", form: "round" })).toMatchObject({ randomSizeSpread: 30, randomTurnSpread: 45 });
  });

  it("draws sizes and turns across the whole spread, by the seed, each apart from the other", () => {
    const holes = (patch: Partial<HolePatternSettings>) => holePatternShapes(top(), random({ size: 3, height: 2, randomCount: 150, ...patch }), "Hole").holes;
    const both = holes({ randomSizeSpread: 40, randomTurnSpread: 60 });
    expect(both.length).toBeGreaterThan(100);
    const scales = both.map((hole) => shapeWidth(hole) / 3);
    expect(Math.min(...scales)).toBeGreaterThanOrEqual(0.6);
    expect(Math.min(...scales)).toBeLessThan(0.65);
    expect(Math.max(...scales)).toBeLessThanOrEqual(1.4);
    expect(Math.max(...scales)).toBeGreaterThan(1.35);
    both.forEach((hole, index) => expect(shapeDepth(hole) / 2).toBeCloseTo(scales[index], 9));
    const turns = both.map((hole) => (((hole.rotation ?? 0) + 540) % 360) - 180);
    expect(Math.max(...turns.map(Math.abs))).toBeLessThanOrEqual(60 + 1e-6);
    expect(Math.min(...turns)).toBeLessThan(-50);
    expect(Math.max(...turns)).toBeGreaterThan(50);
    // The depth is the one set, whatever the size.
    for (const hole of both) expect(hole.height).toBeCloseTo(both[0].height, 9);
    expect(holes({ randomSizeSpread: 40, randomTurnSpread: 60 }).map(place)).toEqual(both.map(place));
    expect(holes({ randomSizeSpread: 40 }).slice(0, 50).map((hole) => shapeWidth(hole) / 3)).toEqual(scales.slice(0, 50));
    expect(holes({ randomSizeSpread: 40, randomTurnSpread: 60, randomSeed: 8 }).slice(0, 20).map((hole) => shapeWidth(hole) / 3)).not.toEqual(scales.slice(0, 20));
  });

  it("keeps the margin and the least wall for the largest hole, whichever way it lies", () => {
    const forms: Partial<HolePatternSettings>[] = [
      { form: "round", size: 5 },
      { form: "teardrop", size: 5 },
      { form: "square", size: 5, holeAngle: 20 },
      { form: "hexagon", size: 6 },
      { form: "rectangle", size: 9, height: 2, holeAngle: 30 },
      { form: "rectangle", size: 9, height: 2, randomTurnSpread: 20 },
      { form: "slot", size: 3, height: 9 },
      { form: "slot", size: 3, height: 9, randomTurnSpread: 50, holeTilt: 30 },
    ];
    for (const form of forms) for (const randomSeed of [1, 2]) {
      const settings = random({ randomSizeSpread: 60, randomTurnSpread: 180, margin: 1, randomSeed, ...form });
      expect(settings.spacing).toBe(holePatternMinSpacing(settings));
      expect(holePatternWall(settings)).toBeCloseTo(HOLE_PATTERN_MIN_WALL, 6);
      const { holes } = holePatternShapes(top(), settings, "Hole");
      expect(holes.length).toBeGreaterThan(4);
      // Right through, the largest slanted one too: no end of a hole stops inside the plate.
      for (const hole of holes) expect(meshForShape(hole).vertices.filter((point) => point[1] > 0 && point[1] < 5)).toEqual([]);
      const squash = Math.cos(THREE.MathUtils.degToRad(settings.holeTilt ?? 0));
      // Both where they go in and where they come out.
      for (const height of [4.999, 0.001]) {
        // Every fourth corner of a round hole will do: they lie on the circle.
        const outlines = holes.map((hole) => outlineAt(hole, height)).map((points) => (form.form === "round" ? points.filter((_, index) => index % 4 === 0) : points));
        expect(Math.min(...outlines.flat().map((point) => Math.min(60 - Math.abs(point.u), 40 - Math.abs(point.v))))).toBeGreaterThanOrEqual(1 - 0.01);
        let least = Infinity;
        outlines.forEach((a, index) => outlines.slice(index + 1).forEach((b) => {
          // Only the ones side by side: further apart than half as much again they are clear of each other.
          if (Math.hypot(a[0].u - b[0].u, a[0].v - b[0].v) < settings.spacing * 1.5) least = Math.min(least, gap(a, b));
        }));
        expect(least).toBeGreaterThanOrEqual(HOLE_PATTERN_MIN_WALL * squash - 0.01);
      }
    }
  }, 60_000);

  it("takes no more room than it needs", () => {
    const wide = (patch: Partial<HolePatternSettings>) => Math.max(...holeRoomPolygon(random({ size: 10, height: 2, ...patch })).map((point) => point.v));
    expect(wide({})).toBeCloseTo(1, 9);
    expect(wide({ randomSizeSpread: 50 })).toBeCloseTo(1.5, 9);
    // Turned by 20 degrees a corner reaches 5 sin 20 + 1 cos 20 along v; turned any way half the diagonal.
    expect(wide({ randomTurnSpread: 20 })).toBeCloseTo(5 * Math.sin(Math.PI / 9) + Math.cos(Math.PI / 9), 1);
    expect(wide({ randomTurnSpread: 180 })).toBeCloseTo(Math.hypot(5, 1), 1);
  });

  it("leaves screw holes their size, and round holes and teardrops their turn", () => {
    const spread = { randomSizeSpread: 50, randomTurnSpread: 180, spacing: 14 };
    for (const holeType of ["counterbore", "countersink"] as const) {
      const screws = { form: "round" as const, size: 4, holeType, headSize: 8 };
      expect(holePatternShapes(top(), random({ ...screws, ...spread }), "Hole").holes.map(place)).toEqual(holePatternShapes(top(), random({ ...screws, spacing: 14 }), "Hole").holes.map(place));
    }
    for (const form of ["round", "teardrop"] as const) {
      const turned = holePatternShapes(top(), random({ form, size: 4, randomTurnSpread: 180 }), "Hole").holes.map(place);
      expect(turned).toEqual(holePatternShapes(top(), random({ form, size: 4 }), "Hole").holes.map(place));
    }
  });

  it("turns and fits holes on the outside of a round wall and in a bore, right through", () => {
    const tube = make("tube", { width: 60, depth: 60, height: 40, wallThickness: 4 });
    const outside = readFace(tube, new THREE.Vector3(0.2, 20, 30), new THREE.Vector3(0, 0, 1));
    if (!isRoundWallFace(outside)) throw new Error("not a round wall");
    const inner = outside.round.radius - outside.thickness;
    const bore = readFace(tube, new THREE.Vector3(0.2, 20, inner), new THREE.Vector3(0, 0, -1));
    for (const face of [outside, bore]) {
      const settings = normalizeHolePatternOn(face, random({ size: 3, height: 9, margin: 1, randomSizeSpread: 40, randomTurnSpread: 50, holeAngle: 40, randomCount: 60 }));
      const { holes } = holePatternShapes(face, settings, "Hole");
      expect(holes.length).toBeGreaterThan(5);
      for (const hole of holes) {
        const points = meshForShape(hole).vertices;
        expect(Math.min(...points.map((p) => p[1]))).toBeGreaterThanOrEqual(1 - 1e-3);
        expect(Math.max(...points.map((p) => p[1]))).toBeLessThanOrEqual(39 + 1e-3);
        // Past the wall on both sides, at its corners too.
        const reach = points.map((p) => Math.hypot(p[0], p[2]));
        expect(Math.min(...reach)).toBeLessThan(inner);
        expect(Math.max(...reach)).toBeGreaterThan(30);
      }
    }
  });

  it("scales a shape of your own as a whole, its parts too, and turns it on its foot", async () => {
    const own = await tree();
    const settings = random({ form: "custom", ...holePatternCustomFootprint(own), randomSizeSpread: 40, randomTurnSpread: 180, randomCount: 12 });
    const { holes: copies } = holePatternShapes(top(), settings, "Hole", undefined, own);
    expect(copies.length).toBeGreaterThan(6);
    expect(new Set(copies.map((copy) => Math.round(shapeWidth(copy) * 1e4))).size).toBe(copies.length);
    for (const copy of copies) {
      const scale = shapeWidth(copy) / 9;
      expect(scale).toBeGreaterThanOrEqual(0.6);
      expect(scale).toBeLessThanOrEqual(1.4);
      expect(copy.height / own.height).toBeCloseTo(scale, 6);
      expect(copy.elevation).toBeCloseTo(4.8, 6);
      const [trunk, crown] = copy.groupedShapes!;
      expect(shapeWidth(trunk) / 3).toBeCloseTo(scale, 6);
      expect(crown.baseRadius! / 4.5).toBeCloseTo(scale, 6);
      expect(crown.elevation! / 5).toBeCloseTo(scale, 6);
    }
    // The preview leaves a group's parts as they are, which is much quicker, and draws the same bodies.
    const previews = holePatternShapes(top(), settings, "Hole", "preview", own).holes;
    expect(previews.length).toBe(copies.length);
    previews.forEach((preview, index) => {
      const [drawn, made] = [preview, copies[index]].map((copy) => new THREE.Box3().setFromPoints(meshForShape(copy).vertices.map(([x, y, z]) => new THREE.Vector3(x, y, z))));
      // Equally high; round parts have a few sides more or fewer at their own size, so the outline differs by hundredths.
      expect(drawn.min.y).toBeCloseTo(made.min.y, 5);
      expect(drawn.max.y).toBeCloseTo(made.max.y, 5);
      expect(drawn.min.distanceTo(made.min)).toBeLessThan(0.02);
      expect(drawn.max.distanceTo(made.max)).toBeLessThan(0.02);
    });
    // Parts at their own size: the group stays one body in one colour, as with copies that are all alike.
    const { group } = await buildGroupedShapeFromSelection([plate, ...copies], 400_000);
    expect(group?.multicolor).toBe(false);
    // One with a fixed size stays as it is.
    const peg = canonicalizeShape({ ...make("skadis", { width: 5, depth: 10, height: 12 }), skadisPart: "railPeg" } as WorkplaneShape);
    const pegs = holePatternShapes(top(), random({ form: "custom", ...holePatternCustomFootprint(peg), randomSizeSpread: 40 }), "Hole", undefined, peg).holes;
    for (const copy of pegs) expect(shapeWidth(copy)).toBeCloseTo(shapeWidth(peg), 6);
  });
});

describe("the hole pattern window with a spread", () => {
  const noop = () => {};
  const markup = (patch: Partial<HolePatternSettings>) => renderToStaticMarkup(createElement(HolePatternPanel, {
    targetName: "Box", step: "ready", settings: random(patch), workspace: DEFAULT_WORKPLANE_WORKSPACE, thickness: 5, holeCount: 12, tooMany: false,
    customChoices: [{ id: "own", name: "Own" }], customIsHole: false, busy: false, onChange: noop, onRepick: noop, onApply: noop, onCancel: noop,
  }));
  const offers = (patch: Partial<HolePatternSettings>) => { const html = markup(patch); return [html.includes("Size spread"), html.includes("Turn spread")]; };

  it("offers each only where it does something", () => {
    for (const form of ["square", "rectangle", "hexagon", "slot"] as const) expect(offers({ form })).toEqual([true, true]);
    for (const form of ["round", "teardrop"] as const) expect(offers({ form })).toEqual([true, false]);
    expect(offers({ form: "round", holeType: "countersink" })).toEqual([false, false]);
    expect(offers({ form: "custom", customWidth: 5, customDepth: 5 })).toEqual([true, true]);
    expect(offers({ form: "custom", customWidth: 5, customDepth: 5, customRound: true })).toEqual([true, false]);
    for (const arrangement of ["grid", "staggered", "perimeter", "corners"] as const) expect(offers({ arrangement })).toEqual([false, false]);
  });
});
