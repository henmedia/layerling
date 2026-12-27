import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { cadModifierPrimitiveForAnalyticShape, cadModifierPrimitiveForBakedShape } from "@/lib/cadBakeMetadata";
import { cadModifierEnclosureForShape, cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { buildGroupedShapeFromSelection, restoreGroupedChildrenForEdges } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";

/*
 * A group stretched evenly and then cut goes to the edge tool with its parts at their own size, and the kernel grows
 * them: the body that is filleted is the one on the screen, and its round edges are circles, not strips.
 */
const { occtDir } = vi.hoisted(() => ({ occtDir: import.meta.resolve("occt-wasm").replace(/[^/]*$/, "") }));
vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: occtDir.replace(/\/$/, ""),
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: fileURLToPath(`${occtDir}occt-wasm.wasm`) })) as typeof original.OcctKernel.init;
  return original;
});
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;
let requestId = 0;
async function ask(request: { type: string; [key: string]: unknown }) {
  const id = (requestId += 1);
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as unknown as CadModifierWorkerRequest });
  const reply = replies.find((entry) => entry.requestId === id);
  if (!reply || reply.type === "error") throw new Error(reply?.type === "error" ? reply.message : "no reply");
  return reply;
}

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  vi.stubGlobal("WebAssembly", WebAssembly);
  await import("@/workers/cadModifier.worker");
});

const volumeOf = (at: (corner: number) => ArrayLike<number>, corners: number) => {
  let volume = 0;
  for (let index = 0; index < corners; index += 3) {
    const [a, b, c] = [at(index), at(index + 1), at(index + 2)];
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return volume;
};
const drawnVolume = (shape: WorkplaneShape) => {
  const { vertices, faces } = meshForShape(shape);
  return volumeOf((corner) => vertices[faces[Math.floor(corner / 3)][corner % 3]], faces.length * 3);
};
const box = (more: Partial<WorkplaneShape>) => canonicalizeShape({
  id: "box", name: "Box", kind: "box", color: "#d97706", x: 0, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 10, ...more,
} as WorkplaneShape);
const group = async (parts: WorkplaneShape[]) => (await buildGroupedShapeFromSelection(parts, 1_000_000)).group!;

describe("the edge tool on a group that was stretched evenly and then cut", () => {
  for (const id of ["tube", "counterbore", "screwBoss", "windowFrame"]) {
    it(`works on the body on the screen: ${id}`, async () => {
      const part = canonicalizeShape({ ...makeShapeFromAsset(libraryShapeAssets.find((each) => each.id === id)!, { x: 0, z: 0, elevation: 0 }), id: "part", hole: false } as WorkplaneShape);
      const made = await group([part, box({ id: "side", x: shapeWidth(part) / 2 + 20 })]);
      const large = canonicalizeShape({ ...made, x: 40, z: -25, elevation: 7, rotation: 30, width: shapeWidth(made) * 1.5, depth: shapeDepth(made) * 1.5, height: made.height * 1.5, size: shapeWidth(made) * 1.5 });
      // Through the block beside the part, which the group's turn put here.
      const reach = (part.width ?? part.size) / 2 + 20 - made.x;
      const drill = box({ id: "drill", hole: true, kind: "cylinder", x: large.x + reach * 1.5 * Math.cos(Math.PI / 6), z: large.z - reach * 1.5 * Math.sin(Math.PI / 6), width: 6, depth: 6, size: 6, height: 400 });
      const cut = await group([large, drill]);
      expect(drawnVolume(large) - drawnVolume(cut)).toBeCloseTo(Math.PI * 9 * 15, -1);
      const parts = restoreGroupedChildrenForEdges(cut).map(({ shape, scope, grown }) => {
        const primitive = cadModifierPrimitiveForBakedShape(shape) ?? cadModifierPrimitiveForAnalyticShape(shape);
        const profile = primitive ? null : cadModifierProfileForShape(shape);
        const enclosure = primitive || profile ? null : cadModifierEnclosureForShape(shape);
        if (!primitive && !profile && !enclosure) throw new Error(`no exact part for ${shape.kind}`);
        return { ...(primitive ? { primitive } : profile ? { profile } : { enclosure }), hole: Boolean(shape.hole), ...(scope.length ? { scope } : {}), ...(grown ? { grown } : {}) } as CadModifierMeshPart;
      });
      expect(parts.filter((each) => each.grown)).toHaveLength(2);
      const ready = await ask({ type: "prepare", parts, sharpAngle: 25 });
      if (ready.type !== "ready") throw new Error("not ready");
      // The rim of the drill on top of the block: one circle, not a ring of strips.
      const top = large.elevation! + 15;
      const rim = ready.edges.filter((edge) => edge.selectable && edge.points.every((value, at) => at % 3 === 1 ? Math.abs(value - top) < 1e-3
        : at % 3 !== 0 || Math.abs(Math.hypot(value - drill.x, edge.points[at + 2] - drill.z) - 3) < 1e-2));
      expect(rim).toHaveLength(1);
      const preview = await ask({ type: "preview", kind: "chamfer", edgeIds: [rim[0].id], amount: 1, quality: "fine", chamferAngle: 45 });
      if (preview.type !== "preview") throw new Error("no preview");
      const treated = volumeOf((corner) => preview.positions.slice(preview.indices[corner] * 3, preview.indices[corner] * 3 + 3), preview.indices.length);
      // The chamfer takes a ring of about 10 mm³; the part beside it stays as it was drawn.
      expect(treated / drawnVolume(cut)).toBeCloseTo(1, 2);
    }, 60000);
  }
});
