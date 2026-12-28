import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { OcctKernel } from "occt-wasm";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { UNEVEN_FILLET_FLAT_FACE_MESSAGE } from "@/lib/cadUnevenFilletMessages";

/* An uneven fillet (Issue #198) through the worker, with the checks and searches a preview makes. */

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
async function ask(request: { type: string } & Record<string, unknown>) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as unknown as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  return reply;
}

describe("an uneven fillet through the worker", () => {
  it("previews, finds its largest size in proportion and says why it refuses", async () => {
    await import("@/workers/cadModifier.worker");
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    const ready = await ask({ type: "prepare", parts: [{ brep: cad.toBREP(cad.makeBox(40, 20, 30)) }], sharpAngle: 25 });
    if (ready.type !== "ready") throw new Error("not ready");
    const top = ready.edges.filter((edge) => edge.points.every((value, index) => index % 3 !== 1 || Math.abs(value - 20) < 1e-4)).map((edge) => edge.id);
    expect(top).toHaveLength(4);
    const fillet = { kind: "fillet", quality: "draft", chamferAngle: 45 };

    const preview = await ask({ type: "preview", ...fillet, edgeIds: top, amount: 2, sideAmount: 6 });
    if (preview.type !== "preview") throw new Error(JSON.stringify(preview).slice(0, 300));
    const body = cad.fromBREP(preview.brep!);
    expect(cad.isValid(body)).toBe(true);
    expect(cad.getSubShapes(body, "face").filter((face) => cad.surfaceType(face) === "plane")).toHaveLength(6);

    // 24 mm down a wall of 20 is refused; the search keeps the two sizes at 1 to 3.
    expect((await ask({ type: "preview", ...fillet, edgeIds: top, amount: 8, sideAmount: 24 })).type).toBe("error");
    const largest = await ask({ type: "largest", kind: "fillet", edgeIds: top, amount: 8, sideAmount: 24, chamferAngle: 45 });
    if (largest.type !== "largest" || largest.amount === null) throw new Error(JSON.stringify(largest).slice(0, 300));
    expect(largest.sideAmount).toBeCloseTo(largest.amount * 3, 6);
    expect(largest.amount).toBeGreaterThan(6);
    expect((await ask({ type: "preview", ...fillet, edgeIds: top, amount: largest.amount, sideAmount: largest.sideAmount })).type).toBe("preview");
  }, 60_000);

  it("names the missing flat face", async () => {
    await import("@/workers/cadModifier.worker");
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    const cross = cad.fuse(cad.makeCylinder(5, 40), cad.transform(cad.makeCylinder(5, 40), [0, 0, 1, -20, 0, 1, 0, 0, -1, 0, 0, 20]));
    const ready = await ask({ type: "prepare", parts: [{ brep: cad.toBREP(cad.getSubShapes(cross, "solid")[0]) }], sharpAngle: 25 });
    if (ready.type !== "ready") throw new Error("not ready");
    // The seam of the two cylinders: the edges that do not lie in one plane of an end face.
    const reply = await ask({ type: "preview", kind: "fillet", quality: "draft", chamferAngle: 45, edgeIds: ready.edges.map((edge) => edge.id), amount: 1, sideAmount: 2 });
    expect(reply.type).toBe("error");
    expect((reply as { error?: string; message?: string }).error ?? (reply as { message?: string }).message).toContain(UNEVEN_FILLET_FLAT_FACE_MESSAGE);
  }, 60_000);
});
