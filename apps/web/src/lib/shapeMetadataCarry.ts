import { keepDefaultName } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * What a body built again under its own id keeps of what it was, beside its geometry: how it is drawn (see-through, a
 * material look), where the object list files it, its locks, its pinned sizes and its links to other bodies (the lid
 * or insert it was made for, the mold, rib or fill it belongs to). A rebuild that lists its fields one by one lost
 * whichever it forgot (Antigravity round 31, 38).
 */
export const PRESERVED_SHAPE_METADATA_KEYS = [
  "finish",
  "transparent",
  "listFolder",
  "locked",
  "shapeLocked",
  "hidden",
  "pinnedSizes",
  "pinnedSelections",
  "lidFor",
  "insertFor",
  "moldOf",
  "supportRibFor",
  "surfaceFillOf",
  "stencilBridge",
  "breakawayBase",
  // Antigravity round 33: the vase's parts, Gridfinity's keys, clips and labels, and a texture mask.
  "vasePartOf",
  "gridfinityKeyOf",
  "gridfinityClipOf",
  "gridfinityLabelOf",
  "gridfinityLabelShelf",
  "gridfinityLabelOwnText",
  "surfaceTextureMask",
  // A keep-shape zone (keepShapeZone.ts) stays one when it is built again.
  "keepShapeZone",
] as const satisfies ReadonlyArray<keyof WorkplaneShape>;

/**
 * `rebuilt` with the fields of PRESERVED_SHAPE_METADATA_KEYS that `before` has and `rebuilt` left out. What the
 * rebuild set itself stays, so a caller that deliberately changes one of them keeps its value. A name left as it was
 * keeps where it comes from (keepDefaultName).
 */
export function carryPreservedShapeMetadata(before: WorkplaneShape, rebuilt: WorkplaneShape): WorkplaneShape {
  let next = rebuilt;
  for (const key of PRESERVED_SHAPE_METADATA_KEYS) {
    if (before[key] === undefined || rebuilt[key] !== undefined) continue;
    // A textured body or a mesh is no texture mask (offersSurfaceTextureMask): the flag would stay on it unseen.
    if ((key === "surfaceTextureMask" || key === "keepShapeZone") && (rebuilt.surfaceTexture || rebuilt.importedMesh)) continue;
    if (next === rebuilt) next = { ...rebuilt };
    (next as Record<string, unknown>)[key] = before[key];
  }
  return keepDefaultName(before, next);
}
