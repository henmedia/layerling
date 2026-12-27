import type { WorkplaneShape } from "@/types/layerling";
import type { StepAssemblyLevel } from "@/lib/stepAssemblyImport";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { isProgramLoadError } from "@/lib/programLoadError";
import { loadRepairing } from "@/lib/programFileRepair";

/**
 * What a STEP file brings: its parts, one body each, with the assemblies each sits in (`tree`), or (`assembly` false)
 * the whole file as one body. `joinedFrom`: how many bodies the file holds, when they were too many for one part each.
 */
export type StepFileImport = { shapes: WorkplaneShape[]; assembly: boolean; tree?: StepAssemblyLevel[][]; colored?: boolean; joinedFrom?: number };

/**
 * A STEP file read with the CAD kernel. Several solids in one file, as an assembly from another CAD program: one body
 * each, under its own name (#830). One solid comes in as one body from the same read, in the colour the file gives it
 * (`colored`). Whatever stops that - too many parts, a kernel that cannot read the structure - reads the file the plain
 * way, as one body. Runs in the geometry worker (lib/geometryWorker.ts) and, where that cannot, on the page.
 */
export async function importedShapesFromStepFile(fileName: string, buffer: ArrayBuffer): Promise<StepFileImport> {
  const xcaf = await (await loadRepairing(() => import("@/lib/stepAssemblyImport"))).importedStepFileWithXcaf(fileName, buffer).catch(async (error: unknown) => {
    // A kernel or chunk that could not be loaded fails the plain read the same way: report at once without a second doomed try.
    if (isProgramLoadError(error)) throw error;
    // A kernel whose WebAssembly memory broke reading the structure is not read on: the plain read below starts a
    // fresh one, so it does not run on garbage (Antigravity).
    if (isKernelMemoryFault(error)) (await import("@/lib/brepKernel")).dropOcctKernel();
    return null;
  });
  if (xcaf) return xcaf;
  const { importedShapeFromStep } = await loadRepairing(() => import("@/lib/stepImport"));
  try {
    return { shapes: [await importedShapeFromStep(fileName, buffer)], assembly: false };
  } catch (error) {
    // Nor is the next file read on a kernel this one broke.
    if (isKernelMemoryFault(error)) (await import("@/lib/brepKernel")).dropOcctKernel();
    throw error;
  }
}
