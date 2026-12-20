import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { strFromU8, unzipSync } from "fflate";
import { colorSeparatedExportMeshes, exportBodiesWithLooseHoles, unionOverlappingExportMeshes } from "@/lib/editorBooleans";
import { meshExportFile } from "@/lib/meshExportFile";
import { exportMeshesToObjBytes } from "@/lib/objExport";
import { exportMeshesToStl } from "@/lib/stlExport";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => { runtime.setup(); rememberManifoldRuntime(runtime); return runtime; });
  await kernel.runtime;
});

/*
 * The STL, 3MF and OBJ file of a design as one function (it runs in the geometry worker): the bytes are the ones the
 * steps give when taken one by one, as the export window took them before.
 */

const box = (id: string, patch: Record<string, unknown> = {}) => ({ id, name: id, kind: "box", color: "#cc3300", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...patch }) as unknown as WorkplaneShape;
// Two boxes lying in each other, one apart in another colour, and a loose hole through the first.
const design = [box("a"), box("b", { x: 10 }), box("c", { x: 60, color: "#0055aa" }), box("hole", { hole: true, width: 4, depth: 4, size: 4, height: 30, elevation: -5 })];

describe("a mesh file made in one go", () => {
  it("writes the STL the single steps write, and says what was joined", async () => {
    const file = await meshExportFile(design, "stl", "Design");
    const { solids, meshes, cut, holeCutsFailed } = await exportBodiesWithLooseHoles(design);
    const joined = await unionOverlappingExportMeshes(solids, meshes, cut);
    expect(Array.from(file.bytes)).toEqual(Array.from(new Uint8Array(exportMeshesToStl(joined.meshes))));
    expect(file.bytes.byteLength).toBe(84 + 50 * file.triangles);
    expect(file).toMatchObject({ bodies: joined.meshes.length, merged: joined.verschmolzen, failed: joined.gescheitert + holeCutsFailed, splinters: joined.splinters });
    expect(file.merged).toBeGreaterThan(0);
  });

  it("writes the OBJ the single steps write, each body in its colour", async () => {
    const file = await meshExportFile(design, "obj", "Design");
    const { solids, meshes, cut } = await exportBodiesWithLooseHoles(design, { painted: true });
    const joined = await colorSeparatedExportMeshes(solids, meshes, cut);
    const bodies = joined.meshes.map((mesh, index) => ({ ...mesh, color: solids[joined.quellen[index]]?.color, faceColors: undefined }));
    expect(strFromU8(file.bytes)).toBe(strFromU8(exportMeshesToObjBytes(bodies)));
    expect(file.bodies).toBe(joined.meshes.length);
  });

  it("writes a 3MF with the design's title and both colours", async () => {
    const file = await meshExportFile(design, "3mf", "My design");
    const model = strFromU8(unzipSync(file.bytes)["3D/3dmodel.model"]);
    expect(model).toContain("My design");
    expect(model.toLowerCase()).toContain("#cc3300");
    expect(model.toLowerCase()).toContain("#0055aa");
    expect(file.triangles).toBeGreaterThan(0);
  });

  it("refuses a design without bodies or where a loose hole swallows every solid", async () => {
    const holeOnly = [box("hole", { hole: true })];
    const swallowed = [box("a"), box("bigHole", { hole: true, width: 40, depth: 40, size: 40, height: 40, elevation: -10 })];
    for (const emptyDesign of [holeOnly, swallowed]) {
      await expect(meshExportFile(emptyDesign, "stl", "Empty")).rejects.toThrow(/STL export needs at least one body/i);
      await expect(meshExportFile(emptyDesign, "obj", "Empty")).rejects.toThrow(/OBJ export needs at least one body/i);
      await expect(meshExportFile(emptyDesign, "3mf", "Empty")).rejects.toThrow(/3MF export needs at least one body/i);
    }
  });
});
