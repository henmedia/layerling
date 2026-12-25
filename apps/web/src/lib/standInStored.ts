import type { WorkplaneShape } from "@/types/layerling";

function meshesIn(shapes: readonly WorkplaneShape[], into: Set<unknown>, ids?: Set<string>) {
  for (const shape of shapes) {
    ids?.add(shape.id);
    if (shape.importedMesh) into.add(shape.importedMesh);
    if (shape.groupedShapes?.length) meshesIn(shape.groupedShapes, into, ids);
  }
}

/**
 * Whether a step would keep the mesh of a stand-in: a body that stood in for itself since the step began (`standIns`, by
 * id) is changed or gone, and a mesh the design did not have has come. The net under the tools, which say so themselves
 * (madeToKeep): a body moved or renamed meanwhile, or one that has nothing to do with the step, is not held up by it.
 */
export function storesStandIn(before: readonly WorkplaneShape[], after: readonly WorkplaneShape[], standIns: ReadonlySet<string>) {
  if (!standIns.size) return false;
  const kept = new Set(after);
  const known = new Set<unknown>();
  const touched = new Set<string>();
  meshesIn(before, known);
  meshesIn(before.filter((shape) => !kept.has(shape)), new Set(), touched);
  if (![...standIns].some((id) => touched.has(id))) return false;
  const was = new Set(before);
  const come = new Set<unknown>();
  meshesIn(after.filter((shape) => !was.has(shape)), come);
  return [...come].some((mesh) => !known.has(mesh));
}
