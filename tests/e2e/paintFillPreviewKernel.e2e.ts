import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { meshForShape } from "@/lib/editorMeshCore";
import { shapeFromCadMesh } from "@/lib/editorSketchCad";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { DEFAULT_PAINT_TOOL } from "@/lib/paint";
import { paintedBodyMesh, paintFillArea, paintStrokeAt } from "@/lib/paintMesh";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The area the paint tool's fill lights up before the click (Discussion #3232) on an exact body of the CAD kernel: a box
 * with its edges rounded, whose flat sides, fillets and corners run into each other without a sharp edge.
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
beforeAll(async () => {
  const kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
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

describe("the area a fill would cover on an exact body", () => {
  it("is what the click paints, from a side alone to the whole rounded body", async () => {
    const box = {
      ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!, { x: 0, z: 0 }),
      id: "rounded", name: "Rounded", color: "#3366cc", elevation: 0, width: 20, depth: 20, height: 20, size: 20,
    } as WorkplaneShape;
    await import("@/workers/cadModifier.worker");
    const mesh = meshForShape(box);
    const ready = await ask({ type: "prepare", parts: [{ positions: new Float32Array(mesh.vertices.flat()), indices: new Uint32Array(mesh.faces.flat()) }], sharpAngle: 25 });
    if (ready.type !== "ready") throw new Error(JSON.stringify(ready));
    const made = await ask({ type: "preview", kind: "fillet", edgeIds: ready.edges.filter((edge) => edge.selectable).map((edge) => edge.id), amount: 4, quality: "draft", chamferAngle: 45 });
    if (made.type !== "preview") throw new Error(JSON.stringify(made));
    const rounded = shapeFromCadMesh(box, made.positions, made.normals, made.indices, made.brep, made.deflection)!;
    expect(rounded.cadBrep).toBeTruthy();

    const covered = (angle: number) => {
      const [point, normal] = [new THREE.Vector3(1, 20, 2), new THREE.Vector3(0, 1, 0)];
      const area = paintFillArea(rounded, point, normal, angle)!;
      const stroke = paintStrokeAt(rounded, point, normal, { ...DEFAULT_PAINT_TOOL, angle, color: "#ff0000" })!;
      const painted = paintedBodyMesh({ ...rounded, paint: [stroke] })!;
      const clicked = painted.colors.filter((color) => color === "#ff0000").length;
      expect(area.faces.length / 3, `${angle}°`).toBe(clicked);
      const corner = new THREE.Vector3();
      let lowest = Infinity;
      for (const at of area.faces) lowest = Math.min(lowest, corner.fromArray(area.positions, at * 3).y);
      return { faces: clicked, of: painted.faces.length, lowest, open: area.border.length > 0 };
    };
    // At one degree the flat top alone; from the bend between two facets of a fillet on, over the edges and all round.
    const side = covered(1);
    expect(side.lowest).toBeCloseTo(20, 3);
    expect(side.open).toBe(true);
    const all = covered(40);
    expect([all.faces, all.open]).toEqual([all.of, false]);
    expect(all.lowest).toBeCloseTo(0, 3);
  });
});
