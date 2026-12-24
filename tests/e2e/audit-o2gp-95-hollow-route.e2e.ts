import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { importedStepPartForShape } from "@/lib/cadBakeMetadata";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { meshForShape } from "@/lib/editorMeshCore";
import { KernelRefusals, meshHollowPositions, meshHollowRoute } from "@/lib/meshHollow";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { sectionShellPositions } from "@/lib/sectionShell";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * What the kernel hollowed before PR #3026 is still hollowed by it: a STEP import with many display triangles, whose exact
 * body the kernel gets, and a mesh that was refused once with other open sides.
 */

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => {
  const { dirname } = await import("node:path");
  const { fileURLToPath, pathToFileURL } = await import("node:url");
  return {
    ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
    CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(dirname(fileURLToPath(import.meta.resolve("occt-wasm")))).href,
  };
});
vi.mock("occt-wasm", async (importOriginal) => {
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const dir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(dir, "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});
vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    loadBrepWithOcct: () => (ready ??= (async () => {
      const kernel = await OcctKernel.init({ wasm });
      raw = kernel;
      brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
      return brep;
    })()),
  };
});

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;
let requestId = 0;
async function ask(request: object) {
  requestId += 1;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId } as CadModifierWorkerRequest });
  return replies.find((entry) => (entry as { requestId?: number }).requestId === requestId)!;
}
/** What the kernel makes of the body as the editor sends it: the length of its exact body, or why not. */
async function kernelHollows(part: object, amount: number, shellOpenings: unknown) {
  await import("@/workers/cadModifier.worker");
  const ready = await ask({ type: "prepare", parts: [part], sharpAngle: 25 });
  expect(ready.type).toBe("ready");
  const made = await ask({ type: "preview", kind: "shell", edgeIds: [], amount, quality: "draft", chamferAngle: 45, shellOpenings });
  return made.type === "preview" ? { brep: (made as { brep?: string }).brep?.length ?? 0 } : { refused: (made as { message?: string }).message ?? "" };
}

/** Straight sides along a wavy outline of 72 points whose front is cut flat. */
function wavyWithFlatFront(over: Partial<WorkplaneShape> = {}) {
  const ring = Array.from({ length: 72 }, (_, i) => {
    const a = (2 * Math.PI * i) / 72, r = 20 + 2 * Math.sin(5 * a);
    return [r * Math.cos(a), r * Math.sin(a)];
  }).filter(([, z]) => z < 14);
  const positions: number[] = [];
  ring.forEach(([x, z], i) => {
    const [u, w] = ring[(i + 1) % ring.length];
    positions.push(x, 0, z, x, 30, z, u, 30, w, x, 0, z, u, 30, w, u, 0, w, 0, 30, 0, u, 30, w, x, 30, z, 0, 0, 0, x, 0, z, u, 0, w);
  });
  const box = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!);
  return { ...splitShapeFromWorldPositions(box, positions, "mesh", "Mesh")!, ...over };
}
const asPart = (shape: WorkplaneShape) => {
  const mesh = meshForShape(shape);
  return { positions: new Float32Array(mesh.vertices.flat()), indices: new Uint32Array(mesh.faces.flat()) };
};

describe("hollowing keeps the kernel where it did it before (o2gp-95)", () => {
  it("asks the kernel again when other sides are open, or the body stands another way", async () => {
    const shape = wavyWithFlatFront();
    expect(meshHollowRoute(shape)).toBe("kernel");
    expect(await kernelHollows(asPart(shape), 1.5, ["front"])).toHaveProperty("refused");
    expect(await meshHollowPositions(shape, 1.5, ["front"], {}, runtime)).toHaveProperty("positions");
    const refusals = new KernelRefusals();
    refusals.add(shape, 1.5, ["front"]);
    expect(refusals.has(shape, 1.5, ["front"])).toBe(true);
    // The very same mesh with its top open comes out exact.
    expect(await kernelHollows(asPart(shape), 1.5, "top")).toHaveProperty("brep");
    expect(refusals.has(shape, 1.5, "top")).toBe(false);
    const tipped = wavyWithFlatFront({ rotationX: 90 });
    tipped.importedMesh = shape.importedMesh;
    expect(await kernelHollows(asPart(tipped), 1.5, "top")).toHaveProperty("refused");
    refusals.add(tipped, 1.5, "top");
    expect(refusals.has(shape, 1.5, "top")).toBe(false);
  });
});
