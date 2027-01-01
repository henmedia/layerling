import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, vi } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";

/*
 * The page's sketch worker, answered by the real worker in this process with the real CAD kernel: importing this file is
 * enough, the exact bodies then come out as they do in the browser.
 */
const { runtimeBase, wasm } = vi.hoisted(() => {
  const dist = `${process.cwd().replace(/\\/g, "/")}/node_modules/occt-wasm/dist`;
  return { runtimeBase: `file:///${dist.replace(/^\//, "")}`, wasm: `${dist}/occt-wasm.wasm` };
});
vi.mock("@/lib/cadModifierRuntime", async (original) => ({ ...(await original<typeof import("@/lib/cadModifierRuntime")>()), CAD_MODIFIER_RUNTIME_BASE: runtimeBase }));
vi.mock("occt-wasm", async (original) => {
  const real = await original<typeof import("occt-wasm")>();
  const init = real.OcctKernel.init.bind(real.OcctKernel);
  real.OcctKernel.init = ((options: object) => init({ ...options, wasm })) as typeof real.OcctKernel.init;
  return real;
});

type Handler = (event: { data: unknown }) => void;
let ask: Handler;
let answer: (message: unknown) => void = () => undefined;

class SketchWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  constructor() {
    answer = (message) => this.onmessage?.({ data: message } as MessageEvent);
    queueMicrotask(() => this.onmessage?.({ data: { type: "kernel-ready" } } as MessageEvent));
  }
  postMessage(request: unknown) {
    ask({ data: request });
  }
  terminate() {}
}

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(resolve("apps/web/public") + "/").href);
  const scope = { onmessage: null as Handler | null, postMessage: (message: unknown) => answer(message) };
  (globalThis as unknown as { self: unknown }).self = scope;
  await import("@/workers/sketchCad.worker");
  ask = scope.onmessage!;
  (globalThis as unknown as { Worker: unknown }).Worker = SketchWorker;
}, 60_000);
