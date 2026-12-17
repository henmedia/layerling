import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { OcctKernel } from "occt-wasm";
import { SCOOPS_FAILED_MESSAGE } from "@/lib/shellGridLimits";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * A box hollowed with finger scoops, none of them in a compartment (a point beside the inside, as a design keeps it
 * after the box was made smaller, or as a tool call names it): they were left out without a word. It is an error that
 * names them now, as with walls that all miss the inside, and no handle is left behind (Discussion #2232).
 * With nothing to build at all the dividers' builder hands the hollowed body back itself: the worker let that body go
 * and went on with it, the preview failed on a handle that was gone, and the end let it go a second time.
 */

const { occtDir, kernels } = await vi.hoisted(async () => {
  const path = await import("node:path");
  const url = await import("node:url");
  return { occtDir: path.dirname(url.fileURLToPath(import.meta.resolve("occt-wasm"))), kernels: [] as OcctKernel[] };
});

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDir).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = (async (options: object) => {
    const made = await init({ ...options, wasm: join(occtDir, "occt-wasm.wasm") });
    kernels.push(made);
    return made;
  }) as typeof original.OcctKernel.init;
  return original;
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;

let requestId = 0;
async function ask(request: Record<string, unknown>) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as unknown as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  return reply;
}

async function worker() {
  vi.stubGlobal("WebAssembly", WebAssembly);
  await import("@/workers/cadModifier.worker");
  // Load the kernel up front so the test can inspect its live handle count.
  await self.onmessage!({ data: { type: "warmKernel" } as unknown as CadModifierWorkerRequest });
  return kernels[kernels.length - 1];
}

/** What a preview gave, to tell two of them apart: every number of its mesh, its BREP text and its edges. */
function told(reply: CadModifierWorkerResponse) {
  if (reply.type !== "preview") throw new Error(reply.type === "error" ? reply.message : reply.type);
  return JSON.stringify([Array.from(reply.positions), Array.from(reply.indices), Array.from(reply.normals), reply.brep, reply.displayEdges]);
}

const box: CadModifierMeshPart = { primitive: { kind: "box", width: 40, depth: 30, height: 20 }, hole: false };
const hollow = { type: "preview", quality: "standard", chamferAngle: 45, kind: "shell", edgeIds: [], amount: 2, shellOpenings: ["top"] };

describe("a box hollowed with scoops that lie in no compartment", () => {
  it("says so, and the worker keeps no handle and lets none go twice", async () => {
    const cad = await worker();
    const ready = await ask({ type: "prepare", parts: [box], sharpAngle: 30 });
    expect(ready.type).toBe("ready");
    const atStart = cad.shapeCount;
    const plain = told(await ask(hollow));
    expect(cad.shapeCount).toBe(atStart);
    // The inside is 36 x 26: this point lies far beside it, so no compartment holds it and no scoop is built.
    const beside = { x: 0, z: 0, scoops: [{ x: 500, z: 500, side: "front" }] };
    for (let round = 0; round < 3; round += 1) {
      // Walls by hand, all cleared: nothing to build, the hollowed box as it was.
      expect(told(await ask({ ...hollow, shellDividers: { x: 0, z: 0, manual: true, walls: [] } }))).toBe(plain);
      expect(cad.shapeCount).toBe(atStart);
      const reply = await ask({ ...hollow, shellDividers: beside });
      expect(() => told(reply)).toThrow(SCOOPS_FAILED_MESSAGE);
      expect(cad.shapeCount).toBe(atStart);
    }
    // A scoop in the one compartment is built as before, and is another body.
    const inside = told(await ask({ ...hollow, shellDividers: { x: 0, z: 0, scoops: [{ x: 18, z: 13, side: "front" }] } }));
    expect(inside).not.toBe(plain);
    expect(cad.shapeCount).toBe(atStart);
    // With real dividers too, and one scoop that lies in a compartment is enough.
    const missed = await ask({ ...hollow, shellDividers: { x: 1, z: 0, scoops: [{ x: 500, z: 500, side: "front" }] } });
    expect(() => told(missed)).toThrow(SCOOPS_FAILED_MESSAGE);
    expect(cad.shapeCount).toBe(atStart);
    expect(told(await ask({ ...hollow, shellDividers: { x: 1, z: 0, scoops: [{ x: 500, z: 500, side: "front" }, { x: 9, z: 13, side: "front" }] } }))).not.toBe(plain);
    expect(cad.shapeCount).toBe(atStart);
    await ask({ type: "dispose" });
    expect(cad.shapeCount).toBe(0);
  });
});
