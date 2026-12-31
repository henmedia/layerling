import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { buildExtrudedSketchSolid } from "@/lib/cadSketchExtrude";
import { withSolidHandles } from "@/lib/cadSolidHandles";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import type { SketchPrism } from "@/lib/sketchCadTypes";

/*
 * A body made of straight layers: outlines pulled up from one level to another, one after the other added to it or cut
 * out of it. A light letter's housing is such a stack - the letter pulled up, the room inside cut out, the openings cut
 * through its wall -, and so is its cover with the lip and its ribs. The walls come out as the planes, cylinders and
 * curves their outlines have, so a STEP file has real faces.
 */

/** How far the volume of a body may be off what its layers hold, as a share: facets for true arcs account for less. */
const VOLUME_SLACK = 0.004;

/**
 * The layers as one exact body; what is left of it in loose pieces stays one body of several solids. `volume` is what the
 * body holds, worked out by the 2D kernel: joining many pieces at once the CAD kernel now and then loses one of them, a
 * rib of a lip and the wall beside it, and gives back a body that counts as sound. Such a stack is built once more, piece
 * by piece. Throws where neither way gives a sound body.
 */
export function buildPrismStackSolid(cad: OcctKernel, prisms: readonly SketchPrism[], volume?: number): ShapeHandle {
  const asPlanned = (solid: ShapeHandle) => volume === undefined || Math.abs(cad.getVolume(solid) - volume) <= Math.max(VOLUME_SLACK * volume, 1);
  let failure: unknown = null;
  for (const oneByOne of [false, true]) {
    try {
      const solid = stackSolid(cad, prisms, oneByOne);
      if (asPlanned(solid)) return solid;
      cad.release(solid);
      failure = new Error("The layers did not come out whole");
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      failure = error;
    }
  }
  throw failure;
}

function stackSolid(cad: OcctKernel, prisms: readonly SketchPrism[], oneByOne: boolean): ShapeHandle {
  return withSolidHandles(cad, (own) => {
    let body: ShapeHandle | null = null;
    for (let from = 0; from < prisms.length;) {
      const { op } = prisms[from];
      let to = from;
      while (to < prisms.length && prisms[to].op === op) to += 1;
      const pieces = prisms.slice(from, to).flatMap((prism) => {
        const regions = cadSketchRegions(prism.profile);
        if (!regions.length) throw new Error("A layer has no closed outline");
        return (oneByOne ? regions.map((region) => [region]) : [regions]).map((some) => {
          const pulled = own(buildExtrudedSketchSolid(cad, some, prism.to - prism.from));
          if (!prism.turned) return own(cad.translate(pulled, 0, prism.from, 0));
          // Tipped over the x axis what was up runs along z; the outline comes with its z turned round (see SketchPrism).
          return own(cad.translate(own(cad.rotate(pulled, { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, Math.PI / 2)), 0, 0, prism.from));
        });
      });
      from = to;
      if (op === "cut") {
        if (body === null) continue;
        if (oneByOne) for (const piece of pieces) body = own(cad.cut(body, piece));
        else body = own(cad.cutAll(body, pieces));
        continue;
      }
      if (oneByOne) {
        for (const piece of pieces) body = body === null ? piece : own(cad.fuse(body, piece));
        continue;
      }
      const together: ShapeHandle[] = body === null ? pieces : [body, ...pieces];
      body = together.length === 1 ? together[0] : own(cad.fuseAll(together));
    }
    const held = body === null ? 0 : cad.getVolume(body);
    if (body === null || !(held > 1e-9)) throw new Error("Nothing is left of the layers");
    // The parts of a wall above and below an opening are one face again, as they were drawn.
    let tidied: ShapeHandle | null = null;
    try {
      const joined = own(cad.unifySameDomain(body));
      if (cad.isValid(joined) && Math.abs(cad.getVolume(joined) - held) < 1e-4 * held) tidied = joined;
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
    if (tidied !== null) return tidied;
    if (!cad.isValid(body)) throw new Error("OpenCascade produced invalid layers");
    return body;
  });
}
