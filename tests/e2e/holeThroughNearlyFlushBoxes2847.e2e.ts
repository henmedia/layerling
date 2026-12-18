import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { OcctKernel } from "occt-wasm";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * Issue #2847: a gate grouped from boxes with a capsule hole through two of them. The boxes' sides lay 0.0000003 mm apart
 * (what is left of many moves and groupings), the hole's end met one box's face exactly. The fuzzy cut gave the joined
 * body back untouched and widened its tolerances, so the plain cut after it missed the hole as well, and the cut passed
 * its check because it took nothing away: a fillet on any edge then filled the hole in, without a word.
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
  await self.onmessage!({ data: { type: "warmKernel" } as unknown as CadModifierWorkerRequest });
  return kernels[kernels.length - 1];
}

/** The parts as the editor sends them: two boxes and the capsule hole, as in the reporter's design. */
const parts: CadModifierMeshPart[] = [
  { primitive: { kind: "box", width: 10.000001, depth: 45, height: 33.49999999556015, transform: [1, 0, 0, -6.7499997370605485, 0, 1, 0, 0, 0, 0, 1, 14.5] }, hole: false },
  { primitive: { kind: "box", width: 4.9999990000000025, depth: 35, height: 88, transform: [1, 0, 0, -4.249999500000001, 0, 1, 0, 0, 0, 0, 1, -15.999999761581421] }, hole: false },
  {
    profile: {
      kind: "extrusion",
      loops: [{
        x: 12.5,
        z: -12.5,
        segments: [
          { kind: "arc", x: 12.5, z: 12.5, cx: 12.5, cz: 0, rx: 12.5, rz: 12.5, start: -Math.PI / 2, end: Math.PI / 2 },
          { kind: "line", x: -12.5, z: 12.5 },
          { kind: "arc", x: -12.500000000000002, z: -12.5, cx: -12.5, cz: 0, rx: 12.5, rz: 12.5, start: Math.PI / 2, end: (3 * Math.PI) / 2 },
          { kind: "line", x: 12.5, z: -12.5 },
        ],
      }],
      height: 37,
      transform: [6.123233995736766e-17, -1, 0, 30.25, 1, 6.123233995736766e-17, 0, 31.78, 0, 0, 1, 14],
      expected: { bounds: [-6.75, 6.780000000000001, 1.5, 30.25, 56.78, 26.5], volume: 41277.8074507482 },
    },
    hole: true,
  },
] as CadModifierMeshPart[];

describe("a hole through two nearly flush boxes (Issue #2847)", () => {
  it("is cut before the fillet, not filled in by it", async () => {
    const cad = await worker();
    const ready = await ask({ type: "prepare", parts, sharpAngle: 30 });
    if (ready.type !== "ready") throw new Error(ready.type === "error" ? ready.message : ready.type);
    const edge = ready.selectableEdgeIds.at(-1);
    const reply = await ask({ type: "preview", quality: "standard", chamferAngle: 45, kind: "fillet", edgeIds: [edge], amount: 0.5 });
    if (reply.type !== "preview") throw new Error(reply.type === "error" ? reply.message : reply.type);
    const body = cad.fromBREP(reply.brep!);
    expect(cad.isValid(body)).toBe(true);
    // The two boxes joined hold 28883.7 mm³; the hole takes 3004.7 of it. A fillet of 0.5 mm changes a fraction of one.
    expect(Math.abs(cad.getVolume(body))).toBeLessThan(25890);
    expect(Math.abs(cad.getVolume(body))).toBeGreaterThan(25860);
  }, 120_000);
});
