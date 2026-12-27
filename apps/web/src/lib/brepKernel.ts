import { CAD_MODIFIER_RUNTIME_BASE } from "@/lib/cadModifierRuntime";
import { loadRepairing } from "@/lib/programFileRepair";
import { isProgramLoadError } from "@/lib/programLoadError";
import { assertCadKernelRunnable } from "@/lib/wasmSupport";

// Shared lazy loader for brepjs + the occt-wasm (OpenCascade) kernel. Both the
// STEP exporter and importer call this so the 22 MB kernel loads at most once
// per session, on first use, and stays out of the initial bundle.
//
// occt-wasm is staged into public/occt by scripts/copy-occt-wasm.mjs and loaded
// at runtime, deliberately outside the Next bundler — the Emscripten glue self
// loads ./occt-wasm.js relative to its own URL and does not survive bundling.
// OCCT_INDEX_URL is typed as string (not a literal) so TypeScript treats the
// dynamic import as runtime-resolved rather than a module to resolve.
const OCCT_INDEX_URL: string = `${CAD_MODIFIER_RUNTIME_BASE}/index.js`;
const OCCT_MODULE_URL: string = `${CAD_MODIFIER_RUNTIME_BASE}/occt-wasm.js`;
const OCCT_WASM_URL = `${CAD_MODIFIER_RUNTIME_BASE}/occt-wasm.wasm`;

export type Brep = typeof import("brepjs");
export type BrepSolid = ReturnType<Brep["box"]>;
type OcctWasmModule = typeof import("occt-wasm");
type OcctModuleFactory = OcctWasmModule["OcctKernel"] extends { init(options?: { createModule?: infer F }): unknown } ? NonNullable<F> : never;

let brepReady: Promise<Brep> | null = null;
let rawKernel: import("occt-wasm").OcctKernel | null = null;
let occtIndexModule: OcctWasmModule | null = null;
let occtIndexAttempt = 0;
let occtModuleFactory: OcctModuleFactory | null = null;
let occtModuleAttempt = 0;

const retryUrl = (url: string, attempt: number) => (attempt > 0 ? `${url}?retry=${attempt}` : url);

/** The kernel instance behind brepjs once loadBrepWithOcct has finished, for callers that build solids with the kernel's own calls. */
export function occtKernel() {
  return rawKernel;
}

/**
 * Forgets a kernel whose WebAssembly memory broke (out of bounds, unreachable): every later call on it would read
 * garbage, so the next loadBrepWithOcct starts a fresh one.
 */
export function dropOcctKernel() {
  const broken = rawKernel;
  brepReady = null;
  rawKernel = null;
  // Its memory is let go of now rather than whenever the finalizer runs: brepjs holds it until the next load.
  try {
    (broken as unknown as { [key: symbol]: (() => void) | undefined } | null)?.[Symbol.dispose]?.();
  } catch {
    // a broken kernel may fail even here
  }
}

export async function loadBrepWithOcct(): Promise<Brep> {
  // An engine without WebAssembly SIMD cannot compile the kernel; say so up front (#350).
  assertCadKernelRunnable();
  // Cache the in-flight/resolved load, but drop a rejected attempt so a transient
  // failure (e.g. a blip fetching the 22 MB wasm) can be retried on the next call
  // instead of poisoning STEP for the rest of the session.
  brepReady ??= (async () => {
    const brep = await loadRepairing(() => import("brepjs"));
    // A failed dynamic import(url) stays poisoned in the browser's module map for that exact URL; loading both
    // index.js and occt-wasm.js here with ?retry=N lets the next attempt recover once the server answers again,
    // instead of OcctKernel.init's unretried dynamic load of occt-wasm.js failing for good.
    const occt = occtIndexModule ?? (await import(/* webpackIgnore: true */ retryUrl(OCCT_INDEX_URL, occtIndexAttempt)).catch((error) => {
      occtIndexAttempt += 1;
      throw error;
    })) as unknown as OcctWasmModule;
    occtIndexModule = occt;
    const createModule = occtModuleFactory ?? await (import(/* webpackIgnore: true */ retryUrl(OCCT_MODULE_URL, occtModuleAttempt)) as Promise<{ default: OcctModuleFactory }>).then(
      (imported) => imported.default,
      (error) => {
        occtModuleAttempt += 1;
        throw error;
      },
    );
    occtModuleFactory = createModule;
    const kernel = await occt.OcctKernel.init({ createModule, wasm: OCCT_WASM_URL });
    rawKernel = kernel;
    brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
    return brep;
  })().catch((error) => {
    brepReady = null;
    rawKernel = null;
    // The scripts came, occt-wasm.wasm (or occt-wasm.js) did not: fetch them anew together next time.
    if (isProgramLoadError(error)) {
      if (occtIndexModule) {
        occtIndexModule = null;
        occtIndexAttempt += 1;
      }
      if (occtModuleFactory) {
        occtModuleFactory = null;
        occtModuleAttempt += 1;
      }
    }
    throw error;
  });
  return brepReady;
}
