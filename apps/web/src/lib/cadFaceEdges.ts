import type { CadModifierEdge } from "@/lib/cadModifierTypes";
import { selectableCadModifierEdge } from "@/lib/cadModifierRuntime";
import { tangentCadEdgeChain } from "@/lib/cadEdgeChain";

/**
 * The sharp edges bordering a CAD face at `sharpAngle` (both its outer rim and
 * the rims of any holes or islands in it). With `tangentChain` on, edges that
 * continue smoothly from them are included, matching a single-edge click.
 */
export function faceSharpEdgeIds(
  edges: readonly CadModifierEdge[],
  faceId: number,
  sharpAngle: number,
  tangentChain: boolean,
): number[] {
  const allowed = new Set(
    edges
      .filter((edge) => selectableCadModifierEdge(edge, sharpAngle))
      .map((edge) => edge.id),
  );
  const direct = edges
    .filter((edge) => allowed.has(edge.id) && edge.faceIds?.includes(faceId))
    .map((edge) => edge.id);
  if (direct.length === 0) return [];
  if (!tangentChain) return direct;
  return tangentCadEdgeChain(edges as CadModifierEdge[], direct, allowed);
}

/**
 * Applies a face click in the edge tool (Discussion #2554):
 * - Plain click replaces the selection with the face's sharp edges.
 * - Shift or Ctrl+click adds them, or removes them if every sharp edge of that
 *   face is already picked.
 * - A face with no sharp edges at the current threshold leaves the selection
 *   untouched (`matchedCount === 0`, `changed === false`).
 */
export function pickFaceEdgesSelection(
  edges: readonly CadModifierEdge[],
  currentSelectedEdgeIds: readonly number[],
  faceId: number,
  sharpAngle: number,
  tangentChain: boolean,
  add: boolean,
): { edgeIds: number[]; changed: boolean; matchedCount: number } {
  const faceEdges = faceSharpEdgeIds(edges, faceId, sharpAngle, tangentChain);
  if (faceEdges.length === 0) {
    return { edgeIds: [...currentSelectedEdgeIds], changed: false, matchedCount: 0 };
  }
  if (!add) {
    return { edgeIds: faceEdges, changed: true, matchedCount: faceEdges.length };
  }
  const next = new Set(currentSelectedEdgeIds);
  const remove = faceEdges.every((id) => next.has(id));
  faceEdges.forEach((id) => {
    if (remove) next.delete(id);
    else next.add(id);
  });
  return { edgeIds: [...next], changed: true, matchedCount: faceEdges.length };
}
