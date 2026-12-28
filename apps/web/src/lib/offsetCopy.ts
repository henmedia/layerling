import { colorForParts } from "@/lib/groupColors";
import { canonicalizeShape, cloneWorkplaneShapeTreeWithFreshIds, withHoleMode } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Role of the added body when Offset keeps the original (Discussion #2559). */
export type OffsetCopyRole = "hole" | "solid";

/**
 * Resolves the MCP / command parameters for `layerling_offset_object`:
 * - `copyAs: "solid"` turns the original into a hole and adds the offset copy as a solid.
 * - `copyAs: "hole"` or `asHole: true` keeps the original as it is and adds the offset copy as a hole.
 * - Otherwise the body is offset in place (`null`).
 */
export function resolveOffsetCopyRole(params: { asHole?: unknown; copyAs?: unknown }): OffsetCopyRole | null {
  if (params.copyAs === "solid") return "solid";
  if (params.copyAs === "hole" || params.asHole === true) return "hole";
  return null;
}

/**
 * Applies the chosen solid/hole role to the offset body produced by `offsetShape`.
 * In-place offsets (`copyRole === null`) are returned unchanged. A copy stands where the original stands, so the sizes
 * pinned on the original are not pinned on it again: the two sets of labels were drawn over each other (round 35).
 */
export function finishOffsetCopy(offset: WorkplaneShape, copyRole: OffsetCopyRole | null): WorkplaneShape {
  if (!copyRole) return offset;
  const unpinned = offset.pinnedSizes === undefined ? offset : { ...offset, pinnedSizes: undefined };
  if (copyRole === "hole") return canonicalizeShape(withHoleMode(unpinned, true));
  return canonicalizeShape(withHoleMode(unpinned, false, colorForParts(unpinned, undefined)));
}

/**
 * The hollowed body as a new body beside the original it was made round (Discussion #3125): ids of its own, and no size
 * pinned on the original.
 */
export function hollowedBesideOriginal(hollowed: WorkplaneShape): WorkplaneShape {
  const copy = cloneWorkplaneShapeTreeWithFreshIds(hollowed, "hollow");
  return copy.pinnedSizes === undefined ? copy : { ...copy, pinnedSizes: undefined };
}

/**
 * Produces the updated scene list after offsetting one or more targets:
 * - `null`: each target is replaced in place by its offset body.
 * - `"hole"`: originals stay untouched and the offset holes are appended.
 * - `"solid"`: each original keeps its place, id, name and properties while being turned into a hole
 *   (using the same Solid/Hole switch rule; if it already is a hole it stays one), and the offset solids are appended.
 */
export function applyOffsetResultsToShapes(
  shapes: readonly WorkplaneShape[],
  results: readonly { target: WorkplaneShape; offset: WorkplaneShape }[],
  copyRole: OffsetCopyRole | null,
): WorkplaneShape[] {
  if (copyRole === "hole") {
    return [...shapes, ...results.map((entry) => entry.offset)];
  }
  if (copyRole === "solid") {
    const targetIds = new Set(results.map((entry) => entry.target.id));
    const updatedOriginals = shapes.map((candidate) => {
      if (!targetIds.has(candidate.id)) return candidate;
      if (candidate.hole) return candidate;
      return canonicalizeShape(withHoleMode(candidate, true, colorForParts(candidate, undefined)));
    });
    return [...updatedOriginals, ...results.map((entry) => entry.offset)];
  }
  const byId = new Map(results.map((entry) => [entry.target.id, entry.offset]));
  return shapes.map((candidate) => byId.get(candidate.id) ?? candidate);
}
