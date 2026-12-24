import { cubicPoint } from "@/lib/sketchPaths";
import type { SketchProfile } from "@/types/layerling";

/**
 * What a frame drawn with Select or Erase takes: the points inside it, and every line with an end or its middle
 * inside. The middle of a curve is the one on the curve: the middle of the straight way between its ends lies beside
 * it, so a frame over the top of a bow missed it and one in the empty air under it took it (audit gp34-71).
 */
export function sketchPartsInFrame(profile: Pick<SketchProfile, "points" | "segments">, from: { x: number; z: number }, to: { x: number; z: number }) {
  const minX = Math.min(from.x, to.x);
  const maxX = Math.max(from.x, to.x);
  const minZ = Math.min(from.z, to.z);
  const maxZ = Math.max(from.z, to.z);
  const inside = (point: { x: number; z: number }) => point.x >= minX && point.x <= maxX && point.z >= minZ && point.z <= maxZ;
  const pointById = new Map(profile.points.map((point) => [point.id, point]));
  return {
    pointIds: profile.points.filter(inside).map((point) => point.id),
    segmentIds: profile.segments.filter((segment) => {
      const start = pointById.get(segment.startId);
      const end = pointById.get(segment.endId);
      if (!start || !end) return false;
      if (inside(start) || inside(end)) return true;
      const curved = (segment.kind ?? "line") !== "line" && start.handleOut && end.handleIn;
      return inside(curved ? cubicPoint(start, start.handleOut!, end.handleIn!, end, 0.5) : { x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 });
    }).map((segment) => segment.id),
  };
}
