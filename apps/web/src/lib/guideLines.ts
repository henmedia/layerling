import { plateCenterX, plateCenterZ, type PlateWorkspace } from "@/lib/buildPlates";
import { cleanReferencePosition, REFERENCE_POINT_TOLERANCE, sameReferencePoint, type ReferenceBox, type ReferencePosition } from "@/lib/referencePoints";
import type { EdgeSnapTarget } from "@/lib/objectSnap";
import type { WorkplaneNote } from "@/types/layerling";

export type GuideLineEdge = "left" | "right" | "front" | "back";
export const GUIDE_LINE_EDGES: readonly GuideLineEdge[] = ["left", "right", "front", "back"];

export type GuideLineSegment = { x: number; y: number; z: number; x2: number; y2: number; z2: number };
export type PlateSpan = { minX: number; maxX: number; minZ: number; maxZ: number };

/** Half-length used when there is no build plate to stretch the guide line to, in mm. */
export const GUIDE_LINE_FALLBACK_HALF_LENGTH = 150;
/** Minimum overhang beyond the body's box when the body reaches or crosses a plate edge, in mm. */
export const GUIDE_LINE_OVERHANG = 20;
/** Largest offset a guide line may sit from an edge, in mm (100 m, matching typed positions). */
export const MAX_GUIDE_LINE_OFFSET = 100_000;

const AXIS_TOLERANCE = 1e-6;

/** The active plate's footprint in world X and Z, or null when the workspace has no positive plate size. */
export function activePlateSpan(workspace: PlateWorkspace | null | undefined, plateIndex = 0): PlateSpan | null {
  if (!workspace || !(workspace.width > 0) || !(workspace.depth > 0)) return null;
  const cx = plateCenterX(workspace, plateIndex);
  const cz = plateCenterZ(workspace, plateIndex);
  return {
    minX: cx - workspace.width / 2,
    maxX: cx + workspace.width / 2,
    minZ: cz - workspace.depth / 2,
    maxZ: cz + workspace.depth / 2,
  };
}

function lineSpan(boxMin: number, boxMax: number, plateMin: number | null, plateMax: number | null): [number, number] {
  if (plateMin !== null && plateMax !== null) {
    const start = boxMin <= plateMin ? boxMin - GUIDE_LINE_OVERHANG : plateMin;
    const end = boxMax >= plateMax ? boxMax + GUIDE_LINE_OVERHANG : plateMax;
    return [start, end];
  }
  const mid = (boxMin + boxMax) / 2;
  const half = Math.max(GUIDE_LINE_FALLBACK_HALF_LENGTH, (boxMax - boxMin) / 2 + GUIDE_LINE_OVERHANG);
  return [mid - half, mid + half];
}

/** Rounds away float noise on both ends of a guide line. */
export function cleanGuideLine(segment: GuideLineSegment): GuideLineSegment {
  const a = cleanReferencePosition({ x: segment.x, y: segment.y, z: segment.z });
  const b = cleanReferencePosition({ x: segment.x2, y: segment.y2, z: segment.z2 });
  return { x: a.x, y: a.y, z: a.z, x2: b.x, y2: b.y, z2: b.z };
}

/**
 * A guide line parallel to one edge of a body's top face box (#128):
 * - positive offset moves inwards into the box, negative moves outwards, 0 lies on the edge
 * - height is `box.maxY` (the top face)
 * - runs beyond the body to the edges of `plate`, or a generous fixed length when `plate` is null.
 */
export function guideLineForEdge(
  box: ReferenceBox,
  edge: GuideLineEdge,
  offset = 0,
  plate: PlateSpan | null = null,
): GuideLineSegment {
  const y = box.maxY;
  if (edge === "left" || edge === "right") {
    const x = edge === "left" ? box.minX + offset : box.maxX - offset;
    const [z, z2] = lineSpan(box.minZ, box.maxZ, plate ? plate.minZ : null, plate ? plate.maxZ : null);
    return cleanGuideLine({ x, y, z, x2: x, y2: y, z2 });
  }
  // In world space, back is minZ and front is maxZ.
  const z = edge === "back" ? box.minZ + offset : box.maxZ - offset;
  const [x, x2] = lineSpan(box.minX, box.maxX, plate ? plate.minX : null, plate ? plate.maxX : null);
  return cleanGuideLine({ x, y, z, x2, y2: y, z2: z });
}

/** Guide lines for several edges of a box at the same offset. */
export function guideLinesForBox(
  box: ReferenceBox,
  edges: readonly GuideLineEdge[],
  offset = 0,
  plate: PlateSpan | null = null,
): GuideLineSegment[] {
  if (!Number.isFinite(offset) || Math.abs(offset) > MAX_GUIDE_LINE_OFFSET) return [];
  const unique = [...new Set(edges)];
  return unique.map((edge) => guideLineForEdge(box, edge, offset, plate));
}

/** Whether two guide lines have the same endpoints in either order, within tolerance. */
export function sameGuideLine(a: GuideLineSegment, b: GuideLineSegment): boolean {
  const a1 = { x: a.x, y: a.y, z: a.z };
  const a2 = { x: a.x2, y: a.y2, z: a.z2 };
  const b1 = { x: b.x, y: b.y, z: b.z };
  const b2 = { x: b.x2, y: b.y2, z: b.z2 };
  return (sameReferencePoint(a1, b1) && sameReferencePoint(a2, b2))
    || (sameReferencePoint(a1, b2) && sameReferencePoint(a2, b1));
}

/** Extracts a valid segment from a guide-line note, or null if incomplete/degenerate. */
export function noteToGuideLine(note: Pick<WorkplaneNote, "kind" | "x" | "y" | "z" | "x2" | "y2" | "z2">): GuideLineSegment | null {
  if (note.kind !== "line") return null;
  if (typeof note.x2 !== "number" || typeof note.y2 !== "number" || typeof note.z2 !== "number") return null;
  if (![note.x, note.y, note.z, note.x2, note.y2, note.z2].every(Number.isFinite)) return null;
  if (Math.hypot(note.x2 - note.x, note.y2 - note.y, note.z2 - note.z) < AXIS_TOLERANCE) return null;
  return { x: note.x, y: note.y, z: note.z, x2: note.x2, y2: note.y2, z2: note.z2 };
}

/** The guide lines of `wanted` that are not already present, each once (degenerate ones skipped). */
export function newGuideLines(
  existing: readonly Pick<WorkplaneNote, "kind" | "x" | "y" | "z" | "x2" | "y2" | "z2">[],
  wanted: readonly GuideLineSegment[],
): GuideLineSegment[] {
  const marked = existing.flatMap((note) => {
    const seg = noteToGuideLine(note);
    return seg ? [seg] : [];
  });
  const fresh: GuideLineSegment[] = [];
  wanted.map(cleanGuideLine).forEach((segment) => {
    if (![segment.x, segment.y, segment.z, segment.x2, segment.y2, segment.z2].every(Number.isFinite)) return;
    if (Math.hypot(segment.x2 - segment.x, segment.y2 - segment.y, segment.z2 - segment.z) < AXIS_TOLERANCE) return;
    if (!marked.some((other) => sameGuideLine(other, segment)) && !fresh.some((other) => sameGuideLine(other, segment))) {
      fresh.push(segment);
    }
  });
  return fresh;
}

/**
 * Every crossing between two guide lines in the XZ plane of the workplane (#128).
 * Treated as transient snap points (not stored). Collinear overlapping lines produce no crossing.
 */
export function guideLineIntersections(lines: readonly GuideLineSegment[]): ReferencePosition[] {
  const crossings: ReferencePosition[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const a = lines[i];
    const dax = a.x2 - a.x;
    const daz = a.z2 - a.z;
    for (let j = i + 1; j < lines.length; j += 1) {
      const b = lines[j];
      const dbx = b.x2 - b.x;
      const dbz = b.z2 - b.z;
      const denom = dax * dbz - daz * dbx;
      const scale = Math.hypot(dax, daz) * Math.hypot(dbx, dbz);
      if (scale === 0 || Math.abs(denom) <= 1e-9 * scale) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const t = (dx * dbz - dz * dbx) / denom;
      const u = (dx * daz - dz * dax) / denom;
      if (t < -1e-6 || t > 1 + 1e-6 || u < -1e-6 || u > 1 + 1e-6) continue;
      const tc = Math.min(1, Math.max(0, t));
      const uc = Math.min(1, Math.max(0, u));
      const ya = a.y + (a.y2 - a.y) * tc;
      const yb = b.y + (b.y2 - b.y) * uc;
      const point = cleanReferencePosition({
        x: a.x + dax * tc,
        y: (ya + yb) / 2,
        z: a.z + daz * tc,
      });
      if (!crossings.some((other) => Math.abs(other.x - point.x) <= REFERENCE_POINT_TOLERANCE && Math.abs(other.z - point.z) <= REFERENCE_POINT_TOLERANCE && Math.abs(other.y - point.y) <= REFERENCE_POINT_TOLERANCE)) {
        crossings.push(point);
      }
    }
  }
  return crossings;
}

/**
 * Splits guide lines into X-aligned targets (parallel to Z, constant X), Z-aligned targets
 * (parallel to X, constant Z), and general diagonal segments in XZ.
 */
export function guideLineAxisTargets(lines: readonly GuideLineSegment[]): {
  x: EdgeSnapTarget[];
  z: EdgeSnapTarget[];
  diagonal: GuideLineSegment[];
} {
  const x: EdgeSnapTarget[] = [];
  const z: EdgeSnapTarget[] = [];
  const diagonal: GuideLineSegment[] = [];
  for (const line of lines) {
    const dx = Math.abs(line.x2 - line.x);
    const dz = Math.abs(line.z2 - line.z);
    if (dx <= AXIS_TOLERANCE && dz > AXIS_TOLERANCE) {
      x.push({ value: (line.x + line.x2) / 2, from: Math.min(line.z, line.z2), to: Math.max(line.z, line.z2) });
    } else if (dz <= AXIS_TOLERANCE && dx > AXIS_TOLERANCE) {
      z.push({ value: (line.z + line.z2) / 2, from: Math.min(line.x, line.x2), to: Math.max(line.x, line.x2) });
    } else if (dx > AXIS_TOLERANCE || dz > AXIS_TOLERANCE) {
      diagonal.push(line);
    }
  }
  return { x, z, diagonal };
}

/** Nearest point on a guide line segment to `(px, pz)` in the XZ workplane. */
export function nearestPointOnSegment2D(line: GuideLineSegment, px: number, pz: number): { x: number; z: number; distance: number } {
  const dx = line.x2 - line.x;
  const dz = line.z2 - line.z;
  const lenSq = dx * dx + dz * dz;
  const t = lenSq > 1e-12 ? Math.min(1, Math.max(0, ((px - line.x) * dx + (pz - line.z) * dz) / lenSq)) : 0;
  const nx = line.x + dx * t;
  const nz = line.z + dz * t;
  return { x: nx, z: nz, distance: Math.hypot(nx - px, nz - pz) };
}
