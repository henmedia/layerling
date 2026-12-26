import type { WorkplaneShape } from "@/types/layerling";
import { importedShapeFromTriangleSoup } from "@/lib/stlImport";
import { dropOcctKernel, loadBrepWithOcct, occtKernel } from "@/lib/brepKernel";
import { isKernelMemoryFault, kernelFaultError } from "@/lib/kernelFault";

export async function importedShapeFromStep(fileName: string, buffer: ArrayBuffer): Promise<WorkplaneShape> {
  const brep = await loadBrepWithOcct();
  // The read model, its turned and its moved copy - three whole B-reps of the file - go once the file is read: brepjs
  // lets its shapes go only when the garbage collector finds them, which the kernel's own memory does not prompt
  // (Antigravity round 24; the export does the same, lib/stepExport.ts). Only in a worker, which runs one job after
  // another: on the page, the awaits below let other work make kernel shapes in between, and those would go too.
  const occt = typeof window === "undefined" ? occtKernel() : null;
  const mark = occt?.checkpoint();
  try {
    return await readStep(brep, fileName, buffer);
  } catch (error) {
    // Here, for every caller: a saved design with a STEP file in it reads it on the page, where the next export or import
    // ran on the kernel this one broke.
    if (isKernelMemoryFault(error)) dropOcctKernel();
    throw error;
  } finally {
    if (occt && mark !== undefined && occtKernel() === occt) {
      try {
        occt.releaseSince(mark);
      } catch (error) {
        // The read is whole, but no other may run on a kernel that broke letting it go.
        if (isKernelMemoryFault(error)) dropOcctKernel();
      }
    }
  }
}

async function readStep(brep: Awaited<ReturnType<typeof loadBrepWithOcct>>, fileName: string, buffer: ArrayBuffer): Promise<WorkplaneShape> {
  const imported = await brep.importSTEP(new Blob([buffer]));
  if (!imported.ok) {
    // Under the fault's own name: by it the page replaces the worker (geometryWorker.ts).
    const fault = kernelFaultError(imported.error);
    if (fault) throw Object.assign(new Error(`Could not read STEP: ${fault.message}`), { name: fault.name });
    throw new Error(`Could not read STEP: ${String(imported.error.message ?? imported.error)}`);
  }

  // STEP/CAD space is Z-up; Layerling is Y-up. Rotating −90° about X maps CAD
  // +Z (up) to Layerling +Y — the inverse of the exporter's +90°·X. Rigid
  // kernel ops (rotate/translate) are used throughout normalization because they
  // preserve the exact geometry; a matrix transform here corrupts later export.
  const flipped = brep.rotate(imported.value, -90, { axis: [1, 0, 0] });
  const tess = brep.mesh(flipped);
  if (tess.vertices.length < 9 || tess.triangles.length < 3) {
    throw new Error("STEP file has no solid geometry to import");
  }

  // At their full length from the start, which the triangles give: lists that grow are copied over and over.
  const hasNormals = tess.normals.length === tess.vertices.length;
  const positions = new Array<number>(tess.triangles.length * 3);
  const normals = new Array<number>(hasNormals ? tess.triangles.length * 3 : 0);
  for (let i = 0; i < tess.triangles.length; i += 1) {
    const v = tess.triangles[i] * 3;
    positions[i * 3] = tess.vertices[v];
    positions[i * 3 + 1] = tess.vertices[v + 1];
    positions[i * 3 + 2] = tess.vertices[v + 2];
    if (hasNormals) {
      normals[i * 3] = tess.normals[v];
      normals[i * 3 + 1] = tess.normals[v + 1];
      normals[i * 3 + 2] = tess.normals[v + 2];
    }
  }

  // importedShapeFromTriangleSoup recenters the mesh to x/z-centered, bottom at
  // y=0. Recenter the stored B-Rep by the same offset so the exact geometry and
  // the displayed mesh share one local frame, and the editor's transforms apply
  // identically to both.
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    minX = Math.min(minX, positions[i]);
    maxX = Math.max(maxX, positions[i]);
    minY = Math.min(minY, positions[i + 1]);
    minZ = Math.min(minZ, positions[i + 2]);
    maxZ = Math.max(maxZ, positions[i + 2]);
  }
  const normalized = brep.translate(flipped, [-(minX + maxX) / 2, -minY, -(minZ + maxZ) / 2]);
  const exported = brep.exportSTEP(normalized);
  const stepText = exported.ok ? await exported.value.text() : undefined;
  // The triangles are read, so the body comes in without its exact shape; nothing more is asked of a kernel that broke.
  if (!exported.ok && isKernelMemoryFault(exported.error)) dropOcctKernel();

  const shape = importedShapeFromTriangleSoup(fileName, positions, hasNormals ? normals : undefined, "step");
  if (shape.importedMesh && stepText) {
    shape.importedMesh.brepStep = stepText;
  }
  return shape;
}
