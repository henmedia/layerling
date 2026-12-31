import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { vi } from "vitest";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDir).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(occtDir, "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;

let requestId = 0;
export async function ask(request: Omit<CadModifierWorkerRequest, "requestId"> & { type: string }) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  if (reply.type === "error") throw new Error(reply.message);
  return reply;
}

export function meshVolume(positions: ArrayLike<number>, indices: ArrayLike<number>) {
  let volume = 0;
  for (let index = 0; index < indices.length; index += 3) {
    const [a, b, c] = [indices[index] * 3, indices[index + 1] * 3, indices[index + 2] * 3];
    volume += (positions[a] * (positions[b + 1] * positions[c + 2] - positions[b + 2] * positions[c + 1])
      - positions[a + 1] * (positions[b] * positions[c + 2] - positions[b + 2] * positions[c])
      + positions[a + 2] * (positions[b] * positions[c + 1] - positions[b + 1] * positions[c])) / 6;
  }
  return volume;
}

let workerReady = false;
let preparedKey = "";
let preparedState: { ready: Extract<CadModifierWorkerResponse, { type: "ready" }>; offered: Set<number>; drawn: number } | null = null;

export async function prepareHerringboneGear(key: string, shape: WorkplaneShape) {
  if (preparedKey === key && preparedState) return preparedState;
  if (!workerReady) {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    workerReady = true;
  }
  const { cadModifierHelicalGearForShape } = await import("@/lib/cadProfileExtrusion");
  const { createGearGeometry } = await import("@/lib/gearGeometry");
  const helicalGear = cadModifierHelicalGearForShape(shape)!;
  const ready = await ask({ type: "prepare", parts: [{ helicalGear, hole: false } as CadModifierMeshPart], sharpAngle: 25 });
  if (ready.type !== "ready") throw new Error("not ready");
  const offered = new Set(ready.selectableEdgeIds);
  const position = createGearGeometry(shape).toNonIndexed().getAttribute("position");
  const drawn = meshVolume(position.array, Array.from({ length: position.count }, (_, index) => index));
  preparedKey = key;
  preparedState = { ready, offered, drawn };
  return preparedState;
}
