import { createLocalId } from "@/lib/localIds";
import { sketchProfileWithArc } from "@/lib/sketchArc";
import { cadSketchRegions, orderedCadSketchPaths, sketchFinishProblems } from "@/lib/sketchCadProfile";
import { sketchPrimitiveGeometry } from "@/lib/sketchPrimitives";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

export const MCP_SKETCH_MAX_POINTS = 10_000;
export const MCP_SKETCH_MAX_SEGMENTS = 10_000;
export const MCP_SKETCH_MAX_CIRCLES = 1_000;
export const MCP_SKETCH_MAX_COORD = 1e6;
export const MCP_SKETCH_MIN_CIRCLE_RADIUS = 1e-3;

export type LayerlingMcpSketchPointInput = {
  id: string;
  x: number;
  z: number;
  handleIn?: { x: number; z: number };
  handleOut?: { x: number; z: number };
  mode?: "corner" | "smooth" | "split";
};

export type LayerlingMcpSketchSegmentInput = {
  id?: string;
  startId: string;
  endId: string;
  kind?: "line" | "bezier" | "arc";
  through?: { x: number; z: number };
  construction?: boolean;
};

export type LayerlingMcpSketchCircleInput = {
  x: number;
  z: number;
  radius: number;
  construction?: boolean;
};

export type LayerlingMcpSketchProfileInput = {
  points?: LayerlingMcpSketchPointInput[];
  segments?: LayerlingMcpSketchSegmentInput[];
  circles?: LayerlingMcpSketchCircleInput[];
};

export type ParseMcpSketchProfileOptions = {
  /** Allow open outlines (when the sketch is built with `stroke`). */
  allowOpen?: boolean;
  /** Custom id generator for deterministic tests. */
  makeId?: (prefix: string) => string;
};

const VALID_POINT_MODES = new Set(["corner", "smooth", "split"]);
const VALID_SEGMENT_KINDS = new Set(["line", "bezier", "arc"]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readFiniteCoord(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number`);
  }
  if (Math.abs(value) > MCP_SKETCH_MAX_COORD) {
    throw new Error(`${label} must be between -${MCP_SKETCH_MAX_COORD} and ${MCP_SKETCH_MAX_COORD}`);
  }
  return value;
}

function readPoint2D(value: unknown, label: string): { x: number; z: number } {
  if (!isPlainObject(value)) {
    throw new Error(`${label} must be an object with finite x and z coordinates`);
  }
  return {
    x: readFiniteCoord(value.x, `${label}.x`),
    z: readFiniteCoord(value.z, `${label}.z`),
  };
}

/**
 * Validates and converts an MCP `sketchProfile` payload into an internal `SketchProfile`.
 *
 * Caller IDs are only references within the request; every point and segment gets a fresh internal ID.
 * Arcs (`kind: "arc"` with `through`) are expanded via `sketchProfileWithArc` (`sketchArc.ts`), and
 * `circles` are built via `sketchPrimitiveGeometry("circle", ...)` (`sketchPrimitives.ts`).
 *
 * Throws a clear English error on any invalid, empty, oversized, or (unless `allowOpen`) unclosed input.
 */
export function parseMcpSketchProfile(
  raw: unknown,
  options: ParseMcpSketchProfileOptions = {},
): SketchProfile {
  if (!isPlainObject(raw)) {
    throw new Error("sketchProfile must be an object with points/segments and/or circles");
  }
  const makeId = options.makeId ?? createLocalId;

  const rawPoints = raw.points === undefined ? [] : raw.points;
  const rawSegments = raw.segments === undefined ? [] : raw.segments;
  const rawCircles = raw.circles === undefined ? [] : raw.circles;

  if (!Array.isArray(rawPoints)) throw new Error("sketchProfile.points must be an array");
  if (!Array.isArray(rawSegments)) throw new Error("sketchProfile.segments must be an array");
  if (!Array.isArray(rawCircles)) throw new Error("sketchProfile.circles must be an array");

  if (rawPoints.length > MCP_SKETCH_MAX_POINTS) {
    throw new Error(`sketchProfile.points has ${rawPoints.length} entries, exceeding the limit of ${MCP_SKETCH_MAX_POINTS}`);
  }
  if (rawSegments.length > MCP_SKETCH_MAX_SEGMENTS) {
    throw new Error(`sketchProfile.segments has ${rawSegments.length} entries, exceeding the limit of ${MCP_SKETCH_MAX_SEGMENTS}`);
  }
  if (rawCircles.length > MCP_SKETCH_MAX_CIRCLES) {
    throw new Error(`sketchProfile.circles has ${rawCircles.length} entries, exceeding the limit of ${MCP_SKETCH_MAX_CIRCLES}`);
  }

  if (rawSegments.length === 0 && rawCircles.length === 0) {
    throw new Error("sketchProfile must contain at least one segment or circle");
  }
  if (rawSegments.length > 0 && rawPoints.length === 0) {
    throw new Error("sketchProfile.segments requires sketchProfile.points");
  }

  const pointIdMap = new Map<string, string>();
  const points: SketchPoint[] = [];

  for (let i = 0; i < rawPoints.length; i += 1) {
    const entry = rawPoints[i];
    if (!isPlainObject(entry)) {
      throw new Error(`sketchProfile.points[${i}] must be an object`);
    }
    if (typeof entry.id !== "string" || entry.id.trim().length === 0) {
      throw new Error(`sketchProfile.points[${i}].id must be a non-empty string`);
    }
    if (pointIdMap.has(entry.id)) {
      throw new Error(`sketchProfile.points contains duplicate point id "${entry.id}"`);
    }
    const x = readFiniteCoord(entry.x, `sketchProfile.points[${i}].x`);
    const z = readFiniteCoord(entry.z, `sketchProfile.points[${i}].z`);
    const handleIn = entry.handleIn !== undefined && entry.handleIn !== null
      ? readPoint2D(entry.handleIn, `sketchProfile.points[${i}].handleIn`)
      : undefined;
    const handleOut = entry.handleOut !== undefined && entry.handleOut !== null
      ? readPoint2D(entry.handleOut, `sketchProfile.points[${i}].handleOut`)
      : undefined;
    let mode: SketchPoint["mode"];
    if (entry.mode !== undefined && entry.mode !== null) {
      if (typeof entry.mode !== "string" || !VALID_POINT_MODES.has(entry.mode)) {
        throw new Error(`sketchProfile.points[${i}].mode must be "corner", "smooth", or "split"`);
      }
      mode = entry.mode as SketchPoint["mode"];
    }
    const internalId = makeId("sketch-point");
    pointIdMap.set(entry.id, internalId);
    points.push({
      id: internalId,
      x,
      z,
      ...(handleIn ? { handleIn } : {}),
      ...(handleOut ? { handleOut } : {}),
      mode: mode ?? (handleIn || handleOut ? "split" : "corner"),
    });
  }

  const seenSegmentIds = new Set<string>();
  const directSegments: SketchSegment[] = [];
  const arcRequests: Array<{
    index: number;
    startId: string;
    endId: string;
    through: { x: number; z: number };
    construction: boolean;
  }> = [];

  for (let i = 0; i < rawSegments.length; i += 1) {
    const entry = rawSegments[i];
    if (!isPlainObject(entry)) {
      throw new Error(`sketchProfile.segments[${i}] must be an object`);
    }
    if (entry.id !== undefined && entry.id !== null) {
      if (typeof entry.id !== "string" || entry.id.trim().length === 0) {
        throw new Error(`sketchProfile.segments[${i}].id must be a non-empty string`);
      }
      if (seenSegmentIds.has(entry.id)) {
        throw new Error(`sketchProfile.segments contains duplicate segment id "${entry.id}"`);
      }
      seenSegmentIds.add(entry.id);
    }
    if (typeof entry.startId !== "string" || !pointIdMap.has(entry.startId)) {
      throw new Error(`sketchProfile.segments[${i}] references unknown startId "${String(entry.startId)}"`);
    }
    if (typeof entry.endId !== "string" || !pointIdMap.has(entry.endId)) {
      throw new Error(`sketchProfile.segments[${i}] references unknown endId "${String(entry.endId)}"`);
    }
    if (entry.startId === entry.endId) {
      throw new Error(`sketchProfile.segments[${i}] cannot connect point "${entry.startId}" to itself`);
    }
    const kind = entry.kind === undefined || entry.kind === null ? "line" : entry.kind;
    if (typeof kind !== "string" || !VALID_SEGMENT_KINDS.has(kind)) {
      throw new Error(`sketchProfile.segments[${i}].kind must be "line", "bezier", or "arc"`);
    }
    let construction = false;
    if (entry.construction !== undefined && entry.construction !== null) {
      if (typeof entry.construction !== "boolean") {
        throw new Error(`sketchProfile.segments[${i}].construction must be a boolean`);
      }
      construction = entry.construction;
    }

    const mappedStartId = pointIdMap.get(entry.startId)!;
    const mappedEndId = pointIdMap.get(entry.endId)!;

    if (kind === "arc") {
      const through = readPoint2D(entry.through, `sketchProfile.segments[${i}].through`);
      arcRequests.push({
        index: i,
        startId: mappedStartId,
        endId: mappedEndId,
        through,
        construction,
      });
    } else {
      if (entry.through !== undefined && entry.through !== null) {
        throw new Error(`sketchProfile.segments[${i}].through is only allowed when kind is "arc"`);
      }
      directSegments.push({
        id: makeId("sketch-segment"),
        startId: mappedStartId,
        endId: mappedEndId,
        kind: kind as "line" | "bezier",
        ...(construction ? { construction: true } : {}),
      });
    }
  }

  let profile: SketchProfile = {
    points,
    segments: directSegments,
    images: [],
  };

  for (const arc of arcRequests) {
    const startPoint = profile.points.find((point) => point.id === arc.startId);
    const endPoint = profile.points.find((point) => point.id === arc.endId);
    if (!startPoint || !endPoint) {
      throw new Error(`sketchProfile.segments[${arc.index}] references missing arc endpoints`);
    }
    const built = sketchProfileWithArc(
      profile,
      { x: startPoint.x, z: startPoint.z, pointId: startPoint.id },
      arc.through,
      { x: endPoint.x, z: endPoint.z, pointId: endPoint.id },
      { construction: arc.construction },
    );
    if (!built) {
      throw new Error(
        `sketchProfile.segments[${arc.index}]: arc points are collinear or coincide and do not define a circular arc`,
      );
    }
    profile = built.profile;
  }

  for (let i = 0; i < rawCircles.length; i += 1) {
    const entry = rawCircles[i];
    if (!isPlainObject(entry)) {
      throw new Error(`sketchProfile.circles[${i}] must be an object`);
    }
    const x = readFiniteCoord(entry.x, `sketchProfile.circles[${i}].x`);
    const z = readFiniteCoord(entry.z, `sketchProfile.circles[${i}].z`);
    const radius = entry.radius;
    if (typeof radius !== "number" || !Number.isFinite(radius)) {
      throw new Error(`sketchProfile.circles[${i}].radius must be a finite number`);
    }
    if (radius <= 0) {
      throw new Error(`sketchProfile.circles[${i}].radius must be greater than 0`);
    }
    if (radius < MCP_SKETCH_MIN_CIRCLE_RADIUS) {
      throw new Error(`sketchProfile.circles[${i}].radius must be at least ${MCP_SKETCH_MIN_CIRCLE_RADIUS} mm`);
    }
    if (radius > MCP_SKETCH_MAX_COORD) {
      throw new Error(`sketchProfile.circles[${i}].radius must be at most ${MCP_SKETCH_MAX_COORD}`);
    }
    let construction = false;
    if (entry.construction !== undefined && entry.construction !== null) {
      if (typeof entry.construction !== "boolean") {
        throw new Error(`sketchProfile.circles[${i}].construction must be a boolean`);
      }
      construction = entry.construction;
    }
    const circle = sketchPrimitiveGeometry("circle", { x, z }, makeId, radius * 2);
    profile = {
      ...profile,
      points: [...profile.points, ...circle.points],
      segments: [
        ...profile.segments,
        ...circle.segments.map((segment) => (construction ? { ...segment, construction: true } : segment)),
      ],
    };
  }

  // Drop unreferenced points so they do not skew bounding boxes or anchors.
  const usedPointIds = new Set(profile.segments.flatMap((segment) => [segment.startId, segment.endId]));
  profile = {
    ...profile,
    points: profile.points.filter((point) => usedPointIds.has(point.id)),
  };

  const paths = orderedCadSketchPaths(profile);
  if (paths.length === 0) {
    throw new Error("sketchProfile has no solid outline (only construction lines or zero-length segments)");
  }

  if (!options.allowOpen) {
    const problems = sketchFinishProblems(profile);
    if (problems.ambiguous.length > 0) {
      throw new Error("sketchProfile has ambiguous junctions where three or more segments meet; outlines must form clean closed loops");
    }
    if (problems.crossings?.length) {
      throw new Error("sketchProfile contains a self-crossing outline; remove the crossing so each outline forms a simple closed loop");
    }
    const openPaths = paths.filter((path) => !path.closed);
    if (openPaths.length > 0) {
      throw new Error("sketchProfile contains an open outline that does not close into a loop. Close every outline or pass stroke to build open lines with a width.");
    }
    const regions = cadSketchRegions(profile);
    if (regions.length === 0) {
      throw new Error("sketchProfile does not enclose any non-zero area");
    }
  }

  return profile;
}
