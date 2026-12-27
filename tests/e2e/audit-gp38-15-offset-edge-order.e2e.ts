import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { CadModifierEdge, CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { EdgeTreatmentFeature, WorkplaneShape } from "@/types/layerling";

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
const wasmPath = join(occtDir, "occt-wasm.wasm");

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDir).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: wasmPath })) as typeof original.OcctKernel.init;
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

function dirtyKernel(cad: OcctKernel) {
  const handles: ShapeHandle[] = [];
  for (let i = 0; i < 18; i += 1) {
    const b = cad.makeBox(10 + i, 12 + i, 8 + i);
    const c = cad.translate(cad.makeCylinder(3 + (i % 4), 10 + i), i * 0.7, 0, i * 0.5);
    const f = cad.fuse(b, c);
    handles.push(b, c, f);
    if (i % 3 === 0) {
      const edges = cad.getSubShapes(b, "edge");
      try { handles.push(cad.fillet(b, [edges[0]], 0.5)); } catch { /* ignore */ }
      for (const e of edges) cad.release(e);
    }
    if (i % 2 === 1) {
      try { handles.push(cad.offset(b, 0.5, { join: "arc" })); } catch { /* ignore */ }
    }
  }
  for (const h of handles) {
    try { cad.release(h); } catch { /* ignore */ }
  }
}

function kernelEdgeSignatures(cad: OcctKernel, solid: ShapeHandle) {
  const edges = cad.getSubShapes(solid, "edge");
  const sigs = edges.map((e, i) => {
    const r = cad.curveParameters(e) as { first: number; last: number };
    const m = cad.curvePointAtParam(e, (r.first + r.last) / 2);
    const len = cad.curveLength(e);
    cad.release(e);
    return { id: i, mx: m.x, my: m.y, mz: m.z, len };
  });
  return sigs;
}

function countDiffEdges(
  a: ReadonlyArray<{ mx: number; my: number; mz: number; len: number }>,
  b: ReadonlyArray<{ mx: number; my: number; mz: number; len: number }>,
) {
  let diff = 0;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i += 1) {
    if (!a[i] || !b[i]) { diff += 1; continue; }
    if (Math.hypot(a[i].mx - b[i].mx, a[i].my - b[i].my, a[i].mz - b[i].mz) > 1e-3 || Math.abs(a[i].len - b[i].len) > 1e-3) diff += 1;
  }
  return diff;
}

function normalizedEdgeMid(edges: readonly CadModifierEdge[], edge: CadModifierEdge): [number, number, number] {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const e of edges) {
    for (let i = 0; i + 2 < e.points.length; i += 3) {
      const x = e.points[i], y = e.points[i + 1], z = e.points[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
  }
  let sx = 0, sy = 0, sz = 0, n = 0;
  for (let i = 0; i + 2 < edge.points.length; i += 3) {
    sx += edge.points[i]; sy += edge.points[i + 1]; sz += edge.points[i + 2]; n += 1;
  }
  return [
    (sx / n - minX) / Math.max(1e-6, maxX - minX),
    (sy / n - minY) / Math.max(1e-6, maxY - minY),
    (sz / n - minZ) / Math.max(1e-6, maxZ - minZ),
  ];
}

function edgePolylineLength(edge: CadModifierEdge): number {
  let len = 0;
  for (let i = 0; i + 5 < edge.points.length; i += 3) {
    len += Math.hypot(
      edge.points[i + 3] - edge.points[i],
      edge.points[i + 4] - edge.points[i + 1],
      edge.points[i + 5] - edge.points[i + 2],
    );
  }
  return len;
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

function edgeMidDist(a: [number, number, number], b: [number, number, number]) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

const base = { color: "#3b82f6", x: 0, z: 0, elevation: 0, rotation: 0, locked: false, hidden: false } as const;

describe("Audit gp38-15: offset/hollow/fuse edge-order stability and resized preserved B-Rep edit matching", () => {
  it("proves offset/outward-hollow permute in dirty kernels while stored cadBrep and unmerged fuse stay identical", async () => {
    const { OcctKernel } = await import("occt-wasm");
    const { offsetSolid, shellSolidOutward } = await import("@/lib/cadShell");
    const { fromBrepSafe } = await import("@/lib/cadBrepSafety");
    const { applyCadTransform } = await import("@/lib/cadModifierRuntime");

    const freshCad = await OcctKernel.init({ wasm: wasmPath });
    const dirtyCad = await OcctKernel.init({ wasm: wasmPath });
    dirtyKernel(dirtyCad);

    // 1. Offset (grow-round & shrink-round) permutes edges in a dirty kernel,
    //    whereas reloading its stored cadBrep (even scaled via generalTransform) keeps 0/N diffs.
    const freshBox = freshCad.makeBox(20, 20, 20);
    const dirtyBox = dirtyCad.makeBox(20, 20, 20);
    const freshGrow = offsetSolid(freshCad, freshBox, 2, false, "round");
    const dirtyGrow = offsetSolid(dirtyCad, dirtyBox, 2, false, "round");
    const growSigsFresh = kernelEdgeSignatures(freshCad, freshGrow);
    const growSigsDirty = kernelEdgeSignatures(dirtyCad, dirtyGrow);
    expect(countDiffEdges(growSigsFresh, growSigsDirty)).toBeGreaterThan(0);

    const storedGrowBrep = freshCad.toBREP(freshGrow);
    const reloadedGrow = fromBrepSafe(dirtyCad, storedGrowBrep)!;
    expect(reloadedGrow).not.toBeNull();
    expect(countDiffEdges(growSigsFresh, kernelEdgeSignatures(dirtyCad, reloadedGrow))).toBe(0);

    // Scaling stored cadBrep (edgeResizeMode: "scale") also keeps exact edge order and rounds the same edge.
    const scaleMatrix = [1.5, 0, 0, 0, 0, 1.2, 0, 0, 0, 0, 0.8, 0];
    const scaledFresh = applyCadTransform(freshCad, freshGrow, scaleMatrix);
    const scaledDirty = applyCadTransform(dirtyCad, reloadedGrow, scaleMatrix);
    expect(countDiffEdges(kernelEdgeSignatures(freshCad, scaledFresh), kernelEdgeSignatures(dirtyCad, scaledDirty))).toBe(0);

    // Filleting a stored-BREP straight edge in fresh vs dirty kernel rounds the exact same edge (midpoint & length).
    const freshShrink = offsetSolid(freshCad, freshBox, 2, true, "round");
    const dirtyShrink = offsetSolid(dirtyCad, dirtyBox, 2, true, "round");
    const shrinkSigsFresh = kernelEdgeSignatures(freshCad, freshShrink);
    const shrinkSigsDirty = kernelEdgeSignatures(dirtyCad, dirtyShrink);
    expect(countDiffEdges(shrinkSigsFresh, shrinkSigsDirty)).toBeGreaterThan(0);

    const reloadedShrink = fromBrepSafe(dirtyCad, freshCad.toBREP(freshShrink))!;
    expect(countDiffEdges(shrinkSigsFresh, kernelEdgeSignatures(dirtyCad, reloadedShrink))).toBe(0);
    const fEdgesFresh = freshCad.getSubShapes(freshShrink, "edge");
    const fEdgesDirty = dirtyCad.getSubShapes(reloadedShrink, "edge");
    const filFresh = freshCad.fillet(freshShrink, [fEdgesFresh[0]], 1);
    const filDirty = dirtyCad.fillet(reloadedShrink, [fEdgesDirty[0]], 1);
    expect(countDiffEdges(kernelEdgeSignatures(freshCad, filFresh), kernelEdgeSignatures(dirtyCad, filDirty))).toBe(0);

    // 2. Outward hollow (uses cad.offset internally) permutes in a dirty kernel, but stored cadBrep stays 0/N diff.
    const freshOutward = shellSolidOutward(freshCad, freshBox, 2, "top", "round");
    const dirtyOutward = shellSolidOutward(dirtyCad, dirtyBox, 2, "top", "round");
    const outFreshSigs = kernelEdgeSignatures(freshCad, freshOutward);
    const outDirtySigs = kernelEdgeSignatures(dirtyCad, dirtyOutward);
    expect(countDiffEdges(outFreshSigs, outDirtySigs)).toBeGreaterThan(0);
    const reloadedOutward = fromBrepSafe(dirtyCad, freshCad.toBREP(freshOutward))!;
    expect(countDiffEdges(outFreshSigs, kernelEdgeSignatures(dirtyCad, reloadedOutward))).toBe(0);

    // 3. Fuse with unmerged coplanar faces is deterministic (0/N diff) across fresh and dirty kernels.
    const fA = freshCad.makeBox(20, 20, 20);
    const fB = freshCad.translate(freshCad.makeBox(20, 20, 20), 20, 0, 0);
    const fUnmerged = freshCad.fuse(fA, fB);
    const dA = dirtyCad.makeBox(20, 20, 20);
    const dB = dirtyCad.translate(dirtyCad.makeBox(20, 20, 20), 20, 0, 0);
    const dUnmerged = dirtyCad.fuse(dA, dB);
    expect(freshCad.getSubShapes(fUnmerged, "face").length).toBeGreaterThan(6);
    expect(countDiffEdges(kernelEdgeSignatures(freshCad, fUnmerged), kernelEdgeSignatures(dirtyCad, dUnmerged))).toBe(0);
  }, 60000);

  it("rematches a filleted edge onto the exact same edge when outward hollow is recomputed in a dirty kernel", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const { cadBrepTransformForShape, cadModifierPrimitiveForAnalyticShape } = await import("@/lib/cadBakeMetadata");
    const { hollowWallBands, matchingEdgeIds } = await import("@/lib/edgeMatching");
    const { selectableCadModifierEdge } = await import("@/lib/cadModifierRuntime");

    // 1. Outward hollow a 20x20x20 box in the worker.
    const box20: WorkplaneShape = { ...base, id: "b20", name: "Box", kind: "box", width: 20, depth: 20, height: 20, size: 20 };
    const rBox = await ask({ type: "prepare", parts: [{ primitive: cadModifierPrimitiveForAnalyticShape(box20)!, hole: false }], sharpAngle: 25 });
    if (rBox.type !== "ready") throw new Error("rBox not ready");
    const sh1 = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 2, quality: "draft", chamferAngle: 45, shellOpenings: "top", shellEdges: "round", shellOutward: true, sessionId: rBox.requestId });
    if (sh1.type !== "preview") throw new Error("sh1 failed");
    const b1 = meshBounds(sh1.positions);
    const hollowBefore: WorkplaneShape = {
      ...box20,
      kind: "mesh",
      x: b1.cx, z: b1.cz, elevation: b1.minY,
      width: b1.width, depth: b1.depth, height: b1.height, size: Math.max(b1.width, b1.depth),
      cadBrep: sh1.brep,
      cadBrepFrame: { x: b1.cx, z: b1.cz, elevation: b1.minY, width: b1.width, depth: b1.depth, height: b1.height },
      edgeTreatments: [{ kind: "shell", amount: 2, openings: "top", shellEdges: "round", shellOutward: true, edgeIds: [] }],
    };

    // Prepare the stored hollowed B-Rep and pick a selectable straight rim edge.
    const rOld = await ask({ type: "prepare", parts: [{ brep: hollowBefore.cadBrep!, brepTransform: cadBrepTransformForShape(hollowBefore), hole: false }], sharpAngle: 25 });
    if (rOld.type !== "ready") throw new Error("rOld not ready");
    const picked = rOld.edges.find((e) => selectableCadModifierEdge(e, 25) && e.points.length <= 6 && edgePolylineLength(e) > 10)!;
    expect(picked).toBeDefined();
    const pickedNorm = normalizedEdgeMid(rOld.edges, picked);

    // Dirty the worker kernel with several prepares/offsets before re-hollowing at resized dimensions.
    for (let i = 0; i < 4; i += 1) {
      const dummyBox: WorkplaneShape = { ...base, id: `d-${i}`, name: "D", kind: "box", width: 12 + i * 3, depth: 14 + i * 2, height: 10 + i, size: 14 + i * 3 };
      const rd = await ask({ type: "prepare", parts: [{ primitive: cadModifierPrimitiveForAnalyticShape(dummyBox)!, hole: false }], sharpAngle: 25 });
      if (rd.type === "ready") {
        await ask({ type: "preview", kind: "offset", edgeIds: [], amount: 1, quality: "draft", chamferAngle: 45, shellEdges: "round", sessionId: rd.requestId });
      }
    }

    // Re-hollow at resized size (40x25x20) as rehollowedShape does.
    const boxResized: WorkplaneShape = { ...base, id: "b40", name: "Box", kind: "box", width: 40, depth: 25, height: 20, size: 40 };
    const rBox2 = await ask({ type: "prepare", parts: [{ primitive: cadModifierPrimitiveForAnalyticShape(boxResized)!, hole: false }], sharpAngle: 25 });
    if (rBox2.type !== "ready") throw new Error("rBox2 not ready");
    const sh2 = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 2, quality: "draft", chamferAngle: 45, shellOpenings: "top", shellEdges: "round", shellOutward: true, sessionId: rBox2.requestId });
    if (sh2.type !== "preview") throw new Error("sh2 failed");
    const b2 = meshBounds(sh2.positions);
    const hollowAfter: WorkplaneShape = {
      ...boxResized,
      kind: "mesh",
      x: b2.cx, z: b2.cz, elevation: b2.minY,
      width: b2.width, depth: b2.depth, height: b2.height, size: Math.max(b2.width, b2.depth),
      cadBrep: sh2.brep,
      cadBrepFrame: { x: b2.cx, z: b2.cz, elevation: b2.minY, width: b2.width, depth: b2.depth, height: b2.height },
      edgeTreatments: [{ kind: "shell", amount: 2, openings: "top", shellEdges: "round", shellOutward: true, edgeIds: [] }],
    };

    const rFresh = await ask({ type: "prepare", parts: [{ brep: hollowAfter.cadBrep!, brepTransform: cadBrepTransformForShape(hollowAfter), hole: false }], sharpAngle: 25 });
    if (rFresh.type !== "ready") throw new Error("rFresh not ready");
    const freshSel = rFresh.edges.filter((e) => selectableCadModifierEdge(e, 25)).map((e) => e.id);
    const matched = matchingEdgeIds(rOld.edges, [picked.id], rFresh.edges, freshSel, false, hollowWallBands(hollowBefore, hollowAfter));
    expect(matched).toHaveLength(1);
    const matchedEdge = rFresh.edges.find((e) => e.id === matched![0])!;
    // Normalized midpoint stays on the exact same wall/corner even though kernel history changed edge IDs.
    expect(edgeMidDist(pickedNorm, normalizedEdgeMid(rFresh.edges, matchedEdge))).toBeLessThan(0.08);
    // Filleting the matched edge succeeds on the recomputed hollow body.
    const filleted = await ask({ type: "preview", kind: "fillet", edgeIds: matched!, amount: 0.5, quality: "draft", chamferAngle: 45, sessionId: rFresh.requestId });
    expect(filleted.type).toBe("preview");
  }, 60000);

  it("matches resized preserved offset B-Rep edges by place instead of stale sameNumberedEdgeIds", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const { cadBrepTransformForShape, cadModifierPrimitiveForAnalyticShape } = await import("@/lib/cadBakeMetadata");
    const { selectableCadModifierEdge } = await import("@/lib/cadModifierRuntime");
    const { meshForShape } = await import("@/lib/editorMeshCore");
    const { shapeFromCadMesh } = await import("@/lib/editorSketchCad");
    const {
      cloneWorkplaneShapeSnapshot,
      compactEdgeTreatmentHistory,
      edgeTreatmentAppliedFrame,
      restoreShapeBeforeEdgeTreatment,
    } = await import("@/lib/edgeTreatmentHistory");
    const { matchingEdgeIds, sameNumberedEdgeIds, samePreparedPartKinds } = await import("@/lib/edgeMatching");
    const { preservesEdgeTreatmentSize } = await import("@/lib/workplaneShapes");

    // 1. Offset a 20x20x20 box inward by 2mm (shrink-round -> 12 straight edges, edgeResizeMode: "preserve").
    const box: WorkplaneShape = { ...base, id: "off-1", name: "Box", kind: "box", width: 20, depth: 20, height: 20, size: 20 };
    const rBox = await ask({ type: "prepare", parts: [{ primitive: cadModifierPrimitiveForAnalyticShape(box)!, hole: false }], sharpAngle: 25 });
    if (rBox.type !== "ready") throw new Error("rBox not ready");
    const offRes = await ask({ type: "preview", kind: "offset", edgeIds: [], amount: 2, quality: "draft", chamferAngle: 45, shellEdges: "round", offsetShrink: true, sessionId: rBox.requestId });
    if (offRes.type !== "preview") throw new Error("offset failed");
    const offsetFeature: EdgeTreatmentFeature = { kind: "offset", amount: 2, offsetShrink: true, shellEdges: "round", edgeIds: [] };
    const bakedOffset = shapeFromCadMesh(box, offRes.positions, offRes.normals, offRes.indices, offRes.brep)!;
    const offsetShape: WorkplaneShape = {
      ...bakedOffset,
      edgeResizeMode: "preserve",
      edgeTreatments: [offsetFeature],
      edgeTreatmentHistory: [{
        id: "step-offset",
        before: cloneWorkplaneShapeSnapshot(box),
        feature: offsetFeature,
        appliedFrame: edgeTreatmentAppliedFrame(bakedOffset),
      }],
    };
    expect(preservesEdgeTreatmentSize(offsetShape)).toBe(true);

    // 2. Prepare offsetShape as entry.before (via its stored cadBrep -> partKinds = ["brep"]).
    const rOld = await ask({ type: "prepare", parts: [{ brep: offsetShape.cadBrep!, brepTransform: cadBrepTransformForShape(offsetShape), hole: false }], sharpAngle: 25 });
    if (rOld.type !== "ready") throw new Error("rOld not ready");
    const oldParts = ["brep"];

    // Apply a fillet on one edge and then resize the filleted body to 32x20x16.
    const filRes = await ask({ type: "preview", kind: "fillet", edgeIds: [rOld.edges[0].id], amount: 1, quality: "draft", chamferAngle: 45, sessionId: rOld.requestId });
    if (filRes.type !== "preview") throw new Error("fillet failed");
    const filletFeature: EdgeTreatmentFeature = { kind: "fillet", amount: 1, edgeIds: [rOld.edges[0].id] };
    const bakedFillet = shapeFromCadMesh(offsetShape, filRes.positions, filRes.normals, filRes.indices, filRes.brep)!;
    const filletedShape: WorkplaneShape = {
      ...bakedFillet,
      edgeTreatments: [...(offsetShape.edgeTreatments ?? []), filletFeature],
      edgeTreatmentHistory: [
        ...compactEdgeTreatmentHistory(offsetShape.edgeTreatmentHistory),
        { id: "step-fillet", before: cloneWorkplaneShapeSnapshot(offsetShape), feature: filletFeature, appliedFrame: edgeTreatmentAppliedFrame(bakedFillet) },
      ],
    };

    const resized: WorkplaneShape = { ...filletedShape, width: 32, depth: 20, height: 16, size: 32 };
    const entry = resized.edgeTreatmentHistory![1];
    const restored = restoreShapeBeforeEdgeTreatment(resized, entry);
    expect(preservesEdgeTreatmentSize(restored)).toBe(true);
    expect(Math.abs(restored.width - restored.cadBrepFrame!.width)).toBeGreaterThan(1);

    // 3. Prepare restored as prepareCadModifierForMcp does when preserveNeedsRetessellation is true (via mesh -> partKinds = ["mesh"]).
    const resizedMesh = meshForShape(restored);
    const positions = new Float32Array(resizedMesh.vertices.length * 3);
    resizedMesh.vertices.forEach(([x, y, z], idx) => { positions[idx * 3] = x; positions[idx * 3 + 1] = y; positions[idx * 3 + 2] = z; });
    const indices = new Uint32Array(resizedMesh.faces.length * 3);
    resizedMesh.faces.forEach(([a, b, c], idx) => { indices[idx * 3] = a; indices[idx * 3 + 1] = b; indices[idx * 3 + 2] = c; });
    const transferPart: CadModifierMeshPart = { positions, indices, hole: false };
    const rFresh = await ask({ type: "prepare", parts: [transferPart], sharpAngle: 25 });
    if (rFresh.type !== "ready") throw new Error("rFresh not ready");
    const freshParts = ["mesh"];

    expect(rOld.edges).toHaveLength(12);
    expect(rFresh.edges).toHaveLength(12);
    const oldSel = rOld.edges.filter((e) => selectableCadModifierEdge(e, 25)).map((e) => e.id);
    const freshSel = rFresh.edges.filter((e) => selectableCadModifierEdge(e, 25)).map((e) => e.id);

    // Prove sameNumberedEdgeIds lands on the WRONG edge across brep -> mesh retessellation!
    let wrongBySameNumber = 0;
    let firstWrongId: number | null = null;
    for (const oldEdge of rOld.edges) {
      const byNum = sameNumberedEdgeIds(rOld.edges, [oldEdge.id], rFresh.edges, freshSel, oldSel);
      expect(byNum).toEqual([oldEdge.id]);
      const freshByNum = rFresh.edges.find((e) => e.id === byNum![0])!;
      if (edgeMidDist(normalizedEdgeMid(rOld.edges, oldEdge), normalizedEdgeMid(rFresh.edges, freshByNum)) > 0.25) {
        wrongBySameNumber += 1;
        if (firstWrongId === null) firstWrongId = oldEdge.id;
      }
    }
    expect(wrongBySameNumber).toBeGreaterThan(0);
    expect(firstWrongId).not.toBeNull();

    // With samePreparedPartKinds, brep -> mesh is detected (false), while exact -> exact & brep -> brep stay true.
    expect(samePreparedPartKinds(oldParts, freshParts)).toBe(false);
    expect(samePreparedPartKinds(["exact"], ["exact"])).toBe(true);
    expect(samePreparedPartKinds(["brep"], ["brep"])).toBe(true);
    expect(samePreparedPartKinds(["exact", "exact"], ["mesh"])).toBe(false);

    // Skipping sameNumberedEdgeIds and calling matchingEdgeIds lands EVERY ONE of the 12 edges on the exact same edge!
    for (const oldEdge of rOld.edges) {
      const matched = matchingEdgeIds(rOld.edges, [oldEdge.id], rFresh.edges, freshSel);
      expect(matched, `edge ${oldEdge.id}`).toHaveLength(1);
      const freshMatched = rFresh.edges.find((e) => e.id === matched![0])!;
      const oldNorm = normalizedEdgeMid(rOld.edges, oldEdge);
      const freshNorm = normalizedEdgeMid(rFresh.edges, freshMatched);
      expect(edgeMidDist(oldNorm, freshNorm), `edge ${oldEdge.id} midpoint`).toBeLessThan(0.02);
    }

    // Actually fillet the mismatched edge on the resized retessellated body and verify the fillet succeeds on the right edge!
    const oldTarget = rOld.edges.find((e) => e.id === firstWrongId)!;
    const matchedTargetId = matchingEdgeIds(rOld.edges, [firstWrongId!], rFresh.edges, freshSel)![0];
    expect(matchedTargetId).not.toBe(firstWrongId);
    const matchedFreshEdge = rFresh.edges.find((e) => e.id === matchedTargetId)!;
    expect(edgeMidDist(normalizedEdgeMid(rOld.edges, oldTarget), normalizedEdgeMid(rFresh.edges, matchedFreshEdge))).toBeLessThan(0.02);
    const editedFillet = await ask({ type: "preview", kind: "fillet", edgeIds: [matchedTargetId], amount: 1.5, quality: "draft", chamferAngle: 45, sessionId: rFresh.requestId });
    expect(editedFillet.type).toBe("preview");
  }, 60000);

  it("wires partKinds and samePreparedPartKinds into prepareCadModifierForMcp and resolveEditedEdgeIds", () => {
    const src = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const prepStart = src.indexOf("const prepareCadModifierForMcp = useCallback(");
    const prepEnd = src.indexOf("const edgeTreatedShape = useCallback(", prepStart);
    expect(prepStart).toBeGreaterThan(-1);
    expect(prepEnd).toBeGreaterThan(prepStart);
    const prepBody = src.slice(prepStart, prepEnd);
    expect(prepBody).toContain('part.brep ? "brep" : part.mesh ? "mesh" : "exact"');
    expect(prepBody).toContain("partKinds");

    const resStart = src.indexOf("const resolveEditedEdgeIds = useCallback(");
    const resEnd = src.indexOf("resolveEditedEdgeIdsRef.current = ", resStart);
    expect(resStart).toBeGreaterThan(-1);
    expect(resEnd).toBeGreaterThan(resStart);
    const resBody = src.slice(resStart, resEnd);
    expect(resBody).toContain("samePreparedPartKinds(");
    expect(resBody.indexOf("samePreparedPartKinds(")).toBeLessThan(resBody.indexOf("sameNumberedEdgeIds("));
  });
});
