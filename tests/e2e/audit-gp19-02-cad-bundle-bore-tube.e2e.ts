import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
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

function meshVolume(positions: ArrayLike<number>, indices: ArrayLike<number>) {
  let volume = 0;
  for (let index = 0; index < indices.length; index += 3) {
    const [a, b, c] = [indices[index] * 3, indices[index + 1] * 3, indices[index + 2] * 3];
    volume += (positions[a] * (positions[b + 1] * positions[c + 2] - positions[b + 2] * positions[c + 1])
      - positions[a + 1] * (positions[b] * positions[c + 2] - positions[b + 2] * positions[c])
      + positions[a + 2] * (positions[b] * positions[c + 1] - positions[b + 1] * positions[c])) / 6;
  }
  return volume;
}

describe("Audit gp19-02: bore-as-hole tube inside a bundle in the CAD modifier / shell worker", () => {
  it("keeps the tube bore open when a bundle containing a bore-as-hole tube is grouped with a box", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const { groupedShape, restoreGroupedChildrenForEdges } = await import("@/lib/editorBooleans");
    const { cadModifierPrimitiveForBakedShape, cadModifierPrimitiveForAnalyticShape } = await import("@/lib/cadBakeMetadata");
    const { cadModifierProfileForShape } = await import("@/lib/cadProfileExtrusion");
    const { meshForShape } = await import("@/lib/editorMeshCore");

    const base = { color: "#fff", x: 0, z: 0, size: 24, rotation: 0, locked: false, hidden: false } as const;
    const plate = { ...base, id: "plate", name: "Plate", kind: "box", elevation: 0, width: 24, depth: 24, height: 10 } as WorkplaneShape;
    // Tube Ø12, wall 2 (bore Ø8), height 16: bore volume inside height 16 is pi * 4^2 * 16 = 804.25 mm³
    const boreTube = { ...base, id: "tube", name: "Tube", kind: "tube", elevation: 0, width: 12, depth: 12, size: 12, height: 16, bevel: 2, sides: 32, tubeBoreHole: true } as WorkplaneShape;
    const peg = { ...base, id: "peg", name: "Peg", kind: "box", x: 20, elevation: 0, width: 6, depth: 6, size: 6, height: 10 } as WorkplaneShape;
    const bundle = { ...groupedShape([peg, boreTube])!, name: "Bundle", groupOperation: "bundle" } as WorkplaneShape;
    const group = groupedShape([plate, bundle])!;

    const restored = restoreGroupedChildrenForEdges(group);
    // Tube solid in the bundle scope must stay a hollow tube (not a filled cylinder)
    const tubePart = restored.find((entry) => !entry.shape.hole && entry.shape.id.startsWith("tube"));
    expect(tubePart?.shape.kind).toBe("tube");

    const parts: CadModifierMeshPart[] = restored.map(({ shape, scope }) => {
      const primitive = cadModifierPrimitiveForBakedShape(shape) ?? cadModifierPrimitiveForAnalyticShape(shape);
      if (primitive) return { primitive, hole: Boolean(shape.hole), ...(scope.length ? { scope } : {}) };
      const profile = cadModifierProfileForShape(shape);
      if (profile) return { profile, profileMesh: meshForShape(shape), hole: Boolean(shape.hole), ...(scope.length ? { scope } : {}) };
      return { mesh: meshForShape(shape), hole: Boolean(shape.hole), ...(scope.length ? { scope } : {}) };
    });

    const ready = await ask({ type: "prepare", parts, sharpAngle: 25 });
    if (ready.type !== "ready") throw new Error("not ready");
    const preview = await ask({ type: "preview", kind: "exact", edgeIds: [], amount: 0, quality: "draft", chamferAngle: 45 });
    if (preview.type !== "preview") throw new Error("no preview");
    const volume = meshVolume(preview.positions, preview.indices);

    // Expected: plate (24*24*10 = 5760) + peg (6*6*10 = 360) + tube ring above plate (pi*(36-16)*6 = 376.99) - bore through plate (pi*16*10 = 502.65) = 5994.34 mm³
    // Buggy (bore filled solid): 5994.34 + pi*16*16 (804.25) = 6798.59 mm³
    const expected = 24 * 24 * 10 + 6 * 6 * 10 + Math.PI * (36 - 16) * 6 - Math.PI * 16 * 10;
    expect(Math.abs(volume - expected)).toBeLessThan(25);
  });

  it("opens a hole-only bundle even if its outer hole flag is false", async () => {
    const { groupedShape, restoreGroupedChildrenForEdges } = await import("@/lib/editorBooleans");
    const base = { color: "#fff", x: 0, z: 0, size: 20, rotation: 0, locked: false, hidden: false } as const;
    const plate = { ...base, id: "plate", name: "Plate", kind: "box", elevation: 0, width: 20, depth: 20, height: 10 } as WorkplaneShape;
    const h1 = { ...base, id: "h1", name: "H1", kind: "cylinder", x: -4, elevation: -2, width: 4, depth: 4, size: 4, height: 14, hole: true } as WorkplaneShape;
    const h2 = { ...base, id: "h2", name: "H2", kind: "cylinder", x: 4, elevation: -2, width: 4, depth: 4, size: 4, height: 14, hole: true } as WorkplaneShape;
    const holeBundle = { ...groupedShape([h1, h2])!, name: "Holes", groupOperation: "bundle", hole: false } as WorkplaneShape;
    const group = groupedShape([plate, holeBundle])!;
    const restored = restoreGroupedChildrenForEdges(group);
    expect(restored.filter((entry) => entry.shape.hole)).toHaveLength(2);
    expect(restored.filter((entry) => !entry.shape.hole)).toHaveLength(1);
  });
});
