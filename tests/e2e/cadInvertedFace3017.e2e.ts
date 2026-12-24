import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { OcctKernel } from "occt-wasm";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * A fillet or chamfer wider than half the flat face between its edges (#3017): on a capsule 6.2 mm wide, 5 mm round the
 * top came back from the kernel as a "valid" body with the top turned inside out, standing out over it as a lid. It is
 * refused now, so the edge tool offers the search for the largest size, and that search finds half the width.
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

describe("a fillet or chamfer wider than half the face between its edges", () => {
  it.each([[6.2, 17.6, 8], [10, 20, 20]])("is refused on a capsule %s x %s x %s mm", async (width, depth, height) => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    const radius = width / 2;
    const half = depth / 2 - radius;
    let body = cad.translate(cad.makeBox(width, 2 * half, height), -radius, -half, 0);
    for (const y of [-half, half]) body = cad.fuse(body, cad.translate(cad.makeCylinder(radius, height), 0, y, 0));
    const ready = await ask({ type: "prepare", parts: [{ brep: cad.toBREP(cad.unifySameDomain(body)) }], sharpAngle: 25 });
    if (ready.type !== "ready") throw new Error(`not ready: ${JSON.stringify(ready).slice(0, 200)}`);
    const edgeIds = ready.edges.filter((edge) => edge.points.every((value, index) => index % 3 !== 2 || Math.abs(value - height) < 1e-4)).map((edge) => edge.id);
    expect(edgeIds.length).toBe(4);
    for (const kind of ["fillet", "chamfer"] as const) {
      const preview = async (amount: number) => (await ask({ type: "preview", kind, edgeIds, amount, quality: "draft", chamferAngle: 45 })).type;
      for (const share of [0.5, 0.9, 0.99, 1]) expect(await preview(radius * share), `${kind} ${share} of half the width`).toBe("preview");
      for (const share of [1.05, 1.3, 1.6, 2]) expect(await preview(radius * share), `${kind} ${share} of half the width`).toBe("error");
      const found = await ask({ type: "largest", kind, edgeIds, amount: radius * 1.61, chamferAngle: 45 });
      if (found.type !== "largest") throw new Error(`no size: ${JSON.stringify(found).slice(0, 200)}`);
      expect(found.amount).toBeGreaterThanOrEqual(radius - 0.011);
      expect(found.amount).toBeLessThanOrEqual(radius);
    }
    // One picked edge takes the whole outline along, since it runs on smoothly.
    expect((await ask({ type: "preview", kind: "fillet", edgeIds: edgeIds.slice(0, 1), amount: radius * 1.6, quality: "draft", chamferAngle: 45 })).type).toBe("error");
  }, 110_000);
});
