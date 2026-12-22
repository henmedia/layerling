// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { strToU8, zipSync } from "fflate";
import { colorSeparatedExportMeshes, exportBodiesWithLooseHoles } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { clearPaintedMeshCache, meshIsClosed, paintedExportFaceColors } from "@/lib/paintMesh";
import { exportMeshesTo3mf } from "@/lib/threemfExport";
import { importedShapesFrom3mf } from "@/lib/threemfImport";

/**
 * A 3MF painted in a slicer (Bambu Studio, OrcaSlicer, PrusaSlicer) through layerling and out again: the faces painted
 * there come in as paint on the body, and the 3MF the export window writes has them in their colours, on a closed mesh,
 * also where the slicer painted only part of a triangle.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => { runtime.setup(); rememberManifoldRuntime(runtime); return runtime; });
  await kernel.runtime;
  clearPaintedMeshCache();
});

const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const CREAM = "#e8dbb7";
const RED = "#ff0000";

/**
 * A box of 20 mm from Bambu Studio on filament 1 (cream): half of one top triangle painted red (split on one side), and
 * one whole triangle of the front red.
 */
function paintedProject() {
  const size = 20;
  const corners = [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((k) => [i * size, j * size, k * size])));
  const v = (i: number, j: number, k: number) => i * 4 + j * 2 + k;
  const quads = [
    [v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0)],
    [v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)],
    [v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)],
    [v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0)],
    [v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)],
    [v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)],
  ];
  const paint: Record<number, string> = { 2: "801", 5: "8" };
  const vertices = corners.map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join("");
  const triangles = quads.flatMap(([a, b, c, e]) => [[a, b, c], [a, c, e]])
    .map(([a, b, c], index) => `<triangle v1="${a}" v2="${b}" v3="${c}"${paint[index] ? ` paint_color="${paint[index]}"` : ""}/>`).join("");
  const files = zipSync({
    "3D/3dmodel.model": strToU8(`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"><resources><object id="1" type="model"><mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh></object></resources><build><item objectid="1"/></build></model>`),
    "Metadata/model_settings.config": strToU8(`<?xml version="1.0" encoding="UTF-8"?><config><object id="1"><metadata key="name" value="Box"/><metadata key="extruder" value="1"/></object></config>`),
    "Metadata/project_settings.config": strToU8(JSON.stringify({ filament_colour: ["#E8DBB7", "#FF0000"] })),
  }, { mtime: new Date(2026, 11, 1, 12, 0, 0) });
  return files.buffer.slice(files.byteOffset, files.byteOffset + files.byteLength) as ArrayBuffer;
}

const area = (mesh: { vertices: [number, number, number][]; faces: [number, number, number][] }, colors: readonly (string | undefined)[], color: string) => mesh.faces.reduce((sum, [a, b, c], face) => {
  if (colors[face] !== color) return sum;
  const [p, q, r] = [a, b, c].map((index) => mesh.vertices[index]);
  const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const w = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
  return sum + Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
}, 0);

describe("a 3MF painted in a slicer", () => {
  it("leaves layerling as a 3MF with its painted faces in their colours, on a closed mesh", async () => {
    const [shape] = importedShapesFrom3mf("box.3mf", paintedProject()).shapes;
    expect(shape.paint).toHaveLength(1);
    const { solids, meshes, cut } = await exportBodiesWithLooseHoles([shape], { painted: true });
    const separated = await colorSeparatedExportMeshes(solids, meshes, cut);
    expect(separated.meshes).toHaveLength(1);
    const [mesh] = separated.meshes;
    const colors = paintedExportFaceColors(mesh, solids[separated.quellen[0]])!;
    expect(meshIsClosed(mesh.faces, mesh.vertices.length)).toBe(true);
    // Half a top triangle (100 mm²) and a whole front one (200 mm²) red, the rest of the 2400 mm² cream.
    expect(area(mesh, colors, RED)).toBeCloseTo(300, 4);
    expect(area(mesh, colors, CREAM)).toBeCloseTo(2100, 4);

    // Opened again, the export is a cream body and a red one, as layerling's own 3MF of a painted body is.
    const bytes = exportMeshesTo3mf([{ ...mesh, color: CREAM, faceColors: colors }]);
    const again = importedShapesFrom3mf("box.3mf", bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    expect(again.painted).toBe(0);
    const red = again.shapes.find((part) => part.color === RED)!;
    const positions = red.importedMesh!.positions;
    let redArea = 0;
    for (let at = 0; at < positions.length; at += 9) {
      const u = [positions[at + 3] - positions[at], positions[at + 4] - positions[at + 1], positions[at + 5] - positions[at + 2]];
      const w = [positions[at + 6] - positions[at], positions[at + 7] - positions[at + 1], positions[at + 8] - positions[at + 2]];
      redArea += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
    }
    expect(redArea).toBeCloseTo(300, 3);
  });
});
