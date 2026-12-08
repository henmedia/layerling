import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { arrayCenterRange } from "@/components/workplane/ArrayPanel";
import { buildPartColoredMeshGeometry } from "@/components/workplane/viewportShapeObjects";
import { buildGroupDisplayMesh, buildGroupedShapeFromSelection, exportBodiesWithLooseHoles, exportFaceColors, multicolorExportSolids } from "@/lib/editorBooleans";
import { meshBounds } from "@/lib/exportUnion";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { normalizePaintStroke, type PaintStroke } from "@/lib/paint";
import { clearPaintedMeshCache, paintedBodyMesh, paintedWorldMesh, rebasePaintStrokes, type PaintedMesh } from "@/lib/paintMesh";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 27, findings 10, 12 and 13: the circle centre of a pattern keeps a centre set beyond half a plate
 * when its field is left; painted parts of a Multicolor group keep their paint in the view and in the 3MF; strokes
 * moved into a body built anew keep the widths the body's stretch gave them.
 */

// The export loads the kernel from the page; here it is the one of the tests.
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

beforeEach(() => clearPaintedMeshCache());

const RED = "#ff0000";
const BLUE = "#0000ff";
const GREEN = "#00ff00";

function box(id: string, color: string, x: number, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...patch } as unknown as WorkplaneShape;
}

const stroke = (patch: Record<string, unknown>) => normalizePaintStroke({ mode: "fill", color: GREEN, size: [20, 20, 20], point: [0, 20, 0], normal: [0, 1, 0], ...patch })!;

function areaOf(painted: PaintedMesh, color: string | null) {
  let area = 0;
  painted.faces.forEach(([i, j, k], face) => {
    if (painted.colors[face] !== color) return;
    area += new THREE.Triangle(new THREE.Vector3(...painted.vertices[i]), new THREE.Vector3(...painted.vertices[j]), new THREE.Vector3(...painted.vertices[k])).getArea();
  });
  return area;
}

describe("#10 the circle centre's field keeps a centre beyond half a plate", () => {
  it("reaches 1.5 plates either way, per axis, as the inspector's pivot does", () => {
    expect(arrayCenterRange(0, 220)).toEqual({ min: -330, max: 330 });
    expect(arrayCenterRange(0, 180)).toEqual({ min: -270, max: 270 });
  });

  it("always holds the centre it shows, so leaving the field does not clamp it", () => {
    // A pivot 200 mm off the plate's middle on a 220 mm plate was clamped to 110 by a mere Tab.
    const inside = arrayCenterRange(200, 220);
    expect(200).toBeGreaterThanOrEqual(inside.min);
    expect(200).toBeLessThanOrEqual(inside.max);
    expect(arrayCenterRange(-500, 220)).toEqual({ min: -500, max: 330 });
    expect(arrayCenterRange(Number.NaN, 220)).toEqual({ min: -330, max: 330 });
  });
});

describe("#13 rebased strokes keep the widths the body's stretch gave them", () => {
  const circle = stroke({ mode: "circle", diameter: 4 });
  const band = stroke({ mode: "height", point: [0, 10, 0], band: 4 });
  const brush = stroke({ mode: "brush", path: [[-5, 20, 0], [0, 20, 0], [5, 20, 0]], normals: [[0, 1, 0], [0, 1, 0], [0, 1, 0]], diameter: 2 });
  const lasso = stroke({ mode: "lasso", origin: [0, 10, 50], right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1], perspective: false, outline: [[-3, -3], [3, -3], [3, 3], [-3, 3]] });
  const all = [circle, band, brush, lasso];

  it("leaves strokes as they were where the body was not stretched", () => {
    const from = box("from", RED, 0);
    const moved = rebasePaintStrokes(all, from, { ...from, x: 7 });
    expect(moved.map((entry) => [entry.diameter, entry.band, entry.diameters, entry.outline])).toEqual(all.map((entry) => [entry.diameter, entry.band, entry.diameters, entry.outline]));
  });

  it("takes a stretch the same on every axis into every width", () => {
    const from = box("from", RED, 0, { width: 30, depth: 30, height: 30, size: 30 });
    const [c, h, b, l] = rebasePaintStrokes(all, from, from);
    expect(c.diameter).toBeCloseTo(6, 4);
    expect(h.band).toBeCloseTo(6, 4);
    expect(b.diameter).toBeCloseTo(3, 4);
    expect(b.diameters).toBeUndefined();
    expect(l.outline![1][0]).toBeCloseTo(4.5, 4);
    expect(l.outline![2][1]).toBeCloseTo(4.5, 4);
  });

  it("takes each width along the axis it lies on: a band up, a lasso across and up, a brush across its line", () => {
    // Stretched along x only: across the brush line (z) nothing changes, along it everything does.
    const wide = box("wide", RED, 0, { width: 40, size: 40 });
    const [, h, b, l] = rebasePaintStrokes(all, wide, wide);
    expect(h.band).toBeCloseTo(4, 4);
    expect(b.diameter).toBeCloseTo(2, 4);
    expect(l.outline![1][0]).toBeCloseTo(6, 4);
    expect(l.outline![2][1]).toBeCloseTo(3, 4);
    const tall = box("tall", RED, 0, { height: 30 });
    expect(rebasePaintStrokes([band], tall, tall)[0].band).toBeCloseTo(6, 4);
  });

  it("paints as much of the body built anew as the stretched strokes painted of the old one", () => {
    const stretched = box("tall", RED, 0, { width: 30, height: 30 });
    for (const entry of [band, lasso]) {
      const before = paintedBodyMesh({ ...stretched, paint: [entry] })!;
      const [moved] = rebasePaintStrokes([entry], stretched, stretched);
      clearPaintedMeshCache();
      const after = paintedBodyMesh({ ...stretched, paint: [moved] })!;
      const area = areaOf(before, GREEN);
      expect(area).toBeGreaterThan(1);
      expect(areaOf(after, GREEN)).toBeCloseTo(area, 0);
    }
  });
});

describe("#12 a painted part of a Multicolor group keeps its paint", () => {
  // The whole top of the red box painted green, a blue box flush beside it.
  const painted = () => box("a", RED, 0, { paint: [stroke({})] as PaintStroke[] });

  it("places the painted part's mesh where meshForShape places the part", () => {
    const part = box("a", RED, 7, { rotation: 30, paint: [stroke({})] as PaintStroke[] });
    const world = meshBounds(paintedWorldMesh(part)!.mesh.vertices)!;
    const plain = meshBounds(meshForShape(part).vertices)!;
    (Object.keys(plain) as Array<keyof typeof plain>).forEach((key) => expect(world[key]).toBeCloseTo(plain[key], 4));
  });

  it("gives the 3MF the paint's colour on the painted faces and the parts' own elsewhere", () => {
    const group = { ...box("group", RED, 10, { width: 40, size: 40 }), kind: "mesh", groupedShapes: [painted(), box("b", BLUE, 20)], multicolor: true } as WorkplaneShape;
    const solids = multicolorExportSolids(group)!;
    expect(solids).toBeTruthy();
    const mesh = meshForShape(group);
    const colors = exportFaceColors(mesh, solids, group.color);
    solids.forEach((solid) => solid.probe.geometry.dispose());
    const top = new Set<string>();
    const sideOfA = new Set<string>();
    const ofB = new Set<string>();
    const { minX, maxY } = meshBounds(mesh.vertices)!;
    mesh.faces.forEach((face, index) => {
      const xs = face.map((point) => mesh.vertices[point][0] - minX);
      const ys = face.map((point) => mesh.vertices[point][1]);
      // Only faces wholly on one box: the red one from 0 to 20 mm, the blue one from 20 to 40 (not the faces where they touch).
      if (xs.every((x) => Math.abs(x - 20) < 1e-6)) return;
      if (xs.every((x) => x <= 20 + 1e-6)) (ys.every((y) => Math.abs(y - maxY) < 1e-6) ? top : sideOfA).add(colors[index]);
      else if (xs.every((x) => x >= 20 - 1e-6)) ofB.add(colors[index]);
    });
    expect([...top]).toEqual([GREEN]);
    // The red box's other faces (the bottom, its sides) keep its own colour.
    expect([...sideOfA]).toEqual([RED]);
    expect([...ofB]).toEqual([BLUE]);
  });

  it("draws the paint on the group's mesh in the view, the parts' own colours elsewhere", async () => {
    const built = await buildGroupedShapeFromSelection([box("a", RED, 0), box("b", BLUE, 20)], 100_000);
    const group = built.group!;
    const parts = group.groupedShapes!.map((part) => (part.id === "a" || part.color === RED ? { ...part, paint: [stroke({ mode: "circle", diameter: 8 })] as PaintStroke[] } : part));
    const mesh = buildGroupDisplayMesh({ ...group, groupedShapes: parts })!;
    const geometry = buildPartColoredMeshGeometry(mesh, parts)!;
    const position = geometry.getAttribute("position");
    const color = geometry.getAttribute("color");
    const areas = new Map<string, number>();
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let offset = 0; offset < position.count; offset += 3) {
      a.fromBufferAttribute(position, offset);
      b.fromBufferAttribute(position, offset + 1);
      c.fromBufferAttribute(position, offset + 2);
      const key = `#${new THREE.Color(color.getX(offset), color.getY(offset), color.getZ(offset)).getHexString()}`;
      areas.set(key, (areas.get(key) ?? 0) + new THREE.Triangle(a, b, c).getArea());
    }
    // A circle 8 mm across on the red box's top: about 50 mm² green, the blue box untouched.
    expect(areas.get(GREEN) ?? 0).toBeGreaterThan(Math.PI * 16 * 0.9);
    expect(areas.get(GREEN) ?? 0).toBeLessThan(Math.PI * 16 * 1.1);
    expect(areas.get(BLUE) ?? 0).toBeGreaterThan(20 * 20 * 4);
    geometry.dispose();
  });
});

describe("#12 a paint spot smaller than a face of the group's mesh reaches the 3MF", () => {
  const circle = () => [stroke({ mode: "circle", diameter: 8 })] as PaintStroke[];

  /** The area of the exported mesh in each colour, as the 3MF colours its faces. */
  async function exportedAreas(group: WorkplaneShape) {
    const { meshes } = await exportBodiesWithLooseHoles([group], { painted: true });
    const mesh: MeshData = meshes[0];
    const solids = multicolorExportSolids(group)!;
    const colors = exportFaceColors(mesh, solids, group.color);
    solids.forEach((solid) => solid.probe.geometry.dispose());
    const areas = new Map<string, number>();
    mesh.faces.forEach(([i, j, k], face) => {
      const area = new THREE.Triangle(new THREE.Vector3(...mesh.vertices[i]), new THREE.Vector3(...mesh.vertices[j]), new THREE.Vector3(...mesh.vertices[k])).getArea();
      areas.set(colors[face], (areas.get(colors[face]) ?? 0) + area);
    });
    return { areas, mesh };
  }

  it("cuts an 8 mm circle on a box top of two triangles into the group's mesh, in its colour", async () => {
    const group = { ...box("group", RED, 10, { width: 40, size: 40 }), kind: "mesh", groupedShapes: [box("a", RED, 0, { paint: circle() }), box("b", BLUE, 20)], multicolor: true } as WorkplaneShape;
    expect(meshForShape(group).faces.length).toBeLessThan(40);
    const { areas } = await exportedAreas(group);
    expect(areas.get(GREEN) ?? 0).toBeGreaterThan(Math.PI * 16 * 0.95);
    expect(areas.get(GREEN) ?? 0).toBeLessThan(Math.PI * 16 * 1.05);
    expect(areas.get(BLUE) ?? 0).toBeGreaterThan(20 * 20 * 4);
  });

  it("does so for a group cut into one mesh, turned and moved, and for a mirrored one", async () => {
    for (const patch of [{ rotation: 35, x: 60, z: -15 }, { mirrorX: true }]) {
      const built = await buildGroupedShapeFromSelection([box("a", RED, 0), box("b", BLUE, 20)], 100_000);
      const group = { ...built.group!, multicolor: true, ...patch } as WorkplaneShape;
      group.groupedShapes = group.groupedShapes!.map((part) => (part.color === RED ? { ...part, paint: circle() } : part));
      const { areas } = await exportedAreas(group);
      expect(areas.get(GREEN) ?? 0).toBeGreaterThan(Math.PI * 16 * 0.95);
      expect(areas.get(GREEN) ?? 0).toBeLessThan(Math.PI * 16 * 1.05);
    }
  });

  it("keeps a painted part's colours in a twisted group, where its faces are sliced into bands", async () => {
    const group = { ...box("group", RED, 10, { width: 40, size: 40 }), kind: "mesh", groupedShapes: [box("a", RED, 0, { paint: [stroke({})] as PaintStroke[] }), box("b", BLUE, 20)], multicolor: true, extrudeTwist: 30 } as WorkplaneShape;
    const solids = multicolorExportSolids(group)!;
    const painted = solids.find((solid) => solid.faceColors)!;
    expect(painted).toBeTruthy();
    expect(painted.faceColors).toContain(GREEN);
    expect(painted.faceColors).toContain(RED);
    solids.forEach((solid) => solid.probe.geometry.dispose());
    const { areas } = await exportedAreas(group);
    // The whole top of the red box, 20 x 20 mm, twisted but as large.
    expect(areas.get(GREEN) ?? 0).toBeGreaterThan(400 * 0.95);
  });
});
