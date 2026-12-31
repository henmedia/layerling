// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { strToU8, zipSync } from "fflate";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import { splitShapesByColors } from "@/lib/colorSplitShapes";
import { buildGroupedShapeFromSelection, colorSeparatedExportMeshes, exportBodiesWithLooseHoles, visibleExportShapes } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshExportFile } from "@/lib/meshExportFile";
import { DEFAULT_PAINT_TOOL, normalizePaintTool } from "@/lib/paint";
import { clearPaintedMeshCache, meshIsClosed, paintedBodyMesh, paintedExportFaceColors, paintedWorldMesh, paintLassoStroke, paintSideLasso, paintSmoothStroke, paintStrokeAt } from "@/lib/paintMesh";
import { normalizePicturePaint, pictureAreas, picturePaintTargets, preparePicturePaint, withPicturePaint } from "@/lib/picturePaint";
import type { RasterPixels } from "@/lib/rasterTrace";
import { referenceImageShape } from "@/lib/referenceImage";
import { exportMeshesTo3mf } from "@/lib/threemfExport";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Smooth borders (Discussion #3232) with what paint goes on to: a 3MF painted on its triangles in a slicer, smoothed and
 * written for the slicer again; Split by colour; a picture painted onto a plate; an exact body in a STEP file. All with
 * the real kernels.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const made = await OcctKernel.init({ wasm });
        raw = made;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(made));
        return brep;
      })()),
  };
});

let manifold: Awaited<ReturnType<typeof manifoldModule>>;
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => { runtime.setup(); rememberManifoldRuntime(runtime); return runtime; });
  manifold = (await kernel.runtime) as Awaited<ReturnType<typeof manifoldModule>>;
});
beforeEach(() => clearPaintedMeshCache());

const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const CREAM = "#e8dbb7";
const RED = "#ff0000";
const tool = (patch: object = {}) => normalizePaintTool({ ...DEFAULT_PAINT_TOOL, ...patch });

type Mesh = { vertices: [number, number, number][]; faces: [number, number, number][] };

/** The area of a colour and the length of the borders between the colours, on a mesh with a colour for each face. */
function measured(mesh: Mesh, colors: readonly (string | undefined)[], color: string) {
  let area = 0;
  const triangle = new THREE.Triangle();
  const faceAt = new Map<string, number>();
  mesh.faces.forEach(([a, b, c], face) => {
    [[a, b], [b, c], [c, a]].forEach(([from, to]) => faceAt.set(`${from}_${to}`, face));
    if (colors[face] !== color) return;
    triangle.set(new THREE.Vector3(...mesh.vertices[a]), new THREE.Vector3(...mesh.vertices[b]), new THREE.Vector3(...mesh.vertices[c]));
    area += triangle.getArea();
  });
  let border = 0;
  mesh.faces.forEach(([a, b, c], face) => [[a, b], [b, c], [c, a]].forEach(([from, to]) => {
    const across = faceAt.get(`${to}_${from}`);
    if (across === undefined || across < face || colors[across] === colors[face]) return;
    border += Math.hypot(...mesh.vertices[from].map((value, axis) => value - mesh.vertices[to][axis]));
  }));
  return { area, border };
}

/**
 * A ball of 40 mm from a slicer, on filament 1 (cream), every triangle on one side of a slanted plane painted with
 * filament 2 (red): the border follows the triangles in steps, as the slicers' brush leaves it.
 */
function paintedBall() {
  const [rings, segments, radius] = [36, 72, 20];
  const points: [number, number, number][] = [[0, 0, radius]];
  for (let ring = 1; ring < rings; ring += 1) {
    const polar = (ring / rings) * Math.PI;
    for (let segment = 0; segment < segments; segment += 1) {
      const turn = (segment / segments) * Math.PI * 2;
      points.push([radius * Math.sin(polar) * Math.cos(turn), radius * Math.sin(polar) * Math.sin(turn), radius * Math.cos(polar)]);
    }
  }
  points.push([0, 0, -radius]);
  const at = (ring: number, segment: number) => 1 + (ring - 1) * segments + (segment % segments);
  const faces: [number, number, number][] = [];
  for (let segment = 0; segment < segments; segment += 1) faces.push([0, at(1, segment), at(1, segment + 1)]);
  for (let ring = 1; ring < rings - 1; ring += 1) {
    for (let segment = 0; segment < segments; segment += 1) {
      faces.push([at(ring, segment), at(ring + 1, segment), at(ring + 1, segment + 1)], [at(ring, segment), at(ring + 1, segment + 1), at(ring, segment + 1)]);
    }
  }
  for (let segment = 0; segment < segments; segment += 1) faces.push([points.length - 1, at(rings - 1, segment + 1), at(rings - 1, segment)]);
  const slant = new THREE.Vector3(0.5, 0.3, 0.8).normalize();
  const red = faces.map((face) => {
    const middle = face.reduce((sum, corner) => sum.add(new THREE.Vector3(...points[corner])), new THREE.Vector3()).divideScalar(3);
    return middle.dot(slant) > 4;
  });
  const vertices = points.map(([x, y, z]) => `<vertex x="${x + 30}" y="${y + 30}" z="${z + 20}"/>`).join("");
  const triangles = faces.map(([a, b, c], index) => `<triangle v1="${a}" v2="${b}" v3="${c}"${red[index] ? ' paint_color="8"' : ""}/>`).join("");
  const files = zipSync({
    "3D/3dmodel.model": strToU8(`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"><resources><object id="1" type="model"><mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh></object></resources><build><item objectid="1"/></build></model>`),
    "Metadata/model_settings.config": strToU8(`<?xml version="1.0" encoding="UTF-8"?><config><object id="1"><metadata key="name" value="Ball"/><metadata key="extruder" value="1"/></object></config>`),
    "Metadata/project_settings.config": strToU8(JSON.stringify({ filament_colour: ["#E8DBB7", "#FF0000"] })),
  }, { mtime: new Date(2026, 11, 1, 12, 0, 0) });
  return { file: files.buffer.slice(files.byteOffset, files.byteOffset + files.byteLength) as ArrayBuffer, faces: faces.length };
}

async function exportedFor3mf(shape: WorkplaneShape) {
  const { solids, meshes, cut } = await exportBodiesWithLooseHoles([shape], { painted: true });
  const separated = await colorSeparatedExportMeshes(solids, meshes, cut);
  expect(separated.meshes).toHaveLength(1);
  const [mesh] = separated.meshes;
  return { mesh, colors: paintedExportFaceColors(mesh, solids[separated.quellen[0]])! };
}

describe("a 3MF painted on its triangles in a slicer, with its borders smoothed", () => {
  it("goes back to the slicer with the smooth borders, on a closed mesh of a sensible size", async () => {
    const ball = paintedBall();
    const [shape] = importedShapesFrom3mf("ball.3mf", ball.file).shapes;
    expect(shape.paint).toHaveLength(1);
    const rough = await exportedFor3mf(shape);
    const before = measured(rough.mesh, rough.colors, RED);
    // The triangles are 1.75 mm long, the zigzag along them 3.5 mm from tip to tip: smoothed with 4 mm.
    const smooth = paintSmoothStroke(shape, tool({ smoothStrength: 4 }))!;
    const smoothed = { ...shape, paint: [...shape.paint!, smooth] };
    expect(paintedBodyMesh(smoothed)).toMatchObject({ skipped: 0 });
    expect(paintedBodyMesh(smoothed)!.smoothLimited).toBeFalsy();
    // Smooth now, the borders are left alone: of two more strokes one at least finds nothing to do and is left out.
    expect(paintedBodyMesh({ ...shape, paint: [...shape.paint!, smooth, smooth, smooth] })!.skipped).toBeGreaterThanOrEqual(1);
    const out = await exportedFor3mf(smoothed);
    const after = measured(out.mesh, out.colors, RED);
    expect(meshIsClosed(out.mesh.faces, out.mesh.vertices.length)).toBe(true);
    // The steps along the triangles are gone: the border is the ring round the cap, some 123 mm, where it was 180 mm
    // along the triangles. The red cap kept its size.
    expect(before.border).toBeGreaterThan(175);
    expect(after.border).toBeLessThan(126);
    expect(after.border).toBeGreaterThan(121);
    expect(after.area / before.area).toBeGreaterThan(0.98);
    expect(after.area / before.area).toBeLessThan(1.02);
    // The ball itself is as it was: the same surface in all, and not many more triangles than before.
    const all = (mesh: Mesh, colors: string[]) => measured(mesh, colors, RED).area + measured(mesh, colors, CREAM).area;
    expect(all(out.mesh, out.colors)).toBeCloseTo(all(rough.mesh, rough.colors), 4);
    expect(out.mesh.faces.length).toBeLessThan(ball.faces * 1.25);

    // Written for the slicer and opened again, every face has one colour and the border is the smooth one.
    const bytes = exportMeshesTo3mf([{ ...out.mesh, color: CREAM, faceColors: out.colors }]);
    const again = importedShapesFrom3mf("ball.3mf", bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    expect(again.shapes.map((part) => [part.color, part.paint?.map((stroke) => stroke.color)])).toEqual([[CREAM, [RED]]]);
    const world = paintedWorldMesh(again.shapes[0])!;
    const back = measured(world.mesh, world.faceColors, RED);
    expect(back.border).toBeCloseTo(after.border, 2);
    expect(back.area).toBeCloseTo(after.area, 2);
    expect(meshIsClosed(world.mesh.faces, world.mesh.vertices.length)).toBe(true);
  });

  it("is split by colour along the smooth borders", async () => {
    const [shape] = importedShapesFrom3mf("ball.3mf", paintedBall().file).shapes;
    const smoothed = { ...shape, paint: [...shape.paint!, paintSmoothStroke(shape, tool())!] };
    const split = await splitShapesByColors([smoothed]);
    expect(split.parts).toHaveLength(2);
    expect("fine" in split ? split.fine : null).toEqual([]);
    const volumes = split.parts!.map((part) => {
      const mesh = part.importedMesh!;
      expect(mesh.triangleCount).toBeGreaterThan(100);
      return part.color;
    });
    expect(volumes.sort()).toEqual([CREAM, RED].sort());
  });
});

describe("a picture painted onto a plate, with its borders smoothed", () => {
  it("loses the steps of its pixels and keeps the size of its colours", () => {
    // A red disc 12 pixels in radius on white, 1 mm a pixel: its outline runs in steps of a pixel.
    const side = 40;
    const data = new Uint8ClampedArray(side * side * 4);
    for (let y = 0; y < side; y += 1) {
      for (let x = 0; x < side; x += 1) {
        const inside = Math.hypot(x + 0.5 - side / 2, y + 0.5 - side / 2) < 12;
        data.set(inside ? [220, 20, 20, 255] : [255, 255, 255, 255], (y * side + x) * 4);
      }
    }
    const pixels: RasterPixels = { width: side, height: side, data };
    const image = { ...referenceImageShape({ dataUrl: "data:image/png;base64,", mimeType: "image/png", pixelWidth: side, pixelHeight: side }, "Logo", "logo", side), elevation: 30 } as WorkplaneShape;
    const plate = { id: "plate", name: "plate", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: 20, width: 60, depth: 60, height: 4, rotation: 0, hole: false } as WorkplaneShape;
    const prepared = preparePicturePaint(manifold, image as never, pictureAreas(pixels, normalizePicturePaint({}), 1));
    let painted: WorkplaneShape;
    try {
      const { targets } = picturePaintTargets(prepared, [plate]);
      painted = withPicturePaint(manifold, prepared, targets[0])!;
    } finally {
      prepared.release();
    }
    const isRed = (color: string | undefined) => Boolean(color) && parseInt(color!.slice(1, 3), 16) > 180 && parseInt(color!.slice(3, 5), 16) < 80;
    const red = (shape: WorkplaneShape) => {
      const world = paintedWorldMesh(shape)!;
      const shown = world.faceColors.find(isRed)!;
      return { ...measured(world.mesh, world.faceColors.map((color) => (isRed(color) ? shown : "other")), shown), closed: meshIsClosed(world.mesh.faces, world.mesh.vertices.length) };
    };
    const before = red(painted);
    const smoothed = { ...painted, paint: [...painted.paint!, paintSmoothStroke(painted, tool({ smoothStrength: 4 }))!] };
    expect(paintedBodyMesh(smoothed)).toMatchObject({ skipped: 0 });
    const after = red(smoothed);
    expect(after.closed).toBe(true);
    expect(after.border).toBeLessThan(before.border * 0.97);
    // A circle of 12 mm is 75.4 mm round and covers 452 mm².
    expect(after.border).toBeGreaterThan(74);
    expect(after.border).toBeLessThan(77.5);
    expect(after.area / before.area).toBeGreaterThan(0.98);
    expect(after.area / before.area).toBeLessThan(1.02);
  });
});

describe("a body with smoothed paint that a hole is cut into", () => {
  it("keeps the smooth border in the group, as it goes into a 3MF", async () => {
    // A disc 22 mm across drawn round with a shaky hand on a plate, and a hole of 8 mm through its middle.
    const plate = { id: "plate", name: "plate", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: 20, width: 60, depth: 40, height: 6, rotation: 0, hole: false } as WorkplaneShape;
    const hole = { id: "hole", name: "hole", kind: "cylinder", color: "#888888", x: -8, z: 0, elevation: -5, size: 8, width: 8, depth: 8, height: 20, rotation: 0, hole: true } as WorkplaneShape;
    const outline = Array.from({ length: 90 }, (_, index): [number, number] => {
      const turn = (index / 90) * Math.PI * 2;
      const reach = 11 + Math.sin(index * 2.3) * 0.45 + Math.cos(index * 3.1) * 0.3;
      return [-8 + Math.cos(turn) * reach, Math.sin(turn) * reach];
    });
    const lasso = paintSideLasso("top", outline);
    const disc = paintLassoStroke(plate, lasso.view, lasso.outline, tool({ mode: "lasso", color: RED }))!;
    const smooth = paintSmoothStroke({ ...plate, paint: [disc] }, tool())!;
    /** How far the outer border of the red ring strays from a circle of 11 mm round the hole, and whether the mesh is closed. */
    const ring = async (paint: NonNullable<WorkplaneShape["paint"]>) => {
      clearPaintedMeshCache();
      const { group } = await buildGroupedShapeFromSelection([{ ...plate, paint }, hole], 200_000);
      if (!group) throw new Error("no group");
      // Through the file the export window writes, and read again as the slicer reads it.
      const file = await meshExportFile(visibleExportShapes([group]).visible, "3mf", "Ring");
      expect(file.failed).toBe(0);
      const [read] = importedShapesFrom3mf("ring.3mf", file.bytes.buffer.slice(file.bytes.byteOffset, file.bytes.byteOffset + file.bytes.byteLength) as ArrayBuffer).shapes;
      const world = paintedWorldMesh(read)!;
      const out = { mesh: world.mesh, colors: world.faceColors };
      expect(meshIsClosed(out.mesh.faces, out.mesh.vertices.length)).toBe(true);
      // The plate lies flat: its height is the axis the mesh is thinnest along.
      const spans = [0, 1, 2].map((axis) => Math.max(...out.mesh.vertices.map((corner) => corner[axis])) - Math.min(...out.mesh.vertices.map((corner) => corner[axis])));
      const up = spans.indexOf(Math.min(...spans));
      const across = [0, 1, 2].filter((axis) => axis !== up);
      const wide = spans[across[0]] > spans[across[1]] ? across : [across[1], across[0]];
      const middle = wide.map((axis) => (Math.max(...out.mesh.vertices.map((corner) => corner[axis])) + Math.min(...out.mesh.vertices.map((corner) => corner[axis]))) / 2);
      const red = new Set<number>();
      const other = new Set<number>();
      out.mesh.faces.forEach((face, index) => face.forEach((corner) => (out.colors[index] === RED ? red : other).add(corner)));
      // Seen from above or below the long axis may run either way: the disc lies 8 mm to one side of the middle.
      const radii = (side: number) => [...red].filter((corner) => other.has(corner))
        .map((corner) => Math.hypot(out.mesh.vertices[corner][wide[0]] - middle[0] - side * 8, out.mesh.vertices[corner][wide[1]] - middle[1]))
        .filter((radius) => radius > 6);
      const off = Math.min(...[-1, 1].map((side) => Math.max(...radii(side).map((radius) => Math.abs(radius - 11)))));
      return { off, area: measured(out.mesh, out.colors, RED).area, corners: radii(1).length };
    };
    const rough = await ring([disc]);
    const smoothed = await ring([disc, smooth]);
    expect(rough.corners).toBeGreaterThan(20);
    expect(smoothed.corners).toBeGreaterThan(20);
    expect(rough.off).toBeGreaterThan(0.6);
    expect(smoothed.off).toBeLessThan(0.35);
    // The ring is the disc less the hole, 11 mm and 4 mm in radius: some 330 mm².
    expect(smoothed.area / rough.area).toBeGreaterThan(0.98);
    expect(smoothed.area / rough.area).toBeLessThan(1.02);
  });
});

describe("an exact body with smoothed paint", () => {
  it("is written to a STEP file as the solid it is, whatever its paint", async () => {
    const brep = await import("brepjs");
    const { exportShapesToStep } = await import("@/lib/stepExport");
    await (await import("@/lib/brepKernel")).loadBrepWithOcct();
    const plate = { id: "plate", name: "plate", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: 20, width: 60, depth: 40, height: 10, rotation: 0, hole: false } as WorkplaneShape;
    // A line drawn across the top with a shaky hand, then smoothed.
    const { paintBrushStroke } = await import("@/lib/paintMesh");
    const line = paintBrushStroke(plate, Array.from({ length: 90 }, (_, index) => ({
      point: new THREE.Vector3(-25 + index * 0.56, 10, Math.sin(index * 2.2) * 0.6 + Math.sin(index * 0.12) * 5),
      normal: new THREE.Vector3(0, 1, 0),
    })), tool({ mode: "brush", diameter: 2, color: RED }))!;
    const dot = paintStrokeAt(plate, { x: 20, y: 10, z: 12 }, { x: 0, y: 1, z: 0 }, tool({ mode: "circle", diameter: 6, color: RED }))!;
    const rough = { ...plate, paint: [line, dot] };
    const smoothed = { ...plate, paint: [line, dot, paintSmoothStroke(rough, tool())!] };
    const roughMesh = paintedWorldMesh(rough)!;
    const smoothMesh = paintedWorldMesh(smoothed)!;
    expect(paintedBodyMesh(smoothed)).toMatchObject({ skipped: 0 });
    expect(measured(smoothMesh.mesh, smoothMesh.faceColors, RED).border).toBeLessThan(measured(roughMesh.mesh, roughMesh.faceColors, RED).border * 0.95);
    const { blob, skipped } = await exportShapesToStep([smoothed]);
    expect(skipped).toEqual([]);
    const text = await blob.text();
    expect(text.match(/MANIFOLD_SOLID_BREP/g)).toHaveLength(1);
    const back = await brep.importSTEP(blob);
    if (!back.ok) throw new Error("the STEP file does not read back");
    const volume = brep.measureVolume(back.value);
    expect(volume.ok ? volume.value : NaN).toBeCloseTo(60 * 40 * 10, 3);
  });
});
