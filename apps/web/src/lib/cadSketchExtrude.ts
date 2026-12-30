import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles } from "@/lib/cadSolidHandles";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { pathWire } from "@/lib/sketchCadWire";
import { ringsTheWrongWay, type CadSketchRegion, type OrderedCadSketchPath, type OrderedCadSketchStep } from "@/lib/sketchCadProfile";
import { regionsWithHolesInCorners } from "@/lib/sketchCornerHoles";

/** Past this many edges in a sketch's outlines the kernel's validity check is skipped (it takes seconds to minutes there). */
const LARGE_SKETCH_EDGES = 1500;
const INVALID_TOPOLOGY = new Error("OpenCascade produced invalid sketch topology");

/** Splits a closed path that pinches through a shared vertex (e.g. a figure-8 hole) into its simple loops. */
function simpleHoleLoops(path: OrderedCadSketchPath): OrderedCadSketchPath[] {
  const seen = new Set<string>();
  let pinched = false;
  for (const step of path.steps) {
    if (seen.has(step.from.id)) {
      pinched = true;
      break;
    }
    seen.add(step.from.id);
  }
  if (!pinched) return [path];
  const loops: OrderedCadSketchStep[][] = [];
  const open: OrderedCadSketchStep[] = [];
  const at = new Map<string, number>();
  for (const step of path.steps) {
    at.set(step.from.id, open.length);
    open.push(step);
    const from = at.get(step.to.id);
    if (from === undefined) continue;
    const loop = open.splice(from);
    loop.forEach((ownStep) => at.delete(ownStep.from.id));
    if (loop.length >= 2) loops.push(loop);
  }
  if (open.length > 0 || loops.length === 0) return [path];
  return loops.map((steps, index) => ({
    id: `${path.id}#${index}`,
    points: steps.map((step) => step.from),
    steps,
    closed: true,
  }));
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
      return withSolidHandles(cad, (own) => {
        const solids: ShapeHandle[] = from.map((region) => {
          let face = own(cad.makeFace(own(pathWire(cad, region.outer))));
          if (region.holes.length > 0) face = own(cad.addHolesInFace(face, region.holes.map((hole) => own(pathWire(cad, hole)))));
          return own(cad.extrude(face, 0, height, 0));
        });
        const solid = solids.length === 1 ? solids[0] : own(cad.makeCompound(solids));
        if (edgeCount > LARGE_SKETCH_EDGES ? cad.getVolume(solid) > 1e-9 : cad.isValid(solid)) return solid;
        throw INVALID_TOPOLOGY;
      });
    } catch (error) {
      if (error === INVALID_TOPOLOGY) return null;
      // A kernel whose memory broke is for the worker to take down; anything else leaves the other way to try.
      if (isKernelMemoryFault(error)) throw error;
      failure ??= error;
    }
    return null;
  };
  // Fallback only when 2D face-with-holes fails (holes touching the outer outline along an edge or at multiple corners,
  // touching/overlapping sibling holes, or pinched figure-8 holes): extrude the outer loop and cut each hole in 3D.
  const cutHolesSolid = (from: readonly CadSketchRegion[]) => {
    if (!from.some((region) => region.holes.length > 0)) return null;
    try {
      return withSolidHandles(cad, (own) => {
        const solids: ShapeHandle[] = from.map((region) => {
          let piece = own(cad.extrude(own(cad.makeFace(own(pathWire(cad, region.outer)))), 0, height, 0));
          for (const hole of region.holes) {
            for (const loop of simpleHoleLoops(hole)) {
              const holeFace = own(cad.makeFace(own(pathWire(cad, loop))));
              const cutter = own(cad.translate(own(cad.extrude(holeFace, 0, height + 2, 0)), 0, -1, 0));
              piece = own(cad.cut(piece, cutter));
            }
          }
          return piece;
        });
        const solid = solids.length === 1 ? solids[0] : own(cad.makeCompound(solids));
        if (cad.getVolume(solid) > 1e-9 && (edgeCount > LARGE_SKETCH_EDGES || cad.isValid(solid))) return solid;
        throw INVALID_TOPOLOGY;
      });
    } catch (error) {
      if (error === INVALID_TOPOLOGY) return null;
      if (isKernelMemoryFault(error)) throw error;
      failure ??= error;
    }
    return null;
  };
  // Every body that was sound keeps its edges in their order; only what comes out broken is built the other way. A hole
  // the plain way adds instead of cutting is never built that way: rather no body than one with its holes filled twice.
  const wrongWay = regions.some((region) => ringsTheWrongWay(region).length > 0);
  const solid = (wrongWay ? null : soundSolid(regions)) ?? soundSolid(regionsWithHolesInCorners(regions)) ?? (wrongWay ? null : cutHolesSolid(regions));
  if (solid) return solid;
  throw (wrongWay ? null : failure) ?? new Error("OpenCascade produced invalid sketch topology");
}
