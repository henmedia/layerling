import type { FormerArchPartJoin } from "@/lib/archPartShape";
import { meshNumberedEdgeEntry } from "@/lib/cadProfileExtrusion";
import { archPartFormerMesh } from "@/lib/editorMeshCore";
import { shapeHasShapeDeform } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * An edge treatment set on a building part while it went to the edge tool as its mesh (before its exact body in version
 * 1.208.0, tapered or twisted, or in a group that goes as one mesh) holds the numbers of that mesh's edges. The pieces of
 * some parts (a chimney, an arched door, most dormers) were joined another way in version 1.211.0 and again in 1.212.0
 * (#2899), and the same numbers can name other edges on the mesh of today: such an entry's edges are only taken where each
 * number still names the same edge (numbersNameSameEdges), else they are chosen anew.
 */

/** When version 1.211.0 came out, the first that joined the parts another way. */
const PLAIN_JOIN_UNTIL = Date.UTC(2026, 11, 22, 9, 50);
/** When version 1.212.0 came out, which joins them as today. */
const FORMER_JOIN_UNTIL = Date.UTC(2026, 11, 23, 17, 20);

type StoredEntry = { feature: { exactNumbered?: true }; before: WorkplaneShape; createdAt?: number };

/** Whether the body, or a part its group is sent to the edge tool with, is a building part whose mesh was another one with `join`. */
function hasFormerArchPart(shape: WorkplaneShape, join: FormerArchPartJoin): boolean {
  if (shape.kind === "archPart") return archPartFormerMesh(shape, join) !== null;
  if (!shape.groupedShapes?.length) return false;
  if (shape.groupOperation === "hull" || shape.groupOperation === "intersection" || shape.groupOperation === "loft") return false;
  if ((shape.importedMesh && (shape.edgeTreatments?.length || shapeHasShapeDeform(shape))) || shape.cadBrep || shape.surfaceTexture || shape.cylinderWrap || shape.vase) return false;
  return shape.groupedShapes.some((child) => !child.hidden && hasFormerArchPart(child, join));
}

/**
 * The older joins of a building part whose mesh a stored edge treatment may have numbered; none where it is the mesh of
 * today. One from before the exact bodies is told by its missing mark. Else the time it was set tells: a tapered or twisted
 * part has no exact body and no mark, and a group with a part in it has the mark also where it went as one mesh. On the
 * day between the two versions an app not yet updated still joined the older way, so both are asked for, as for an entry
 * without a time.
 */
export function formerArchPartJoins(entry: StoredEntry): FormerArchPartJoin[] {
  if (entry.feature.exactNumbered && !entry.before.groupedShapes?.length) return [];
  const setAt = meshNumberedEdgeEntry(entry) ? 0 : entry.createdAt ?? PLAIN_JOIN_UNTIL;
  const joins: FormerArchPartJoin[] = setAt < PLAIN_JOIN_UNTIL ? ["plain"] : setAt < FORMER_JOIN_UNTIL ? ["plain", "overlapped"] : [];
  return joins.filter((join) => hasFormerArchPart(entry.before, join));
}
