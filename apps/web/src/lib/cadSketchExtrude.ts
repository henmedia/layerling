import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { pathWire } from "@/lib/sketchCadWire";
import { holesInCorners, type CadSketchRegion, type OrderedCadSketchPath, type OrderedCadSketchStep } from "@/lib/sketchCadProfile";

/** Past this many edges in a sketch's outlines the kernel's validity check is skipped (it takes seconds to minutes there). */
const LARGE_SKETCH_EDGES = 1500;
/** Two corners nearer than this, in mm, are one point to the kernel. */
const SAME_POINT = 1e-7;

type Steps = readonly OrderedCadSketchStep[];

const together = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.abs(a.x - b.x) <= SAME_POINT && Math.abs(a.z - b.z) <= SAME_POINT;
const rotated = <T>(steps: readonly T[], start: number) => [...steps.slice(start), ...steps.slice(0, start)];
const turned = (steps: Steps) => steps.map(({ segment, from, to }) => ({ segment, from: to, to: from })).reverse();

/** Twice the area the steps take round, with the sign of the way they run; a curve counts with its handles' true share. */
function signedArea(steps: Steps) {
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
 * An outline and holes that each meet it in one corner of their own, as one wire: round the outline, at such a corner
 * round the hole the other way, and on. The kernel takes no hole with a corner of its outline, and a wire that begins
 * in that corner comes out broken too, so it begins in one no hole is at. The holes that meet it in no corner, or in
 * more than one, are left over; null when all are.
 */
function wireWithHoles(outer: OrderedCadSketchPath, outline: Steps, holes: readonly Steps[]): { outer: OrderedCadSketchPath; left: Steps[] } | null {
  const around = signedArea(outline);
  const joined = new Map<number, OrderedCadSketchStep[]>();
  const left: Array<readonly OrderedCadSketchStep[]> = [];
  for (const hole of holes) {
    const met = outline.flatMap((step, at) => hole.flatMap((other, holeAt) => (together(step.from, other.from) ? [{ at, holeAt }] : [])));
    if (met.length !== 1 || joined.has(met[0].at)) {
      left.push(hole);
      continue;
    }
    const ring = rotated(hole, met[0].holeAt);
    joined.set(met[0].at, signedArea(ring) * around > 0 ? turned(ring) : ring);
  }
  const start = outline.findIndex((_, at) => !joined.has(at));
  if (joined.size === 0 || start < 0) return null;
  const steps = rotated(outline.map((step, at) => [...(joined.get(at) ?? []), step]), start).flat();
  return { outer: { ...outer, points: steps.map((step) => step.from), steps }, left };
}

/** Whether the plain way adds a hole instead of cutting it: outline and hole in one walk, both the same way round. */
function addsAHole(regions: readonly CadSketchRegion[]) {
  return regions.some(({ outer }) => {
    const taken = holesInCorners(outer.steps);
    return taken !== null && taken.holes.some((hole) => signedArea(hole) * signedArea(taken.outer) > 0);
  });
}

/** The regions with every hole that shares one corner with its outline in the outline's wire, or null where there is none. */
function regionsWithHolesInCorners(regions: readonly CadSketchRegion[]): CadSketchRegion[] | null {
  let changed = false;
  const next = regions.map((region) => {
    const taken = holesInCorners(region.outer.steps);
    const holes = [...(taken?.holes ?? []), ...region.holes.map((hole) => hole.steps)];
    const wire = holes.length > 0 ? wireWithHoles(region.outer, taken?.outer ?? region.outer.steps, holes) : null;
    // A hole out of the walk that fits in nowhere: the region stays as it is.
    if (!wire || wire.left.some((hole) => taken?.holes.some((own) => own === hole))) return region;
    changed = true;
    return { outer: wire.outer, holes: region.holes.filter((hole) => wire.left.includes(hole.steps)) };
  });
  return changed ? next : null;
}

/** The regions of a sketch as a solid of this height. Throws where the kernel makes no sound body of them. */
export function buildExtrudedSketchSolid(cad: OcctKernel, regions: readonly CadSketchRegion[], height: number): ShapeHandle {
  // The validity check grows steeply with the edges: a stroked traced drawing (7 000 straight pieces,
  // a hole in it) took 51 s of a 56 s build (#461). A body that large is checked by its volume instead.
  const edgeCount = regions.reduce((sum, region) => sum + region.outer.steps.length + region.holes.reduce((inner, hole) => inner + hole.steps.length, 0), 0);
  let failure: unknown = null;
  const soundSolid = (from: readonly CadSketchRegion[] | null) => {
    if (!from) return null;
    try {
      const solids: ShapeHandle[] = from.map((region) => {
        let face = cad.makeFace(pathWire(cad, region.outer));
        if (region.holes.length > 0) face = cad.addHolesInFace(face, region.holes.map((hole) => pathWire(cad, hole)));
        return cad.extrude(face, 0, height, 0);
      });
      const solid = solids.length === 1 ? solids[0] : cad.makeCompound(solids);
      if (edgeCount > LARGE_SKETCH_EDGES ? cad.getVolume(solid) > 1e-9 : cad.isValid(solid)) return solid;
    } catch (error) {
      // A kernel whose memory broke is for the worker to take down; anything else leaves the other way to try.
      if (isKernelMemoryFault(error)) throw error;
      if (from === regions) failure = error;
    }
    return null;
  };
  // Every body that was sound keeps its edges in their order; only what comes out broken, or with the hole added
  // instead of cut, is built the other way.
  const cornersFirst = addsAHole(regions);
  const solid = (cornersFirst ? soundSolid(regionsWithHolesInCorners(regions)) : null)
    ?? soundSolid(regions)
    ?? (cornersFirst ? null : soundSolid(regionsWithHolesInCorners(regions)));
  if (solid) return solid;
  throw failure ?? new Error("OpenCascade produced invalid sketch topology");
}
