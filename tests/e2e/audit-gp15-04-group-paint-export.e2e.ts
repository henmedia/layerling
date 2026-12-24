import { beforeAll, describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import manifoldModule from "manifold-3d";
import {
  exportBodiesWithLooseHoles,
  groupedShape,
  unionOverlappingExportMeshes,
  visibleExportShapes,
} from "@/lib/editorBooleans";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshExportFile } from "@/lib/meshExportFile";
import { DEFAULT_PAINT_TOOL, type PaintToolSettings } from "@/lib/paint";
import { clearPaintedMeshCache, meshIsClosed, paintedWorldMesh, paintStrokeAt } from "@/lib/paintMesh";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

if (typeof globalThis.DOMParser === "undefined") {
  (globalThis as unknown as { DOMParser: unknown }).DOMParser = new JSDOM("").window.DOMParser;
}

/**
 * Audit gp15-04: a plain Multicolor union group (isPileOfSolids) containing a painted child must keep
 * its child's paint cuts through colorSeparatedExportMeshes (3MF/OBJ) instead of having
 * unionOverlappingExportMeshesRaw rebuild the group from its uncut shapes.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => {
    runtime.setup();
    rememberManifoldRuntime(runtime);
    return runtime;
  });
  await kernel.runtime;
  clearPaintedMeshCache();
});

const BLUE = "#1c7ed6";
const RED = "#e03131";
const GREEN = "#2f9e44";
const YELLOW = "#f2cf10";
const WHITE = "#ffffff";

const asset = (kind: string) => toolbarShapeAssets.find((entry) => entry.kind === kind)!;
const makeBox = (patch: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...makeShapeFromAsset(asset("box"), { x: 0, z: 0 }),
  id: "box-1",
  name: "Box",
  color: BLUE,
  width: 30,
  depth: 30,
  size: 30,
  height: 20,
  ...patch,
} as WorkplaneShape);
const settings = (patch: Partial<PaintToolSettings>): PaintToolSettings => ({ ...DEFAULT_PAINT_TOOL, ...patch });

function meshArea(mesh: MeshData) {
  let sum = 0;
  for (const [a, b, c] of mesh.faces) {
    const p = mesh.vertices[a], q = mesh.vertices[b], r = mesh.vertices[c];
    const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
    const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
    sum += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  return sum;
}

async function export3mfColorAreas(shapes: WorkplaneShape[]) {
  const { visible } = visibleExportShapes(shapes);
  const exp = await meshExportFile(visible, "3mf", "GroupPaintTest");
  expect(exp.failed).toBe(0);
  const imp = importedShapesFrom3mf(
    "test.3mf",
    exp.bytes.buffer.slice(exp.bytes.byteOffset, exp.bytes.byteOffset + exp.bytes.byteLength),
  );
  const areas = new Map<string, number>();
  for (const s of imp.shapes) {
    // A closed body in several colours comes in painted: the faces of each colour on their own.
    const { mesh, faceColors } = paintedWorldMesh(s) ?? { mesh: meshForShape(s), faceColors: null };
    for (const col of new Set(faceColors ?? [s.color])) {
      areas.set(col.toLowerCase(), (areas.get(col.toLowerCase()) ?? 0) + meshArea({ ...mesh, faces: mesh.faces.filter((_, face) => !faceColors || faceColors[face] === col) }));
    }
  }
  return { exp, areas };
}

function makePaintedBox(id = "a", x = 0): WorkplaneShape {
  const box = makeBox({ id, name: "A", x, z: 0, color: BLUE });
  const topBand = paintStrokeAt(box, { x, y: 15, z: 15 }, { x: 0, y: 0, z: 1 }, settings({ mode: "height", color: RED, band: 10 }))!;
  const circle = paintStrokeAt(box, { x, y: 5, z: 15 }, { x: 0, y: 0, z: 1 }, settings({ mode: "circle", color: WHITE, diameter: 8 }))!;
  return { ...box, paint: [topBand, circle] };
}

describe("Audit gp15-04: multicolor union group preserves painted child cuts on 3MF export", () => {
  it("disjoint union multicolor group keeps circle and height-band areas in 3MF", async () => {
    const paintedA = makePaintedBox("a", 0);
    const boxB = makeBox({ id: "b", name: "B", x: 35, z: 0, color: GREEN });
    const group = canonicalizeShape({ ...groupedShape([paintedA, boxB])!, multicolor: true });
    const { exp, areas } = await export3mfColorAreas([group]);
    expect(exp.bodies).toBe(1);
    expect(areas.get(WHITE) ?? 0).toBeGreaterThan(Math.PI * 16 * 0.95);
    expect(areas.get(WHITE) ?? 0).toBeLessThan(Math.PI * 16 * 1.05);
    expect(areas.get(RED) ?? 0).toBeCloseTo(2100, 0);
    expect(areas.get(GREEN) ?? 0).toBeCloseTo(4200, 0);
  });

  it("overlapping union multicolor group cuts paint into the unioned mesh without bleeding into whole triangles", async () => {
    const paintedA = makePaintedBox("a", 0);
    const boxB = makeBox({ id: "b", name: "B", x: 20, z: 0, color: GREEN });
    const group = canonicalizeShape({ ...groupedShape([paintedA, boxB])!, multicolor: true });
    const { areas } = await export3mfColorAreas([group]);
    // Circle of diameter 8 mm has area pi * 16 ~= 50.27 mm^2 (without paint cuts it bled to ~133 mm^2).
    expect(areas.get(WHITE) ?? 0).toBeGreaterThan(Math.PI * 16 * 0.95);
    expect(areas.get(WHITE) ?? 0).toBeLessThan(Math.PI * 16 * 1.05);
  });

  it("nested multicolor group keeps painted child strokes", async () => {
    const paintedA = makePaintedBox("a", 0);
    const boxB = makeBox({ id: "b", name: "B", x: 35, z: 0, color: GREEN });
    const inner = canonicalizeShape({ ...groupedShape([paintedA, boxB])!, multicolor: true });
    const boxC = makeBox({ id: "c", name: "C", x: 70, z: 0, color: YELLOW });
    const outer = canonicalizeShape({ ...groupedShape([inner, boxC])!, multicolor: true });
    const { areas } = await export3mfColorAreas([outer]);
    expect(areas.get(WHITE) ?? 0).toBeGreaterThan(Math.PI * 16 * 0.95);
    expect(areas.get(WHITE) ?? 0).toBeLessThan(Math.PI * 16 * 1.05);
  });

  it("mirrored multicolor union group keeps painted child strokes", async () => {
    const paintedA = makePaintedBox("a", 0);
    const boxB = makeBox({ id: "b", name: "B", x: 35, z: 0, color: GREEN });
    const group = canonicalizeShape({ ...groupedShape([paintedA, boxB])!, multicolor: true, mirrorX: true });
    const { areas } = await export3mfColorAreas([group]);
    expect(areas.get(WHITE) ?? 0).toBeGreaterThan(Math.PI * 16 * 0.95);
    expect(areas.get(WHITE) ?? 0).toBeLessThan(Math.PI * 16 * 1.05);
  });

  it("STL export of the same multicolor union group remains uncut (no paint cuts)", async () => {
    const paintedA = makePaintedBox("a", 0);
    const boxB = makeBox({ id: "b", name: "B", x: 35, z: 0, color: GREEN });
    const group = canonicalizeShape({ ...groupedShape([paintedA, boxB])!, multicolor: true });
    const { solids, meshes, cut } = await exportBodiesWithLooseHoles([group]);
    const joined = await unionOverlappingExportMeshes(solids, meshes, cut);
    expect(joined.meshes[0].faces).toHaveLength(24);
    expect(meshIsClosed(joined.meshes[0].faces, joined.meshes[0].vertices.length)).toBe(true);
  });
});
