import type { FormerArchPartJoin } from "@/lib/archPartShape";
import { cadModifierEnclosureForShape, meshNumberedEdgeEntry } from "@/lib/cadProfileExtrusion";
import { groupOpensAsDrawn, restoreGroupedChildrenForEdges } from "@/lib/editorBooleans";
import { archPartFormerMesh } from "@/lib/editorMeshCore";
import { shapeHasShapeDeform } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * An edge treatment set on a building part while it went to the edge tool as its mesh (before its exact body in version
 * 1.208.0, tapered or twisted, or in a group that goes as one mesh) holds the numbers of that mesh's edges. The pieces of
 * some parts (a chimney, an arched door, most dormers) were joined another way in version 1.211.0 and again in 1.212.0
 * (#2899), and of a hundred such numbers on a part by itself about one still names the same edge on the mesh of today. In a
 * group the edges of a body before the part can keep theirs. To tell which do, the kernel would have to sew the former mesh,
 * which takes a chimney half a minute, so the edges are chosen anew in all these cases.
 */

/** When version 1.211.0 came out, the first that joined the parts another way. */
const PLAIN_JOIN_UNTIL = Date.UTC(2026, 11, 22, 9, 50);
/** When version 1.212.0 came out, which joins them as today. */
const FORMER_JOIN_UNTIL = Date.UTC(2026, 11, 23, 17, 20);

type StoredEntry = { feature: { exactNumbered?: true }; before: WorkplaneShape; createdAt?: number };

/** The parts a body goes to the edge tool as (as the editor's prepareCadModifierForMcp takes it apart). */
function edgeToolShapes(shape: WorkplaneShape): WorkplaneShape[] {
  const opens = shape.groupedShapes?.length && !(shape.importedMesh && shape.edgeTreatments?.length) && !shapeHasShapeDeform(shape) && groupOpensAsDrawn(shape);
  return opens ? restoreGroupedChildrenForEdges(shape).map((part) => part.shape) : [shape];
}

/**
 * Whether a stored edge treatment may have numbered the mesh of a building part that has another one today. One from before
 * the exact bodies is told by its missing mark. Else the time it was set tells: a tapered or twisted part has no exact body
 * and no mark, and a group with a part in it has the mark also where it went as one mesh; a part that goes as its exact body
 * keeps its numbers. On the day between the two versions an app not yet updated still joined the older way, so both are
 * asked for, as for an entry without a time.
 */
export function numberedOnFormerArchPart(entry: StoredEntry): boolean {
  const meshNumbered = meshNumberedEdgeEntry(entry);
  const setAt = meshNumbered ? 0 : entry.createdAt ?? PLAIN_JOIN_UNTIL;
  const joins: FormerArchPartJoin[] = setAt < PLAIN_JOIN_UNTIL ? ["plain"] : setAt < FORMER_JOIN_UNTIL ? ["plain", "overlapped"] : [];
  if (!joins.length) return false;
  return edgeToolShapes(entry.before)
    .filter((part) => part.kind !== "archPart" || meshNumbered || cadModifierEnclosureForShape(part) === null)
    .some((part) => joins.some((join) => archPartFormerMesh(part, join) !== null));
}
