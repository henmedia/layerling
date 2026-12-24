import { describe, expect, it, vi } from "vitest";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { meshForShape } from "@/lib/editorMeshCore";
import { meshHollowRoute } from "@/lib/meshHollow";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => {
  const { dirname } = await import("node:path");
  const { fileURLToPath, pathToFileURL } = await import("node:url");
  const dir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
  return {
    ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
    CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(dir).href,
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

const meshBody = (positions: number[]) => splitShapeFromWorldPositions(makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!), positions, "mesh", "Mesh")!;
const stl = (kind: string) => {
  const mesh = meshForShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!), hole: false } as WorkplaneShape);
  return meshBody(mesh.faces.flatMap((face) => face.flatMap((v) => mesh.vertices[v])));
};
/** Straight sides along a wavy outline of 72 points: more faces than the kernel moves one by one, but one outline. */
const wavyPrism = () => {
  const positions: number[] = [];
  const at = (i: number) => {
    const a = (2 * Math.PI * i) / 72, r = 20 + 2 * Math.sin(5 * a);
    return [r * Math.cos(a), r * Math.sin(a)];
  };
  for (let i = 0; i < 72; i += 1) {
    const [x, z] = at(i), [u, w] = at(i + 1);
    positions.push(x, 0, z, x, 30, z, u, 30, w, x, 0, z, u, 30, w, u, 0, w, 0, 30, 0, u, 30, w, x, 30, z, 0, 0, 0, x, 0, z, u, 0, w);
  }
  return meshBody(positions);
};

describe("What the kernel hollows exactly is not taken by the mesh (#3024)", () => {
  it.each([["a box", () => stl("box")], ["a cylinder", () => stl("cylinder")], ["a cone", () => stl("cone")], ["a wavy prism", wavyPrism]] as const)("%s read from an STL", async (_, make) => {
    await import("@/workers/cadModifier.worker");
    const shape = make();
    expect(meshHollowRoute(shape)).toBe("kernel");
    const mesh = meshForShape(shape);
    const ready = await ask({ type: "prepare", parts: [{ positions: new Float32Array(mesh.vertices.flat()), indices: new Uint32Array(mesh.faces.flat()) }], sharpAngle: 25 });
    expect(ready.type).toBe("ready");
    const made = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 1.5, quality: "draft", chamferAngle: 45, shellOpenings: "bottom" });
    expect(made.type).toBe("preview");
    expect((made as { brep?: string }).brep?.length ?? 0).toBeGreaterThan(0);
  });
});
