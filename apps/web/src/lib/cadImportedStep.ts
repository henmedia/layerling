import type { OcctKernel, ShapeHandle } from "occt-wasm";

/**
 * The solid of a STEP import's stored body, read back with the kernel. One
 * solid comes back as it is; several (a file holding more than one part) stay
 * together as they came, like a restored BREP does.
 */
export function importedStepBody(cad: OcctKernel, step: string): ShapeHandle {
  const imported = cad.importStep(step);
  let solids: ShapeHandle[];
  try {
    solids = cad.getSubShapes(imported, "solid");
  } catch (error) {
    cad.release(imported);
    throw error;
  }
  if (solids.length === 0) {
    cad.release(imported);
    throw new Error("The stored STEP body holds no solid");
  }
  if (solids.length === 1) {
    cad.release(imported);
    return solids[0];
  }
  solids.forEach((solid) => cad.release(solid));
  return imported;
}
