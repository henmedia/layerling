import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { archPartNaturalSize } from "@/lib/archPartShape";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { meshForShape } from "@/lib/editorMeshCore";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { selectableCadModifierEdge } from "@/lib/cadModifierRuntime";
import { matchingEdgeIds } from "@/lib/edgeMatching";
import type { CadModifierEdge, CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A building part whose joined body would lose something is joined in another way (#2899, PR #2989). Such a body has to
 * go through the edge tool as its mesh as well: a tapered part has no exact body, and an edge treatment from before the
 * exact ones is looked up on the mesh. Edges of no length left in it made the kernel refuse the whole part.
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
  const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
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
async function ask(request: object) {
  requestId += 1;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId } as CadModifierWorkerRequest });
  return replies.find((entry) => (entry as { requestId?: number }).requestId === requestId) as unknown as { type: string; message?: string; edges: CadModifierEdge[] };
}
const prepare = (part: object) => ask({ type: "prepare", parts: [part], sharpAngle: 25 });

function part(fields: Partial<WorkplaneShape>): WorkplaneShape {
  const plain = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "archPart")!);
  return { ...plain, ...fields, ...archPartNaturalSize(fields), hole: false };
}
function meshPart(shape: WorkplaneShape): CadModifierMeshPart {
  const mesh = meshForShape(shape);
  return { positions: new Float32Array(mesh.vertices.flat()), indices: new Uint32Array(mesh.faces.flat()) } as CadModifierMeshPart;
}
const length = ({ points }: CadModifierEdge) => {
  let total = 0;
  for (let i = 3; i < points.length; i += 3) total += Math.hypot(points[i] - points[i - 3], points[i + 1] - points[i - 2], points[i + 2] - points[i - 1]);
  return total;
};
const pickable = (edges: CadModifierEdge[]) => edges.filter((edge) => selectableCadModifierEdge(edge, 25)).sort((a, b) => length(b) - length(a));

beforeAll(async () => {
  const manifold = await manifoldModule();
  manifold.setup();
  rememberManifoldRuntime(manifold);
  await import("@/workers/cadModifier.worker");
});

describe("a building part joined another way, in the edge tool as its mesh", () => {
  it.each([
    ["the chimney", { archPartModel: "schornstein" }],
    ["the gable dormer at 45 degrees", { archPartModel: "satteldachgaube", archPartRoofAngle: 45 }],
  ])("gives edges for %s, and a fillet stored on one is laid again", async (_, fields) => {
    const shape = part({ ...fields, archPartPotUpright: true });
    const mesh = await prepare(meshPart(shape));
    expect(mesh.message).toBeUndefined();
    expect(mesh.type).toBe("ready");
    // Found again on the exact body by where it lies, as for a design from before the exact bodies, and laid there.
    const exact = await prepare({ enclosure: cadModifierEnclosureForShape(shape) });
    const stored = pickable(mesh.edges).slice(0, 4);
    expect(stored).toHaveLength(4);
    const found = stored.map((edge) => matchingEdgeIds(mesh.edges, [edge.id], exact.edges, pickable(exact.edges).map(({ id }) => id)));
    for (const ids of found) expect(ids).toHaveLength(1);
    const laid = await ask({ type: "preview", kind: "fillet", edgeIds: found[0], amount: 0.2, quality: "standard", chamferAngle: 45 });
    expect(laid.message).toBeUndefined();
    expect(laid.type).toBe("preview");
  }, 60_000);

  it("gives edges for a tapered gable dormer, which has no exact body", async () => {
    const shape = part({ archPartModel: "satteldachgaube", archPartRoofAngle: 45, taperTopWidth: 0.85, taperTopDepth: 0.85 });
    expect(cadModifierEnclosureForShape(shape)).toBeNull();
    expect((await prepare(meshPart(shape))).type).toBe("ready");
  }, 60_000);
});
