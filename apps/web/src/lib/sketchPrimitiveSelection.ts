import type { SketchProfile } from "@/types/layerling";

/**
 * What stays selected after a shape from the sketch's menu was added: its points and lines as the sketch now holds
 * them. Where its lines cross others, the commit splits them (addLineIntersectionPoints): the first piece keeps the
 * line's id and the pieces after it follow it with new ids, so they are taken along with the line they came from,
 * and so are the points made at the crossings on them. Pieces of lines that were there before stay unselected.
 */
export function addedPrimitiveSelection(
  committed: Pick<SketchProfile, "points" | "segments">,
  before: Pick<SketchProfile, "points" | "segments">,
  added: { pointIds: readonly string[]; segmentIds: readonly string[] },
) {
  const knownSegments = new Set([...before.segments.map((segment) => segment.id), ...added.segmentIds]);
  const ownSegments = new Set(added.segmentIds);
  const segmentIds: string[] = [];
  let parentIsOwn = false;
  for (const segment of committed.segments) {
    if (knownSegments.has(segment.id)) parentIsOwn = ownSegments.has(segment.id);
    else if (!parentIsOwn) continue;
    if (parentIsOwn) segmentIds.push(segment.id);
  }
  const knownPoints = new Set([...before.points.map((point) => point.id), ...added.pointIds]);
  const ends = new Set<string>();
  const selected = new Set(segmentIds);
  for (const segment of committed.segments) {
    if (!selected.has(segment.id)) continue;
    ends.add(segment.startId);
    ends.add(segment.endId);
  }
  const existing = new Set(committed.points.map((point) => point.id));
  const pointIds = [
    ...added.pointIds.filter((id) => existing.has(id)),
    ...committed.points.filter((point) => !knownPoints.has(point.id) && ends.has(point.id)).map((point) => point.id),
  ];
  return { pointIds, segmentIds };
}
