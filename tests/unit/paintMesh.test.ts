import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { DEFAULT_PAINT_TOOL, PAINT_MAX_PATH_POINTS, pressureDiameter, normalizePaintStroke, normalizePaintStrokes, normalizePaintTool, paintColors, canPaintShape, thinnedOutline, type PaintStroke } from "@/lib/paint";
import {
  clearPaintedMeshCache,
  closeSeams,
  meshIsClosed,
  paintBaseMesh,
  paintBodyMatrix,
  paintBrushStroke,
  paintedBodyMesh,
  paintedWorldMesh,
  paintLassoStroke,
  paintMeshWithStrokes,
  paintStrokeAt,
  PAINT_VIEW_SIDES,
  paintSideLasso,
  paintSurfaceNormalAt,
  rebasePaintStrokes,
  type PaintedMesh,
} from "@/lib/paintMesh";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Paint (paint.ts, paintMesh.ts): strokes laid onto a body's mesh. A fill spreads over the faces up to a sharp edge;
 * a circle and a lasso are cut into the mesh, so their edges are edges of the mesh, and the mesh stays closed. The
 * strokes live in the body's own frame and stretch with it.
 */

let kernel: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});

beforeEach(() => clearPaintedMeshCache());

const RED = "#e03131";
const GREEN = "#2f9e44";

const asset = (kind: string) => toolbarShapeAssets.find((entry) => entry.kind === kind)!;

function body(kind: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const made = makeShapeFromAsset({ ...asset(kind), name: kind }, { x: 0, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20 });
  return { ...made, id: `paint-${kind}`, width: 20, depth: 20, height: 20, size: 20, color: "#4dabf7", ...patch } as WorkplaneShape;
}

function areaOf(painted: PaintedMesh, which: (color: string | null, face: number) => boolean) {
  let area = 0;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  painted.faces.forEach(([i, j, k], face) => {
    if (!which(painted.colors[face], face)) return;
    a.fromArray(painted.vertices[i]);
    b.fromArray(painted.vertices[j]);
    c.fromArray(painted.vertices[k]);
    area += new THREE.Triangle(a, b, c).getArea();
  });
  return area;
}

function normalOf(painted: PaintedMesh, face: number) {
  const [i, j, k] = painted.faces[face];
  return new THREE.Triangle(new THREE.Vector3(...painted.vertices[i]), new THREE.Vector3(...painted.vertices[j]), new THREE.Vector3(...painted.vertices[k])).getNormal(new THREE.Vector3());
}

const stroke = (patch: Partial<PaintStroke>) => normalizePaintStroke({ mode: "fill", color: RED, size: [20, 20, 20], point: [0, 20, 0], normal: [0, 1, 0], ...patch })!;

describe("paint strokes as they are kept", () => {
  it("keeps the panel's settings inside what the tool offers", () => {
    expect(normalizePaintTool({})).toEqual(DEFAULT_PAINT_TOOL);
    expect(normalizePaintTool({ mode: "lasso", angle: 400, diameter: -3, color: "#ABC", erase: true, pressure: false, smooth: 140, ball: true, band: -1, bandFrom: -2000, gapArea: 9999, smoothStrength: 9999, smoothAngle: 1, mirrorX: true, mirrorY: "yes" as never }))
      .toEqual({ mode: "lasso", angle: 90, diameter: 0.2, color: "#aabbcc", erase: true, pressure: false, smooth: 100, ball: true, band: 0.2, bandFrom: -1000, gapArea: 500, smoothStrength: 50, smoothAngle: 5, mirrorX: true, mirrorY: false, mirrorZ: false });
    expect(normalizePaintTool({ mode: "spray" as never, color: "red" }).mode).toBe("fill");
    expect(normalizePaintTool({ mode: "brush" }).mode).toBe("brush");
    expect(normalizePaintTool({ mode: "magnet" }).mode).toBe("magnet");
    expect(normalizePaintTool({ bandFrom: 99999 }).bandFrom).toBe(10000);
    expect(normalizePaintTool({ bandFrom: Number.NaN }).bandFrom).toBe(0);
  });

  it("refuses what cannot be a stroke and rounds what can", () => {
    expect(normalizePaintStroke(null)).toBeNull();
    expect(normalizePaintStroke({ mode: "spray", size: [1, 1, 1], point: [0, 0, 0], normal: [0, 1, 0] })).toBeNull();
    expect(normalizePaintStroke({ mode: "fill", size: [0, 1, 1], point: [0, 0, 0], normal: [0, 1, 0] })).toBeNull();
    expect(normalizePaintStroke({ mode: "fill", size: [1, 1, 1], point: [0, 0, 0], normal: [0, 0, 0] })).toBeNull();
    expect(normalizePaintStroke({ mode: "circle", color: "blue", size: [1, 1, 1], point: [0, 0, 0], normal: [0, 1, 0] })).toBeNull();
    expect(normalizePaintStroke({ mode: "lasso", size: [1, 1, 1], origin: [0, 0, 0], right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, 1], outline: [[0, 0], [1, 0]] })).toBeNull();
    const fill = normalizePaintStroke({ mode: "fill", size: [10, 10, 10], point: [1.234567, 10, 0], normal: [0, 2, 0], angle: 200 })!;
    expect(fill).toEqual({ mode: "fill", size: [10, 10, 10], point: [1.2346, 10, 0], normal: [0, 1, 0], angle: 90 });
    expect(fill.color).toBeUndefined();
    const circle = normalizePaintStroke({ mode: "circle", color: "#00FF00", size: [10, 10, 10], point: [0, 10, 0], normal: [0, 1, 0] })!;
    expect(circle.color).toBe("#00ff00");
    expect(circle.diameter).toBe(10);
  });

  it("keeps the last strokes when there are too many, and thins a long lasso", () => {
    const strokes = Array.from({ length: 520 }, (_, index) => ({ mode: "fill", size: [1, 1, 1], point: [index, 0, 0], normal: [0, 1, 0] }));
    const kept = normalizePaintStrokes([...strokes, { mode: "nothing" }]);
    expect(kept).toHaveLength(500);
    expect(kept[0].point![0]).toBe(20);
    expect(thinnedOutline(Array.from({ length: 1000 }, (_, index) => [index, 0] as [number, number]))).toHaveLength(400);
  });

  it("paints single solid bodies only and names the colours used", () => {
    expect(canPaintShape(body("box"))).toBe(true);
    expect(canPaintShape(body("box", { hole: true }))).toBe(false);
    expect(canPaintShape(body("box", { groupedShapes: [body("box")] }))).toBe(false);
    // A group cut into one body is one body to paint, unless it shows its parts' colours; a bundle's parts are painted on their own.
    const cut = { kind: "mesh", importedMesh: { positions: [], baseWidth: 1, baseHeight: 1, baseDepth: 1, triangleCount: 0, sourceFormat: "json" } } as Partial<WorkplaneShape>;
    expect(canPaintShape(body("box", { ...cut, groupedShapes: [body("box")] }))).toBe(true);
    expect(canPaintShape(body("box", { ...cut, groupedShapes: [body("box")], multicolor: true }))).toBe(false);
    expect(canPaintShape(body("box", { ...cut, groupedShapes: [body("box")], groupOperation: "bundle" }))).toBe(false);
    expect(paintColors({ paint: [stroke({ color: GREEN }), stroke({}), stroke({ color: undefined }), stroke({ color: GREEN })] })).toEqual([GREEN, RED]);
  });
});

describe("laying strokes onto a mesh", () => {
  it("fills a box's top face up to its edges, and the whole box at 90°", () => {
    const box = body("box");
    const mesh = paintBaseMesh(box);
    const top = paintMeshWithStrokes(kernel, mesh, [stroke({ point: [3, 20, 2], normal: [0, 1, 0], angle: 30 })], [20, 20, 20]);
    expect(areaOf(top, (color) => color === RED)).toBeCloseTo(400, 6);
    top.faces.forEach((_, face) => expect(top.colors[face] === RED).toBe(normalOf(top, face).y > 0.99));
    const all = paintMeshWithStrokes(kernel, mesh, [stroke({ point: [3, 20, 2], normal: [0, 1, 0], angle: 90 })], [20, 20, 20]);
    expect(all.colors.every((color) => color === RED)).toBe(true);
  });

  it("fills a cylinder's round wall in one go and stops at its rims", () => {
    const cylinder = body("cylinder", { sides: 64 });
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(cylinder), [stroke({ point: [10, 10, 0], normal: [1, 0, 0] })], [20, 20, 20]);
    const wall = areaOf(painted, (color) => color === RED);
    // A 64-sided prism of radius 10 and height 20: 64 sides of 2 * 10 * sin(pi / 64) by 20.
    expect(wall).toBeCloseTo(64 * 2 * 10 * Math.sin(Math.PI / 64) * 20, 3);
    painted.faces.forEach((_, face) => {
      if (painted.colors[face] === RED) expect(Math.abs(normalOf(painted, face).y)).toBeLessThan(1e-6);
    });
  });

  it("cuts a circle into a box face of two triangles, closed, with nothing on the back", () => {
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [stroke({ mode: "circle", point: [2, 20, -1], normal: [0, 1, 0], diameter: 8 })], [20, 20, 20]);
    expect(painted.cut).toBe(true);
    expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    // A polygon of many sides round a circle of radius 4, all on the top face.
    const area = areaOf(painted, (color) => color === RED);
    expect(area).toBeGreaterThan(Math.PI * 16 * 0.99);
    expect(area).toBeLessThan(Math.PI * 16 * 1.0001);
    painted.faces.forEach(([i, j, k], face) => {
      if (painted.colors[face] !== RED) return;
      expect(normalOf(painted, face).y).toBeGreaterThan(0.99);
      [i, j, k].forEach((corner) => expect(Math.hypot(painted.vertices[corner][0] - 2, painted.vertices[corner][2] + 1)).toBeLessThan(4 + 1e-4));
    });
    // The surface is the box's surface still: the same area all round.
    expect(areaOf(painted, () => true)).toBeCloseTo(6 * 400, 2);
  });

  it("stops a circle at the box's edge instead of running down the side face", () => {
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [stroke({ mode: "circle", point: [9, 20, 0], normal: [0, 1, 0], diameter: 8 })], [20, 20, 20]);
    expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    painted.faces.forEach((_, face) => {
      if (painted.colors[face] === RED) expect(normalOf(painted, face).y).toBeGreaterThan(0.99);
    });
    // Half of the circle less what lies over the edge: the segment from x = 5 to x = 10 of a circle round x = 9.
    const segment = 16 * Math.acos(-0.25) + 4 * 0.25 * Math.sqrt(1 - 0.0625) * 4;
    expect(areaOf(painted, (color) => color === RED)).toBeCloseTo(segment, 0);
  });

  it("lays a circle onto a cylinder's wall on the side clicked only", () => {
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(body("cylinder", { sides: 96 })), [stroke({ mode: "circle", point: [10, 10, 0], normal: [1, 0, 0], diameter: 6 })], [20, 20, 20]);
    expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    let count = 0;
    painted.faces.forEach((_, face) => {
      if (painted.colors[face] !== RED) return;
      count += 1;
      expect(normalOf(painted, face).x).toBeGreaterThan(0.8);
    });
    expect(count).toBeGreaterThan(10);
  });

  it("erases a smaller circle out of a larger one: a ring", () => {
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [
      stroke({ mode: "circle", point: [0, 20, 0], normal: [0, 1, 0], diameter: 16 }),
      stroke({ mode: "circle", color: undefined, point: [0, 20, 0], normal: [0, 1, 0], diameter: 8 }),
    ], [20, 20, 20]);
    expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    expect(areaOf(painted, (color) => color === RED)).toBeCloseTo(Math.PI * (64 - 16), 0);
  });

  it("paints what a flat view saw inside a lasso, not the back", () => {
    // Looking straight down on the box, a square 6 mm across round its middle.
    const lasso = normalizePaintStroke({
      mode: "lasso", color: GREEN, size: [20, 20, 20], origin: [0, 100, 0], right: [1, 0, 0], up: [0, 0, -1], forward: [0, -1, 0], perspective: false,
      outline: [[-3, -3], [3, -3], [3, 3], [-3, 3]],
    })!;
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [lasso], [20, 20, 20]);
    expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    expect(areaOf(painted, (color) => color === GREEN)).toBeCloseTo(36, 3);
    painted.faces.forEach((_, face) => {
      if (painted.colors[face] === GREEN) expect(normalOf(painted, face).y).toBeGreaterThan(0.99);
    });
  });

  it("leaves out what the body hides from the eye, though it faces it: the inside of a tube behind its front wall", () => {
    const tube = body("tube");
    const mesh = paintBaseMesh(tube);
    const radius = (face: number, painted: PaintedMesh) => {
      const [i, j, k] = painted.faces[face];
      const x = (painted.vertices[i][0] + painted.vertices[j][0] + painted.vertices[k][0]) / 3;
      const z = (painted.vertices[i][2] + painted.vertices[j][2] + painted.vertices[k][2]) / 3;
      return Math.hypot(x, z);
    };
    // Seen flat from the front, a lasso round the whole tube.
    const lasso = normalizePaintStroke({
      mode: "lasso", color: GREEN, size: [20, 20, 20], origin: [0, 10, 100], right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1], perspective: false,
      outline: [[-15, -15], [15, -15], [15, 15], [-15, 15]],
    })!;
    const painted = paintMeshWithStrokes(kernel, mesh, [lasso], [20, 20, 20]);
    let outside = 0;
    painted.faces.forEach((_, face) => {
      if (painted.colors[face] !== GREEN) return;
      // Only the front of the outer wall: the inner wall behind it faces the eye too, but the front wall hides it.
      expect(radius(face, painted)).toBeGreaterThan(9.5);
      expect(normalOf(painted, face).z).toBeGreaterThan(0);
      outside += 1;
    });
    expect(outside).toBeGreaterThan(20);
  });

  it("paints what an eye in perspective saw inside a lasso, the side face it saw too", () => {
    // The eye up and to the right of the box: inside a wide lasso it sees the top and the +x side, not the others.
    const eye = new THREE.Vector3(60, 60, 0);
    const forward = new THREE.Vector3(0, 10, 0).sub(eye).normalize();
    const right = new THREE.Vector3(0, 0, -1);
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();
    const lasso = normalizePaintStroke({
      mode: "lasso", color: GREEN, size: [20, 20, 20], origin: eye.toArray(), right: right.toArray(), up: up.toArray(), forward: forward.toArray(), perspective: true,
      outline: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]],
    })!;
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [lasso], [20, 20, 20]);
    expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    expect(areaOf(painted, (color, face) => color === GREEN && normalOf(painted, face).y > 0.99)).toBeCloseTo(400, 3);
    expect(areaOf(painted, (color, face) => color === GREEN && normalOf(painted, face).x > 0.99)).toBeCloseTo(400, 3);
    expect(areaOf(painted, (color) => color === GREEN)).toBeCloseTo(800, 3);
  });

  it("stretches the strokes with the body", () => {
    const circle = stroke({ mode: "circle", point: [0, 20, 0], normal: [0, 1, 0], diameter: 8 });
    const larger = body("box", { width: 40, depth: 40, height: 40, size: 40 });
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(larger), [circle], [40, 40, 40]);
    expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    // Twice the size: four times the area.
    expect(areaOf(painted, (color) => color === RED)).toBeGreaterThan(Math.PI * 64 * 0.99);
    expect(areaOf(painted, (color) => color === RED)).toBeLessThan(Math.PI * 64 * 1.0001);
    painted.faces.forEach((_, face) => {
      if (painted.colors[face] === RED) expect(normalOf(painted, face).y).toBeGreaterThan(0.99);
    });
  });

  it("skips a stroke that no longer finds the surface, and lays the others", () => {
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [
      stroke({ point: [0, 45, 0], normal: [0, 1, 0] }),
      stroke({ mode: "circle", point: [0, 80, 0], normal: [1, 0, 0], diameter: 2 }),
      stroke({ color: GREEN, point: [0, 0, 0], normal: [0, -1, 0] }),
    ], [20, 20, 20]);
    expect(painted.skipped).toBe(2);
    expect(areaOf(painted, (color) => color === GREEN)).toBeCloseTo(400, 6);
  });

  it("colours whole faces by their middles without the kernel, and leaves the mesh as it was", () => {
    const mesh = paintBaseMesh(body("box"));
    const painted = paintMeshWithStrokes(null, mesh, [stroke({ mode: "circle", point: [0, 20, 0], normal: [0, 1, 0], diameter: 30 })], [20, 20, 20]);
    expect(painted.cut).toBe(false);
    expect(painted.faces).toHaveLength(12);
    expect(areaOf(painted, (color) => color === RED)).toBeCloseTo(400, 6);
  });

  it("colours whole faces of a mesh that is not closed, without cutting it", () => {
    const mesh = paintBaseMesh(body("box"));
    const open: MeshData = { ...mesh, faces: mesh.faces.slice(2) };
    const painted = paintMeshWithStrokes(kernel, open, [stroke({ mode: "circle", point: [0, 20, 0], normal: [0, 1, 0], diameter: 30 })], [20, 20, 20]);
    expect(painted.cut).toBe(false);
    expect(painted.faces).toHaveLength(10);
  });
});

describe("brush lines (Discussion #1778)", () => {
  const line = (patch: Partial<PaintStroke> = {}) => normalizePaintStroke({
    mode: "brush", color: RED, size: [20, 20, 20], diameter: 2,
    path: [[-6, 20, 0], [-2, 20, 0], [2, 20, 0], [6, 20, 0]], normals: Array(4).fill([0, 1, 0]), ...patch,
  })!;

  it("keeps a line's points and normals, thins a long one, and keeps the pen's widths only when given", () => {
    const kept = line();
    expect(kept.path).toHaveLength(4);
    expect(kept.diameters).toBeUndefined();
    expect(normalizePaintStroke({ mode: "brush", color: RED, size: [20, 20, 20], diameter: 2, path: [], normals: [] })).toBeNull();
    const long = Array.from({ length: 1000 }, (_, index) => [index / 100, 20, 0]);
    const thinned = line({ path: long as never, normals: Array(1000).fill([0, 1, 0]), diameters: long.map((_, index) => 1 + index / 1000) })!;
    expect(thinned.path).toHaveLength(PAINT_MAX_PATH_POINTS);
    expect(thinned.path![PAINT_MAX_PATH_POINTS - 1][0]).toBeCloseTo(9.99, 6);
    expect(thinned.diameters).toHaveLength(PAINT_MAX_PATH_POINTS);
    expect(pressureDiameter(10, 1)).toBeCloseTo(10, 9);
    expect(pressureDiameter(10, 0)).toBeCloseTo(2, 9);
  });

  it("cuts a straight line into a box's top face: a stadium as wide as the brush, closed, nothing on the back", () => {
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [line()], [20, 20, 20]);
    expect(painted.cut).toBe(true);
    expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    // 12 mm long, 2 mm wide, round at both ends.
    expect(areaOf(painted, (color) => color === RED)).toBeCloseTo(12 * 2 + Math.PI, 0);
    painted.faces.forEach((_, face) => {
      if (painted.colors[face] === RED) expect(normalOf(painted, face).y).toBeGreaterThan(0.99);
    });
  });

  it("follows a line over the box's edge onto its side, without running down the side", () => {
    const over = line({
      path: [[0, 20, 2], [0, 20, 6], [0, 20, 9.5], [0, 19.5, 10], [0, 16, 10], [0, 12, 10]],
      normals: [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0, 1], [0, 0, 1], [0, 0, 1]],
    });
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [over], [20, 20, 20]);
    expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    const top = areaOf(painted, (color, face) => color === RED && normalOf(painted, face).y > 0.99);
    const side = areaOf(painted, (color, face) => color === RED && normalOf(painted, face).z > 0.99);
    // On top from z = 1 (round end) to the edge, 2 mm wide; on the side from the edge down to y = 11.
    expect(top).toBeGreaterThan(8 * 2 * 0.95);
    expect(side).toBeGreaterThan(8 * 2 * 0.95);
    expect(side).toBeLessThan(9 * 2 + Math.PI);
    painted.faces.forEach(([i, j, k], face) => {
      if (painted.colors[face] !== RED) return;
      [i, j, k].forEach((corner) => expect(Math.abs(painted.vertices[corner][0])).toBeLessThan(1 + 1e-4));
      [i, j, k].forEach((corner) => expect(painted.vertices[corner][1]).toBeGreaterThan(11 - 1e-4));
    });
  });

  it("bends a wide line over the edge without slivers: paint only near the line, on the top and down the side", () => {
    // Along the top towards the front edge, then down the front: 8 mm wide, so its patches reach well over the edge.
    const top = [[-6, 20, 0], [-3, 20, 4], [0, 20, 7], [1, 20, 9.4]];
    const side = [[1.5, 19, 10]];
    const bent = line({
      diameter: 8,
      path: [...top, ...side] as never,
      normals: [...top.map(() => [0, 1, 0]), ...side.map(() => [0, 0, 1])] as never,
    });
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [bent], [20, 20, 20]);
    expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    const points = [...top, ...side].map((entry) => new THREE.Vector3(...entry));
    const distance = (corner: THREE.Vector3) => Math.min(...points.slice(1).map((point, index) => {
      const closest = new THREE.Line3(points[index], point).closestPointToPoint(corner, true, new THREE.Vector3());
      return closest.distanceTo(corner);
    }));
    let far = 0;
    painted.faces.forEach((face, index) => {
      if (painted.colors[index] !== RED) return;
      const middle = face.reduce((sum, corner) => sum.add(new THREE.Vector3(...painted.vertices[corner])), new THREE.Vector3()).divideScalar(3);
      far = Math.max(far, distance(middle));
      // Nothing on the faces the line never touched: the bottom, the back, the left and right.
      const normal = normalOf(painted, index);
      expect(normal.y > 0.99 || normal.z > 0.99).toBe(true);
    });
    expect(far).toBeLessThan(4 * 1.2);
    expect(areaOf(painted, (color, face) => color === RED && normalOf(painted, face).z > 0.99)).toBeGreaterThan(20);
  });

  it("lays a line round a cylinder's wall, on the wall only", () => {
    const points = Array.from({ length: 9 }, (_, index) => (index / 8) * Math.PI);
    const round = line({
      diameter: 3,
      path: points.map((angle) => [Math.cos(angle) * 10, 10, Math.sin(angle) * 10]) as never,
      normals: points.map((angle) => [Math.cos(angle), 0, Math.sin(angle)]) as never,
    });
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(body("cylinder", { sides: 96 })), [round], [20, 20, 20]);
    expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    // Half way round (31.4 mm along the wall), 3 mm wide.
    expect(areaOf(painted, (color) => color === RED)).toBeGreaterThan(Math.PI * 10 * 3 * 0.95);
    expect(areaOf(painted, (color) => color === RED)).toBeLessThan(Math.PI * 10 * 3 + Math.PI * 2.25 * 1.05);
    painted.faces.forEach((_, face) => {
      if (painted.colors[face] === RED) expect(Math.abs(normalOf(painted, face).y)).toBeLessThan(0.01);
    });
  });

  it("is as wide as the pen was pressed: thin where light, wide where hard", () => {
    const pressed = line({ path: [[-6, 20, 0], [6, 20, 0]], normals: [[0, 1, 0], [0, 1, 0]], diameters: [1, 5] });
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [pressed], [20, 20, 20]);
    let thin = 0;
    let wide = 0;
    painted.faces.forEach((face, index) => {
      if (painted.colors[index] !== RED) return;
      face.forEach((corner) => {
        const [x, , z] = painted.vertices[corner];
        if (x < -5) thin = Math.max(thin, Math.abs(z));
        if (x > 5) wide = Math.max(wide, Math.abs(z));
      });
    });
    expect(thin).toBeLessThan(0.8);
    expect(wide).toBeGreaterThan(2.3);
  });

  it("colours whole faces near the line without the kernel", () => {
    const painted = paintMeshWithStrokes(null, paintBaseMesh(body("cylinder", { sides: 96 })), [line({ path: [[10, 10, 0]], normals: [[1, 0, 0]], diameter: 12 })], [20, 20, 20]);
    expect(painted.cut).toBe(false);
    expect(painted.colors.some((color) => color === RED)).toBe(true);
  });

  it("makes a line from points the pointer took over a moved body, leaving out points too close together", () => {
    const box = body("box", { x: 30, rotation: 90 });
    const samples = [0, 0.05, 1, 2, 3].map((along) => ({ point: { x: 30 + along, y: 20, z: 0 }, normal: { x: 0, y: 1, z: 0 }, pressure: 0.5 }));
    const made = paintBrushStroke(box, samples, { ...DEFAULT_PAINT_TOOL, mode: "brush", diameter: 4 })!;
    expect(made.mode).toBe("brush");
    expect(made.path).toHaveLength(4);
    // Turned by 90°, the world's +x is the body's own +z.
    expect(made.path![3][2]).toBeCloseTo(3, 6);
    expect(made.diameters![0]).toBeCloseTo(pressureDiameter(4, 0.5), 6);
    expect(paintBrushStroke(box, samples, { ...DEFAULT_PAINT_TOOL, mode: "brush", diameter: 4, pressure: false })!.diameters).toBeUndefined();
    expect(paintBrushStroke(box, samples.map(({ point, normal }) => ({ point, normal })), { ...DEFAULT_PAINT_TOOL, mode: "brush", diameter: 4 })!.diameters).toBeUndefined();
  });

  it("goes with the body into a new frame", () => {
    const from = body("box");
    const to = body("box", { x: 5 });
    const [moved] = rebasePaintStrokes([line()], from, to);
    expect(moved.path![0][0]).toBeCloseTo(-11, 6);
    expect(moved.normals![0]).toEqual([0, 1, 0]);
  });
});

describe("a ball, a band and filling gaps (Discussion #1778)", () => {
  it("paints with a ball round the box's edge onto both faces, where a circle stops at the edge", () => {
    const at = { point: [0, 20, 9] as [number, number, number], normal: [0, 1, 0] as [number, number, number], diameter: 8 };
    const ball = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [stroke({ mode: "circle", ...at, ball: true })], [20, 20, 20]);
    const flat = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [stroke({ mode: "circle", ...at })], [20, 20, 20]);
    expect(meshIsClosed(ball.faces, ball.vertices.length)).toBe(true);
    const front = (painted: PaintedMesh) => areaOf(painted, (color, face) => color === RED && normalOf(painted, face).z > 0.99);
    expect(front(flat)).toBe(0);
    // The ball's middle lies 1 mm from the front: it cuts it in a circle of radius √15, half of it under the edge.
    expect(front(ball)).toBeGreaterThan(Math.PI * (16 - 1) * 0.5 * 0.97);
    ball.faces.forEach(([i, j, k], face) => {
      if (ball.colors[face] !== RED) return;
      [i, j, k].forEach((corner) => expect(Math.hypot(ball.vertices[corner][0], ball.vertices[corner][1] - 20, ball.vertices[corner][2] - 9)).toBeLessThan(4 + 1e-3));
    });
  });

  it("paints a band level round a cylinder, the rims left alone", () => {
    const band = stroke({ mode: "height", point: [10, 8, 0], normal: [0, 1, 0], band: 4 });
    expect(band.band).toBe(4);
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(body("cylinder", { sides: 64 })), [band], [20, 20, 20]);
    expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    // All the way round: 4 mm of the wall's 62.8 mm round.
    expect(areaOf(painted, (color) => color === RED)).toBeCloseTo(4 * 64 * 2 * 10 * Math.sin(Math.PI / 64), 1);
    painted.faces.forEach((face, index) => {
      if (painted.colors[index] !== RED) return;
      face.forEach((corner) => expect(Math.abs(painted.vertices[corner][1] - 8)).toBeLessThan(2 + 1e-4));
    });
  });

  it("paints a band that ends at a flat face level, not diagonally across the sides", () => {
    // Half a box painted: the band's top lies in the box's top face, or its bottom in the bottom face. The cut once gave
    // up there, and the band fell back to whole triangles by their middles, corner to corner over every side.
    for (const size of [20, 200]) {
      const box = body("box", { width: size, depth: size, height: size, size });
      for (const [middle, side] of [[0.75, "top"], [0.25, "bottom"]] as const) {
        const band = stroke({ mode: "height", size: [size, size, size], point: [0, middle * size, 0], normal: [0, 1, 0], band: size / 2 });
        const painted = paintMeshWithStrokes(kernel, paintBaseMesh(box), [band], [size, size, size]);
        expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
        // Four half sides and the whole end face.
        expect(areaOf(painted, (color) => color === RED) / size ** 2, `${size} ${side}`).toBeCloseTo(3, 3);
        painted.faces.forEach((face, index) => {
          const red = painted.colors[index] === RED;
          face.forEach((corner) => {
            const y = painted.vertices[corner][1];
            if (red) expect(side === "top" ? y : size - y, `${size} ${side}`).toBeGreaterThan(size / 2 - 1e-3);
            else expect(side === "top" ? y : size - y, `${size} ${side}`).toBeLessThan(size / 2 + 1e-3);
          });
        });
      }
    }
  });

  it("makes a band across the print's up from a click on any face, and a ball circle when asked", () => {
    const box = body("box", { rotationX: 90 });
    const made = paintStrokeAt(box, { x: 0, y: 12, z: 10 }, { x: 0, y: 0, z: 1 }, { ...DEFAULT_PAINT_TOOL, mode: "height", band: 3 })!;
    expect(made.mode).toBe("height");
    expect(made.band).toBe(3);
    // Turned 90° about x, the world's up is the body's own -z or +z: along its depth, not its height.
    expect(Math.abs(made.normal![2])).toBeCloseTo(1, 6);
    expect(paintStrokeAt(box, { x: 0, y: 12, z: 10 }, { x: 0, y: 0, z: 1 }, { ...DEFAULT_PAINT_TOOL, mode: "circle", ball: true })!.ball).toBe(true);
  });

  it("paints a brush line as a ball round the edge too", () => {
    const line = normalizePaintStroke({ mode: "brush", color: RED, size: [20, 20, 20], diameter: 4, ball: true, path: [[-5, 20, 9.5], [5, 20, 9.5]], normals: [[0, 1, 0], [0, 1, 0]] })!;
    expect(line.ball).toBe(true);
    const painted = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [line], [20, 20, 20]);
    expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    // 0.5 mm from the front, the 2 mm balls cut it 1.94 mm deep along the 10 mm line.
    expect(areaOf(painted, (color, face) => color === RED && normalOf(painted, face).z > 0.99)).toBeGreaterThan(10 * 1.94 * 0.97);
  });

  it("takes specks away: a small patch takes the colour round it, a large one stays", () => {
    const strokes = [
      stroke({ mode: "circle", point: [-5, 20, 0], normal: [0, 1, 0], diameter: 1 }),
      stroke({ mode: "circle", point: [5, 20, 0], normal: [0, 1, 0], diameter: 6 }),
    ];
    const gaps = normalizePaintStroke({ mode: "gaps", color: RED, size: [20, 20, 20], area: 3 })!;
    expect(gaps.color).toBeUndefined();
    expect(gaps.area).toBe(3);
    const before = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), strokes, [20, 20, 20]);
    const after = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [...strokes, gaps], [20, 20, 20]);
    expect(areaOf(before, (color) => color === RED)).toBeCloseTo(Math.PI * (0.25 + 9), 0);
    // The 0.8 mm² speck went, the 28 mm² circle stayed.
    expect(areaOf(after, (color) => color === RED)).toBeCloseTo(Math.PI * 9, 0);
    // A hole in the paint fills too: a speck of the body's own colour inside a painted patch.
    const holed = paintMeshWithStrokes(kernel, paintBaseMesh(body("box")), [
      stroke({ mode: "circle", point: [0, 20, 0], normal: [0, 1, 0], diameter: 10 }),
      stroke({ mode: "circle", color: undefined, point: [0, 20, 0], normal: [0, 1, 0], diameter: 1 }),
      gaps,
    ], [20, 20, 20]);
    expect(areaOf(holed, (color) => color === RED)).toBeCloseTo(Math.PI * 25, 0);
  });
});

describe("strokes added one at a time", () => {
  it("lays only the new stroke onto the mesh the earlier ones left, with the same result as all of them at once", () => {
    const strokes = [
      stroke({ mode: "circle", point: [-4, 20, 0], normal: [0, 1, 0], diameter: 6 }),
      stroke({ mode: "circle", color: GREEN, point: [3, 20, 2], normal: [0, 1, 0], diameter: 5 }),
      normalizePaintStroke({ mode: "brush", color: RED, size: [20, 20, 20], diameter: 2, path: [[-8, 20, -6], [8, 20, -6]], normals: [[0, 1, 0], [0, 1, 0]] })!,
      stroke({ mode: "circle", color: undefined, point: [-4, 20, 0], normal: [0, 1, 0], diameter: 2 }),
    ];
    const base = body("box");
    let step: PaintedMesh | null = null;
    for (let count = 1; count <= strokes.length; count += 1) step = paintedBodyMesh({ ...base, paint: strokes.slice(0, count) });
    const once = paintMeshWithStrokes(kernel, paintBaseMesh(base), strokes, [20, 20, 20]);
    expect(meshIsClosed(step!.faces, step!.vertices.length)).toBe(true);
    expect(step!.cut).toBe(true);
    for (const color of [RED, GREEN, null]) expect(areaOf(step!, (entry) => entry === color)).toBeCloseTo(areaOf(once, (entry) => entry === color), 3);
    // Undo: the strokes before are found again as they were.
    expect(paintedBodyMesh({ ...base, paint: strokes.slice(0, 2) })!.colors.filter(Boolean).length).toBeGreaterThan(0);
  });
});

describe("closing the seams of a cut", () => {
  it("splits the face along an edge that the other side has a corner on", () => {
    // A square of two triangles below, and above it a single triangle whose bottom edge the square's top corner splits.
    const positions = [0, 0, 0, 2, 0, 0, 1, 1, 0, 0, 1, 0, 2, 1, 0, 1, 2, 0];
    // Below: (0,0)-(2,0)-(1,1) and the two halves (0,0)-(1,1)-(0,1), (2,0)-(2,1)-(1,1); above: (0,1)-(2,1)-(1,2) misses the corner (1,1).
    const faces = [0, 1, 2, 0, 2, 3, 1, 4, 2, 3, 2, 5, 2, 4, 5];
    const closed = closeSeams(positions, faces);
    expect(closed.faces.length).toBe(faces.length);
    const tJunction = [0, 1, 2, 0, 2, 3, 1, 4, 2, 3, 4, 5];
    const fixed = closeSeams(positions, tJunction);
    // The top triangle is split at (1,1) into two.
    expect(fixed.faces.length / 3).toBe(5);
    expect(fixed.source).toEqual([0, 1, 2, 3, 3]);
  });

  it("welds corners that differ by a rounding only", () => {
    const tetrahedron = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
    const faces = [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3];
    // The same corners again with a hair added, for the faces of the second half.
    const positions = [...tetrahedron, ...tetrahedron.map((value) => value + 3e-5)];
    const split = [0, 2, 1, 0, 1, 3, 4 + 0, 4 + 3, 4 + 2, 4 + 1, 4 + 2, 4 + 3];
    expect(meshIsClosed(split)).toBe(false);
    const closed = closeSeams(positions, split);
    expect(closed.closed).toBe(true);
    expect(closed.positions.length / 3).toBe(4);
  });

  it("stays closed under many circles and lassos laid across a cylinder and a box with a hole", () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const cylinder = paintBaseMesh(body("cylinder", { sides: 48 }));
    const strokes: PaintStroke[] = [];
    for (let index = 0; index < 12; index += 1) {
      const angle = random() * Math.PI * 2;
      const normal: [number, number, number] = [Math.cos(angle), 0, Math.sin(angle)];
      strokes.push(stroke({ mode: "circle", color: index % 3 ? RED : undefined, point: [normal[0] * 10, 2 + random() * 16, normal[2] * 10], normal, diameter: 1 + random() * 8 }));
    }
    strokes.push(normalizePaintStroke({
      mode: "lasso", color: GREEN, size: [20, 20, 20], origin: [0, 10, 80], right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1], perspective: false,
      outline: Array.from({ length: 9 }, () => [random() * 24 - 12, random() * 24 - 12] as [number, number]),
    })!);
    const painted = paintMeshWithStrokes(kernel, cylinder, strokes, [20, 20, 20]);
    expect(painted.cut).toBe(true);
    expect(meshIsClosed(painted.faces, painted.vertices.length)).toBe(true);
    expect(painted.colors.some((color) => color === RED)).toBe(true);
    expect(painted.colors.some((color) => color === GREEN)).toBe(true);
  });
});

describe("a painted body in the editor's frame and in the world", () => {
  it("makes a stroke from a click in the world on a moved, turned body, back in the body's own frame", () => {
    const box = body("box", { x: 30, z: -12, elevation: 5, rotation: 90 });
    // The top of the turned box at its middle, 5 mm towards the world's +x: turned by 90°, that is the body's own +z.
    const made = paintStrokeAt(box, { x: 35, y: 25, z: -12 }, { x: 0, y: 1, z: 0 }, { ...DEFAULT_PAINT_TOOL, mode: "circle", diameter: 6 })!;
    expect(made.mode).toBe("circle");
    expect(made.point![0]).toBeCloseTo(0, 6);
    expect(made.point![1]).toBeCloseTo(20, 6);
    expect(made.point![2]).toBeCloseTo(5, 6);
    expect(made.normal).toEqual([0, 1, 0]);
    expect(made.size).toEqual([20, 20, 20]);
    expect(made.color).toBe(DEFAULT_PAINT_TOOL.color);
    expect(paintStrokeAt(box, { x: 35, y: 25, z: -12 }, { x: 0, y: 1, z: 0 }, { ...DEFAULT_PAINT_TOOL, erase: true })!.color).toBeUndefined();
  });

  it("makes a lasso stroke from a view in the world", () => {
    const box = body("box", { x: 10, rotation: 180 });
    const made = paintLassoStroke(box, { origin: { x: 10, y: 100, z: 0 }, right: { x: 1, y: 0, z: 0 }, up: { x: 0, y: 0, z: -1 }, forward: { x: 0, y: -1, z: 0 }, perspective: false }, [[-1, -1], [1, -1], [0, 1]], DEFAULT_PAINT_TOOL)!;
    expect(made.origin![0]).toBeCloseTo(0, 6);
    expect(made.origin![1]).toBeCloseTo(100, 6);
    expect(made.right![0]).toBeCloseTo(-1, 6);
    expect(made.up![2]).toBeCloseTo(1, 6);
    expect(made.outline).toEqual([[-1, -1], [1, -1], [0, 1]]);
  });

  it("places the painted mesh where the body stands, and gives the unpainted faces the body's colour", () => {
    const box = body("box", { x: 30, z: -12, elevation: 5, rotation: 30, paint: [stroke({ point: [0, 20, 0], normal: [0, 1, 0] })] });
    const world = paintedWorldMesh(box)!;
    const plain = meshForShape(box);
    const bounds = (vertices: number[][]) => new THREE.Box3().setFromPoints(vertices.map((vertex) => new THREE.Vector3(...vertex)));
    expect(bounds(world.mesh.vertices).min.distanceTo(bounds(plain.vertices).min)).toBeLessThan(1e-4);
    expect(bounds(world.mesh.vertices).max.distanceTo(bounds(plain.vertices).max)).toBeLessThan(1e-4);
    expect(world.faceColors.filter((color) => color === RED)).toHaveLength(2);
    expect(world.faceColors.filter((color) => color === "#4dabf7")).toHaveLength(10);
    // The top faces are the painted ones in the world too.
    world.mesh.faces.forEach(([a, b, c], face) => {
      const normal = new THREE.Triangle(new THREE.Vector3(...world.mesh.vertices[a]), new THREE.Vector3(...world.mesh.vertices[b]), new THREE.Vector3(...world.mesh.vertices[c])).getNormal(new THREE.Vector3());
      expect(world.faceColors[face] === RED).toBe(normal.y > 0.99);
    });
  });

  it("keeps the faces turned outwards on a mirrored body", () => {
    const box = body("box", { mirrorX: true, paint: [stroke({ point: [0, 20, 0], normal: [0, 1, 0] })] });
    const world = paintedWorldMesh(box)!;
    const volume = world.mesh.faces.reduce((sum, [a, b, c]) => sum + new THREE.Vector3(...world.mesh.vertices[a]).dot(new THREE.Vector3(...world.mesh.vertices[b]).cross(new THREE.Vector3(...world.mesh.vertices[c]))) / 6, 0);
    expect(volume).toBeCloseTo(8000, 3);
  });

  it("keeps the painted mesh while the body only moves, and has none for a body without paint", () => {
    const box = body("box", { paint: [stroke({ mode: "circle", point: [0, 20, 0], normal: [0, 1, 0], diameter: 6 })] });
    const first = paintedBodyMesh(box);
    expect(paintedBodyMesh({ ...box, x: 40, rotation: 45 })).toBe(first);
    expect(paintedBodyMesh({ ...box, width: 30 })).not.toBe(first);
    expect(paintedBodyMesh(body("box"))).toBeNull();
    expect(paintedWorldMesh(body("box", { paint: [stroke({ color: undefined })] }))).toBeNull();
  });

  it("moves the strokes into the frame of a body built anew, where they lay in the world", () => {
    // A group cut into one body and built again stands on another middle: the strokes stay where they were painted.
    const before = body("box", { x: 10, z: 0, rotation: 90 });
    const after = body("box", { x: 13, z: -2, width: 26, size: 26, rotation: 0 });
    const [moved] = rebasePaintStrokes([stroke({ mode: "circle", point: [5, 10, 10], normal: [0, 0, 1], diameter: 4 })], before, after);
    const world = new THREE.Vector3(5, 10, 10).applyMatrix4(paintBodyMatrix(before));
    const again = new THREE.Vector3(...moved.point!).applyMatrix4(paintBodyMatrix(after));
    expect(again.distanceTo(world)).toBeLessThan(1e-3);
    // Turned by 90° before, the front normal pointed along the world's +x; the new body is not turned.
    expect(moved.normal![0]).toBeCloseTo(1, 5);
    expect(moved.size).toEqual([26, 20, 20]);
    expect(moved.diameter).toBe(4);
  });

  it("takes a lasso drawn in a flat view from a side and a stroke given only a point, as the MCP tool does", () => {
    const box = body("box", { x: 20, z: 5, rotation: 90 });
    // From the right, [z, height]: a square round the middle of the right side, which is the box's own front, turned.
    const { view, outline } = paintSideLasso("right", [[2, 7], [8, 7], [8, 13], [2, 13]]);
    expect(outline).toEqual([[-2, 7], [-8, 7], [-8, 13], [-2, 13]]);
    const lasso = paintLassoStroke(box, view, outline, { ...DEFAULT_PAINT_TOOL, color: GREEN })!;
    const painted = paintedWorldMesh({ ...box, paint: [lasso] })!;
    const green = painted.mesh.faces.filter((_, face) => painted.faceColors[face] === GREEN);
    expect(green.length).toBeGreaterThan(0);
    green.forEach(([a, b, c]) => {
      const normal = new THREE.Triangle(new THREE.Vector3(...painted.mesh.vertices[a]), new THREE.Vector3(...painted.mesh.vertices[b]), new THREE.Vector3(...painted.mesh.vertices[c])).getNormal(new THREE.Vector3());
      expect(normal.x).toBeGreaterThan(0.99);
    });
    expect(paintSurfaceNormalAt(box, { x: 30, y: 10, z: 5 })!.x).toBeCloseTo(1, 6);
    expect(paintSurfaceNormalAt(box, { x: 20, y: 20, z: 5 })!.y).toBeCloseTo(1, 6);
    expect(paintSurfaceNormalAt(box, { x: 20, y: 60, z: 5 })).toBeNull();
    expect(PAINT_VIEW_SIDES).toHaveLength(6);
  });

  it("frames the body as the 3D view does: standing on its elevation, turned about its middle", () => {
    const box = body("box", { x: 5, z: 6, elevation: 7, rotationX: 90 });
    const bottomMiddle = new THREE.Vector3(0, 0, 0).applyMatrix4(paintBodyMatrix(box));
    // Tipped by 90° about x round the middle of its height (17 mm up): the bottom's middle comes to the front.
    expect(bottomMiddle.x).toBeCloseTo(5, 6);
    expect(bottomMiddle.y).toBeCloseTo(17, 6);
    expect(bottomMiddle.z).toBeCloseTo(-4, 6);
  });
});
