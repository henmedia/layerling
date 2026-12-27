import { copySketchPartsAsTheyAre, type SketchClipboardSelection } from "@/lib/sketchClipboard";
import { addLineIntersectionPoints } from "@/lib/sketchPointRefinement";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

/*
 * Mirror inside a sketch (#512): the selected points and lines are copied to the other side of an axis. The copies
 * are independent - nothing is linked - and the originals stay. A point that lies on the axis is its own mirror
 * image, so the copy shares it: a half outline whose ends sit on the axis comes out as one closed outline.
 */

type Vec = { x: number; z: number };

/** A mirror line: a point on it and its direction (a unit vector). */
export type SketchMirrorAxis = { point: Vec; direction: Vec };

/** The vertical line through the middle of the plate: the copy lands to the other side, left-right. */
export const SKETCH_MIRROR_VERTICAL: SketchMirrorAxis = { point: { x: 0, z: 0 }, direction: { x: 0, z: 1 } };
/** The horizontal line through the middle of the plate: the copy lands above or below, top-bottom. */
export const SKETCH_MIRROR_HORIZONTAL: SketchMirrorAxis = { point: { x: 0, z: 0 }, direction: { x: 1, z: 0 } };

/** How close to the axis a point counts as on it, in millimetres. */
const ON_AXIS = 0.001;

/** The axis through a straight line of the sketch, or null for a curve or a line without length. */
export function sketchMirrorAxisThroughSegment(profile: SketchProfile, segmentId: string): SketchMirrorAxis | null {
  const segment = profile.segments.find((entry) => entry.id === segmentId);
  if (!segment || (segment.kind ?? "line") !== "line") return null;
  const start = profile.points.find((point) => point.id === segment.startId);
  const end = profile.points.find((point) => point.id === segment.endId);
  if (!start || !end) return null;
  const length = Math.hypot(end.x - start.x, end.z - start.z);
  if (length < 1e-6) return null;
  return { point: { x: start.x, z: start.z }, direction: { x: (end.x - start.x) / length, z: (end.z - start.z) / length } };
}

function reflect(axis: SketchMirrorAxis, position: Vec): Vec {
  const dx = position.x - axis.point.x;
  const dz = position.z - axis.point.z;
  const along = dx * axis.direction.x + dz * axis.direction.z;
  return { x: axis.point.x + 2 * along * axis.direction.x - dx, z: axis.point.z + 2 * along * axis.direction.z - dz };
}

function distanceToAxis(axis: SketchMirrorAxis, position: Vec) {
  return Math.abs((position.x - axis.point.x) * axis.direction.z - (position.z - axis.point.z) * axis.direction.x);
}

type HandleSlot = "handleIn" | "handleOut";

function sameHandle(a: Vec | undefined, b: Vec | undefined) {
  if (!a || !b) return !a && !b;
  return Math.abs(a.x - b.x) <= 1e-6 && Math.abs(a.z - b.z) <= 1e-6;
}

/** Whether the two handles of a point leave it in opposite directions, as those of a smooth point do. */
function runOnInOneLine(point: SketchPoint) {
  if (!point.handleIn || !point.handleOut) return true;
  const inX = point.handleIn.x - point.x;
  const inZ = point.handleIn.z - point.z;
  const outX = point.handleOut.x - point.x;
  const outZ = point.handleOut.z - point.z;
  return Math.abs(inX * outZ - inZ * outX) <= 1e-6 * Math.max(1, Math.hypot(inX, inZ) * Math.hypot(outX, outZ)) && inX * outX + inZ * outZ <= 0;
}

/**
 * Adds the mirror image of the selection to the profile. Returns the new profile and what was added, to select it,
 * or null when nothing that can be mirrored is selected (an image is not mirrored).
 */
export function mirrorSketchSelection(
  profile: SketchProfile,
  selection: SketchClipboardSelection,
  axis: SketchMirrorAxis,
  createId: (prefix: string) => string,
) {
  const copied = copySketchPartsAsTheyAre(profile, selection);
  if (!copied || copied.points.length === 0) return null;

  // On the axis a point is its own image; the copy reuses it instead of laying a second point on it.
  const pointIdMap = new Map(copied.points.map((point) => [point.id, distanceToAxis(axis, point) <= ON_AXIS ? point.id : createId("sketch-point")]));
  const onAxis = (id: string) => pointIdMap.get(id) === id;
  const copiedById = new Map(copied.points.map((point) => [point.id, point]));

  // The copies that hang together through points off the axis: such a piece is laid in one direction, as a point
  // has one handle for the curve that ends at it and one for the curve that starts at it.
  const pieceOfPoint = new Map<string, number>();
  let pieceCount = 0;
  const neighbours = new Map<string, string[]>();
  copied.segments.forEach((segment) => {
    neighbours.set(segment.startId, [...(neighbours.get(segment.startId) ?? []), segment.endId]);
    neighbours.set(segment.endId, [...(neighbours.get(segment.endId) ?? []), segment.startId]);
  });
  copied.points.forEach((point) => {
    if (onAxis(point.id) || pieceOfPoint.has(point.id)) return;
    const queue = [point.id];
    while (queue.length > 0) {
      const id = queue.pop()!;
      if (onAxis(id) || pieceOfPoint.has(id)) continue;
      pieceOfPoint.set(id, pieceCount);
      neighbours.get(id)?.forEach((neighbour) => queue.push(neighbour));
    }
    pieceCount += 1;
  });
  const pieces: SketchSegment[][] = Array.from({ length: pieceCount }, () => []);
  copied.segments.forEach((segment) => {
    const piece = pieceOfPoint.get(segment.startId) ?? pieceOfPoint.get(segment.endId);
    // A side from one point on the axis to another is a piece of its own.
    if (piece === undefined) pieces.push([segment]);
    else pieces[piece].push(segment);
  });

  /*
   * A curve that starts at a point bends by that point's out handle, one that ends there by its in handle. At a
   * point on the axis the copy shares the point, and laid in the same direction it would share the handle of the
   * original too - right only when that handle lies on the axis. So such a piece is laid the other way round: its
   * curve then takes the other handle of the shared point, which is given the mirror image of the first. That
   * works when the other handle is free, or holds this image already; where another curve bends by it (or the
   * point is locked) the sketch cannot hold both, and the piece is laid as it was before.
   */
  const slotKey = (pointId: string, slot: HandleSlot) => `${pointId}|${slot}`;
  const heldSlots = new Set<string>();
  profile.segments.forEach((segment) => {
    // A side without a kind is a line (old sketches), as the body and the drawing take it: it holds no handle.
    if ((segment.kind ?? "line") === "line") return;
    heldSlots.add(slotKey(segment.startId, "handleOut"));
    heldSlots.add(slotKey(segment.endId, "handleIn"));
  });
  const laidHandles = new Map<string, { pointId: string; slot: HandleSlot; handle: Vec | undefined }>();
  const reversedSegmentIds = new Set<string>();
  const reversedPointIds = new Set<string>();
  const pieceHasOpenEnd = (piece: readonly SketchSegment[]) => {
    const degree = new Map<string, number>();
    for (const segment of piece) {
      degree.set(segment.startId, (degree.get(segment.startId) ?? 0) + 1);
      degree.set(segment.endId, (degree.get(segment.endId) ?? 0) + 1);
    }
    return [...degree.values()].some((count) => count === 1);
  };
  pieces.forEach((piece) => {
    const atAxis = piece.flatMap((segment) => (segment.kind ?? "line") === "line" ? [] : [
      ...(onAxis(segment.startId) ? [{ pointId: segment.startId, slot: "handleOut" as HandleSlot }] : []),
      ...(onAxis(segment.endId) ? [{ pointId: segment.endId, slot: "handleIn" as HandleSlot }] : []),
    ]);
    const handleOf = (entry: { pointId: string; slot: HandleSlot }) => copiedById.get(entry.pointId)?.[entry.slot];
    // An open piece of a stroked sketch is laid the other way round, so a one-sided stroke stays the mirror image
    // (#3115). Without a stroke only straight pieces are: turning a curve swaps the handles of its points.
    // A piece that lies completely on the axis is its own mirror image and stays as it is.
    const reverseOpen = (Boolean(profile.stroke) || piece.every((segment) => (segment.kind ?? "line") === "line"))
      && pieceHasOpenEnd(piece) && piece.some((segment) => !onAxis(segment.startId) || !onAxis(segment.endId));
    if (!reverseOpen && atAxis.every((entry) => { const handle = handleOf(entry); return !handle || distanceToAxis(axis, handle) <= ON_AXIS; })) return;
    const wanted = new Map<string, { pointId: string; slot: HandleSlot; handle: Vec | undefined }>();
    const fits = atAxis.every((entry) => {
      const handle = handleOf(entry);
      const slot: HandleSlot = entry.slot === "handleOut" ? "handleIn" : "handleOut";
      const key = slotKey(entry.pointId, slot);
      const image = handle ? reflect(axis, handle) : undefined;
      const point = copiedById.get(entry.pointId)!;
      const set = wanted.get(key) ?? laidHandles.get(key);
      if (set) return sameHandle(set.handle, image);
      if (heldSlots.has(key) || point.locked) return sameHandle(point[slot], image);
      wanted.set(key, { pointId: entry.pointId, slot, handle: image });
      return true;
    });
    if (!fits) return;
    wanted.forEach((entry, key) => laidHandles.set(key, entry));
    piece.forEach((segment) => {
      reversedSegmentIds.add(segment.id);
      [segment.startId, segment.endId].forEach((id) => { if (!onAxis(id)) reversedPointIds.add(id); });
    });
  });

  const mirrored: SketchPoint[] = copied.points
    .filter((point) => !onAxis(point.id))
    .map(({ locked: _locked, ...point }) => {
      // The mirror image is a new outline, free to move: the lock stays with the original (Antigravity round 26).
      // In a piece laid the other way round every curve starts where it ended, so the two handles change places.
      const swapped = reversedPointIds.has(point.id);
      const handleIn = swapped ? point.handleOut : point.handleIn;
      const handleOut = swapped ? point.handleIn : point.handleOut;
      return {
        ...point,
        ...reflect(axis, point),
        id: pointIdMap.get(point.id)!,
        handleIn: handleIn ? reflect(axis, handleIn) : undefined,
        handleOut: handleOut ? reflect(axis, handleOut) : undefined,
      };
    });

  const existing = new Set(profile.segments.map((segment) => [segment.startId, segment.endId].sort().join("|")));
  const existingCurves = new Set(profile.segments.filter((segment) => (segment.kind ?? "line") !== "line").map((segment) => `${segment.startId}>${segment.endId}`));
  const segments: SketchSegment[] = [];
  copied.segments.forEach((segment) => {
    const reversed = reversedSegmentIds.has(segment.id);
    const startId = pointIdMap.get(reversed ? segment.endId : segment.startId);
    const endId = pointIdMap.get(reversed ? segment.startId : segment.endId);
    if (!startId || !endId || startId === endId) return;
    if (onAxis(segment.startId) && onAxis(segment.endId)) {
      // A side on the axis (or two that meet there) would be laid twice on itself; so would a curve between two
      // points on the axis whose image is there already.
      const key = reversed ? `${startId}>${endId}` : [startId, endId].sort().join("|");
      const laid = reversed ? existingCurves : existing;
      if (laid.has(key)) return;
      laid.add(key);
    }
    segments.push({ ...segment, id: createId("sketch-segment"), startId, endId });
  });
  if (mirrored.length === 0 && segments.length === 0) return null;

  // The points on the axis with the handles the copy needs. With two handles that do not run on in one line, a
  // smooth point becomes a split one: its handles are no longer moved together.
  const laidByPoint = new Map<string, Partial<Pick<SketchPoint, HandleSlot>>>();
  laidHandles.forEach((entry) => laidByPoint.set(entry.pointId, { ...laidByPoint.get(entry.pointId), ...(entry.slot === "handleIn" ? { handleIn: entry.handle } : { handleOut: entry.handle }) }));
  const points = profile.points.map((point) => {
    const laid = laidByPoint.get(point.id);
    if (!laid || (Object.keys(laid) as HandleSlot[]).every((slot) => sameHandle(point[slot], laid[slot]))) return point;
    const next = { ...point, ...laid };
    return next.mode === "smooth" && !runOnInOneLine(next) ? { ...next, mode: "split" as const } : next;
  });

  const next = addLineIntersectionPoints({
    ...profile,
    points: [...points, ...mirrored],
    segments: [...profile.segments, ...segments],
  }, createId);
  // Only copied points and crossing points lying on a mirrored line belong to the selection
  // (existing unsplit crossings elsewhere in the profile may also be refined by addLineIntersectionPoints).
  const existingPointIds = new Set(profile.points.map((point) => point.id));
  const firstNew = segments.length ? next.segments.findIndex((segment) => segment.id === segments[0].id) : -1;
  const mirroredSegments = firstNew < 0 ? [] : next.segments.slice(firstNew);
  const mirroredPointIds = new Set(mirrored.map((point) => point.id));
  for (const segment of mirroredSegments) {
    if (!existingPointIds.has(segment.startId)) mirroredPointIds.add(segment.startId);
    if (!existingPointIds.has(segment.endId)) mirroredPointIds.add(segment.endId);
  }
  return {
    profile: next,
    pointIds: next.points.filter((point) => mirroredPointIds.has(point.id)).map((point) => point.id),
    segmentIds: mirroredSegments.map((segment) => segment.id),
  };
}
