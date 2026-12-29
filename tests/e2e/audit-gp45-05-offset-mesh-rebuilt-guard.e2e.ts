import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";
import { buildBlendShapeFromSelection } from "@/lib/editorBooleans";
import { meshDataPositions, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { madeToKeep, rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { cadModifierPrimitiveForAnalyticShape } from "@/lib/cadBakeMetadata";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { CANNOT_OFFSET_MESSAGE } from "@/lib/cadShell";

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => {
  const { dirname } = await import("node:path");
  const { fileURLToPath, pathToFileURL } = await import("node:url");
  const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
  return {
    ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
    CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDir).href,
  };
});
vi.mock("occt-wasm", async (importOriginal) => {
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object = {}) =>
    init({ ...options, wasm: join(occtDir, "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;

let requestId = 0;
async function ask(request: Omit<CadModifierWorkerRequest, "requestId"> & { type: string }) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  return reply;
}

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(join(dirname(fileURLToPath(import.meta.resolve("manifold-3d"))), "/")).href);
  const rt = await manifoldModule();
  rt.setup();
  rememberManifoldRuntime(rt);
  vi.stubGlobal("WebAssembly", WebAssembly);
  await import("@/workers/cadModifier.worker");
});

describe("Audit gp45-05: offsetSolid refuses complex mesh-rebuilt bodies quickly instead of hanging OCCT", () => {
  it("refuses a >48-face blend mesh in under 2 s while still offsetting an exact box normally", async () => {
    const a = canonicalizeShape({ id: "a", name: "A", kind: "box", color: "#3b82f6", x: 0, z: 0, elevation: 0, rotation: 0, size: 40, width: 40, depth: 30, height: 24 } as WorkplaneShape);
    const b = canonicalizeShape({ id: "b", name: "B", kind: "box", color: "#8b5cf6", x: 24, z: 0, elevation: 0, rotation: 0, size: 16, width: 16, depth: 16, height: 16 } as WorkplaneShape);
    const blended = await buildBlendShapeFromSelection([a, b], 200_000, { radius: 4, detail: "medium" });
    expect(blended.group).toBeTruthy();
    const mesh = madeToKeep(() => meshForShape(blended.group!));
    const positions = new Float32Array(meshDataPositions(mesh));
    const indices = new Uint32Array(positions.length / 3);
    for (let i = 0; i < indices.length; i += 1) indices[i] = i;

    const ready = await ask({ type: "prepare", parts: [{ positions, indices, hole: false }], sharpAngle: 25, faces: true, faceMesh: true });
    expect(ready.type).toBe("ready");
    if (ready.type !== "ready") return;

    const t0 = performance.now();
    const res = await ask({
      type: "preview",
      kind: "offset",
      edgeIds: [],
      amount: 1,
      quality: "draft",
      chamferAngle: 45,
      shellEdges: "round",
      offsetShrink: false,
      sessionId: ready.requestId,
    });
    const elapsedMs = performance.now() - t0;
    expect(res.type).toBe("error");
    if (res.type === "error") {
      expect(res.message).toBe(CANNOT_OFFSET_MESSAGE);
    }
    expect(elapsedMs).toBeLessThan(2_000);

    // Exact analytic box still offsets cleanly in OCCT.
    const boxReady = await ask({
      type: "prepare",
      parts: [{ primitive: cadModifierPrimitiveForAnalyticShape(a)!, hole: false }],
      sharpAngle: 25,
      faces: true,
      faceMesh: true,
    });
    expect(boxReady.type).toBe("ready");
    if (boxReady.type !== "ready") return;
    const boxOffset = await ask({
      type: "preview",
      kind: "offset",
      edgeIds: [],
      amount: 1,
      quality: "draft",
      chamferAngle: 45,
      shellEdges: "round",
      offsetShrink: false,
      sessionId: boxReady.requestId,
    });
    expect(boxOffset.type).toBe("preview");
  }, 60_000);
});
