import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { CadModifierEdge, CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { EdgeTreatmentFeature, WorkplaneShape } from "@/types/layerling";

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDir).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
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
async function ask(request: Omit<CadModifierWorkerRequest, "requestId"> & { type: string }) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  if (reply.type === "error") throw new Error(reply.message);
  return reply;
}

function edgeMid(edge: CadModifierEdge): [number, number, number] {
  let sx = 0, sy = 0, sz = 0, n = 0;
  for (let i = 0; i + 2 < edge.points.length; i += 3) {
    sx += edge.points[i];
    sy += edge.points[i + 1];
    sz += edge.points[i + 2];
    n += 1;
  }
  return n ? [sx / n, sy / n, sz / n] : [0, 0, 0];
}

function meshBounds(positions: Float32Array) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i + 2 < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  return { width: maxX - minX, height: maxY - minY, depth: maxZ - minZ, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, cz: (minZ + maxZ) / 2, minY };
}

const base = { color: "#3b82f6", x: 0, z: 0, elevation: 0, rotation: 0, locked: false, hidden: false } as const;

describe("Audit gp18-07: resolveEditedEdgeIds carries pose baked by later steps", () => {
  it("rematches stored edgeIds onto restored body when a later step baked a rotation", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const { cadBrepTransformForShape, cadModifierPrimitiveForBakedShape, cadModifierPrimitiveForAnalyticShape } = await import("@/lib/cadBakeMetadata");
    const { cadModifierProfileForShape } = await import("@/lib/cadProfileExtrusion");
    const {
      cloneWorkplaneShapeSnapshot,
      compactEdgeTreatmentHistory,
      edgeTreatmentAppliedFrame,
      restoreShapeBeforeEdgeTreatment,
    } = await import("@/lib/edgeTreatmentHistory");
    const { edgesCarriedByPose, matchingEdgeIds } = await import("@/lib/edgeMatching");
    const { poseChangeMatrix } = await import("@/lib/shellRebuildPose");
    const { selectableCadModifierEdge } = await import("@/lib/cadModifierRuntime");

    async function prepareShape(shape: WorkplaneShape) {
      let parts: CadModifierMeshPart[];
      if (shape.cadBrep && shape.cadBrepFrame) {
        parts = [{ brep: shape.cadBrep, brepTransform: cadBrepTransformForShape(shape), hole: false }];
      } else {
        const primitive = cadModifierPrimitiveForBakedShape(shape) ?? cadModifierPrimitiveForAnalyticShape(shape);
        const profile = primitive ? null : cadModifierProfileForShape(shape);
        parts = [{ ...(primitive ? { primitive } : { profile: profile! }), hole: false }];
      }
      const reply = await ask({ type: "prepare", parts, sharpAngle: 25 });
      if (reply.type !== "ready") throw new Error("not ready");
      return reply;
    }

    function applyPreview(shape: WorkplaneShape, preview: Extract<CadModifierWorkerResponse, { type: "preview" }>, feature: EdgeTreatmentFeature, id: string): WorkplaneShape {
      const b = meshBounds(preview.positions);
      const before = cloneWorkplaneShapeSnapshot(shape);
      const frame = { x: b.cx, z: b.cz, elevation: b.minY, width: b.width, depth: b.depth, height: b.height };
      return {
        ...shape,
        kind: "mesh",
        x: b.cx, z: b.cz, elevation: b.minY,
        width: b.width, depth: b.depth, height: b.height, size: Math.max(b.width, b.depth),
        rotation: 0, rotationX: 0, rotationZ: 0,
        mirrorX: undefined, mirrorY: undefined, mirrorZ: undefined,
        cadBrep: preview.brep, cadBrepFrame: frame,
        importedMesh: { positions: Array.from(preview.positions), normals: Array.from(preview.normals), indices: Array.from(preview.indices), baseWidth: b.width, baseDepth: b.depth, baseHeight: b.height, triangleCount: preview.indices.length / 3, vertexCount: preview.positions.length / 3 },
        edgeTreatments: [...(shape.edgeTreatments ?? []), feature],
        edgeTreatmentHistory: [
          ...compactEdgeTreatmentHistory(shape.edgeTreatmentHistory),
          { id, before, feature, appliedFrame: edgeTreatmentAppliedFrame({ ...shape, x: b.cx, z: b.cz, elevation: b.minY, width: b.width, depth: b.depth, height: b.height, rotation: 0, rotationX: 0, rotationZ: 0, mirrorX: undefined, mirrorY: undefined, mirrorZ: undefined }) },
        ],
      };
    }

    // Step 0: fillet top rim of upright cylinder
    const cyl: WorkplaneShape = { ...base, id: "cyl-1", name: "Cyl", kind: "cylinder", width: 20, depth: 20, height: 20, size: 20 };
    const r0 = await prepareShape(cyl);
    const topEdge = r0.edges.find((e) => selectableCadModifierEdge(e, 25) && Math.abs(edgeMid(e)[1] - 20) < 0.1)!;
    const p0 = await ask({ type: "preview", kind: "fillet", edgeIds: [topEdge.id], amount: 2, quality: "draft", chamferAngle: 45, sessionId: r0.requestId });
    if (p0.type !== "preview") throw new Error("p0 failed");
    const afterStep0 = applyPreview(cyl, p0, { kind: "fillet", amount: 2, edgeIds: [topEdge.id] }, "step-0");

    // Between steps: stretch and lay cylinder on its side (rotationX = 90)
    const turned: WorkplaneShape = { ...afterStep0, depth: 40, size: 40, rotationX: 90 };

    // Step 1: chamfer another edge — bakes rotationX = 90 into the mesh (target.rotationX becomes 0)
    const r1 = await prepareShape(turned);
    const sel1 = r1.edges.filter((e) => selectableCadModifierEdge(e, 25));
    const p1 = await ask({ type: "preview", kind: "chamfer", edgeIds: [sel1[0].id], amount: 1, quality: "draft", chamferAngle: 45, sessionId: r1.requestId });
    if (p1.type !== "preview") throw new Error("p1 failed");
    const target = applyPreview(turned, p1, { kind: "chamfer", amount: 1, chamferAngle: 45, edgeIds: [sel1[0].id] }, "step-1");

    // Edit Step 0: restored carries rotationX = 90 while target has rotationX = 0
    const entry0 = target.edgeTreatmentHistory![0];
    const restored = restoreShapeBeforeEdgeTreatment(target, entry0);
    expect(target.rotationX).toBe(0);
    expect(restored.rotationX).toBe(90);

    const rOld = await prepareShape(entry0.before);
    const rFresh = await prepareShape(restored);
    const selFresh = rFresh.edges.filter((e) => selectableCadModifierEdge(e, 25)).map((e) => e.id);

    // Using entry0.appliedFrame -> target loses the baked turn and fails to match by position:
    expect(poseChangeMatrix(entry0.appliedFrame, target)).toBeNull();
    expect(matchingEdgeIds(edgesCarriedByPose(rOld.edges, poseChangeMatrix(entry0.appliedFrame, target)), [topEdge.id], rFresh.edges, selFresh)).toBeNull();

    // Using entry0.before -> restored carries the baked turn and finds the exact rim (+z):
    const carried = edgesCarriedByPose(rOld.edges, poseChangeMatrix(entry0.before, restored));
    const matched = matchingEdgeIds(carried, [topEdge.id], rFresh.edges, selFresh);
    expect(matched).toHaveLength(1);
    const matchedMid = edgeMid(rFresh.edges.find((e) => e.id === matched![0])!);
    expect(matchedMid[2]).toBeGreaterThan(5);

    // Also verify the normal case (no later baked turn, rotated after step 0) still matches identically
    const rotatedAfter: WorkplaneShape = { ...afterStep0, rotationX: 90 };
    const restoredSimple = restoreShapeBeforeEdgeTreatment(rotatedAfter, rotatedAfter.edgeTreatmentHistory![0]);
    expect(poseChangeMatrix(rotatedAfter.edgeTreatmentHistory![0].before, restoredSimple)?.elements)
      .toEqual(poseChangeMatrix(rotatedAfter.edgeTreatmentHistory![0].appliedFrame, rotatedAfter)?.elements);
  });

  it("wires poseChangeMatrix(entry.before, restored) into resolveEditedEdgeIds", () => {
    const src = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = src.indexOf("const resolveEditedEdgeIds = useCallback(");
    const end = src.indexOf("resolveEditedEdgeIdsRef.current = ", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const body = src.slice(start, end);
    expect(body).toContain("poseChangeMatrix(entry.before, restored)");
    expect(body).not.toContain("poseChangeMatrix(entry.appliedFrame, target)");
  });
});
