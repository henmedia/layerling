import manifoldModule from "manifold-3d";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { HolePatternPanel } from "@/components/workplane/HolePatternPanel";
import { cadModifierPrimitiveForAnalyticShape } from "@/lib/cadBakeMetadata";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { buildGroupedShapeFromSelection, restoreGroupedChildrenForEdges } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import {
  HOLE_PATTERN_MAX_HOLES,
  HOLE_PATTERN_MAX_SEED,
  HOLE_PATTERN_MIN_WALL,
  holeFootprintPolygon,
  holePatternCenters,
  holePatternCutsAtEdge,
  holePatternMinSpacing,
  holePatternWall,
  normalizeHolePattern,
  rectangleOutline,
  roundWallCenters,
  segmentSegmentDistance,
  type HolePatternSettings,
  type Point2,
} from "@/lib/holePattern";
import { holePatternShapes, isRoundWallFace, readHolePatternFace, type HolePatternFace } from "@/lib/holePatternShapes";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A random arrangement (Discussion #2262): a number of holes scattered by a seed, none closer to another than the
 * spacing. The spacing is raised so they never run into each other whichever way they lie, the margin holds as ever,
 * and where the face has no room for all of them fewer are made and the window says so.
 */

beforeAll(async () => {
  const kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});

const random = (patch: Partial<HolePatternSettings> = {}) =>
  normalizeHolePattern({ form: "round", size: 4, spacing: 8, margin: 3, arrangement: "random", randomCount: 30, randomSeed: 7, ...patch });
const plate = rectangleOutline(0, 0, 120, 80);

/** The least distance between two middles, the short way round where `around` is the way round a closed wall. */
function leastDistance(centers: readonly Point2[], around = Infinity) {
  let least = Infinity;
  centers.forEach((a, index) => centers.slice(index + 1).forEach((b) => {
    const apart = Math.abs(a.u - b.u);
    least = Math.min(least, Math.hypot(Math.min(apart, around - apart), a.v - b.v));
  }));
  return least;
}

/** The least clear distance between the outlines of two holes that do not lie inside each other. */
function leastGap(polygon: readonly Point2[], centers: readonly Point2[]) {
  const placed = centers.map((c) => polygon.map((p) => ({ u: p.u + c.u, v: p.v + c.v })));
  let least = Infinity;
  placed.forEach((a, index) => placed.slice(index + 1).forEach((b) => {
    a.forEach((p, i) => b.forEach((q, j) => {
      least = Math.min(least, segmentSegmentDistance(p, a[(i + 1) % a.length], q, b[(j + 1) % b.length]));
    }));
  }));
  return least;
}

const circle = (cu: number, cv: number, radius: number, steps = 64) =>
  Array.from({ length: steps }, (_, index) => ({ u: cu + Math.cos((index / steps) * Math.PI * 2) * radius, v: cv + Math.sin((index / steps) * Math.PI * 2) * radius }));

function body(kind: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  const made = makeShapeFromAsset({ ...asset, name: kind }, { x: 0, z: 0, elevation: 0 }, { width: 60, depth: 60, height: 40 });
  return { ...made, id: `test-${kind}`, width: 60, depth: 60, height: 40, size: 60, sides: 96, ...patch } as WorkplaneShape;
}

function readFace(shape: WorkplaneShape, point: THREE.Vector3, normal: THREE.Vector3): HolePatternFace {
  const mesh = meshForShape(shape);
  const positions = new Float64Array(mesh.faces.flatMap((face) => face.flatMap((index) => mesh.vertices[index])));
  const read = readHolePatternFace(positions, point, normal);
  if (!read.ok) throw new Error(`no face: ${read.reason}`);
  return read.face;
}

function readWall(shape: WorkplaneShape, degrees: number, radius: number) {
  const out = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(degrees));
  const face = readFace(shape, out.clone().multiplyScalar(radius).setY(20), out);
  if (!isRoundWallFace(face)) throw new Error("not read as a round wall");
  return face;
}

describe("a random arrangement of holes (Discussion #2262)", () => {
  it("gives the same holes for the same seed, others for another, and keeps them when more are asked for", () => {
    const first = holePatternCenters(plate, random()).centers;
    expect(first).toHaveLength(30);
    expect(holePatternCenters(plate, random()).centers).toEqual(first);
    const other = holePatternCenters(plate, random({ randomSeed: 8 })).centers;
    expect(other).toHaveLength(30);
    expect(other.filter((a) => first.some((b) => Math.hypot(a.u - b.u, a.v - b.v) < 1e-6))).toHaveLength(0);
    expect(holePatternCenters(plate, random({ randomCount: 40 })).centers.slice(0, 30)).toEqual(first);
    // A seed noted down or given to an AI must find its holes there in a later version too.
    expect(first[0].u).toBeCloseTo(6.28752, 4);
    expect(first[0].v).toBeCloseTo(9.337078, 4);
  });

  it("keeps the count and the seed with the other settings, within their limits", () => {
    const kept = normalizeHolePattern({ ...random({ randomCount: 33, randomSeed: 12 }), arrangement: "grid" });
    expect(kept).toMatchObject({ arrangement: "grid", randomCount: 33, randomSeed: 12 });
    expect(normalizeHolePattern(JSON.parse(JSON.stringify(random())))).toEqual(random());
    expect(random({ randomCount: 5000, randomSeed: 1e9 })).toMatchObject({ randomCount: HOLE_PATTERN_MAX_HOLES, randomSeed: HOLE_PATTERN_MAX_SEED });
    expect(random({ randomCount: 0.2, randomSeed: -3 })).toMatchObject({ randomCount: 1, randomSeed: 1 });
    expect(random({ randomCount: NaN, randomSeed: undefined })).toMatchObject({ randomCount: 20, randomSeed: 1 });
  });

  it("keeps every two holes at least the spacing apart, for every seed", () => {
    for (let randomSeed = 1; randomSeed <= 20; randomSeed += 1) {
      const { centers } = holePatternCenters(plate, random({ randomSeed, randomCount: 80, spacing: 9 }));
      expect(centers.length).toBeGreaterThan(50);
      expect(leastDistance(centers)).toBeGreaterThanOrEqual(9);
    }
  });

  it("raises the spacing so no two holes run into each other whichever way they lie", () => {
    const forms: Partial<HolePatternSettings>[] = [
      { form: "round", size: 6 },
      { form: "square", size: 6 },
      { form: "square", size: 6, holeAngle: 20 },
      { form: "hexagon", size: 6 },
      { form: "rectangle", size: 10, height: 4, holeAngle: 30 },
      { form: "slot", size: 3, height: 9 },
      { form: "round", size: 3, holeType: "countersink", headSize: 8 },
      { form: "rectangle", size: 6, height: 4, holeTilt: 45 },
      { form: "custom", customWidth: 9, customDepth: 4 },
    ];
    for (const form of forms) {
      const settings = random({ ...form, spacing: 1, margin: 1, randomCount: 150 });
      expect(settings.spacing).toBe(holePatternMinSpacing(settings));
      expect(holePatternWall(settings)).toBeCloseTo(HOLE_PATTERN_MIN_WALL, 6);
      // Set by the wall and back again.
      expect(holePatternWall({ ...settings, spacing: holePatternMinSpacing(settings, 2) })).toBeCloseTo(2, 6);
      // Also when the settings come as they are, as with an own shape measured after they were set.
      const { centers } = holePatternCenters(rectangleOutline(0, 0, 90, 90), { ...settings, spacing: 1 });
      expect(centers.length).toBeGreaterThan(20);
      expect(leastDistance(centers)).toBeGreaterThanOrEqual(settings.spacing);
      const squash = Math.cos(((settings.holeTilt ?? 0) * Math.PI) / 180);
      const section = (points: readonly Point2[]) => points.map((point) => ({ u: point.u, v: point.v * squash }));
      expect(leastGap(section(holeFootprintPolygon(settings)), section(centers))).toBeGreaterThanOrEqual(HOLE_PATTERN_MIN_WALL - 1e-9);
    }
    // A square's corners reach further than its sides: a grid may be closer.
    expect(random({ form: "square", size: 6, spacing: 1 }).spacing).toBeCloseTo(Math.hypot(6, 6) + HOLE_PATTERN_MIN_WALL, 6);
  });

  it("keeps the margin to the edge and to openings, and leaves holes whole at margin 0", () => {
    const opening = circle(60, 40, 15);
    const outline = { loops: [...plate.loops, opening] };
    for (const margin of [0, 3]) {
      const settings = random({ margin, spacing: 5, randomCount: 200 });
      const { centers, edgeCut } = holePatternCenters(outline, settings);
      expect(edgeCut).toBeUndefined();
      expect(holePatternCutsAtEdge(settings)).toBe(false);
      expect(centers.length).toBeGreaterThan(100);
      const room = 2 + margin;
      for (const c of centers) {
        expect(Math.min(c.u, 120 - c.u, c.v, 80 - c.v)).toBeGreaterThanOrEqual(room - 1e-6);
        // The opening has 64 sides and the hole is fitted by 24: both lie a little inside their circles.
        expect(Math.hypot(c.u - 60, c.v - 40)).toBeGreaterThanOrEqual(15 + room - 0.06);
      }
      // They come right up to that margin, so it is the margin that keeps them out.
      expect(Math.min(...centers.map((c) => Math.hypot(c.u - 60, c.v - 40)))).toBeLessThan(15 + room + 2);
      expect(Math.min(...centers.map((c) => Math.min(c.u, 120 - c.u)))).toBeLessThan(room + 1);
    }
  });

  it("makes fewer where there is no room for all, ends quickly, and finds a place that only just fits", () => {
    const asked = random({ randomCount: 400, spacing: 8 });
    const { centers, tooMany } = holePatternCenters(rectangleOutline(0, 0, 40, 40), asked);
    expect(tooMany).toBe(false);
    expect(centers.length).toBeGreaterThan(8);
    expect(centers.length).toBeLessThan(30);
    expect(holePatternCenters(rectangleOutline(0, 0, 9, 40), asked).centers).toEqual([]);
    // 4 mm wide with 3 mm on both sides: the middles lie on one line.
    const strip = holePatternCenters(rectangleOutline(0, 0, 10, 60), asked).centers;
    expect(strip.length).toBeGreaterThan(2);
    for (const c of strip) expect(c.u).toBeCloseTo(5, 6);
    expect(holePatternCenters(rectangleOutline(0, 0, 400, 400), random({ randomCount: 5000 })).centers).toHaveLength(HOLE_PATTERN_MAX_HOLES);
  });

  it("measures the distance round a closed wall across its seam, and lies the same wherever the wall is picked", () => {
    const tube = body("tube", { bevel: 2.5 });
    const face = readWall(tube, 0, 30);
    const { circumference } = face.round.outline;
    let nearSeam = 0;
    for (let randomSeed = 1; randomSeed <= 20; randomSeed += 1) {
      const { centers, columns } = roundWallCenters(face.round.outline, random({ randomSeed, randomCount: 200, spacing: 12 }));
      expect(columns).toBeUndefined();
      expect(centers.length).toBeGreaterThan(20);
      expect(leastDistance(centers, circumference)).toBeGreaterThanOrEqual(12);
      for (const c of centers) expect(Math.abs(c.u)).toBeLessThanOrEqual(circumference / 2 + 1e-9);
      // Measured straight across the flat frame the two sides of the seam are far apart: holes stand close to it on both.
      nearSeam += centers.filter((c) => circumference / 2 - Math.abs(c.u) < 6).length;
    }
    expect(nearSeam).toBeGreaterThan(20);

    const places = (degrees: number) => holePatternShapes(readWall(tube, degrees, 30), random({ spacing: 12 }), "Hole").holes.map((hole) => [hole.x, hole.elevation, hole.z]);
    const picked = places(0);
    expect(picked.length).toBeGreaterThan(20);
    const elsewhere = places(130);
    expect(elsewhere).toHaveLength(picked.length);
    elsewhere.forEach((place, index) => place.forEach((value, axis) => expect(value).toBeCloseTo(picked[index][axis]!, 3)));
  });

  it("gives holes as wide as a tight wall allows the room they take round it", () => {
    const wall = readWall(body("cylinder"), 0, 30).round.outline;
    // 50 mm wide holes meet a wall of radius 30 nearly 10 mm further round than they are wide.
    const { centers } = roundWallCenters({ ...wall, edges: [], triangles: wall.triangles.map((triangle) => triangle.map((p) => ({ u: p.u, v: p.v * 20 }))) }, random({ size: 50, spacing: 1, margin: 0 }));
    expect(centers.length).toBeGreaterThan(5);
    expect(leastDistance(centers, wall.circumference)).toBeGreaterThanOrEqual(2 * wall.radius * Math.asin(25 / wall.radius) + HOLE_PATTERN_MIN_WALL - 1e-6);
  });

  it("makes the same exact holes as a grid, through the same wall and grouped the same way", async () => {
    const cases: [HolePatternFace, WorkplaneShape][] = [];
    const box = body("box");
    cases.push([readFace(box, new THREE.Vector3(0, 40, 0), new THREE.Vector3(0, 1, 0)), box]);
    const tube = body("tube", { bevel: 2.5 });
    cases.push([readWall(tube, 0, 30), tube]);
    for (const [face, source] of cases) {
      for (const patch of [{}, { holeType: "countersink" as const, headSize: 8 }]) {
        const [grid] = holePatternShapes(face, random({ ...patch, arrangement: "grid", spacing: 14 }), "Hole").holes;
        const { holes } = holePatternShapes(face, random({ ...patch, spacing: 14, randomCount: 6 }), "Hole");
        expect(holes).toHaveLength(6);
        for (const hole of holes) {
          expect(hole).toMatchObject({ kind: grid.kind, hole: true, width: grid.width, depth: grid.depth });
          expect(hole.height).toBeCloseTo(grid.height, 1);
        }
        const { group } = await buildGroupedShapeFromSelection([source, ...holes], 400_000);
        const cut = restoreGroupedChildrenForEdges(group!).map(({ shape }) => shape).filter((shape) => shape.hole);
        expect(cut).toHaveLength(6);
        // What the CAD kernel makes each of them from: the same exact kind as a grid's hole, never a mesh.
        const exactKind = (shape: WorkplaneShape) => cadModifierPrimitiveForAnalyticShape(shape)?.kind ?? cadModifierProfileForShape(shape)?.kind;
        expect(exactKind(grid)).toBeTruthy();
        for (const hole of cut) expect(exactKind(hole)).toBe(exactKind(grid));
      }
    }
  }, 60_000);
});

describe("the hole pattern window with a random arrangement", () => {
  const noop = () => {};
  const markup = (settings: HolePatternSettings, holeCount: number, wall?: { diameter: number; closed: boolean }) => renderToStaticMarkup(createElement(HolePatternPanel, {
    targetName: "Box", step: "ready", settings, workspace: DEFAULT_WORKPLANE_WORKSPACE, thickness: 10, holeCount, tooMany: false, wall,
    customChoices: [], customIsHole: false, busy: false, onChange: noop, onRepick: noop, onApply: noop, onCancel: noop,
  }));
  // In this build the line stands under the face's name while the holes fit, and in the status line at the foot when none do.
  const status = (html: string) => html.match(/class="tool-selection-text"><strong>[^<]*<\/strong><small>([^<]*)<\/small>/)?.[1]
    ?? html.match(/<p class="tool-status needed" role="status"[^>]*>(?:<svg[\s\S]*?<\/svg>)?([^<]*)<\/p>/)?.[1];

  it("says how many holes there is room for when fewer are made", () => {
    expect(status(markup(random(), 12))).toContain("12 of 30");
    expect(status(markup(random(), 30))).toBe("30 holes fit on the face.");
    expect(status(markup(random(), 0))).toContain("No hole fits");
    expect(status(markup(random({ arrangement: "grid" }), 12))).toBe("12 holes fit on the face.");
  });

  it("offers the count, the seed and a dice with a name of its own, without rows, on a round wall too", () => {
    const slots = { form: "slot" as const, size: 8, height: 4 };
    for (const wall of [undefined, { diameter: 60, closed: true }]) {
      const html = markup(random(slots), 30, wall);
      expect(html).toContain("Number of holes");
      expect(html).toMatch(/<button type="button" aria-label="New random layout"/);
      expect(html).not.toContain("Rows centre to centre");
      expect(html).not.toContain("Part of a round wall");
      const grid = markup(random({ ...slots, arrangement: "grid" }), 30, wall);
      expect(grid).toContain("Rows centre to centre");
      expect(grid).not.toContain("New random layout");
    }
  });
});
