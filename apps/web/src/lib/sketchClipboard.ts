import { preserveOpenPathDirections } from "@/lib/sketchCadProfile";
import { changesLockedOutline } from "@/lib/sketchLock";
import { addLineIntersectionPoints } from "@/lib/sketchPointRefinement";
import { removeSketchSegments } from "@/lib/sketchSegmentCurve";
import type { SketchImage, SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

/*
 * Copy, paste and duplicate inside a sketch. The clipboard holds plain sketch
 * geometry, not workplane shapes, so it stays apart from the 3D clipboard and
 * survives from one sketch to the next within the session.
 */

export type SketchClipboard = { points: SketchPoint[]; segments: SketchSegment[]; images: SketchImage[] };

export type SketchClipboardSelection =
  | { kind: "point" | "segment" | "image"; id: string }
  | { kind: "multiple"; pointIds: readonly string[]; segmentIds: readonly string[]; imageIds?: readonly string[] }
  | null;

/** Space left between a pasted copy and its source; also the step offsets are rounded to, so a copy stays on the grid. */
export const SKETCH_PASTE_GAP = 10;

/**
 * What the offsets of a pasted copy are whole multiples of: the 10 mm where the snap grid (`gridStep`, 0 for off) fits
 * into them, else the grid's own step, as with bricks, inches and custom grids (Discussion #3034).
 */
function pasteOffsetStep(gridStep: number): number {
  if (!(gridStep > 0)) return SKETCH_PASTE_GAP;
  const steps = SKETCH_PASTE_GAP / gridStep;
  return Math.abs(steps - Math.round(steps)) < 1e-6 ? SKETCH_PASTE_GAP : gridStep;
}

/** How close a pasted outline may come to an existing one before it counts as touching. */
const PASTE_CLEARANCE = 1;
/** How many steps out the search for a free spot goes before giving up. */
const PASTE_SEARCH_RINGS = 12;
const CURVE_SAMPLES = 16;

type IdFactory = (prefix: string) => string;
type Vec = { x: number; z: number };
type Edge = { from: Vec; to: Vec; minX: number; maxX: number; minZ: number; maxZ: number };
type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };

/**
 * The selected geometry as a self-contained piece: a selected line brings its
 * end points along, and a line is only taken when both of its ends are.
 * Copied points keep no handle that only a side left behind used, as when that side is deleted: a piece out of a chain
 * of curves came with a handle at each end that bent nothing (audit gp34-71). A lock does not come along, as at the paste.
 */
export function copySketchSelection(profile: SketchProfile, selection: SketchClipboardSelection): SketchClipboard | null {
  const copied = copySketchPartsAsTheyAre(profile, selection);
  if (!copied) return null;
  const pointIds = new Set(copied.points.map((point) => point.id));
  const leftBehind = profile.segments.filter((segment) => pointIds.has(segment.startId) !== pointIds.has(segment.endId));
  if (!leftBehind.length) return copied;
  const cleaned = removeSketchSegments({ points: copied.points.map(({ locked: _locked, ...point }) => point), segments: [...copied.segments, ...leftBehind] }, leftBehind.map((segment) => segment.id));
  const { points, segments } = preserveOpenPathDirections(profile, cleaned);
  return { ...copied, points, segments };
}

/** The same with every handle the points have: Mirror joins its copy to the points on the axis, where the sides left behind still bend by them. */
export function copySketchPartsAsTheyAre(profile: SketchProfile, selection: SketchClipboardSelection): SketchClipboard | null {
  if (!selection) return null;
  const selectedPointIds = selection.kind === "point" ? [selection.id] : selection.kind === "multiple" ? selection.pointIds : [];
  const selectedSegmentIds = new Set(selection.kind === "segment" ? [selection.id] : selection.kind === "multiple" ? selection.segmentIds : []);
  const selectedImageIds = new Set(selection.kind === "image" ? [selection.id] : selection.kind === "multiple" ? selection.imageIds ?? [] : []);

  const pointIds = new Set(selectedPointIds);
  profile.segments.forEach((segment) => {
    if (!selectedSegmentIds.has(segment.id)) return;
    pointIds.add(segment.startId);
    pointIds.add(segment.endId);
  });
  const points = profile.points.filter((point) => pointIds.has(point.id));
  const copiedPointIds = new Set(points.map((point) => point.id));
  const segments = profile.segments.filter((segment) => copiedPointIds.has(segment.startId) && copiedPointIds.has(segment.endId));
  const images = (profile.images ?? []).filter((image) => selectedImageIds.has(image.id));
  if (points.length === 0 && images.length === 0) return null;
  return structuredClone({ points, segments, images });
}

/**
 * The profile with a copy of the clipboard moved by the offset added as it is, no crossing lines split: cheap enough
 * for a preview at every pointer move (#2951).
 */
export function appendSketchClipboard(
  profile: SketchProfile,
  clipboard: SketchClipboard,
  offset: { x: number; z: number },
  createId: IdFactory,
) {
  const shift = (value: { x: number; z: number }) => ({ x: value.x + offset.x, z: value.z + offset.z });
  const pointIdMap = new Map(clipboard.points.map((point) => [point.id, createId("sketch-point")]));
  // A copy is free to move, as a pasted picture is: the lock of a locked outline stays with the original
  // (Antigravity round 26).
  const points = clipboard.points.map(({ locked: _locked, ...point }) => ({
    ...point,
    ...shift(point),
    id: pointIdMap.get(point.id)!,
    handleIn: point.handleIn ? shift(point.handleIn) : undefined,
    handleOut: point.handleOut ? shift(point.handleOut) : undefined,
  }));
  const segments = clipboard.segments.flatMap((segment) => {
    const startId = pointIdMap.get(segment.startId);
    const endId = pointIdMap.get(segment.endId);
    return startId && endId ? [{ ...segment, id: createId("sketch-segment"), startId, endId }] : [];
  });
  const images = clipboard.images.map((image) => ({ ...image, ...shift(image), id: createId("sketch-image"), locked: false }));
  return {
    profile: {
      ...profile,
      points: [...profile.points, ...points],
      segments: [...profile.segments, ...segments],
      images: [...(profile.images ?? []), ...images],
    },
    points,
    segments,
    images,
  };
}

/**
 * Whether splitting straight-line crossings on `appended` (from `appendSketchClipboard`) would alter a locked outline
 * of `profile`. Runs `addLineIntersectionPoints` only on straight segments whose boxes overlap a locked straight
 * segment, so large Alt-drag copy previews stay fast even when a locked outline sits elsewhere in the sketch.
 */
export function appendedCopyChangesLockedOutline(profile: SketchProfile, appended: SketchProfile): boolean {
  const lockedIds = new Set<string>();
  for (const point of profile.points) if (point.locked) lockedIds.add(point.id);
  if (!lockedIds.size) return false;

  const pointById = new Map<string, SketchPoint>();
  for (const point of appended.points) pointById.set(point.id, point);
  type LineBox = { segment: SketchSegment; minX: number; maxX: number; minZ: number; maxZ: number };
  const makeBox = (segment: SketchSegment): LineBox | null => {
    if ((segment.kind && segment.kind !== "line") || segment.construction) return null;
    const a = pointById.get(segment.startId);
    const b = pointById.get(segment.endId);
    if (!a || !b) return null;
    // Slightly wider than ENDPOINT_EPSILON (1e-7) so every pair lineCandidatePairs considers is kept.
    const pad = 1e-6 * (Math.abs(b.x - a.x) + Math.abs(b.z - a.z) + 1);
    const minX = Math.min(a.x, b.x) - pad;
    const maxX = Math.max(a.x, b.x) + pad;
    const minZ = Math.min(a.z, b.z) - pad;
    const maxZ = Math.max(a.z, b.z) + pad;
    if (!Number.isFinite(minX) || !Number.isFinite(maxX) || !Number.isFinite(minZ) || !Number.isFinite(maxZ)) return null;
    return { segment, minX, maxX, minZ, maxZ };
  };

  const lockedBoxes: LineBox[] = [];
  let unionMinX = Infinity;
  let unionMaxX = -Infinity;
  let unionMinZ = Infinity;
  let unionMaxZ = -Infinity;
  for (const segment of profile.segments) {
    if (!lockedIds.has(segment.startId) || !lockedIds.has(segment.endId)) continue;
    const box = makeBox(segment);
    if (!box) continue;
    lockedBoxes.push(box);
    if (box.minX < unionMinX) unionMinX = box.minX;
    if (box.maxX > unionMaxX) unionMaxX = box.maxX;
    if (box.minZ < unionMinZ) unionMinZ = box.minZ;
    if (box.maxZ > unionMaxZ) unionMaxZ = box.maxZ;
  }
  if (!lockedBoxes.length) return false;

  const lockedSegmentIds = new Set(lockedBoxes.map((entry) => entry.segment.id));
  const candidates: SketchSegment[] = [];
  let hasExternalOverlap = false;
  for (const segment of appended.segments) {
    if (lockedSegmentIds.has(segment.id)) {
      candidates.push(segment);
      continue;
    }
    if ((segment.kind && segment.kind !== "line") || segment.construction) continue;
    const a = pointById.get(segment.startId);
    const b = pointById.get(segment.endId);
    if (!a || !b) continue;
    const pad = 1e-6 * (Math.abs(b.x - a.x) + Math.abs(b.z - a.z) + 1);
    const minX = (a.x < b.x ? a.x : b.x) - pad;
    const maxX = (a.x > b.x ? a.x : b.x) + pad;
    const minZ = (a.z < b.z ? a.z : b.z) - pad;
    const maxZ = (a.z > b.z ? a.z : b.z) + pad;
    if (maxX < unionMinX || minX > unionMaxX || maxZ < unionMinZ || minZ > unionMaxZ) continue;
    if (!Number.isFinite(minX) || !Number.isFinite(maxX) || !Number.isFinite(minZ) || !Number.isFinite(maxZ)) continue;
    for (const locked of lockedBoxes) {
      if (minX <= locked.maxX && maxX >= locked.minX && minZ <= locked.maxZ && maxZ >= locked.minZ) {
        candidates.push(segment);
        hasExternalOverlap = true;
        break;
      }
    }
  }
  if (!hasExternalOverlap) {
    let lockedPairOverlaps = false;
    for (let i = 0; i < lockedBoxes.length && !lockedPairOverlaps; i += 1) {
      const a = lockedBoxes[i];
      for (let j = i + 1; j < lockedBoxes.length; j += 1) {
        const b = lockedBoxes[j];
        if (
          a.segment.startId !== b.segment.startId && a.segment.startId !== b.segment.endId
          && a.segment.endId !== b.segment.startId && a.segment.endId !== b.segment.endId
          && a.minX <= b.maxX && a.maxX >= b.minX && a.minZ <= b.maxZ && a.maxZ >= b.minZ
        ) {
          lockedPairOverlaps = true;
          break;
        }
      }
    }
    if (!lockedPairOverlaps) return false;
  }

  const subsetPointIds = new Set<string>();
  for (const segment of candidates) {
    subsetPointIds.add(segment.startId);
    subsetPointIds.add(segment.endId);
  }
  const subsetPoints = appended.points.filter((point) => subsetPointIds.has(point.id));
  let count = 0;
  const refined = addLineIntersectionPoints(
    { points: subsetPoints, segments: candidates },
    (prefix) => `lock-check-${prefix}-${count++}`,
  );
  const lockedBefore: SketchProfile = {
    points: subsetPoints.filter((point) => lockedIds.has(point.id)),
    segments: lockedBoxes.map((entry) => entry.segment),
  };
  return changesLockedOutline(lockedBefore, refined);
}

/**
 * Adds a fresh copy of the clipboard to the profile, moved by the offset.
 * Returns the new profile and the ids of what was added, to select them.
 * Copied images come unlocked: a locked copy could not be moved off the original.
 *
 * Lines that cross get split here already, as every sketch commit does, so the
 * selection covers each piece of the pasted lines: the split keeps a line's
 * pieces in its place in the list, and the pasted lines come last.
 */
export function pasteSketchClipboard(
  profile: SketchProfile,
  clipboard: SketchClipboard,
  offset: { x: number; z: number },
  createId: IdFactory,
) {
  const { profile: appended, points, segments, images } = appendSketchClipboard(profile, clipboard, offset, createId);
  const next = addLineIntersectionPoints(appended, createId);
  // Only copied points and crossing points lying on a pasted line belong to the selection
  // (existing unsplit crossings elsewhere in the profile may also be refined by addLineIntersectionPoints).
  const existingPointIds = new Set(profile.points.map((point) => point.id));
  const firstPasted = segments.length ? next.segments.findIndex((segment) => segment.id === segments[0].id) : -1;
  const pastedSegments = firstPasted < 0 ? [] : next.segments.slice(firstPasted);
  const pastedPointIds = new Set(points.map((point) => point.id));
  for (const segment of pastedSegments) {
    if (!existingPointIds.has(segment.startId)) pastedPointIds.add(segment.startId);
    if (!existingPointIds.has(segment.endId)) pastedPointIds.add(segment.endId);
  }
  return {
    profile: next,
    pointIds: next.points.filter((point) => pastedPointIds.has(point.id)).map((point) => point.id),
    segmentIds: pastedSegments.map((segment) => segment.id),
    imageIds: images.map((image) => image.id),
  };
}

function cubicAt(start: Vec, first: Vec, second: Vec, end: Vec, amount: number): Vec {
  const inverse = 1 - amount;
  return {
    x: inverse ** 3 * start.x + 3 * inverse ** 2 * amount * first.x + 3 * inverse * amount ** 2 * second.x + amount ** 3 * end.x,
    z: inverse ** 3 * start.z + 3 * inverse ** 2 * amount * first.z + 3 * inverse * amount ** 2 * second.z + amount ** 3 * end.z,
  };
}

function edge(from: Vec, to: Vec): Edge {
  return { from, to, minX: Math.min(from.x, to.x), maxX: Math.max(from.x, to.x), minZ: Math.min(from.z, to.z), maxZ: Math.max(from.z, to.z) };
}

/** The outline as straight pieces, curves flattened; a lone point is a piece of no length. */
function outlineEdges(points: SketchPoint[], segments: SketchSegment[]) {
  const pointById = new Map(points.map((point) => [point.id, point]));
  const edges: Edge[] = [];
  const connected = new Set<string>();
  segments.forEach((segment) => {
    const start = pointById.get(segment.startId);
    const end = pointById.get(segment.endId);
    if (!start || !end) return;
    connected.add(start.id);
    connected.add(end.id);
    if ((segment.kind ?? "line") === "line" || !start.handleOut || !end.handleIn) {
      edges.push(edge(start, end));
      return;
    }
    let previous: Vec = start;
    for (let index = 1; index <= CURVE_SAMPLES; index += 1) {
      const next = cubicAt(start, start.handleOut, end.handleIn, end, index / CURVE_SAMPLES);
      edges.push(edge(previous, next));
      previous = next;
    }
  });
  points.forEach((point) => {
    if (!connected.has(point.id)) edges.push(edge(point, point));
  });
  return edges;
}

function pointSegmentDistance(point: Vec, from: Vec, to: Vec) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const lengthSquared = dx * dx + dz * dz;
  const amount = lengthSquared > 0 ? Math.min(1, Math.max(0, ((point.x - from.x) * dx + (point.z - from.z) * dz) / lengthSquared)) : 0;
  return Math.hypot(point.x - (from.x + amount * dx), point.z - (from.z + amount * dz));
}

function edgesCross(a: Edge, b: Edge) {
  const side = (origin: Vec, to: Vec, point: Vec) => (to.x - origin.x) * (point.z - origin.z) - (to.z - origin.z) * (point.x - origin.x);
  const first = side(b.from, b.to, a.from);
  const second = side(b.from, b.to, a.to);
  const third = side(a.from, a.to, b.from);
  const fourth = side(a.from, a.to, b.to);
  return ((first > 0 && second < 0) || (first < 0 && second > 0)) && ((third > 0 && fourth < 0) || (third < 0 && fourth > 0));
}

function edgesTouch(a: Edge, b: Edge, clearance: number) {
  if (a.maxX + clearance < b.minX || b.maxX + clearance < a.minX || a.maxZ + clearance < b.minZ || b.maxZ + clearance < a.minZ) return false;
  if (edgesCross(a, b)) return true;
  return Math.min(
    pointSegmentDistance(a.from, b.from, b.to),
    pointSegmentDistance(a.to, b.from, b.to),
    pointSegmentDistance(b.from, a.from, a.to),
    pointSegmentDistance(b.to, a.from, a.to),
  ) < clearance;
}

function edgeBounds(edges: Edge[]): Bounds | null {
  if (!edges.length) return null;
  // A loop, not Math.min(...list): a pasted logo or trace has more edges than a call takes (round 31).
  const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  edges.forEach((entry) => {
    if (entry.minX < bounds.minX) bounds.minX = entry.minX;
    if (entry.maxX > bounds.maxX) bounds.maxX = entry.maxX;
    if (entry.minZ < bounds.minZ) bounds.minZ = entry.minZ;
    if (entry.maxZ > bounds.maxZ) bounds.maxZ = entry.maxZ;
  });
  return bounds;
}

/**
 * Where a paste or duplicate goes. Every sketch commit splits straight lines
 * where they cross and joins them there, so a copy that lands on existing
 * lines would be welded to them and hard to pull apart again. The copy is
 * therefore moved by whole multiples of its own size plus a gap - right, then
 * below, then diagonally, then the other ways round, one ring further out each
 * time - to the first spot where no line of it comes near an existing one and
 * it stays on the sketch plate. Images are only kept clear of the source, as
 * they never join anything. With no free spot, the copy goes right of its source.
 */
export function freeSketchPasteOffset(profile: SketchProfile, clipboard: SketchClipboard, plate?: Bounds, gridStep = 0): Vec {
  const offsetStep = pasteOffsetStep(gridStep);
  const roundUp = (value: number) => Number((Math.ceil((value - 1e-6) / offsetStep) * offsetStep).toFixed(6));
  const gap = roundUp(SKETCH_PASTE_GAP);
  const pastedEdges = outlineEdges(clipboard.points, clipboard.segments);
  const imageEdges = clipboard.images.flatMap((image) => [
    edge({ x: image.x - image.width / 2, z: image.z - image.depth / 2 }, { x: image.x + image.width / 2, z: image.z + image.depth / 2 }),
  ]);
  const extent = edgeBounds([...pastedEdges, ...imageEdges]);
  if (!extent) return { x: gap, z: gap };
  const stepX = roundUp(extent.maxX - extent.minX + SKETCH_PASTE_GAP);
  const stepZ = roundUp(extent.maxZ - extent.minZ + SKETCH_PASTE_GAP);
  // Sort both edge lists once by minX so each candidate checks touching pairs in a sweep instead of O(n * m).
  const sortedPasted = [...pastedEdges].sort((a, b) => a.minX - b.minX);
  const existingEdges = outlineEdges(profile.points, profile.segments).sort((a, b) => a.minX - b.minX);

  // A picture copied alone may lie over others, but not exactly on one of its size: the second paste lay on the first
  // and looked as if nothing had happened (audit gp34-71).
  const hidesPicture = (offset: Vec) => clipboard.images.some((image) => (profile.images ?? []).some((other) =>
    Math.abs(image.x + offset.x - other.x) < 1e-6 && Math.abs(image.z + offset.z - other.z) < 1e-6
    && Math.abs(image.width - other.width) < 1e-6 && Math.abs(image.depth - other.depth) < 1e-6));

  const fits = (offset: Vec) => {
    if (plate && (
      extent.minX + offset.x < plate.minX || extent.maxX + offset.x > plate.maxX ||
      extent.minZ + offset.z < plate.minZ || extent.maxZ + offset.z > plate.maxZ
    )) return false;
    const moved = sortedPasted.map((entry) => edge(
      { x: entry.from.x + offset.x, z: entry.from.z + offset.z },
      { x: entry.to.x + offset.x, z: entry.to.z + offset.z },
    ));
    const movedBounds = edgeBounds(moved);
    if (!movedBounds) return !hidesPicture(offset);
    const nearby = existingEdges.filter((entry) =>
      entry.maxX + PASTE_CLEARANCE >= movedBounds.minX && entry.minX - PASTE_CLEARANCE <= movedBounds.maxX &&
      entry.maxZ + PASTE_CLEARANCE >= movedBounds.minZ && entry.minZ - PASTE_CLEARANCE <= movedBounds.maxZ);
    const active: Edge[] = [];
    let cursor = 0;
    for (const pasted of moved) {
      const limitX = pasted.maxX + PASTE_CLEARANCE;
      while (cursor < nearby.length && nearby[cursor].minX <= limitX) {
        active.push(nearby[cursor]);
        cursor += 1;
      }
      let write = 0;
      for (let index = 0; index < active.length; index += 1) {
        const existing = active[index];
        if (existing.maxX + PASTE_CLEARANCE < pasted.minX) continue;
        active[write] = existing;
        write += 1;
        if (edgesTouch(pasted, existing, PASTE_CLEARANCE)) return false;
      }
      active.length = write;
    }
    return true;
  };

  for (let ring = 1; ring <= PASTE_SEARCH_RINGS; ring += 1) {
    const x = ring * stepX;
    const z = ring * stepZ;
    const candidates = [{ x, z: 0 }, { x: 0, z }, { x, z }, { x: -x, z: 0 }, { x: 0, z: -z }, { x: -x, z }, { x, z: -z }, { x: -x, z: -z }];
    const free = candidates.find(fits);
    if (free) return free;
  }
  const beside = { x: stepX, z: 0 };
  // Too large for a second place on the plate: each further copy of a picture lies a gap further along both ways.
  for (let left = (profile.images?.length ?? 0) * clipboard.images.length; left > 0 && !pastedEdges.length && hidesPicture(beside); left -= 1) {
    beside.x += gap;
    beside.z += gap;
  }
  return beside;
}
