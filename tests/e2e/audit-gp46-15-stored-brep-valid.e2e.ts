import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { OcctKernel } from "occt-wasm";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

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
const selfObj: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = selfObj;

let requestId = 0;
async function ask(request: Omit<CadModifierWorkerRequest, "requestId"> & { type: string }) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await selfObj.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  if (reply.type === "error") throw new Error(reply.message);
  return reply;
}

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "../fixtures");

describe("Audit gp46-15: stored BREP reads back valid after ASCII serialization", () => {
  it("repairs ASCII round-trip validity loss on plain fillet (seed 13 step 6) and sideways shrink (seed 340 step 1)", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    const mark = cad.checkpoint();
    try {
      // Seed 340 step 1: sideways shrink 0.4 mm on an octagonal sketch with a concave fillet
      const brep340 = readFileSync(join(fixturesDir, "gp46-15-sideways-shrink-brep.brep"), "utf8");
      const ready340 = await ask({ type: "prepare", parts: [{ brep: brep340, hole: false }], sharpAngle: 25 });
      expect(ready340.type).toBe("ready");
      const prev340 = await ask({
        type: "preview", kind: "offset", edgeIds: [], amount: 0.4, quality: "draft", chamferAngle: 45,
        offsetShrink: true, offsetSideways: true, shellEdges: "round", sessionId: ready340.requestId,
      });
      if (prev340.type !== "preview") throw new Error("expected preview");
      const restored340 = cad.fromBREP(prev340.brep);
      expect(cad.isValid(restored340)).toBe(true);
      expect(cad.subShapeCount(restored340, "face")).toBe(13);
      expect(cad.subShapeCount(restored340, "edge")).toBe(31);
      expect(cad.getVolume(restored340)).toBeCloseTo(34382.386, 2);

      // Seed 13 step 6: plain fillet 1.3 mm (takes corner edge 25 along)
      const brep13 = readFileSync(join(fixturesDir, "gp46-15-plain-fillet-brep.brep"), "utf8");
      const ready13 = await ask({ type: "prepare", parts: [{ brep: brep13, hole: false }], sharpAngle: 25 });
      expect(ready13.type).toBe("ready");
      const prev13 = await ask({
        type: "preview", kind: "fillet", edgeIds: [29, 23], amount: 1.3, quality: "draft", chamferAngle: 45,
        sessionId: ready13.requestId,
      });
      if (prev13.type !== "preview") throw new Error("expected preview");
      const restored13 = cad.fromBREP(prev13.brep);
      expect(cad.isValid(restored13)).toBe(true);
      expect(cad.subShapeCount(restored13, "face")).toBe(22);
      expect(cad.subShapeCount(restored13, "edge")).toBe(51);
      expect(cad.getVolume(restored13)).toBeCloseTo(43825.465, 2);
    } finally {
      cad.releaseSince(mark);
    }
  }, 60_000);
});
