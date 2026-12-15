import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { OcctKernel } from "occt-wasm";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { shellStackFloor } from "@/lib/shellStackLimits";

/*
 * Antigravity round 38, H10: a box hollowed with a stacking foot and a shelf ledge. The ledge's height is measured from the
 * inside of the floor; with a stacking foot that floor is raised. The worker laid the ledge before the foot, a wall above
 * the bottom, so it sat lower than asked (or inside the raised floor). It now goes in after the foot, over its floor.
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

const box: CadModifierMeshPart = { primitive: { kind: "box", width: 100, depth: 60, height: 40 }, hole: false };
const hollow = { type: "preview", quality: "standard", chamferAngle: 45, kind: "shell", edgeIds: [], amount: 2, shellOpenings: ["top"] };

describe("a shelf ledge in a stackable box (Antigravity round 38, H10)", () => {
  it("lies its height above the raised floor, not above the bottom wall", async () => {
    const cad = await worker();
    expect((await ask({ type: "prepare", parts: [box], sharpAngle: 30 })).type).toBe("ready");
    const reply = await ask({ ...hollow, shellStack: 3, shellShelf: 1.5, shellShelfHeight: 10 });
    if (reply.type !== "preview") throw new Error(reply.type === "error" ? reply.message : reply.type);
    const body = cad.fromBREP(reply.brep!);
    expect(cad.isValid(body)).toBe(true);
    const b = cad.getBoundingBox(body);
    const floorTop = b.ymin + shellStackFloor(3, 2);
    const ledgeTop = floorTop + 10;
    // A small probe beside the inside of the left wall, 0.2 to 1.2 mm in from it, at the middle of the depth.
    const probe = (low: number, high: number) => {
      const cube = cad.makeBoxFromCorners({ x: b.xmin + 2.2, y: low, z: (b.zmin + b.zmax) / 2 - 2 }, { x: b.xmin + 3.2, y: high, z: (b.zmin + b.zmax) / 2 + 2 });
      return cad.getVolume(cad.common(body, cube));
    };
    // The ledge (2 mm thick) under its top...
    expect(probe(ledgeTop - 1.5, ledgeTop - 0.3)).toBeGreaterThan(1);
    // ... and nothing where the old order put it, 10 mm above the bottom wall (12 mm over the bottom).
    expect(probe(b.ymin + 2 + 10 - 1.8, b.ymin + 2 + 10 - 0.2)).toBeLessThan(1e-6);
    // Free above the ledge.
    expect(probe(ledgeTop + 0.2, ledgeTop + 3)).toBeLessThan(1e-6);
  });

  it("is unchanged without a stacking foot: 10 mm above the 2 mm floor", async () => {
    const cad = await worker();
    expect((await ask({ type: "prepare", parts: [box], sharpAngle: 30 })).type).toBe("ready");
    const reply = await ask({ ...hollow, shellShelf: 1.5, shellShelfHeight: 10 });
    if (reply.type !== "preview") throw new Error(reply.type === "error" ? reply.message : reply.type);
    const body = cad.fromBREP(reply.brep!);
    const b = cad.getBoundingBox(body);
    const probe = (low: number, high: number) => {
      const cube = cad.makeBoxFromCorners({ x: b.xmin + 2.2, y: low, z: (b.zmin + b.zmax) / 2 - 2 }, { x: b.xmin + 3.2, y: high, z: (b.zmin + b.zmax) / 2 + 2 });
      return cad.getVolume(cad.common(body, cube));
    };
    expect(probe(b.ymin + 12 - 1.5, b.ymin + 12 - 0.3)).toBeGreaterThan(1);
    expect(probe(b.ymin + 12.2, b.ymin + 15)).toBeLessThan(1e-6);
  });
});
