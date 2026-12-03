import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

/**
 * Lining up outlines in a sketch (#836), as Align does with bodies in the 3D editor: two circles centred on
 * each other become a ring. An outline is the selected points that hang together by lines; each moves as a
 * whole, so it keeps its shape. The edges and middles are those of the outline, curved sides included, as the
 * selection frame shows them. In the sketch, top is the smaller z, the way the frame is drawn.
 */
export type SketchAlignMode = "left" | "centerX" | "right" | "top" | "centerZ" | "bottom";

type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };

/** Where a cubic from p0 to p3 turns back along one axis (B'(t) = 0 inside the curve), each handed to `include`. */
function includeCubicTurns(p0: number, p1: number, p2: number, p3: number, include: (value: number) => void) {
  const a = -p0 + 3 * p1 - 3 * p2 + p3;
  const b = 2 * (p0 - 2 * p1 + p2);
  const c = p1 - p0;
  const at = (t: number) => {
    if (!(t > 0 && t < 1)) return;
    const u = 1 - t;
    include(u ** 3 * p0 + 3 * u ** 2 * t * p1 + 3 * u * t ** 2 * p2 + t ** 3 * p3);
  };
  if (Math.abs(a) < 1e-12) {
    if (Math.abs(b) > 1e-12) at(-c / b);
    return;
  }
  const disc = b * b - 4 * a * c;
  if (disc < 0) return;
  const root = Math.sqrt(disc);
  at((-b - root) / (2 * a));
  at((-b + root) / (2 * a));
}

/**
 * The box round the points, with every curved side between two of them: a curve bowing out past its ends reaches
 * further than its points (a circle turned by 45 degrees, a two-point lens). Without curves it is the points' box.
 */
export function sketchPointsBounds(points: readonly SketchPoint[], segments: readonly SketchSegment[] = []): Bounds {
  const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  const includeX = (x: number) => {
    if (x < bounds.minX) bounds.minX = x;
    if (x > bounds.maxX) bounds.maxX = x;
  };
  const includeZ = (z: number) => {
    if (z < bounds.minZ) bounds.minZ = z;
    if (z > bounds.maxZ) bounds.maxZ = z;
  };
  const byId = new Map<string, SketchPoint>();
  for (const point of points) {
    byId.set(point.id, point);
    includeX(point.x);
    includeZ(point.z);
  }
  for (const segment of segments) {
    if ((segment.kind ?? "line") === "line") continue;
    const start = byId.get(segment.startId);
    const end = byId.get(segment.endId);
    // Drawn as a curve only with both handles (isSegmentCurved); otherwise it is a straight side.
    if (!start?.handleOut || !end?.handleIn) continue;
    includeCubicTurns(start.x, start.handleOut.x, end.handleIn.x, end.x, includeX);
    includeCubicTurns(start.z, start.handleOut.z, end.handleIn.z, end.z, includeZ);
  }
  return bounds;
}

/** The selected points, outline by outline: the ones a line joins belong together. */
export function sketchSelectionOutlines(profile: SketchProfile, pointIds: readonly string[]): SketchPoint[][] {
  const selected = new Set(pointIds);
  const points = profile.points.filter((point) => selected.has(point.id));
  const parent = new Map(points.map((point) => [point.id, point.id]));
  const root = (id: string): string => {
    let current = id;
    while (parent.get(current) !== current) current = parent.get(current)!;
    parent.set(id, current);
    return current;
  };
  for (const segment of profile.segments) {
    if (!parent.has(segment.startId) || !parent.has(segment.endId)) continue;
    parent.set(root(segment.startId), root(segment.endId));
  }
  const outlines = new Map<string, SketchPoint[]>();
  for (const point of points) {
    const key = root(point.id);
    const list = outlines.get(key);
    if (list) list.push(point);
    else outlines.set(key, [point]);
  }
  return [...outlines.values()];
}

/** An outline moves as a whole, so one locked point (#653) holds all of it in place. */
const staysInPlace = (outline: readonly SketchPoint[]) => outline.some((point) => point.locked);

/** Whether Align has something to do: two outlines or more, and one of them free to move. */
export function canAlignSketchSelection(profile: SketchProfile, pointIds: readonly string[]) {
  const outlines = sketchSelectionOutlines(profile, pointIds);
  return outlines.length > 1 && outlines.some((outline) => !staysInPlace(outline));
}

/**
 * The moved points, outline by outline, or null when there is nothing to line up. They line up on the frame
 * round all of them; an outline with a locked point stays where it is, and the others line up on the frame of
 * those that stay.
 */
export function alignSketchSelection(profile: SketchProfile, pointIds: readonly string[], mode: SketchAlignMode): SketchPoint[] | null {
  if (!canAlignSketchSelection(profile, pointIds)) return null;
  const outlines = sketchSelectionOutlines(profile, pointIds);
  const locked = outlines.filter(staysInPlace);
  const reference = sketchPointsBounds((locked.length ? locked : outlines).flat(), profile.segments);
  const horizontal = mode === "left" || mode === "centerX" || mode === "right";
  const target = (bounds: Bounds) => {
    if (mode === "left") return bounds.minX;
    if (mode === "right") return bounds.maxX;
    if (mode === "centerX") return (bounds.minX + bounds.maxX) / 2;
    if (mode === "top") return bounds.minZ;
    if (mode === "bottom") return bounds.maxZ;
    return (bounds.minZ + bounds.maxZ) / 2;
  };
  const goal = target(reference);
  const moved: SketchPoint[] = [];
  for (const outline of outlines) {
    if (staysInPlace(outline)) continue;
    const shift = goal - target(sketchPointsBounds(outline, profile.segments));
    if (Math.abs(shift) < 1e-9) continue;
    const dx = horizontal ? shift : 0;
    const dz = horizontal ? 0 : shift;
    const move = (value: { x: number; z: number }) => ({ x: value.x + dx, z: value.z + dz });
    for (const point of outline) {
      moved.push({
        ...point,
        ...move(point),
        handleIn: point.handleIn ? move(point.handleIn) : undefined,
        handleOut: point.handleOut ? move(point.handleOut) : undefined,
      });
    }
  }
  return moved.length ? moved : null;
}
