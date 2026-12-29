import { isConstructionSegment } from "@/lib/sketchConstruction";
import type { SketchPoint, SketchProfile } from "@/types/layerling";

export function cloneSketchProfile(profile: SketchProfile): SketchProfile {
  return {
    points: profile.points.map((point) => ({
      ...point,
      handleIn: point.handleIn ? { ...point.handleIn } : undefined,
      handleOut: point.handleOut ? { ...point.handleOut } : undefined,
    })),
    segments: profile.segments.map((segment) => ({ ...segment })),
    images: (profile.images ?? []).map((image) => ({ ...image })),
    ...(profile.stroke ? { stroke: { ...profile.stroke } } : {}),
    ...(profile.silhouette ? { silhouette: true } : {}),
    ...(profile.keyring ? { keyring: { ...profile.keyring } } : {}),
    ...(profile.flush ? { flush: { ...profile.flush, ...(profile.flush.pocket ? { pocket: { ...profile.flush.pocket } } : {}) } } : {}),
    ...(profile.inset ? { inset: { ...profile.inset } } : {}),
    ...(profile.back ? { back: { ...profile.back } } : {}),
    ...(profile.backFill ? { backFill: true } : {}),
    ...(profile.sweepAnchor && profile.sweepAnchor !== "center" ? { sweepAnchor: profile.sweepAnchor } : {}),
    ...(profile.sweepEndSize !== undefined && profile.sweepEndSize !== 100 ? { sweepEndSize: profile.sweepEndSize } : {}),
    ...(profile.notes ? { notes: profile.notes.map((note) => ({ ...note })) } : {}),
  };
}

export type OrderedSketchStep = { segment: SketchProfile["segments"][number]; from: SketchPoint; to: SketchPoint };
export type OrderedSketchPath = { points: SketchPoint[]; steps: OrderedSketchStep[]; closed: boolean };

/**
 * The sketch as paths walked from point to point. The outline and the construction lines are walked
 * apart, the outline first: a construction line that meets a corner is a helper beside the outline,
 * not a branch of it - walked as one, it opened a closed outline at that corner. A sketch without
 * construction lines gives the paths it always gave.
 */
export function orderedSketchPaths(profile: SketchProfile): OrderedSketchPath[] {
  if (!profile.segments.some(isConstructionSegment)) return walkedSketchPaths(profile, profile.segments);
  return [
    ...walkedSketchPaths(profile, profile.segments.filter((segment) => !isConstructionSegment(segment))),
    ...walkedSketchPaths(profile, profile.segments.filter(isConstructionSegment)),
  ];
}

function walkedSketchPaths(profile: SketchProfile, segments: SketchProfile["segments"]): OrderedSketchPath[] {
  const pointById = new Map(profile.points.map((point) => [point.id, point]));
  const adjacency = new Map<string, Array<{ pointId: string; segment: SketchProfile["segments"][number] }>>();
  profile.points.forEach((point) => adjacency.set(point.id, []));
  const validSegments = segments.filter((segment) => {
    if (!pointById.has(segment.startId) || !pointById.has(segment.endId) || segment.startId === segment.endId) return;
    adjacency.get(segment.startId)?.push({ pointId: segment.endId, segment });
    adjacency.get(segment.endId)?.push({ pointId: segment.startId, segment });
    return true;
  });
  const unvisited = new Set(validSegments.map((segment) => segment.id));
  const paths: OrderedSketchPath[] = [];
  while (unvisited.size > 0) {
    const seedId = unvisited.values().next().value as string | undefined;
    const seed = validSegments.find((segment) => segment.id === seedId);
    if (!seed) break;
    const componentIds = new Set<string>();
    const queue = [seed.startId, seed.endId];
    while (queue.length > 0) {
      const id = queue.pop();
      if (!id || componentIds.has(id)) continue;
      componentIds.add(id);
      adjacency.get(id)?.forEach((entry) => queue.push(entry.pointId));
    }
    const startId = [...componentIds].find((id) => (adjacency.get(id)?.filter((entry) => unvisited.has(entry.segment.id)).length ?? 0) === 1) ?? seed.startId;
    const first = pointById.get(startId);
    if (!first) {
      unvisited.delete(seed.id);
      continue;
    }
    const points = [first];
    const steps: OrderedSketchStep[] = [];
    let currentId = startId;
    for (let guard = 0; guard <= validSegments.length; guard += 1) {
      const edge = adjacency.get(currentId)?.find((entry) => unvisited.has(entry.segment.id));
      if (!edge) break;
      const from = pointById.get(currentId);
      const to = pointById.get(edge.pointId);
      if (!from || !to) break;
      unvisited.delete(edge.segment.id);
      steps.push({ segment: edge.segment, from, to });
      currentId = to.id;
      if (currentId === startId) break;
      points.push(to);
    }
    paths.push({ points, steps, closed: currentId === startId && steps.length >= 3 });
  }
  return paths;
}

/**
 * Whether the walk passes point `index` in the direction its segments are stored: the step
 * leaving it starts there, or (at the end of an open path) the step arriving ends there.
 */
function pathRunsWithSegments(steps: readonly OrderedSketchStep[], index: number, closed: boolean) {
  const leaving = closed ? steps[index % steps.length] : steps[index];
  if (leaving) return leaving.segment.startId === leaving.from.id;
  const arriving = steps[index - 1];
  return arriving ? arriving.segment.endId === arriving.to.id : true;
}

/**
 * Lays the handles of every point that sits on a smooth curve through its neighbours. Points
 * that only touch lines and Bezier curves keep what they have: a circle, an arc or a line
 * drawn earlier must not change when another smooth curve is added elsewhere.
 */
export function withSmoothSketchHandles(profile: SketchProfile, onlyPointIds?: ReadonlySet<string>) {
  const next = cloneSketchProfile(profile);
  const points = new Map(next.points.map((point) => [point.id, point]));
  // The handles of a point on the outline belong to the outline: a path of construction lines through
  // it lays them only where the outline has straight lines alone and did not lay them itself.
  const outlineCurveIds = new Set(next.segments.flatMap((segment) =>
    !isConstructionSegment(segment) && (segment.kind ?? "line") !== "line" ? [segment.startId, segment.endId] : []));
  const laidIds = new Set<string>();
  orderedSketchPaths(next).forEach((path) => {
    const construction = path.steps.length > 0 && isConstructionSegment(path.steps[0].segment);
    // Which points: the ones asked for (the point button), or those on a smooth curve being drawn.
    const smoothPointIds = new Set<string>(onlyPointIds ?? []);
    if (!onlyPointIds) {
      path.steps.forEach((step) => {
        if (step.segment.kind !== "smooth") return;
        smoothPointIds.add(step.from.id);
        smoothPointIds.add(step.to.id);
      });
    }
    path.points.forEach((sourcePoint, index) => {
      if (!smoothPointIds.has(sourcePoint.id)) return;
      if (construction && (laidIds.has(sourcePoint.id) || outlineCurveIds.has(sourcePoint.id))) return;
      const point = points.get(sourcePoint.id);
      // A locked point keeps its handles: laying them anew changed a locked outline, and the new curve or the
      // deletion elsewhere was refused because of it (Antigravity round 26).
      if (!point || point.locked) return;
      laidIds.add(sourcePoint.id);
      const previous = path.closed ? path.points[(index - 1 + path.points.length) % path.points.length] : path.points[Math.max(0, index - 1)];
      const following = path.closed ? path.points[(index + 1) % path.points.length] : path.points[Math.min(path.points.length - 1, index + 1)];
      // The tangent runs the way the path is walked. A handle, though, belongs to a segment as it
      // is stored: the out handle to the one that starts at the point, the in handle to the one
      // that ends there (curveControls). The walk often starts at the last point drawn, so its
      // direction is turned around and the handles must be too - otherwise every point of a
      // smooth curve made a loop (#199).
      const walkedForward = pathRunsWithSegments(path.steps, index, path.closed);
      const sign = walkedForward ? 1 : -1;
      const tangentX = (sign * (following.x - previous.x)) / 6;
      const tangentZ = (sign * (following.z - previous.z)) / 6;
      point.handleIn = { x: point.x - tangentX, z: point.z - tangentZ };
      point.handleOut = { x: point.x + tangentX, z: point.z + tangentZ };
      point.mode = "smooth";
    });
  });
  return next;
}

/**
 * After a point was deleted: lays the handles again only of its former neighbours that sit on a smooth
 * curve. Every other point keeps its handles - handles dragged by hand elsewhere in the outline used to be
 * laid anew too, and the whole curve changed far from the deleted point (forum, 621213).
 */
export function withSmoothHandlesAfterRemoval(before: SketchProfile, after: SketchProfile, removedId: string) {
  const neighbours = new Set(before.segments.flatMap((segment) =>
    segment.startId === removedId ? [segment.endId] : segment.endId === removedId ? [segment.startId] : []));
  const onSmoothCurve = new Set(after.segments.flatMap((segment) => segment.kind === "smooth" ? [segment.startId, segment.endId] : []));
  const ids = new Set([...neighbours].filter((id) => onSmoothCurve.has(id)));
  return ids.size ? withSmoothSketchHandles(after, ids) : after;
}

/**
 * A curved segment is drawn only when both of its ends have the handle that faces it (the start's
 * out handle, the end's in handle). Gives each curved segment among `segmentIds` the ones it lacks,
 * a third of the way along the segment, so it first looks straight and the handles can be dragged.
 * Handles that exist stay as they are.
 */
export function withSegmentHandles(profile: SketchProfile, segmentIds: ReadonlySet<string>) {
  const next = cloneSketchProfile(profile);
  const points = new Map(next.points.map((point) => [point.id, point]));
  next.segments.forEach((segment) => {
    if (!segmentIds.has(segment.id) || (segment.kind ?? "line") === "line") return;
    const start = points.get(segment.startId);
    const end = points.get(segment.endId);
    if (!start || !end) return;
    const dx = (end.x - start.x) / 3;
    const dz = (end.z - start.z) / 3;
    if (!start.locked && !start.handleOut) start.handleOut = { x: start.x + dx, z: start.z + dz };
    if (!end.locked && !end.handleIn) end.handleIn = { x: end.x - dx, z: end.z - dz };
  });
  return next;
}

/**
 * Lines up a point's two handles for a smooth point (#347): both on one line through the point, each
 * keeping its own length, in the direction the two handles share (from the in handle to the out handle).
 * A corner with two broken handles then turns smooth on the spot instead of only changing its name.
 * Null when the handles point the same way from the point and give no direction to line up along.
 */
export function alignedSmoothHandles(point: Pick<SketchPoint, "x" | "z" | "handleIn" | "handleOut">) {
  if (!point.handleIn || !point.handleOut) return null;
  const inLength = Math.hypot(point.handleIn.x - point.x, point.handleIn.z - point.z);
  const outLength = Math.hypot(point.handleOut.x - point.x, point.handleOut.z - point.z);
  const dx = point.handleOut.x - point.handleIn.x;
  const dz = point.handleOut.z - point.handleIn.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-9 || inLength < 1e-9 || outLength < 1e-9) return null;
  const ux = dx / length;
  const uz = dz / length;
  return {
    handleIn: { x: point.x - ux * inLength, z: point.z - uz * inLength },
    handleOut: { x: point.x + ux * outLength, z: point.z + uz * outLength },
  };
}

/**
 * Sides drawn with the Smooth Curve tool have their handles laid anew whenever another smooth curve is added or a
 * neighbour point is deleted, which would undo a split or flip at these points; they keep their shape but become
 * plain curves, as when points are split (Antigravity rounds 1 and 2). Sides whose two ends are both locked stay,
 * a locked outline does not change. Changes `profile` in place (a clone).
 */
export function withoutSmoothSidesAt(profile: SketchProfile, pointIds: ReadonlySet<string>) {
  if (!pointIds.size) return;
  const locked = new Set(profile.points.filter((point) => point.locked).map((point) => point.id));
  profile.segments = profile.segments.map((entry) =>
    entry.kind === "smooth" && (pointIds.has(entry.startId) || pointIds.has(entry.endId)) && !(locked.has(entry.startId) && locked.has(entry.endId))
      ? { ...entry, kind: "bezier" as const }
      : entry);
}

/**
 * Tidies the points at which curved sides stopped being curves (straightened, turned into lines by a corner, or
 * deleted), in place on a clone: a handle no curved side starts or ends at any longer is a dangling one and goes;
 * the other smooth sides at these points keep their shape as plain curves, or the next smooth curve would lay the
 * handles anew and turn the points back to smooth (Antigravity round 2); a point left without handles is a corner,
 * and a smooth one left with a single handle has nothing to mirror, so it is split - the shape of the point shows
 * its kind (Discussion #2625, Antigravity round 1). Shared by straightening a side, the corner mode and deleting
 * sides (Antigravity round 36).
 */
export function tidyFreedSketchPoints(profile: SketchProfile, pointIds: ReadonlySet<string>) {
  if (!pointIds.size) return;
  const curved = (pointId: string, role: "start" | "end") => profile.segments.some((entry) =>
    (entry.kind ?? "line") !== "line" && (role === "start" ? entry.startId === pointId : entry.endId === pointId));
  const points = profile.points.filter((point) => pointIds.has(point.id) && !point.locked);
  for (const point of points) {
    if (!curved(point.id, "start")) point.handleOut = undefined;
    if (!curved(point.id, "end")) point.handleIn = undefined;
  }
  withoutSmoothSidesAt(profile, pointIds);
  for (const point of points) {
    if (!point.handleIn && !point.handleOut) point.mode = "corner";
    else if (point.mode === "smooth" && (!point.handleIn || !point.handleOut)) point.mode = "split";
  }
}

/** One point turned corner, smooth or split; null when the point is gone. */
export function sketchWithPointMode(profile: SketchProfile, id: string, mode: "corner" | "smooth" | "split"): SketchProfile | null {
  let next = cloneSketchProfile(profile);
  const point = next.points.find((entry) => entry.id === id);
  if (!point) return null;
  point.mode = mode;
  if (mode === "corner") {
    point.handleIn = undefined;
    point.handleOut = undefined;
    // The far ends of the sides that were curves lose the handles only these sides used, and their smooth mode
    // where it no longer applies (Antigravity round 36).
    const farEnds = new Set<string>();
    next.segments = next.segments.map((segment) => {
      if (segment.startId !== id && segment.endId !== id) return segment;
      if ((segment.kind ?? "line") !== "line") farEnds.add(segment.startId === id ? segment.endId : segment.startId);
      return { ...segment, kind: "line" };
    });
    farEnds.delete(id);
    tidyFreedSketchPoints(next, farEnds);
  } else {
    // On the outline only its own sides turn into curves: a construction line that meets the point stays the
    // straight helper it is. A point that only construction lines use (a sweep path) bends those.
    const onOutline = next.segments.some((segment) => !isConstructionSegment(segment) && (segment.startId === id || segment.endId === id));
    const pointById = new Map(next.points.map((entry) => [entry.id, entry]));
    const bends = (segment: SketchProfile["segments"][number]) => {
      if (segment.startId !== id && segment.endId !== id) return false;
      if (onOutline && isConstructionSegment(segment) && (segment.kind ?? "line") === "line") return false;
      if (!point.locked) {
        const start = pointById.get(segment.startId);
        const end = pointById.get(segment.endId);
        if ((start?.locked && !start.handleOut) || (end?.locked && !end.handleIn)) return false;
      }
      return true;
    };
    next.segments = next.segments.map((segment) => bends(segment) ? { ...segment, kind: "bezier" } : segment);
    // The point's own handles along its neighbours; the segments around it then need the handle at
    // their other end too, or they would stay straight.
    // A point that already has two handles keeps their lengths; as a smooth point they are lined up (#347).
    const aligned = mode === "smooth" ? alignedSmoothHandles(point) : null;
    if (aligned) {
      point.handleIn = aligned.handleIn;
      point.handleOut = aligned.handleOut;
    } else if (!point.handleIn || !point.handleOut || mode === "smooth") next = withSmoothSketchHandles(next, new Set([id]));
    next = withSegmentHandles(next, new Set(next.segments.filter(bends).map((segment) => segment.id)));
    const updated = next.points.find((entry) => entry.id === id);
    if (updated) updated.mode = mode;
  }
  return next;
}

function hasRealHandle(point: Pick<SketchPoint, "x" | "z">, handle?: { x: number; z: number }) {
  return Boolean(handle && (Math.abs(handle.x - point.x) >= 1e-9 || Math.abs(handle.z - point.z) >= 1e-9));
}

/**
 * Whether a point in a multi-point selection can have its handles split (#2530) without turning a
 * sharp corner between straight lines into a curve. Locked points, points already split, and points
 * with no real handles are skipped. So is a corner with handles (a pie slice, a rounded corner): its handles
 * are not coupled, so splitting them changed nothing but made an undo step (Antigravity round 28).
 */
export function canSplitSketchPoint(point: Pick<SketchPoint, "x" | "z" | "handleIn" | "handleOut" | "mode" | "locked">): boolean {
  if (point.locked || point.mode !== "smooth") return false;
  return hasRealHandle(point, point.handleIn) || hasRealHandle(point, point.handleOut);
}

/**
 * Splits handles on every eligible point in `ids` in one step (#2530). Existing handles keep their
 * exact positions so the shape does not change; adjacent `smooth` segments become `bezier` so later
 * point edits do not re-smooth the split handles, while straight `line` segments stay untouched.
 * Sharp corners without real handles, locked points, and points already split are skipped.
 * Returns null when nothing changes.
 */
export function sketchWithSplitPoints(profile: SketchProfile, ids: readonly string[]): SketchProfile | null {
  const targetIds = new Set(ids);
  if (!targetIds.size) return null;
  const splitIds = new Set<string>();
  const next = cloneSketchProfile(profile);
  for (const point of next.points) {
    if (!targetIds.has(point.id) || !canSplitSketchPoint(point)) continue;
    point.mode = "split";
    splitIds.add(point.id);
  }
  if (!splitIds.size) return null;
  next.segments = next.segments.map((segment) =>
    segment.kind === "smooth" && (splitIds.has(segment.startId) || splitIds.has(segment.endId))
      ? { ...segment, kind: "bezier" }
      : segment,
  );
  return next;
}
