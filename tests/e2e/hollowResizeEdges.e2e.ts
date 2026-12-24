import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { EdgeTreatmentFeature, WorkplaneShape } from "@/types/layerling";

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
async function ask(request: Omit<CadModifierWorkerRequest, "requestId"> & { type: string }) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  if (reply.type === "error") throw new Error(reply.message);
  return reply;
}

/**
 * A box hollowed on the exact kernel at two sizes: the same edges in the same order, so an edge found again must have the
 * number it had. Their places are what `matchingEdgeIds` goes by (issue #2768).
 */
describe("the edges of a box hollowed again at another size, on the exact kernel", () => {
  type Size = [width: number, height: number, depth: number];
  const feature = (amount: number, more: Partial<EdgeTreatmentFeature> = {}): EdgeTreatmentFeature => ({ kind: "shell", amount, edgeCount: 0, openings: "top", ...more });
  const cases: Array<[string, Size, Size[], EdgeTreatmentFeature, EdgeTreatmentFeature?]> = [
    ["a channel 6 mm high with a floor of 1 mm", [10, 6, 10], [[10, 4.5, 10], [10, 3.5, 10], [10, 12, 10]], feature(1, { openings: ["top", "left", "right"] })],
    ["a channel made half as deep", [80, 40, 60], [[80, 40, 30]], feature(2, { openings: ["top", "left", "right"] })],
    ["a floor reaching almost up to the open top", [20, 6, 20], [[20, 12, 20]], feature(2, { shellFloor: 4 })],
    ["a Gridfinity floor", [50, 20, 50], [[50, 40, 50]], feature(2, { shellGrid: { cells: 1, fit: false } })],
    ["a Gridfinity floor, made lower", [50, 40, 50], [[50, 20, 50]], feature(2, { shellGrid: { cells: 1, fit: false } })],
    ["a stacking foot", [40, 30, 40], [[40, 60, 40], [40, 20, 40]], feature(2, { shellStack: 3 })],
    ["a hollow stacking foot", [40, 20, 40], [[40, 40, 40], [40, 15, 40]], feature(2, { shellStack: 3, shellStackFoot: { hollow: true } })],
    ["a low box with a high stacking foot", [40, 18, 40], [[40, 30, 40]], feature(2, { shellStack: 10 })],
    ["a stackable box with dividers", [40, 20, 40], [[40, 40, 40]], feature(2, { shellStack: 3, shellDividers: { x: 1, z: 1 } })],
    ["walls hollowed again thicker", [20, 20, 20], [[20, 20, 20]], feature(1), feature(4)],
  ];

  it.each(cases)("%s", async (_name, from, sizes, old, fresh = old) => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const { cadModifierPrimitiveForAnalyticShape } = await import("@/lib/cadBakeMetadata");
    const { selectableCadModifierEdge } = await import("@/lib/cadModifierRuntime");
    const { hollowWallBands, matchingEdgeIds } = await import("@/lib/edgeMatching");
    const box = ([width, height, depth]: Size, treatments: EdgeTreatmentFeature[]) => ({
      id: "box", name: "Box", kind: "box", color: "#3b82f6", x: 0, z: 0, elevation: 0, rotation: 0, width, height, depth, size: width, edgeTreatments: treatments,
    }) as WorkplaneShape;
    const edgesOf = async (size: Size, shell: EdgeTreatmentFeature) => {
      const ready = await ask({ type: "prepare", parts: [{ primitive: cadModifierPrimitiveForAnalyticShape(box(size, []))!, hole: false }], sharpAngle: 25 });
      const hollowed = await ask({
        type: "preview", kind: "shell", edgeIds: [], amount: shell.amount, quality: "draft", chamferAngle: 45, sessionId: ready.requestId, shellOpenings: shell.openings,
        shellFloor: shell.shellFloor, shellGrid: shell.shellGrid, shellStack: shell.shellStack,
        shellStackFoot: shell.shellStackFoot, shellDividers: shell.shellDividers,
      } as Parameters<typeof ask>[0]);
      if (hollowed.type !== "preview") throw new Error("not hollowed");
      const again = await ask({ type: "prepare", parts: [{ brep: hollowed.brep, hole: false }], sharpAngle: 25 } as Parameters<typeof ask>[0]);
      if (again.type !== "ready") throw new Error("not ready");
      return again.edges;
    };
    const oldEdges = await edgesOf(from, old);
    const ids = oldEdges.filter((edge) => selectableCadModifierEdge(edge, 25)).map((edge) => edge.id);
    for (const size of sizes) {
      const freshEdges = await edgesOf(size, fresh);
      expect(freshEdges).toHaveLength(oldEdges.length);
      const found = matchingEdgeIds(oldEdges, ids, freshEdges, freshEdges.filter((edge) => selectableCadModifierEdge(edge, 25)).map((edge) => edge.id), false, hollowWallBands(box(from, [old]), box(size, [fresh])));
      expect(found, size.join(" x ")).toEqual(ids);
    }
  });
});
