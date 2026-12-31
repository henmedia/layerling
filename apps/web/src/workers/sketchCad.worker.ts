/// <reference lib="webworker" />

import "@/lib/allEnglishSentences";
import { OcctKernel, type OcctModuleFactory, type ShapeHandle } from "occt-wasm";
import { CAD_MODIFIER_RUNTIME_BASE } from "@/lib/cadModifierRuntime";
import { announceKernel } from "@/lib/cadKernelGate";
import { assertCadKernelRunnable } from "@/lib/wasmSupport";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { isProgramLoadError } from "@/lib/programLoadError";
import { sketchCadDeflection, sketchRevolveCadDeflection } from "@/lib/sketchCadDeflection";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { buildExtrudedSketchSolid } from "@/lib/cadSketchExtrude";
import { buildRevolvedSketchSolid } from "@/lib/cadSketchRevolve";
import { buildStrokedSketchSolid, chamferTopEdges } from "@/lib/cadSketchStroke";
import { buildSweptSketchSolid } from "@/lib/cadSketchSweep";
import { buildSketchLoftSolid } from "@/lib/cadSketchLoft";
import { buildInsetSketchSolid } from "@/lib/cadSketchInset";
import { cableTagSolid } from "@/lib/tagCableOffset";
import { buildPrismStackSolid } from "@/lib/cadPrismStack";
import { buildMessage } from "@/lib/buildStamp";
import { meshTreatedBody } from "@/lib/cadMeshAccuracy";
import { fromBrepSafe } from "@/lib/cadBrepSafety";
import { tessellateCappingFlatGaps } from "@/lib/cadRuledStrips";
import { SKETCH_EDGE_FAILED, SKETCH_INSET_UNSUPPORTED, SKETCH_STROKE_UNSUPPORTED, type SketchCadBuildRequest, type SketchCadBuildResponse } from "@/lib/sketchCadTypes";

let kernelPromise: Promise<OcctKernel> | null = null;
let occtModuleFactory: OcctModuleFactory | null = null;
let occtModuleAttempt = 0;

function kernel() {
  // Without WebAssembly SIMD the kernel cannot even compile; say so instead of failing inside it (#350).
  assertCadKernelRunnable();
  if (kernelPromise) return kernelPromise;
  const baseUrl = `${CAD_MODIFIER_RUNTIME_BASE}/occt-wasm.js`;
  // A failed dynamic import(url) stays poisoned in the worker's module map for that exact URL; appending ?retry=N
  // forces a fresh fetch while the service worker still matches on url.pathname.
  const moduleUrl = occtModuleAttempt > 0 ? `${baseUrl}?retry=${occtModuleAttempt}` : baseUrl;
  const loadFactory = occtModuleFactory
    ? Promise.resolve(occtModuleFactory)
    : import(/* webpackIgnore: true */ moduleUrl).then(
        (imported: { default: OcctModuleFactory }) => {
          occtModuleFactory = imported.default;
          return imported.default;
        },
        (error) => {
          occtModuleAttempt += 1;
          throw error;
        },
      );
  // Drop a rejected attempt so a transient failure (e.g. a network blip
  // fetching the 22 MB wasm) can be retried on the next call instead of
  // poisoning sketch-to-3D for the rest of the session - same fix as
  // brepKernel.ts's loadBrepWithOcct.
  // The page starts the clock for its requests only once this says the kernel is loaded (#1612).
  kernelPromise = announceKernel(loadFactory
    .then((createModule) => OcctKernel.init({
      createModule,
      wasm: `${CAD_MODIFIER_RUNTIME_BASE}/occt-wasm.wasm`,
    }))
    .catch((error) => {
      kernelPromise = null;
      // The script came, its occt-wasm.wasm did not (e.g. a server update in between): fetch both anew next time.
      if (occtModuleFactory && isProgramLoadError(error)) {
        occtModuleFactory = null;
        occtModuleAttempt += 1;
      }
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
    if (request.prisms) {
      result = buildPrismStackSolid(cad, request.prisms, request.volume);
    } else if (request.loft) {
      result = buildSketchLoftSolid(cad, request.loft.sections, request.loft.smooth);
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
      const pulledUp = (height: number) => buildExtrudedSketchSolid(cad!, regions, height);
      result = request.cable ? cableTagSolid(cad, pulledUp, request.cable.cut, request.cable.bounds) : pulledUp(request.height);
    }
    if (request.topChamfer && !request.revolve && !request.sweep && !request.loft && !request.prisms) {
      const chamfered = chamferTopEdges(cad, result, request.height, request.topChamfer);
      if (!chamfered) throw new Error(SKETCH_EDGE_FAILED);
      result = chamfered;
    }
    const deflection = request.deflection ?? (request.revolve ? sketchRevolveCadDeflection(request.profile, request.revolve.smoothness) : sketchCadDeflection(request.profile));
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
