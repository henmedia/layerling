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
const selfObj: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = selfObj;

let requestId = 0;
async function ask(request: Omit<CadModifierWorkerRequest, "requestId"> & { type: string }) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await selfObj.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  if (reply.type === "error") throw new Error(reply.message);
  return reply;
}

function edgeMid(edge: CadModifierEdge): [number, number, number] {
  let sx = 0, sy = 0, sz = 0, n = 0;
  for (let i = 0; i + 2 < edge.points.length; i += 3) {
    sx += edge.points[i]; sy += edge.points[i + 1]; sz += edge.points[i + 2]; n += 1;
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

describe("Audit gp46-04: relaidEdgeTreatment carries poses baked by later steps", () => {
  it("matches the right edges (not opposite or dropped ones) when a later step baked a rotation or mirror", async () => {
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
        importedMesh: { positions: Array.from(preview.positions), baseWidth: b.width, baseDepth: b.depth, baseHeight: b.height, triangleCount: preview.indices.length / 3, sourceFormat: "stl" },
        edgeTreatments: [...(shape.edgeTreatments ?? []), feature],
        edgeTreatmentHistory: [
          ...compactEdgeTreatmentHistory(shape.edgeTreatmentHistory),
          { id, createdAt: 1, before, feature, appliedFrame: edgeTreatmentAppliedFrame({ ...shape, x: b.cx, z: b.cz, elevation: b.minY, width: b.width, depth: b.depth, height: b.height, rotation: 0, rotationX: 0, rotationZ: 0, mirrorX: undefined, mirrorY: undefined, mirrorZ: undefined }) },
        ],
      };
    }

    // Case 1: Box 40x20x30 -> Step 0 fillet top-front -> Step 1 chamfer bottom-back -> rotateX 90 -> Step 2 fillet (bakes rotX=90)
    const box: WorkplaneShape = { ...base, id: "box-1", name: "Box", kind: "box", width: 40, depth: 20, height: 30, size: 40 };
    const r0 = await prepareShape(box);
    const e0 = r0.edges.find((e) => selectableCadModifierEdge(e, 25) && Math.abs(edgeMid(e)[1] - 30) < 0.1 && Math.abs(edgeMid(e)[2] - 10) < 0.1)!;
    const p0 = await ask({ type: "preview", kind: "fillet", edgeIds: [e0.id], amount: 2, quality: "draft", chamferAngle: 45, sessionId: r0.requestId }) as Extract<CadModifierWorkerResponse, { type: "preview" }>;
    const s1 = applyPreview(box, p0, { kind: "fillet", amount: 2, edgeCount: 1, edgeIds: [e0.id] }, "step-0");

    const r1 = await prepareShape(s1);
    const e1 = r1.edges.find((e) => selectableCadModifierEdge(e, 25) && Math.abs(edgeMid(e)[1] - 0) < 0.1 && Math.abs(edgeMid(e)[2] + 10) < 0.1)!;
    const p1 = await ask({ type: "preview", kind: "chamfer", edgeIds: [e1.id], amount: 2, quality: "draft", chamferAngle: 45, sessionId: r1.requestId }) as Extract<CadModifierWorkerResponse, { type: "preview" }>;
    const s2 = applyPreview(s1, p1, { kind: "chamfer", amount: 2, chamferAngle: 45, edgeCount: 1, edgeIds: [e1.id] }, "step-1");

    const s2Turned: WorkplaneShape = { ...s2, rotationX: 90 };
    const r2 = await prepareShape(s2Turned);
    const e2 = r2.edges.find((e) => selectableCadModifierEdge(e, 25) && Math.abs(edgeMid(e)[0] - 20) < 0.1)!;
    const p2 = await ask({ type: "preview", kind: "fillet", edgeIds: [e2.id], amount: 1.5, quality: "draft", chamferAngle: 45, sessionId: r2.requestId }) as Extract<CadModifierWorkerResponse, { type: "preview" }>;
    const target = applyPreview(s2Turned, p2, { kind: "fillet", amount: 1.5, edgeCount: 1, edgeIds: [e2.id] }, "step-2");

    // Edit Step 0 to amount=3:
    const entry0 = target.edgeTreatmentHistory![0];
    const entry1 = target.edgeTreatmentHistory![1];
    const restored0 = restoreShapeBeforeEdgeTreatment(target, entry0);
    const rRestored0 = await prepareShape(restored0);
    const p0New = await ask({ type: "preview", kind: "fillet", edgeIds: [e0.id], amount: 3, quality: "draft", chamferAngle: 45, sessionId: rRestored0.requestId }) as Extract<CadModifierWorkerResponse, { type: "preview" }>;
    const changed0 = applyPreview(restored0, p0New, { kind: "fillet", amount: 3, edgeCount: 1, edgeIds: [e0.id] }, "step-0-new");

    const rOld1 = await prepareShape(entry1.before);
    const rFresh1 = await prepareShape(changed0);
    const selFresh1 = rFresh1.edges.filter((e) => selectableCadModifierEdge(e, 25)).map((e) => e.id);

    // Old formula got null pose change and matched the WRONG edge on the opposite side (y=5 instead of y=25):
    expect(poseChangeMatrix(entry1.appliedFrame, target)).toBeNull();
    const wrongMatch = matchingEdgeIds(edgesCarriedByPose(rOld1.edges, poseChangeMatrix(entry1.appliedFrame, target)), [e1.id], rFresh1.edges, selFresh1, true);
    expect(wrongMatch).not.toBeNull();
    expect(edgeMid(rFresh1.edges.find((e) => e.id === wrongMatch![0])!)[1]).toBeCloseTo(5, 1);

    // Fixed formula unwinds baked turns from target onto entry1.before and finds the exact rotated bottom-back edge (y=25, z=-15):
    const carriedPose1 = poseChangeMatrix(entry1.before, restoreShapeBeforeEdgeTreatment(target, entry1));
    expect(carriedPose1).not.toBeNull();
    const rightMatch = matchingEdgeIds(edgesCarriedByPose(rOld1.edges, carriedPose1), [e1.id], rFresh1.edges, selFresh1, true);
    expect(rightMatch).toHaveLength(1);
    const rightMid = edgeMid(rFresh1.edges.find((e) => e.id === rightMatch![0])!);
    expect(rightMid[1]).toBeCloseTo(25, 1);
    expect(rightMid[2]).toBeCloseTo(-15, 1);

    // Case 2: Mirror baked in Step 2 (Step 1 at x=-15, y=20 moves to x=+15, y=20)
    const boxM: WorkplaneShape = { ...base, id: "box-m", name: "BoxM", kind: "box", width: 30, depth: 20, height: 20, size: 30 };
    const rm0 = await prepareShape(boxM);
    const em0 = rm0.edges.find((e) => selectableCadModifierEdge(e, 25) && Math.abs(edgeMid(e)[0] - 15) < 0.1 && Math.abs(edgeMid(e)[1] - 20) < 0.1)!;
    const pm0 = await ask({ type: "preview", kind: "fillet", edgeIds: [em0.id], amount: 2, quality: "draft", chamferAngle: 45, sessionId: rm0.requestId }) as Extract<CadModifierWorkerResponse, { type: "preview" }>;
    const sm1 = applyPreview(boxM, pm0, { kind: "fillet", amount: 2, edgeCount: 1, edgeIds: [em0.id] }, "mstep-0");
    const rm1 = await prepareShape(sm1);
    const em1 = rm1.edges.find((e) => selectableCadModifierEdge(e, 25) && Math.abs(edgeMid(e)[0] + 15) < 0.1 && Math.abs(edgeMid(e)[1] - 20) < 0.1)!;
    const pm1 = await ask({ type: "preview", kind: "chamfer", edgeIds: [em1.id], amount: 2, quality: "draft", chamferAngle: 45, sessionId: rm1.requestId }) as Extract<CadModifierWorkerResponse, { type: "preview" }>;
    const sm2 = applyPreview(sm1, pm1, { kind: "chamfer", amount: 2, chamferAngle: 45, edgeCount: 1, edgeIds: [em1.id] }, "mstep-1");
    const sm2Mirrored: WorkplaneShape = { ...sm2, mirrorX: true };
    const rm2 = await prepareShape(sm2Mirrored);
    const em2 = rm2.edges.find((e) => selectableCadModifierEdge(e, 25) && Math.abs(edgeMid(e)[1] - 0) < 0.1)!;
    const pm2 = await ask({ type: "preview", kind: "fillet", edgeIds: [em2.id], amount: 1.5, quality: "draft", chamferAngle: 45, sessionId: rm2.requestId }) as Extract<CadModifierWorkerResponse, { type: "preview" }>;
    const mTarget = applyPreview(sm2Mirrored, pm2, { kind: "fillet", amount: 1.5, edgeCount: 1, edgeIds: [em2.id] }, "mstep-2");

    const mEntry0 = mTarget.edgeTreatmentHistory![0];
    const mEntry1 = mTarget.edgeTreatmentHistory![1];
    const mRestored0 = restoreShapeBeforeEdgeTreatment(mTarget, mEntry0);
    const rmRestored0 = await prepareShape(mRestored0);
    const pm0New = await ask({ type: "preview", kind: "fillet", edgeIds: [em0.id], amount: 3, quality: "draft", chamferAngle: 45, sessionId: rmRestored0.requestId }) as Extract<CadModifierWorkerResponse, { type: "preview" }>;
    const mChanged0 = applyPreview(mRestored0, pm0New, { kind: "fillet", amount: 3, edgeCount: 1, edgeIds: [em0.id] }, "mstep-0-new");
    const rmOld1 = await prepareShape(mEntry1.before);
    const rmFresh1 = await prepareShape(mChanged0);
    const selMFresh1 = rmFresh1.edges.filter((e) => selectableCadModifierEdge(e, 25)).map((e) => e.id);
    // Old formula dropped mEntry1 completely:
    expect(matchingEdgeIds(edgesCarriedByPose(rmOld1.edges, poseChangeMatrix(mEntry1.appliedFrame, mTarget)), [em1.id], rmFresh1.edges, selMFresh1, true)).toBeNull();
    // Fixed formula matches the mirrored edge at x=+15, y=20:
    const mMatched = matchingEdgeIds(edgesCarriedByPose(rmOld1.edges, poseChangeMatrix(mEntry1.before, restoreShapeBeforeEdgeTreatment(mTarget, mEntry1))), [em1.id], rmFresh1.edges, selMFresh1, true);
    expect(mMatched).toHaveLength(1);
    expect(edgeMid(rmFresh1.edges.find((e) => e.id === mMatched![0])!)[0]).toBeCloseTo(15, 1);

    // Case 3: Plain rotation after the last step (no baked turn) still produces the identical pose change matrix
    const rotatedAfter: WorkplaneShape = { ...s2, rotation: 90 };
    const e1Plain = rotatedAfter.edgeTreatmentHistory![1];
    expect(poseChangeMatrix(e1Plain.before, restoreShapeBeforeEdgeTreatment(rotatedAfter, e1Plain))?.elements)
      .toEqual(poseChangeMatrix(e1Plain.appliedFrame, rotatedAfter)?.elements);
  });

  it("wires restoreShapeBeforeEdgeTreatment(poseTarget, entry) into relaidEdgeTreatment", () => {
    const src = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = src.indexOf("const relaidEdgeTreatment = useCallback(");
    const end = src.indexOf("}, [edgeTreatedShape, prepareCadModifierForMcp]);", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const body = src.slice(start, end);
    expect(body).toContain("poseChangeMatrix(entry.before, restoreShapeBeforeEdgeTreatment(poseTarget, entry))");
  });
});
