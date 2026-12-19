import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { SweepLaw, SweepMode, TransitionMode } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { cadSketchRegions, orderedCadSketchPaths, type CadSketchRegion, type OrderedCadSketchPath, type OrderedCadSketchStep } from "@/lib/sketchCadProfile";
import { circularArcCenter, circularArcMidpoint } from "@/lib/sketchCircularArc";
import { isConstructionSegment } from "@/lib/sketchConstruction";
import { pathWire } from "@/lib/sketchCadWire";
import type { SketchProfile, SweepAnchor } from "@/types/layerling";

/*
 * A sketch swept along a path (#400). The closed outlines drawn as usual are the cross-section;
 * the construction line - one chain of lines and curves, open or closed - is the path.
 *
 * The path lies flat in the sketch plane. The cross-section is drawn as seen when looking along
 * the path from the end it is drawn at: the sketch's x is across the path, up on the screen is up
 * on the body. It is centred on the path across, or has its left or right edge on it (the sketch's
 * sweepAnchor, #732), and stands on the sketch plane with its lowest point. With an end size (the
 * sketch's sweepEndSize, #2263) it grows or shrinks evenly up to the end of the path, about its
 * middle in height and the point that runs along the path. The solid is built by OpenCascade, so Fillet, Chamfer and the STEP export work on it.
 */

export type SweepProblem = "no-profile" | "no-path" | "many-paths" | "end-size-closed" | "end-size-corner";

export type SweepPlan = { path: OrderedCadSketchPath; regions: CadSketchRegion[] };

type Plane = { x: number; z: number };

/** The construction lines as ordinary lines, without the rest: what the path is read from. */
export function constructionOnlyProfile(profile: SketchProfile): SketchProfile {
  const segments = profile.segments.filter(isConstructionSegment).map((segment) => {
    const { construction: _construction, ...rest } = segment;
    return rest;
  });
  const used = new Set(segments.flatMap((segment) => [segment.startId, segment.endId]));
  return { ...profile, stroke: undefined, silhouette: undefined, points: profile.points.filter((point) => used.has(point.id)), segments };
}

function reversedPath(path: OrderedCadSketchPath): OrderedCadSketchPath {
  const steps: OrderedCadSketchStep[] = [...path.steps].reverse().map((step) => ({ segment: step.segment, from: step.to, to: step.from }));
  return { ...path, points: [...path.points].reverse(), steps };
}

/** A closed path started at another of its points. */
function pathStartingAt(path: OrderedCadSketchPath, pointId: string): OrderedCadSketchPath {
  const index = path.steps.findIndex((step) => step.from.id === pointId);
  if (index <= 0) return path;
  const steps = [...path.steps.slice(index), ...path.steps.slice(0, index)];
  const points = [...path.points.slice(index), ...path.points.slice(0, index)];
  return { ...path, points, steps };
}

/** The values a cubic Bezier curve turns round at between its ends, along one axis. */
function bezierTurns(p0: number, p1: number, p2: number, p3: number): number[] {
  // The derivative, a t^2 + 2 b t + c, is zero there.
  const a = p3 - 3 * p2 + 3 * p1 - p0;
  const b = p2 - 2 * p1 + p0;
  const c = p1 - p0;
  const scale = Math.max(Math.abs(a), Math.abs(b), Math.abs(c));
  if (!(scale > 0)) return [];
  const roots: number[] = [];
  if (Math.abs(a) < 1e-12 * scale) {
    if (Math.abs(b) > 1e-12 * scale) roots.push(-c / (2 * b));
  } else {
    const under = b * b - a * c;
    if (under >= 0) roots.push((-b - Math.sqrt(under)) / a, (-b + Math.sqrt(under)) / a);
  }
  return roots.filter((t) => t > 0 && t < 1).map((t) => {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  });
}

/** The outermost points of the circle a round side is built as, where the arc from its start over its middle to its end passes them. */
function arcTurns(from: Plane, middle: Plane, to: Plane, centre: Plane): Plane[] {
  const radius = Math.hypot(from.x - centre.x, from.z - centre.z);
  const angle = (point: Plane) => Math.atan2(point.z - centre.z, point.x - centre.x);
  const start = angle(from);
  // Half the arc is less than half a turn, so the side its middle lies on is the way it runs.
  const way = (from.x - centre.x) * (middle.z - centre.z) - (from.z - centre.z) * (middle.x - centre.x) >= 0 ? 1 : -1;
  const along = (value: number) => (((way * (value - start)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const sweep = along(angle(to));
  return [0, 1, 2, 3]
    .map((quarter) => (quarter * Math.PI) / 2)
    .filter((quarter) => along(quarter) < sweep)
    .map((quarter) => ({ x: centre.x + radius * Math.cos(quarter), z: centre.z + radius * Math.sin(quarter) }));
}

/** How far the cross-section reaches, as the body is built from it (see sectionEdges): its curves count with their outermost points, not only with their ends (#400). */
function profileBounds(regions: CadSketchRegion[]) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const includeX = (x: number) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
  };
  const includeZ = (z: number) => {
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  };
  for (const region of regions) {
    for (const path of [region.outer, ...region.holes]) {
      for (const point of path.points) {
        includeX(point.x);
        includeZ(point.z);
      }
      for (const { segment, from, to } of path.steps) {
        const forward = segment.startId === from.id;
        const first = forward ? from.handleOut : from.handleIn;
        const second = forward ? to.handleIn : to.handleOut;
        // A side without both handles is built as a straight line: its ends are all of it.
        if ((segment.kind ?? "line") === "line" || !first || !second) continue;
        const middle = circularArcMidpoint(from, first, second, to);
        const centre = middle && circularArcCenter(from, first, second, to);
        if (middle && centre) {
          for (const point of arcTurns(from, middle, to, centre)) {
            includeX(point.x);
            includeZ(point.z);
          }
          continue;
        }
        bezierTurns(from.x, first.x, second.x, to.x).forEach(includeX);
        bezierTurns(from.z, first.z, second.z, to.z).forEach(includeZ);
      }
    }
  }
  return { minX, maxX, minZ, maxZ };
}

/** The x in the sketch that runs along the path: the middle of the cross-section, or its left or right edge. */
export function sweepAnchorX(bounds: { minX: number; maxX: number }, anchor: SweepAnchor | undefined) {
  if (anchor === "left") return bounds.minX;
  if (anchor === "right") return bounds.maxX;
  return (bounds.minX + bounds.maxX) / 2;
}

/**
 * What is drawn, ready to sweep: the cross-section regions and the path started at the end the
 * cross-section stands nearest to. Null for what is missing, so the caller can say it in words.
 */
export function sweepPlan(profile: SketchProfile): { plan: SweepPlan } | { problem: SweepProblem; pathCount?: number } {
  let regions: CadSketchRegion[] = [];
  try {
    regions = cadSketchRegions(profile);
  } catch {
    regions = [];
  }
  if (regions.length === 0) return { problem: "no-profile" };
  const paths = orderedCadSketchPaths(constructionOnlyProfile(profile)).filter((path) => path.steps.length > 0);
  if (paths.length === 0) return { problem: "no-path" };
  if (paths.length > 1) return { problem: "many-paths", pathCount: paths.length };
  const bounds = profileBounds(regions);
  const centre = { x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2 };
  const distance = (point: Plane) => Math.hypot(point.x - centre.x, point.z - centre.z);
  let path = paths[0];
  if (path.closed) {
    const nearest = path.points.reduce((best, point) => (distance(point) < distance(best) ? point : best), path.points[0]);
    path = pathStartingAt(path, nearest.id);
  } else if (distance(path.steps[path.steps.length - 1].to) < distance(path.steps[0].from)) {
    path = reversedPath(path);
  }
  if (sweepEndFactor(profile) !== 1) {
    if (path.closed) return { problem: "end-size-closed" };
    // The kernel mitres a corner only for a section that keeps its size; straight pieces are joined without it.
    if (path.steps.some(isCurved) && cornerTurns(path).some((turn) => Math.abs(turn) > SMOOTH_TURN)) return { problem: "end-size-corner" };
  }
  return { plan: { path, regions } };
}

/** How large the section is at the end of the path against its start: 1 is the same size. */
export function sweepEndFactor(profile: SketchProfile) {
  return (profile.sweepEndSize ?? 100) / 100;
}

/** A turn (radians) between two pieces of the path up to this counts as smooth. */
const SMOOTH_TURN = 1e-3;

function isCurved({ segment, from, to }: OrderedCadSketchStep) {
  const forward = segment.startId === from.id;
  return (segment.kind ?? "line") !== "line" && Boolean(forward ? from.handleOut && to.handleIn : from.handleIn && to.handleOut);
}

/** How far the path turns at each point between two of its pieces, in radians. */
function cornerTurns(path: OrderedCadSketchPath) {
  return path.steps.slice(1).map((step, index) => {
    const before = path.steps[index];
    const back = stepDirection({ ...before, from: before.to, to: before.from });
    const next = stepDirection(step);
    return Math.atan2(back.z * next.x - back.x * next.z, -back.x * next.x - back.z * next.z);
  });
}

/** The direction the path leaves its first point in, as a unit vector in the sketch plane. */
export function sweepStartDirection(path: OrderedCadSketchPath): Plane {
  return stepDirection(path.steps[0]);
}

/** The direction a piece of the path leaves its first point in. */
function stepDirection({ segment, from, to }: OrderedCadSketchStep): Plane {
  const forward = segment.startId === from.id;
  const first = forward ? from.handleOut : from.handleIn;
  const second = forward ? to.handleIn : to.handleOut;
  const candidates: Plane[] = (segment.kind ?? "line") !== "line" && first && second ? [first, second, to] : [to];
  for (const target of candidates) {
    const dx = target.x - from.x;
    const dz = target.z - from.z;
    const length = Math.hypot(dx, dz);
    if (length > 1e-9) return { x: dx / length, z: dz / length };
  }
  return { x: 1, z: 0 };
}

/** One outline of the cross-section, edge by edge, in the plane across the path at its start. */
function sectionEdges(cad: OcctKernel, outline: OrderedCadSketchPath, start: Plane, direction: Plane, centreX: number, maxZ: number, own: OwnShape) {
  // Looking along the path with the sketch's up above: across is the direction turned a quarter, (-z, x).
  const across = { x: -direction.z, z: direction.x };
  const map = (point: Plane) => {
    const u = point.x - centreX;
    const v = maxZ - point.z;
    return { x: start.x + u * across.x, y: v, z: start.z + u * across.z };
  };
  return outline.steps.map(({ segment, from, to }) => {
    const forward = segment.startId === from.id;
    const first = forward ? from.handleOut : from.handleIn;
    const second = forward ? to.handleIn : to.handleOut;
    if ((segment.kind ?? "line") !== "line" && first && second) {
      const middle = circularArcMidpoint(from, first, second, to);
      if (middle) return own(cad.makeArcEdge(map(from), map(middle), map(to)));
      return own(cad.makeBezierEdge([map(from), map(first), map(second), map(to)]));
    }
    return own(cad.makeLineEdge(map(from), map(to)));
  });
}

/**
 * Where the section stands along a path of straight pieces, as matrices that take it from the plane
 * z = 0 (x across the path, y up): at a corner turned onto the mitre, so both pieces meet in it, and
 * everywhere as large as that far along the path. Between two of them the walls are straight lines.
 */
function mitredSections(path: OrderedCadSketchPath, endFactor: number, left: number, right: number, middle: number, axis: number) {
  const points = [path.steps[0].from, ...path.steps.map((step) => step.to)];
  const lengths = path.steps.map(({ from, to }) => Math.hypot(to.x - from.x, to.z - from.z));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  // Half the turn at each point: the mitre leans by that much; the two ends stand square to the path.
  // A 180-degree reversal gives finite ~1.63e16 from Math.tan(pi/2), which passes Number.isFinite and can bypass the
  // length check when one side of an anchored section is zero.
  const turns = cornerTurns(path);
  if (!(total > 1e-9) || turns.some((turn) => !Number.isFinite(turn) || Math.abs(turn) >= Math.PI - 1e-6)) throw new Error("sweep:invalid");
  const leans = [0, ...turns.map((turn) => Math.tan(turn / 2)), 0];
  if (leans.some((lean) => !Number.isFinite(lean))) throw new Error("sweep:invalid");
  let along = 0;
  const scales = points.map((_, index) => {
    const scale = 1 + ((endFactor - 1) * along) / total;
    along += lengths[index] ?? 0;
    return scale;
  });
  // On its inner side a piece is shorter; where the mitres of its two ends would cross there is no body.
  lengths.forEach((length, index) => {
    const taken = scales[index] * leans[index] + scales[index + 1] * leans[index + 1];
    if (!(Math.min(length - left * taken, length - right * taken) > 1e-6)) throw new Error("sweep:invalid");
  });
  return points.map((point, index) => {
    const direction = stepDirection(path.steps[Math.max(0, index - 1)]);
    const scale = scales[index];
    const across = { x: -direction.z - leans[index] * direction.x, z: direction.x - leans[index] * direction.z };
    return [scale * across.x, 0, direction.x, point.x, 0, scale, 0, axis - scale * middle, scale * across.z, 0, direction.z, point.z];
  });
}

/**
 * The body between sections of the same edges, with straight walls. Each wall is made from its own edge:
 * a loft through whole outlines on leaning mitres can join them crosswise, and still counts as valid.
 */
function solidThroughSections(cad: OcctKernel, edges: ShapeHandle[], sections: number[][]) {
  return withSolidHandles(cad, (own) => {
    const walls = edges.flatMap((edge) => {
      const placed = sections.map((matrix) => own(cad.generalTransform(own(cad.makeWire([edge])), matrix)));
      return placed.slice(1).map((next, index) => own(cad.loft([placed[index], next], false, true)));
    });
    const outline = own(cad.makeWire(edges));
    const caps = [sections[0], sections[sections.length - 1]].map((matrix) => own(cad.makeFace(own(cad.generalTransform(outline, matrix)))));
    const sewn = own(cad.sew([...walls, ...caps], 1e-5));
    const shells = cad.isShell(sewn) ? [sewn] : cad.getSubShapes(sewn, "shell").map(own);
    if (shells.length !== 1) throw new Error("sweep:invalid");
    const solid = own(cad.makeSolid(shells[0]));
    return cad.getVolume(solid) < 0 ? own(cad.makeSolid(own(cad.reverseShape(shells[0])))) : solid;
  });
}

/**
 * The solid of a sketch swept along its construction path. Throws with a plain message when the
 * sketch has no cross-section or no single path, or when the kernel cannot sweep it.
 */
export function buildSweptSketchSolid(cad: OcctKernel, sketch: SketchProfile): ShapeHandle {
  const planned = sweepPlan(sketch);
  if ("problem" in planned) throw new Error(`sweep:${planned.problem}`);
  const { path, regions } = planned.plan;
  const start = path.steps[0].from;
  const direction = sweepStartDirection(path);
  const bounds = profileBounds(regions);
  const centreX = sweepAnchorX(bounds, sketch.sweepAnchor);
  const endFactor = sweepEndFactor(sketch);
  // The section changes size about the path, so with an end size the path runs through its middle - higher when the
  // end is larger, for the body to stand on the sketch plane with its lowest point there too.
  const middle = (bounds.maxZ - bounds.minZ) / 2;
  const axis = middle * Math.max(1, endFactor);
  return withSolidHandles(cad, (own) => {
    const flatSpine = own(pathWire(cad, path));
    const spine = endFactor === 1 ? flatSpine : own(cad.translate(flatSpine, 0, axis, 0));
    // The cross-section keeps standing upright along the path; a corner of straight pieces is a mitre.
    const upright = { mode: SweepMode.FixedUp, up: { x: 0, y: 1, z: 0 }, transitionMode: TransitionMode.RightCorner };
    const standing = (outline: OrderedCadSketchPath) => own(cad.makeWire(sectionEdges(cad, outline, start, direction, centreX, bounds.maxZ, own)));
    let sweep = (outline: OrderedCadSketchPath) => own(cad.sweepAdvanced(standing(outline), spine, upright));
    if (endFactor !== 1 && path.steps.some(isCurved)) {
      const law = { law: SweepLaw.Linear, lawLength: cad.getLength(spine), lawEndFactor: endFactor };
      sweep = (outline) => own(cad.sweepFull(own(cad.translate(standing(outline), 0, axis - middle, 0)), spine, { ...upright, ...law }));
    } else if (endFactor !== 1) {
      const sections = mitredSections(path, endFactor, bounds.minX - centreX, bounds.maxX - centreX, middle, axis);
      sweep = (outline) => own(solidThroughSections(cad, sectionEdges(cad, outline, { x: 0, z: 0 }, { x: 0, z: -1 }, centreX, bounds.maxZ, own), sections));
    }
    const solids: ShapeHandle[] = regions.map((region) => {
      let solid = sweep(region.outer);
      region.holes.forEach((hole) => {
        solid = own(cad.cut(solid, sweep(hole)));
      });
      return solid;
    });
    const result = solids.length === 1 ? solids[0] : own(cad.makeCompound(solids));
    if (!cad.isValid(result)) throw new Error("sweep:invalid");
    return result;
  });
}
