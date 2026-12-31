import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { cadModifierThreadForShape } from "@/lib/cadProfileExtrusion";
import { threadSizeById } from "@/lib/threadGeometry";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";

/*
 * Audit gp43-02: 16, 32, and 48 TPI inch threads (including 32-TPI UNEF single- and multi-start)
 * exceed the 4,000-triangle mesh fallback limit in the editor, so `positions`/`indices` are omitted.
 * When `threadPartSolid` with default `retrySew = false` fails to pair internal faces across the
 * rounding boundary, `cadModifier.worker` retries with `{ retrySew: true }` instead of failing with
 * "too dense for edge treatment", allowing Fillet, Chamfer, Hollow, and Boolean cut on exact solids.
 */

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
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(occtDir, "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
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

describe("audit gp43-02: 16/32/48 TPI inch & UNEF threads build exact solids in cadModifier.worker", () => {
  const threadAsset = libraryShapeAssets.find((a) => a.kind === "thread")!;

  function makeThreadPart(id: string, role: "rod" | "screw" | "nut", starts = 1) {
    const size = threadSizeById(id)!;
    const shape = {
      ...makeShapeFromAsset(threadAsset),
      threadRole: role,
      threadDiameter: size.diameter,
      threadPitch: size.pitch,
      threadStarts: starts,
      height: role === "nut" ? size.nutHeight : size.headHeight + 8,
    } as never;
    const part = cadModifierThreadForShape(shape);
    if (!part) throw new Error(`no thread part for ${id}`);
    return part;
  }

  it("prepares dense 32-TPI UNEF (1- and 2-start), 16-TPI, and 48-TPI threads without fallback mesh and supports fillet, chamfer, and hollow", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");

    for (const [id, role, starts] of [
      ['1/4"-32 UNEF', "rod", 1],
      ['1/4"-32 UNEF', "rod", 2],
      ['3/4"-16 UNF', "rod", 1],
      ["#4-48 UNF", "rod", 1],
    ] as const) {
      const part = makeThreadPart(id, role, starts);
      const prepared = await ask({ type: "prepare", parts: [{ thread: part }], sharpAngle: 25 });
      if (prepared.type !== "ready") {
        throw new Error(`${id} (starts=${starts}) failed prepare: ${JSON.stringify(prepared).slice(0, 200)}`);
      }
      expect(prepared.edges.length).toBeGreaterThan(0);

      if (id === '1/4"-32 UNEF' && starts === 1) {
        // Verify Fillet, Chamfer, and Hollow all succeed on the prepared exact UNEF rod.
        const ysOf = (pts: number[]) => pts.filter((_, idx) => idx % 3 === 1);
        const flatEndEdges = prepared.edges.filter((edge) => {
          const ys = ysOf(edge.points);
          return ys.length > 0 && Math.max(...ys) - Math.min(...ys) < 1e-3;
        });
        const topEdge = flatEndEdges.reduce((best, edge) =>
          Math.max(...ysOf(edge.points)) > Math.max(...ysOf(best.points)) ? edge : best,
        );
        const fil = await ask({ type: "preview", kind: "fillet", edgeIds: [topEdge.id], amount: 0.1, quality: "draft", chamferAngle: 45 });
        if (fil.type !== "preview") throw new Error(`fillet failed: ${JSON.stringify(fil).slice(0, 200)}`);
        const cham = await ask({ type: "preview", kind: "chamfer", edgeIds: [topEdge.id], amount: 0.1, quality: "draft", chamferAngle: 45 });
        if (cham.type !== "preview") throw new Error(`chamfer failed: ${JSON.stringify(cham).slice(0, 200)}`);
        const hol = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 0.6, shellOpenings: "top", shellEdges: "round", quality: "draft", chamferAngle: 45 });
        if (hol.type !== "preview") throw new Error(`hollow failed: ${JSON.stringify(hol).slice(0, 200)}`);

        // Verify Boolean cut (grouped hole box subtracting from the exact UNEF rod) prepares cleanly.
        const cutPrepared = await ask({
          type: "prepare",
          parts: [
            { thread: part },
            {
              hole: true,
              primitive: { kind: "box", width: 2, depth: 10, height: 3, transform: [1, 0, 0, 0, 0, 1, 0, 2, 0, 0, 1, 0] },
            },
          ],
          sharpAngle: 25,
        });
        if (cutPrepared.type !== "ready") {
          throw new Error(`boolean cut failed: ${JSON.stringify(cutPrepared).slice(0, 200)}`);
        }
        expect(cutPrepared.edges.length).toBeGreaterThan(0);
      }
    }
  });
});
