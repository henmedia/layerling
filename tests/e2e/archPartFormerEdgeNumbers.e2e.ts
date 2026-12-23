import { beforeAll, describe, expect, it, vi } from "vitest";
import { archPartNaturalSize } from "@/lib/archPartShape";
import { numberedOnFormerArchPart } from "@/lib/archPartEdgeNumbers";
import { selectableCadModifierEdge } from "@/lib/cadModifierRuntime";
import type { CadModifierEdge, CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { groupOpensAsDrawn, restoreGroupedChildrenForEdges } from "@/lib/editorBooleans";
import { archPartFormerMesh, boundsForShapes, meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeHasShapeDeform } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A chimney, an arched door and most dormers are joined another way since version 1.211.0 (#2899), so their mesh has
 * other edges, and the number a fillet of version 1.207.0 or older was stored with can name another edge of it. Editing
 * such a fillet preselected that wrong edge. Next to none of the numbers holds, so the edges are chosen anew.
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
async function edgesOf(mesh: MeshData): Promise<CadModifierEdge[]> {
  requestId += 1;
  replies.length = 0;
  const part = { positions: new Float32Array(mesh.vertices.flat()), indices: new Uint32Array(mesh.faces.flat()) } as CadModifierMeshPart;
  await self.onmessage!({ data: { type: "prepare", parts: [part], sharpAngle: 25, requestId } as CadModifierWorkerRequest });
  return (replies.find((entry) => entry.type === "ready") as unknown as { edges: CadModifierEdge[] }).edges;
}

/** A part as version 1.207.0 stored it. */
const part = (archPartModel: string, archPartRoofAngle?: number, more: Partial<WorkplaneShape> = {}) => {
  const fields = { archPartModel, ...(archPartRoofAngle ? { archPartRoofAngle } : {}) };
  return { ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "archPart")!), ...archPartNaturalSize(fields), ...fields, hole: false, ...more } as WorkplaneShape;
};
/** How far the ends and middle of an edge lie from the other edge's points and middle, at most. */
const apart = (a: CadModifierEdge, b: CadModifierEdge) => {
  const middle = (edge: CadModifierEdge) => [0, 1, 2].map((axis) => (edge.points[axis] + edge.points[edge.points.length - 3 + axis]) / 2);
  const [p, q] = [middle(a), middle(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

describe("an edge number of a building part's former mesh", () => {
  beforeAll(async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    const { default: Module } = await import("manifold-3d");
    const manifold = await Module();
    manifold.setup();
    rememberManifoldRuntime(manifold);
    await import("@/workers/cadModifier.worker");
  });

  /** Next to no number names the edge it did: following them would pick wrong edges. */
  const expectOtherEdges = (former: CadModifierEdge[], today: CadModifierEdge[]) => {
    const pickable = former.filter((edge) => selectableCadModifierEdge(edge, 25));
    const kept = pickable.filter((edge) => { const now = today.find((other) => other.id === edge.id); return now && apart(edge, now) <= 0.05; });
    expect(pickable.length).toBeGreaterThan(0);
    expect(kept.length / pickable.length).toBeLessThan(0.1);
  };
  const entry = (before: WorkplaneShape, more: { exactNumbered?: true; createdAt?: number } = {}) => ({ feature: more.exactNumbered ? { exactNumbered: true as const } : {}, before, createdAt: more.createdAt });
  const [PLAIN_DAY, OVERLAPPED_DAY, TODAY] = [Date.UTC(2026, 11, 21), Date.UTC(2026, 11, 23), Date.UTC(2026, 11, 24)];

  it.each([["schornstein", undefined], ["rundbogentuer", undefined], ["satteldachgaube", 45], ["spitzgaube", 38]] as const)("is not followed on a %s (roof pitch %s), where it names another edge now", async (model, angle) => {
    const shape = part(model, angle);
    expect(numberedOnFormerArchPart(entry(shape))).toBe(true);
    expectOtherEdges(await edgesOf(archPartFormerMesh(shape, "plain")!), await edgesOf(meshForShape(shape)));
  }, 120_000);

  // Version 1.211.0 joined the parts in a way of its own; a tapered one went to the edge tool as that mesh.
  it.each([["rundbogentuer", undefined], ["satteldachgaube", 45], ["spitzgaube", 38]] as const)("of version 1.211.0 is not followed on a tapered %s (roof pitch %s), where it names another edge now", async (model, angle) => {
    const shape = part(model, angle, { taperTopScale: 0.8 });
    expect(numberedOnFormerArchPart(entry(shape, { createdAt: OVERLAPPED_DAY }))).toBe(true);
    expectOtherEdges(await edgesOf(archPartFormerMesh(shape, "overlapped")!), await edgesOf(meshForShape(shape)));
  }, 120_000);

  // Such a group goes to the edge tool as one mesh, not as its parts, so the part inside has to be looked for there.
  it.each(["stretched", "tapered", "bundled"] as const)("is not followed in a %s group, where it names another edge now", async (how) => {
    const dormer = part("spitzgaube", 38, { id: "dormer" });
    const box = { ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!), id: "box", x: 40, rotation: how === "stretched" ? 20 : 0, hole: false } as WorkplaneShape;
    const { minX, maxX, minY, maxY, minZ, maxZ } = boundsForShapes([dormer, box]);
    const group = (groupedShapes: WorkplaneShape[], more: Partial<WorkplaneShape>) => ({ ...box, id: "group", kind: "mesh", x: 0, groupedShapes, size: maxX - minX, width: maxX - minX, depth: maxZ - minZ, height: maxY - minY, ...more }) as WorkplaneShape;
    const before = how === "stretched" ? group([dormer, box], { width: (maxX - minX) * 1.4 })
      : how === "tapered" ? group([dormer, box], { taperTopScale: 0.8 })
        : group([group([dormer, box], { id: "bundle", groupOperation: "bundle" })], {});
    // A group is marked as numbered on the exact body for the part in it, also where it went as one mesh.
    expect(numberedOnFormerArchPart(entry(before, { createdAt: PLAIN_DAY, exactNumbered: true }))).toBe(true);
    const sent = shapeHasShapeDeform(before) || !groupOpensAsDrawn(before) ? before : restoreGroupedChildrenForEdges(before).map(({ shape }) => shape).find((shape) => shape.groupedShapes)!;
    expect(sent.id.startsWith(how === "bundled" ? "bundle" : "group")).toBe(true);
    expectOtherEdges(await edgesOf(archPartFormerMesh(sent, "plain")!), await edgesOf(meshForShape(sent)));
  }, 120_000);

  it("is looked for only where the part's mesh changed and the number is that old", () => {
    const chimney = part("schornstein");
    expect(numberedOnFormerArchPart(entry(chimney, { exactNumbered: true, createdAt: PLAIN_DAY }))).toBe(false);
    // A part joined as it always was, and any other shape.
    const same = ["ziegelwand", "sprossenfenster", ...toolbarShapeAssets.filter((asset) => asset.kind === "archPart").map((asset) => makeShapeFromAsset(asset).archPartModel!)]
      .map((model) => part(model)).find((shape) => meshForShape(shape).faces.length && !archPartFormerMesh(shape, "plain"))!;
    expect(numberedOnFormerArchPart(entry(same))).toBe(false);
    expect(numberedOnFormerArchPart(entry(makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!)))).toBe(false);
    // In a group, unless hidden or in a hull, which keeps the mesh it was made with.
    const group = (more: Partial<WorkplaneShape> = {}, child: Partial<WorkplaneShape> = {}) => ({ ...chimney, kind: "group", groupedShapes: [{ ...chimney, ...child }], ...more }) as WorkplaneShape;
    expect(numberedOnFormerArchPart(entry(group()))).toBe(true);
    expect(numberedOnFormerArchPart(entry(group({}, { hidden: true })))).toBe(false);
    expect(numberedOnFormerArchPart(entry(group({ groupOperation: "hull", kind: "mesh", importedMesh: { positions: [], sourceFormat: "stl", baseWidth: 1, baseDepth: 1, baseHeight: 1, triangleCount: 0 } })))).toBe(false);
    expect(numberedOnFormerArchPart(entry(group(), { exactNumbered: true, createdAt: TODAY }))).toBe(false);
    // One set on the part's exact body in a group that opens into its parts keeps its number, whenever it was set.
    expect(numberedOnFormerArchPart(entry(group(), { exactNumbered: true, createdAt: PLAIN_DAY }))).toBe(false);
    // A tapered one has no exact body and no mark: the time it was set tells (versions 1.211.0 and 1.212.0 joined the parts anew).
    const tapered = part("schornstein", undefined, { taperTopScale: 0.8 });
    expect(numberedOnFormerArchPart(entry(tapered, { createdAt: PLAIN_DAY }))).toBe(true);
    expect(numberedOnFormerArchPart(entry(tapered, { createdAt: OVERLAPPED_DAY }))).toBe(true);
    expect(numberedOnFormerArchPart(entry(tapered, { createdAt: TODAY }))).toBe(false);
    expect(numberedOnFormerArchPart(entry(tapered))).toBe(true);
  });
});
