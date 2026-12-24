import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { pathWire } from "@/lib/sketchCadWire";
import type { CadSketchRegion, OrderedCadSketchPath } from "@/lib/sketchCadProfile";

/** Past this many edges in a sketch's outlines the kernel's validity check is skipped (it takes seconds to minutes there). */
const LARGE_SKETCH_EDGES = 1500;
/** Two corners nearer than this, in mm, are one point to the kernel. */
const SAME_POINT = 1e-7;

type Step = OrderedCadSketchPath["steps"][number];

const together = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z) <= SAME_POINT;
const rotated = (steps: readonly Step[], start: number) => [...steps.slice(start), ...steps.slice(0, start)];
const turned = (steps: readonly Step[]): Step[] => steps.map(({ segment, from, to }) => ({ segment, from: to, to: from })).reverse();

/** Twice the area the steps take round, with the sign of the way they run; a curve counts with its handles' true share. */
function signedArea(steps: readonly Step[]) {
  const cross = (a: { x: number; z: number }, b: { x: number; z: number }) => a.x * b.z - b.x * a.z;
  return steps.reduce((sum, { segment, from, to }) => {
    const forward = segment.startId === from.id;
    const first = forward ? from.handleOut : from.handleIn;
    const second = forward ? to.handleIn : to.handleOut;
    if ((segment.kind ?? "line") === "line" || !first || !second) return sum + cross(from, to);
    return sum + (6 * cross(from, first) + 3 * cross(from, second) + cross(from, to) + 3 * cross(first, second) + 3 * cross(first, to) + 6 * cross(second, to)) / 10;
  }, 0);
}

/**
 * The outline with a hole that meets it in one corner, as one wire: round the outline, at that corner round the hole
 * the other way, and on. The kernel takes no hole with a corner of its outline, and a wire that begins in that corner
 * comes out broken too, so it begins one corner further on. Null when they share no corner, or more than one.
 */
function withHoleInCorner(outer: OrderedCadSketchPath, hole: OrderedCadSketchPath): OrderedCadSketchPath | null {
  const met = outer.steps.flatMap((step, at) => hole.steps.flatMap((other, holeAt) => (together(step.from, other.from) ? [{ at, holeAt }] : [])));
  if (met.length !== 1) return null;
  const round = rotated(outer.steps, (met[0].at + 1) % outer.steps.length);
  const corner = round[round.length - 1].from;
  let inner = rotated(hole.steps, met[0].holeAt);
  if (signedArea(inner) * signedArea(round) > 0) inner = turned(inner);
  // The two may be two points in one place: the wire runs through the outline's.
  const steps = [...round.slice(0, -1), ...inner, round[round.length - 1]];
  return { ...outer, points: [...outer.points, ...hole.points.filter((point) => point.id !== corner.id)], steps };
}

/** A walk that passes one corner twice, taken apart there: the loop between the two passes, and the rest of it. */
function loopAtCorner(path: OrderedCadSketchPath) {
  const seen = new Map<string, number>();
  for (let at = 0; at < path.steps.length; at += 1) {
    const before = seen.get(path.steps[at].from.id);
    if (before !== undefined) return { loop: path.steps.slice(before, at), rest: [...path.steps.slice(at), ...path.steps.slice(0, before)] };
    seen.set(path.steps[at].from.id, at);
  }
  return null;
}

/**
 * The regions with every hole that shares one corner with its outline built as the kernel can take it, or null where
 * there is none. `always` is set when the plain way adds the hole instead of cutting it: both run the same way round.
 */
export function regionsWithHolesInCorners(regions: readonly CadSketchRegion[], nested: (inner: readonly Step[], outer: readonly Step[]) => boolean): { regions: CadSketchRegion[]; always: boolean } | null {
  let changed = false;
  let always = false;
  const next = regions.map((region) => {
    let outer = region.outer;
    const pinch = loopAtCorner(outer);
    if (pinch) {
      const [big, small] = Math.abs(signedArea(pinch.loop)) > Math.abs(signedArea(pinch.rest)) ? [pinch.loop, pinch.rest] : [pinch.rest, pinch.loop];
      const plain = !loopAtCorner({ ...outer, steps: big }) && !loopAtCorner({ ...outer, steps: small });
      const joined = plain && nested(small, big) ? withHoleInCorner({ ...outer, steps: big }, { ...outer, steps: small }) : null;
      if (joined) {
        if (signedArea(big) * signedArea(small) > 0) always = true;
        outer = joined;
        changed = true;
      }
    }
    const holes = region.holes.filter((hole) => {
      const joined = withHoleInCorner(outer, hole);
      if (!joined) return true;
      outer = joined;
      changed = true;
      return false;
    });
    return { outer, holes };
  });
  return changed ? { regions: next, always } : null;
}

/** The regions of a sketch as a solid of this height. Throws where the kernel makes no sound body of them. */
export function buildExtrudedSketchSolid(cad: OcctKernel, regions: readonly CadSketchRegion[], height: number, nested: Parameters<typeof regionsWithHolesInCorners>[1]): ShapeHandle {
  const build = (from: readonly CadSketchRegion[]) => {
    const solids: ShapeHandle[] = from.map((region) => {
      let face = cad.makeFace(pathWire(cad, region.outer));
      if (region.holes.length > 0) face = cad.addHolesInFace(face, region.holes.map((hole) => pathWire(cad, hole)));
      return cad.extrude(face, 0, height, 0);
    });
    return solids.length === 1 ? solids[0] : cad.makeCompound(solids);
  };
  // The validity check grows steeply with the edges: a stroked traced drawing (7 000 straight pieces,
  // a hole in it) took 51 s of a 56 s build (#461). A body that large is checked by its volume instead.
  const edgeCount = regions.reduce((sum, region) => sum + region.outer.steps.length + region.holes.reduce((inner, hole) => inner + hole.steps.length, 0), 0);
  const sound = (solid: ShapeHandle) => (edgeCount > LARGE_SKETCH_EDGES ? cad.getVolume(solid) > 1e-9 : cad.isValid(solid));
  const cornered = regionsWithHolesInCorners(regions, nested);
  // Every body that was sound keeps its edges in their order; only what comes out broken, or with the hole added
  // instead of cut, is built the other way.
  const ways = !cornered ? [regions] : cornered.always ? [cornered.regions, regions] : [regions, cornered.regions];
  for (const way of ways) {
    const solid = build(way);
    if (sound(solid)) return solid;
  }
  throw new Error("OpenCascade produced invalid sketch topology");
}
