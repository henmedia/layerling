import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { cadModifierPrimitiveForAnalyticShape, cadModifierPrimitiveForBakedShape } from "@/lib/cadBakeMetadata";
import { cadModifierProfileForShape, cadProfileExpectation, withinExactProfileLimit } from "@/lib/cadProfileExtrusion";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { groupOpensAsDrawn, restoreGroupedChildrenForEdges } from "@/lib/editorBooleans";
import { linearCarriageShape } from "@/lib/editorLinearRail";
import { meshForShape } from "@/lib/editorMeshCore";
import { hollowedAlreadyRefusal } from "@/lib/hollowRoom";
import { CANNOT_HOLLOW_MESSAGE, TOO_THICK_MESSAGE } from "@/lib/shellLimits";
import type { WorkplaneShape } from "@/types/layerling";

const occtDir = vi.hoisted(() => {
  // Resolved dynamically inside mocks below.
  return "";
});
void occtDir;

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => {
  const dir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
  return {
    ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
    CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(dir).href,
  };
});
vi.mock("occt-wasm", async (importOriginal) => {
  const dir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(dir, "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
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

function partsOf(shape: WorkplaneShape): CadModifierMeshPart[] {
  const sourceEntries = shape.groupedShapes?.length && groupOpensAsDrawn(shape)
    ? restoreGroupedChildrenForEdges(shape)
    : [{ shape, scope: [] }];
  const raw = withinExactProfileLimit(sourceEntries.map(({ shape: part, scope }) => {
    const prim = cadModifierPrimitiveForBakedShape(part) ?? cadModifierPrimitiveForAnalyticShape(part);
    if (prim) return { shape: part, scope, primitive: prim };
    const profile = cadModifierProfileForShape(part, { single: sourceEntries.length === 1 });
    if (profile) return { shape: part, scope, profile, profileMesh: meshForShape(part) };
    return { shape: part, scope, mesh: meshForShape(part) };
  }));
  return raw.map((item) => {
    const scope = item.scope.length ? { scope: item.scope } : {};
    if (item.primitive) return { primitive: item.primitive, hole: Boolean(item.shape.hole), ...scope };
    if (item.profile) {
      const m = item.profileMesh!;
      const positions = new Float32Array(m.vertices.length * 3);
      m.vertices.forEach((v, i) => positions.set(v, i * 3));
      const indices = new Uint32Array(m.faces.length * 3);
      m.faces.forEach((f, i) => indices.set(f, i * 3));
      return { profile: item.profile, expected: cadProfileExpectation(m.vertices, m.faces), positions, indices, hole: Boolean(item.shape.hole), ...scope };
    }
    const m = item.mesh!;
    const positions = new Float32Array(m.vertices.length * 3);
    m.vertices.forEach((v, i) => positions.set(v, i * 3));
    const indices = new Uint32Array(m.faces.length * 3);
    m.faces.forEach((f, i) => indices.set(f, i * 3));
    return { positions, indices, hole: Boolean(item.shape.hole), ...scope };
  });
}

describe("gp48-31: linear carriage hollow refusal matches real CAD kernel", () => {
  it("matches kernel refusal message on MGN12H and preserves working MGN9H and cut cases", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");

    // Refusal case: MGN12H default fails in kernel with CANNOT_HOLLOW_MESSAGE (wall 0.5) and TOO_THICK_MESSAGE (wall 10).
    const mgn12h = linearCarriageShape({ size: "mgn12", type: "h", clearance: 0 });
    const fast05 = hollowedAlreadyRefusal(mgn12h, 0.5, "top");
    const fast10 = hollowedAlreadyRefusal(mgn12h, 10, "top");
    expect(fast05).toBe(CANNOT_HOLLOW_MESSAGE);
    expect(fast10).toBe(TOO_THICK_MESSAGE);

    const prep12 = await ask({ type: "prepare", parts: partsOf(mgn12h), sharpAngle: 25 });
    expect(prep12.type).toBe("ready");
    if (prep12.type !== "ready") return;
    const kernel05 = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 0.5, quality: "standard", chamferAngle: 45, shellOpenings: "top", shellEdges: "round", sessionId: prep12.requestId });
    expect(kernel05.type).toBe("error");
    if (kernel05.type === "error") expect(kernel05.message).toBe(fast05);
    const kernel10 = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 10, quality: "standard", chamferAngle: 45, shellOpenings: "top", shellEdges: "round", sessionId: prep12.requestId });
    expect(kernel10.type).toBe("error");
    if (kernel10.type === "error") expect(kernel10.message).toBe(fast10);

    // Working case 1: MGN9H at wall 0.2 still passes through and hollows cleanly.
    const mgn9h = linearCarriageShape({ size: "mgn9", type: "h", clearance: 0 });
    expect(hollowedAlreadyRefusal(mgn9h, 0.2, "top")).toBeNull();
    const prep9 = await ask({ type: "prepare", parts: partsOf(mgn9h), sharpAngle: 25 });
    expect(prep9.type).toBe("ready");
    if (prep9.type !== "ready") return;
    const kernel9 = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 0.2, quality: "standard", chamferAngle: 45, shellOpenings: "top", shellEdges: "sharp", sessionId: prep9.requestId });
    expect(kernel9.type).toBe("preview");

    // Working case 2: cut=true carriage passes through and hollows cleanly.
    const cut = linearCarriageShape({ size: "mgn12", type: "h", clearance: 0, cut: true });
    expect(hollowedAlreadyRefusal(cut, 2, "top")).toBeNull();
    const prepCut = await ask({ type: "prepare", parts: partsOf(cut), sharpAngle: 25 });
    expect(prepCut.type).toBe("ready");
    if (prepCut.type !== "ready") return;
    const kernelCut = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 2, quality: "standard", chamferAngle: 45, shellOpenings: "top", shellEdges: "round", sessionId: prepCut.requestId });
    expect(kernelCut.type).toBe("preview");
  }, 60_000);
});
