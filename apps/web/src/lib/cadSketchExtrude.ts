import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles } from "@/lib/cadSolidHandles";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { pathWire } from "@/lib/sketchCadWire";
import { ringsTheWrongWay, type CadSketchRegion } from "@/lib/sketchCadProfile";
import { regionsWithHolesInCorners } from "@/lib/sketchCornerHoles";

/** Past this many edges in a sketch's outlines the kernel's validity check is skipped (it takes seconds to minutes there). */
const LARGE_SKETCH_EDGES = 1500;
const INVALID_TOPOLOGY = new Error("OpenCascade produced invalid sketch topology");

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
  // Every body that was sound keeps its edges in their order; only what comes out broken is built the other way. A hole
  // the plain way adds instead of cutting is never built that way: rather no body than one with its holes filled twice.
  const wrongWay = regions.some((region) => ringsTheWrongWay(region).length > 0);
  const solid = (wrongWay ? null : soundSolid(regions)) ?? soundSolid(regionsWithHolesInCorners(regions));
  if (solid) return solid;
  throw (wrongWay ? null : failure) ?? new Error("OpenCascade produced invalid sketch topology");
}
