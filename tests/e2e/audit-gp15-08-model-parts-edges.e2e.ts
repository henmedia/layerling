import { describe, expect, it, vi } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { meshForShape } from "@/lib/editorMeshCore";
import { cadModifierEnclosureForShape, meshNumberedEdgeEntry } from "@/lib/cadProfileExtrusion";
import { selectableCadModifierEdge } from "@/lib/cadModifierRuntime";
import { matchingEdgeIds } from "@/lib/edgeMatching";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => {
  const { dirname } = await import("node:path");
  const { fileURLToPath, pathToFileURL } = await import("node:url");
  return {
    ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
    CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(dirname(fileURLToPath(import.meta.resolve("occt-wasm")))).href,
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

function meshPart(shape: WorkplaneShape): CadModifierMeshPart {
  const mesh = meshForShape(shape);
  return { positions: new Float32Array(mesh.vertices.flat()), indices: new Uint32Array(mesh.faces.flat()) } as CadModifierMeshPart;
}

type Edge = { id: number; points: number[]; selectable: boolean; angle: number };
const middle = (edge: Edge) => {
  const count = edge.points.length / 3;
  return [0, 1, 2].map((axis) => Array.from({ length: count }, (_, i) => edge.points[i * 3 + axis]).reduce((a, b) => a + b, 0) / count);
};
const length = (edge: Edge) => {
  let total = 0;
  for (let i = 3; i < edge.points.length; i += 3) total += Math.hypot(edge.points[i] - edge.points[i - 3], edge.points[i + 1] - edge.points[i - 2], edge.points[i + 2] - edge.points[i - 1]);
  return total;
};

describe("Audit gp15-08: fillets stored on pre-exact model parts rematch by place", () => {
  for (const kind of ["entryStairs", "gratingPlatform", "cagedLadder"] as ShapeKind[]) {
    it(`finds stored mesh edges of ${kind} again on its exact body`, async () => {
      vi.stubGlobal("WebAssembly", WebAssembly);
      await import("@/workers/cadModifier.worker");
      const base = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!);
      const shape: WorkplaneShape = kind === "gratingPlatform"
        ? { ...base, width: 60, depth: 60, platformBar: 3, platformGap: 15, platformRailing: false, hole: false }
        : kind === "cagedLadder"
          ? { ...base, height: 80, ladderRungSpacing: 20, ladderHoopSpacing: 30, ladderCageStart: 40, ladderCageEnd: 80, hole: false }
          : { ...base, hole: false };

      expect(meshNumberedEdgeEntry({ feature: {}, before: shape })).toBe(true);
      const enclosure = cadModifierEnclosureForShape(shape);
      expect(enclosure).not.toBeNull();
      const mesh = await ask({ type: "prepare", parts: [meshPart(shape)], sharpAngle: 25 });
      const exact = await ask({ type: "prepare", parts: [{ enclosure }], sharpAngle: 25 });
      expect(mesh.type).toBe("ready");
      expect(exact.type).toBe("ready");
      const meshEdges = (mesh as unknown as { edges: Edge[] }).edges;
      const exactEdges = (exact as unknown as { edges: Edge[] }).edges;
      const selectable = exactEdges.filter((edge) => selectableCadModifierEdge(edge as never, 25)).map((edge) => edge.id);
      const stored = meshEdges.filter((edge) => selectableCadModifierEdge(edge as never, 25)).sort((a, b) => length(b) - length(a)).slice(0, 4);
      expect(stored.length).toBeGreaterThan(0);
      for (const edge of stored) {
        const found = matchingEdgeIds(meshEdges as never, [edge.id], exactEdges as never, selectable);
        expect(found, `${kind} edge ${edge.id}`).toHaveLength(1);
        const twin = exactEdges.find((candidate) => candidate.id === found![0])!;
        middle(twin).forEach((value, axis) => expect(value).toBeCloseTo(middle(edge)[axis], 1));
        expect(Math.abs(length(twin) - length(edge))).toBeLessThan(Math.max(0.05, length(edge) * 0.01));
      }
    }, 300_000);
  }
});
