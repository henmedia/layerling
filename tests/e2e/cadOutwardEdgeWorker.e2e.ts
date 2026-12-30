import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { OcctKernel } from "occt-wasm";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * A negative fillet or chamfer through the edge tool's worker (Discussion #2775): the bottom edges of a box standing on
 * the plate (y up, as the editor's bodies) run out into a foot, wider than the box and no higher. The run-out climbs the
 * wall as far as it reaches out, so a size taller than the wall is refused in plain words.
 */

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
  return reply;
}

describe("an outward fillet or chamfer in the edge tool's worker", () => {
  it("runs the bottom edges of a box out over the plate", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    // 30 wide, 10 high, 20 deep, standing on y = 0.
    const box = cad.makeBoxFromCorners({ x: 0, y: 0, z: 0 }, { x: 30, y: 10, z: 20 });
    const ready = await ask({ type: "prepare", parts: [{ brep: cad.toBREP(box) }], sharpAngle: 25 });
    if (ready.type !== "ready") throw new Error(`not ready: ${JSON.stringify(ready).slice(0, 200)}`);
    const bottom = ready.edges.filter((edge) => {
      const ys: number[] = [];
      for (let index = 1; index < edge.points.length; index += 3) ys.push(edge.points[index]);
      return ys.length > 0 && ys.every((y) => Math.abs(y) < 1e-4);
    }).map((edge) => edge.id);
    expect(bottom).toHaveLength(4);
    for (const kind of ["fillet", "chamfer"] as const) {
      const reply = await ask({ type: "preview", kind, edgeIds: bottom, amount: 6, quality: "draft", chamferAngle: 45, outward: true });
      if (reply.type !== "preview") throw new Error(`no preview: ${JSON.stringify(reply).slice(0, 300)}`);
      const result = cad.fromBREP(reply.brep);
      const bounds = cad.getBoundingBox(result);
      expect(bounds.xmin).toBeCloseTo(-6, 2);
      expect(bounds.xmax).toBeCloseTo(36, 2);
      expect(bounds.zmin).toBeCloseTo(-6, 2);
      expect(bounds.ymin).toBeCloseTo(0, 4);
      expect(bounds.ymax).toBeCloseTo(10, 4);
      expect(cad.getVolume(result)).toBeGreaterThan(30 * 10 * 20);
      // Taller than the wall, it is refused with the outward tool's own message.
      const tall = await ask({ type: "preview", kind, edgeIds: bottom, amount: 12, quality: "draft", chamferAngle: 45, outward: true });
      expect(tall.type).toBe("error");
      expect((tall as { message?: string }).message).toContain("outward fillet or chamfer cannot be built");
    }
    // An angled outward chamfer (60°) climbs steeper (size * tan 60°), so 6 mm (> 10 / tan 60° = 5.77 mm) is refused,
    // while 4 mm succeeds and "largest" finds the ~5.77 mm limit.
    const steepTooTall = await ask({ type: "preview", kind: "chamfer", edgeIds: bottom, amount: 6, quality: "draft", chamferAngle: 60, outward: true });
    expect(steepTooTall.type).toBe("error");
    expect((steepTooTall as { message?: string }).message).toContain("outward fillet or chamfer cannot be built");
    const steepOk = await ask({ type: "preview", kind: "chamfer", edgeIds: bottom, amount: 4, quality: "draft", chamferAngle: 60, outward: true });
    if (steepOk.type !== "preview") throw new Error(`no steep preview: ${JSON.stringify(steepOk).slice(0, 300)}`);
    const steepSolid = cad.fromBREP(steepOk.brep);
    const steepBounds = cad.getBoundingBox(steepSolid);
    expect(steepBounds.xmin).toBeCloseTo(-4, 2);
    expect(steepBounds.xmax).toBeCloseTo(34, 2);
    expect(steepBounds.ymax).toBeCloseTo(10, 4);
    const largest = await ask({ type: "largest", kind: "chamfer", edgeIds: bottom, amount: 10, chamferAngle: 60, outward: true });
    if (largest.type !== "largest") throw new Error(`no largest: ${JSON.stringify(largest).slice(0, 300)}`);
    expect(largest.amount).toBeGreaterThan(5.5);
    expect(largest.amount).toBeLessThan(5.8);
  }, 300_000);
});
