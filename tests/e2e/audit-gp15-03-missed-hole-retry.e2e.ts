import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { OcctKernel } from "occt-wasm";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * Audit gp15-03: In combinedScope (cadModifier.worker.ts), `missed` was short-circuited on the first hole
 * whose bounding box reached into the body and took nothing away (`missed === null && boxesReachInto(...)`).
 * When a large beside-body hole preceded a smaller hole through a near-flush seam (#2847), `missed` kept
 * the large hole's threshold, so the retry with `fuzzyOnCopy = true` was rejected whenever the smaller hole
 * cut less than the large hole's threshold, leaving the smaller hole filled in.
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

const scaledBoxes: CadModifierMeshPart[] = [
  { primitive: { kind: "box", width: 100.00001, depth: 450, height: 334.9999999556015, transform: [1, 0, 0, -67.499997370605485, 0, 1, 0, 0, 0, 0, 1, 145] }, hole: false },
  { primitive: { kind: "box", width: 49.999990000000025, depth: 350, height: 880, transform: [1, 0, 0, -42.49999500000001, 0, 1, 0, 0, 0, 0, 1, -159.99999761581421] }, hole: false },
];

const hugeBesideHole: CadModifierMeshPart = {
  primitive: {
    kind: "box",
    width: 1000,
    depth: 200,
    height: 500,
    transform: [1, 0, 0, -570, 0, 1, 0, 350, 0, 0, 1, -200],
  },
  hole: true,
};

const smallCapsuleHole: CadModifierMeshPart = {
  profile: {
    kind: "extrusion",
    loops: [{
      x: 0.25,
      z: -0.25,
      segments: [
        { kind: "arc", x: 0.25, z: 0.25, cx: 0.25, cz: 0, rx: 0.25, rz: 0.25, start: -Math.PI / 2, end: Math.PI / 2 },
        { kind: "line", x: -0.25, z: 0.25 },
        { kind: "arc", x: -0.25, z: -0.25, cx: -0.25, cz: 0, rx: 0.25, rz: 0.25, start: Math.PI / 2, end: (3 * Math.PI) / 2 },
        { kind: "line", x: 0.25, z: -0.25 },
      ],
    }],
    height: 370,
    transform: [6.123233995736766e-17, -1, 0, 302.5, 1, 6.123233995736766e-17, 0, 335, 0, 0, 1, 15.25],
  },
  hole: true,
};

async function preparedVolume(cad: OcctKernel, parts: CadModifierMeshPart[]) {
  const ready = await ask({ type: "prepare", parts, sharpAngle: 30 });
  if (ready.type !== "ready") throw new Error(ready.type === "error" ? ready.message : ready.type);
  const edge = ready.selectableEdgeIds.at(-1);
  const reply = await ask({ type: "preview", quality: "standard", chamferAngle: 45, kind: "fillet", edgeIds: [edge], amount: 0.05 });
  if (reply.type !== "preview" || !reply.brep) throw new Error(reply.type === "error" ? reply.message : reply.type);
  const body = cad.fromBREP(reply.brep);
  const volume = Math.abs(cad.getVolume(body));
  const valid = cad.isValid(body);
  cad.release(body);
  return { ready, volume, valid };
}

describe("combinedScope missed-hole retry with multiple holes (Audit gp15-03)", () => {
  it("cuts a small missed near-flush hole even when a large beside-body hole precedes it", async () => {
    const cad = await worker();
    const withoutHoles = await preparedVolume(cad, scaledBoxes);
    const onlySmall = await preparedVolume(cad, [...scaledBoxes, smallCapsuleHole]);
    const withHugeBefore = await preparedVolume(cad, [...scaledBoxes, hugeBesideHole, smallCapsuleHole]);

    expect(onlySmall.valid).toBe(true);
    expect(withHugeBefore.valid).toBe(true);
    // The small capsule removes ~11.16 mm³ (well below hugeBesideHole's ~28.88 mm³ threshold).
    expect(withoutHoles.volume - onlySmall.volume).toBeGreaterThan(10);
    expect(Math.abs(withHugeBefore.volume - onlySmall.volume)).toBeLessThan(0.1);
  }, 120_000);

  it("keeps identical edge IDs when a beside-body hole triggers a rejected retry", async () => {
    await worker();
    const box1: CadModifierMeshPart = { primitive: { kind: "box", width: 20, depth: 20, height: 20, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0] }, hole: false };
    const box2: CadModifierMeshPart = { primitive: { kind: "box", width: 20, depth: 20, height: 10, transform: [1, 0, 0, 20, 0, 1, 0, 0, 0, 0, 1, 0] }, hole: false };
    const beside: CadModifierMeshPart = { primitive: { kind: "box", width: 10, depth: 10, height: 5, transform: [1, 0, 0, 20, 0, 1, 0, 15, 0, 0, 1, 0] }, hole: true };
    const plain = await ask({ type: "prepare", parts: [box1, box2], sharpAngle: 30 });
    const withBeside = await ask({ type: "prepare", parts: [box1, box2, beside], sharpAngle: 30 });
    if (plain.type !== "ready" || withBeside.type !== "ready") throw new Error("prepare failed");
    expect(withBeside.selectableEdgeIds).toEqual(plain.selectableEdgeIds);
  }, 120_000);
});
