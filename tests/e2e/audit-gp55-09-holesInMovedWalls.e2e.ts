import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { checkedFuse, checkedHoleCut, cutTookNothing } from "@/lib/cadFuzzyCut";
import { offsetSolid } from "@/lib/cadShell";

/*
 * After Issue #3296: a body grown with sharp corners keeps its free walls as "that other one, moved", and the kernel takes up to
 * half a minute for one volume over such a wall. Each hole of a group asked for four of them, against a time limit of one to
 * three minutes. They are measured by their meshes now, and what a hole took by what lies in its place before and after.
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

/** An upright block, 40 x 30 x 30 mm, whose back wall is a free curve. */
function blockWithFreeWall(cad: OcctKernel) {
  const wall = cad.makeBSplineEdge([-20, 0, 15, -8, 0, 24, 8, 0, 8, 20, 0, 15], [], [0, 1], [4, 4], 3);
  const line = (a: [number, number], b: [number, number]) => cad.makeLineEdge({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] });
  const outline = cad.makeWire([wall, line([20, 15], [20, -15]), line([20, -15], [-20, -15]), line([-20, -15], [-20, 15])]);
  return cad.extrude(cad.makeFace(outline), 0, 30, 0);
}

const at = (x: number, y: number, z: number) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
const boxHole = (x: number, y: number, z: number, side: number, height: number) => ({ primitive: { kind: "box", width: side, depth: side, height, transform: at(x, y, z) }, hole: true }) as unknown as CadModifierMeshPart;

/** What a body holds by its mesh, in mm³. */
function meshed(cad: OcctKernel, shape: ShapeHandle) {
  const { positions: p, indices } = cad.tessellate(cad.copy(shape), { linearDeflection: 0.01, angularDeflection: 0.1 });
  let sum = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    sum += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return Math.abs(sum) / 6;
}

describe("holes in a body with a moved free wall", () => {
  it("take what they should, and a box beside takes nothing", async () => {
    const cad = await worker();
    const grown = offsetSolid(cad, blockWithFreeWall(cad), 2, false, "sharp");
    const before = meshed(cad, grown);
    const valid = (kernel: OcctKernel, shape: ShapeHandle) => kernel.isValid(shape);
    // 8 x 8 mm, 9 mm deep into the underside at -2 mm.
    const pocket = cad.makeBoxFromCorners({ x: -14, y: -3, z: -4 }, { x: -6, y: 7, z: 4 });
    const cut = checkedHoleCut(cad, grown, pocket, valid);
    expect(before - meshed(cad, cut)).toBeCloseTo(576, 0);
    expect(cutTookNothing(cad, grown, cut, pocket, {})).toBe(false);
    // In the corner the bent wall leaves free of the box round the body.
    const beside = cad.makeBoxFromCorners({ x: 18, y: 5, z: 19 }, { x: 30, y: 15, z: 30 });
    expect(cad.getVolume(cad.common(cad.copy(grown), cad.copy(beside)))).toBeLessThan(1e-6);
    expect(cutTookNothing(cad, grown, checkedHoleCut(cad, grown, beside, valid), beside, {})).toBe(true);
  });

  it("leave the kernel's volume over that wall alone when a part is joined to it as well", async () => {
    const cad = await worker();
    const grown = offsetSolid(cad, blockWithFreeWall(cad), 2, false, "sharp");
    const before = meshed(cad, grown);
    const real = cad.getVolume.bind(cad);
    const spy = vi.spyOn(cad, "getVolume").mockImplementation((shape: ShapeHandle) => {
      if (cad.getSubShapes(shape, "face").some((face) => cad.surfaceType(face) === "offset")) throw new Error("asked for a volume over the moved wall");
      return real(shape);
    });
    try {
      // 10 x 10 mm, 20 mm of it above the top at 32 mm.
      const post = cad.makeBoxFromCorners({ x: -5, y: 15, z: -5 }, { x: 5, y: 52, z: 5 });
      const joined = checkedFuse(cad, grown, post, (kernel, shape) => kernel.isValid(shape));
      expect(meshed(cad, joined) - before).toBeCloseTo(2000, 0);
    } finally {
      spy.mockRestore();
    }
  });

  it("are cut in a group without asking the kernel for a volume over that wall", async () => {
    const cad = await worker();
    const grown = offsetSolid(cad, blockWithFreeWall(cad), 2, false, "sharp");
    const brep = cad.toBREP(grown);
    const before = meshed(cad, grown);
    const real = cad.getVolume.bind(cad);
    const overMovedWalls = { count: 0 };
    const spy = vi.spyOn(cad, "getVolume").mockImplementation((shape: ShapeHandle) => {
      if (cad.getSubShapes(shape, "face").some((face) => cad.surfaceType(face) === "offset")) {
        overMovedWalls.count += 1;
        return before;
      }
      return real(shape);
    });
    // A pocket through the free wall, one from below, and a hole that only stands against the top.
    const holes = [boxHole(0, 10, 20, 6, 8), boxHole(-10, -5, 0, 8, 10), boxHole(5, 32, 0, 6, 6)];
    try {
      const reply = await ask({ type: "prepare", parts: [{ brep, brepTransform: at(0, 0, 0), hole: false }, ...holes], sharpAngle: 25 });
      expect(reply).toMatchObject({ type: "ready" });
      expect(overMovedWalls.count).toBe(0);
    } finally {
      spy.mockRestore();
    }
  });
});
