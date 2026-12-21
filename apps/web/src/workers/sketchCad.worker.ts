/// <reference lib="webworker" />

import { OcctKernel, type OcctModuleFactory, type ShapeHandle } from "occt-wasm";
import { CAD_MODIFIER_RUNTIME_BASE } from "@/lib/cadModifierRuntime";
import { announceKernel } from "@/lib/cadKernelGate";
import { assertCadKernelRunnable } from "@/lib/wasmSupport";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { sketchCadDeflection, sketchRevolveCadDeflection } from "@/lib/sketchCadDeflection";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { buildRevolvedSketchSolid } from "@/lib/cadSketchRevolve";
import { buildStrokedSketchSolid, chamferTopEdges } from "@/lib/cadSketchStroke";
import { buildSweptSketchSolid } from "@/lib/cadSketchSweep";
import { buildSketchLoftSolid } from "@/lib/cadSketchLoft";
import { buildInsetSketchSolid } from "@/lib/cadSketchInset";
import { pathWire } from "@/lib/sketchCadWire";
import { buildMessage } from "@/lib/buildStamp";
import { meshTreatedBody } from "@/lib/cadMeshAccuracy";
import { fromBrepSafe } from "@/lib/cadBrepSafety";
import { tessellateCappingFlatGaps } from "@/lib/cadRuledStrips";
import { SKETCH_EDGE_FAILED, SKETCH_INSET_UNSUPPORTED, SKETCH_STROKE_UNSUPPORTED, type SketchCadBuildRequest, type SketchCadBuildResponse } from "@/lib/sketchCadTypes";

/** Past this many edges in a sketch's outlines the kernel's validity check is skipped (it takes seconds to minutes there). */
const LARGE_SKETCH_EDGES = 1500;

let kernelPromise: Promise<OcctKernel> | null = null;

function kernel() {
  // Without WebAssembly SIMD the kernel cannot even compile; say so instead of failing inside it (#350).
  assertCadKernelRunnable();
  const moduleUrl = `${CAD_MODIFIER_RUNTIME_BASE}/occt-wasm.js`;
  // Drop a rejected attempt so a transient failure (e.g. a network blip
  // fetching the 22 MB wasm) can be retried on the next call instead of
  // poisoning sketch-to-3D for the rest of the session - same fix as
  // brepKernel.ts's loadBrepWithOcct.
  // The page starts the clock for its requests only once this says the kernel is loaded (#1612).
  kernelPromise ??= announceKernel(import(/* webpackIgnore: true */ moduleUrl)
    .then((imported: { default: OcctModuleFactory }) => OcctKernel.init({
      createModule: imported.default,
      wasm: `${CAD_MODIFIER_RUNTIME_BASE}/occt-wasm.wasm`,
    }))
    .catch((error) => {
      kernelPromise = null;
      throw error;
    }), (message) => self.postMessage(message));
  return kernelPromise;
}

function post(message: SketchCadBuildResponse, transfer: Transferable[] = []) {
  self.postMessage(message, { transfer });
}

// The first thing the page hears: which build this worker is from (lib/buildStamp.ts).
self.postMessage(buildMessage());

// One request after the other, as in the geometry and CAD modifier workers: two that came while the kernel loaded both
// woke up with the same kernel, and when the first took it down after a memory fault, the second failed on it instead
// of being built on a fresh one (Antigravity).
let requestChain: Promise<void> = Promise.resolve();
self.onmessage = (event: MessageEvent<SketchCadBuildRequest>) => {
  requestChain = requestChain.then(() => handleRequest(event)).catch(() => undefined);
};

async function handleRequest(event: MessageEvent<SketchCadBuildRequest>) {
  const request = event.data;
  let cad: OcctKernel | null = null;
  try {
    cad = await kernel();
    cad.releaseAll();
    if (request.type === "remesh") {
      const solid = fromBrepSafe(cad, request.brep);
      const meshed = meshTreatedBody(cad, [solid], solid, request.deflection, request.capped);
      const positions = new Float32Array(meshed.mesh.positions);
      const normals = new Float32Array(meshed.mesh.normals);
      const indices = new Uint32Array(meshed.mesh.indices);
      post({ type: "built", requestId: request.requestId, positions, normals, indices, triangleCount: meshed.mesh.triangleCount, brep: request.brep, deflection: meshed.deflection }, [positions.buffer, normals.buffer, indices.buffer]);
      return;
    }
    let result: ShapeHandle;
    if (request.loft) {
      result = buildSketchLoftSolid(cad, request.loft.bottom, request.loft.top);
    } else if (request.revolve) {
      result = buildRevolvedSketchSolid(cad, request.profile, request.revolve.startAngle, request.revolve.sweepAngle);
    } else if (request.sweep) {
      result = buildSweptSketchSolid(cad, request.profile);
    } else if (request.stroke) {
      const stroked = buildStrokedSketchSolid(cad, request.profile, request.stroke, request.height);
      if (!stroked) throw new Error(SKETCH_STROKE_UNSUPPORTED);
      result = stroked;
    } else if (request.inset) {
      const inset = buildInsetSketchSolid(cad, request.profile, request.inset, request.height);
      if (!inset) throw new Error(SKETCH_INSET_UNSUPPORTED);
      result = inset;
    } else {
      const regions = cadSketchRegions(request.profile);
      if (regions.length === 0) throw new Error("No closed profile found. Draw at least one closed loop and ensure it has no degenerate (zero-area) geometry.");
      const solids: ShapeHandle[] = regions.map((region) => {
        let face = cad!.makeFace(pathWire(cad!, region.outer));
        if (region.holes.length > 0) face = cad!.addHolesInFace(face, region.holes.map((hole) => pathWire(cad!, hole)));
        return cad!.extrude(face, 0, request.height, 0);
      });
      result = solids.length === 1 ? solids[0] : cad.makeCompound(solids);
      // The validity check grows steeply with the edges: a stroked traced drawing (7 000 straight pieces,
      // a hole in it) took 51 s of a 56 s build (#461). A body that large is checked by its volume instead.
      const edgeCount = regions.reduce((sum, region) => sum + region.outer.steps.length + region.holes.reduce((inner, hole) => inner + hole.steps.length, 0), 0);
      const sound = edgeCount > LARGE_SKETCH_EDGES ? cad.getVolume(result) > 1e-9 : cad.isValid(result);
      if (!sound) throw new Error("OpenCascade produced invalid sketch topology");
    }
    if (request.topChamfer && !request.revolve && !request.sweep && !request.loft) {
      const chamfered = chamferTopEdges(cad, result, request.height, request.topChamfer);
      if (!chamfered) throw new Error(SKETCH_EDGE_FAILED);
      result = chamfered;
    }
    const deflection = request.revolve ? sketchRevolveCadDeflection(request.profile, request.revolve.smoothness) : sketchCadDeflection(request.profile);
    // Written before the meshing: the kernel keeps the triangles on the shape and would write them into the stored
    // text too (a circle extruded: 965 bytes bare, 22 880 with its mesh), and a body stored with them can restore as
    // "not valid" for a later treatment (#215).
    const brep = cad.toBREP(result);
    // The side of an extruded curve in straight strips, not the kernel's leaning triangles (#1696), and a flat face
    // the kernel left without triangles capped from its rim (#1711).
    const mesh = tessellateCappingFlatGaps(cad, result, { linearDeflection: deflection.linear, angularDeflection: deflection.angular });
    const positions = new Float32Array(mesh.positions);
    const normals = new Float32Array(mesh.normals);
    const indices = new Uint32Array(mesh.indices);
    post({ type: "built", requestId: request.requestId, positions, normals, indices, triangleCount: mesh.triangleCount, brep, deflection }, [positions.buffer, normals.buffer, indices.buffer]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error ?? "The CAD kernel could not build this sketch");
    post({ type: "error", requestId: request.requestId, message });
    // "WebAssembly" too: here any exception that came out of the kernel unnamed costs it, as it always has.
    if (isKernelMemoryFault(error) || /WebAssembly/i.test(message)) {
      // Taken down, not only let go: the old kernel holds its own WebAssembly memory until it is disposed of.
      try {
        cad?.[Symbol.dispose]();
      } catch {
        // A kernel that no longer answers cannot be taken down either.
      }
      cad = null;
      kernelPromise = null;
    }
  } finally {
    try {
      cad?.releaseAll();
    } catch {
      // The arena may already have reset after a kernel error.
    }
  }
}

export {};
