import { meshNumberedEdgeEntry } from "@/lib/cadProfileExtrusion";
import { archPartFormerMesh } from "@/lib/editorMeshCore";
import { shapeHasShapeDeform } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * An edge treatment set on a building part while it went to the edge tool as its mesh (before its exact body in version
 * 1.208.0, or tapered or twisted) holds the numbers of that mesh's edges. The pieces of some parts (a chimney, an arched
 * door, most dormers) are joined another way since version 1.211.0 (#2899), and the same numbers can name other edges on
 * the mesh of today: such an entry's edges are only taken where each number still names the same edge
 * (numbersNameSameEdges), else they are chosen anew.
 */

/** When version 1.211.0 came out, the first that joined the parts another way. */
const FORMER_MESH_UNTIL = Date.UTC(2026, 11, 22, 9, 50);

type StoredEntry = { feature: { exactNumbered?: true }; before: WorkplaneShape; createdAt?: number };

/** Whether the body, or a part its group is sent to the edge tool with, is a building part whose mesh was another one then. */
function hasFormerArchPart(shape: WorkplaneShape): boolean {
  if (shape.kind === "archPart") return archPartFormerMesh(shape) !== null;
  if (!shape.groupedShapes?.length) return false;
  if (shape.groupOperation === "hull" || shape.groupOperation === "intersection" || shape.groupOperation === "loft") return false;
  if ((shape.importedMesh && shape.edgeTreatments?.length) || shape.cadBrep || shapeHasShapeDeform(shape) || shape.surfaceTexture || shape.cylinderWrap || shape.vase) return false;
  return shape.groupedShapes.some((child) => !child.hidden && hasFormerArchPart(child));
}

/**
 * Whether a stored edge treatment numbered a building part's mesh that is another one today. One from before the exact
 * bodies is told by its missing mark; a tapered or twisted part has no exact body and no mark, there the time it was set tells.
 */
export function numberedOnFormerArchPart(entry: StoredEntry): boolean {
  if (entry.feature.exactNumbered) return false;
  if (!meshNumberedEdgeEntry(entry) && !(typeof entry.createdAt === "number" && entry.createdAt < FORMER_MESH_UNTIL)) return false;
  return hasFormerArchPart(entry.before);
}
