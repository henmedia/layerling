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

function isVerticalEdge(edge: CadModifierEdge): boolean {
  if (edge.points.length < 6) return false;
  const x0 = edge.points[0], z0 = edge.points[2];
  const x1 = edge.points[edge.points.length - 3], z1 = edge.points[edge.points.length - 1];
  const dy = Math.abs(edge.points[edge.points.length - 2] - edge.points[1]);
  return dy > 1 && Math.hypot(x1 - x0, z1 - z0) < 0.05;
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

function meshVolume(positions: Float32Array, indices: Uint32Array): number {
  let sum = 0;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
    const bx = positions[b], by = positions[b + 1], bz = positions[b + 2];
    const cx = positions[c], cy = positions[c + 1], cz = positions[c + 2];
    sum += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return Math.abs(sum) / 6;
}

function syntheticEdge(id: number, angle: number, x: number, overrides: Partial<CadModifierEdge> = {}): CadModifierEdge {
  return {
    id,
    angle,
    points: [x, 0, 0, x, 10, 0],
    display: true,
    selectable: true,
    boundary: false,
    manifold: true,
    ...overrides,
  };
}

const base = { color: "#3b82f6", x: 0, z: 0, elevation: 0, rotation: 0, locked: false, hidden: false } as const;

describe("Audit gp19-11: shallow-angle stored edges stay treated across panel edit, MCP edit, and relay", () => {
  it("keeps a stretched 18-sided polygon's ~19.7 deg side edge treated across panel, MCP, and relay paths", async () => {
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
    const { edgesCarriedByPose, matchingEdgeIds, sameNumberedEdgeIds, sharpAngleForEdges } = await import("@/lib/edgeMatching");
    const { poseChangeMatrix } = await import("@/lib/shellRebuildPose");
    const { cadModifierPresetValues, selectableCadModifierEdge } = await import("@/lib/cadModifierRuntime");

    async function prepareShape(shape: WorkplaneShape, sharpAngle = 25) {
      let parts: CadModifierMeshPart[];
      if (shape.cadBrep && shape.cadBrepFrame) {
        parts = [{ brep: shape.cadBrep, brepTransform: cadBrepTransformForShape(shape), hole: false }];
      } else {
        const primitive = cadModifierPrimitiveForBakedShape(shape) ?? cadModifierPrimitiveForAnalyticShape(shape);
        const profile = primitive ? null : cadModifierProfileForShape(shape);
        parts = [{ ...(primitive ? { primitive } : { profile: profile! }), hole: false }];
      }
      const reply = await ask({ type: "prepare", parts, sharpAngle });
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

    const selectable = (edges: readonly CadModifierEdge[], angle: number) => edges.filter((edge) => selectableCadModifierEdge(edge, angle)).map((edge) => edge.id);

    // 18-sided polygon: side edges are ~19.7 deg; top/bottom rims are 90 deg so default selectableEdgeIds is non-empty.
    const poly: WorkplaneShape = { ...base, id: "poly-18", name: "Polygon18", kind: "polygon", sides: 18, width: 20, depth: 20, height: 20, size: 20 };
    const r0 = await prepareShape(poly, 25);
    expect(r0.selectableEdgeIds.length).toBeGreaterThan(0);

    // Pick a vertical side edge near z = +-10 (small |x|) so stretching width 20 -> 40 keeps its angle < 25 deg.
    const shallowSideCandidates = r0.edges
      .filter((e) => e.selectable && e.manifold && !e.boundary && isVerticalEdge(e) && e.angle >= 1 && e.angle < 25)
      .sort((a, b) => Math.abs(edgeMid(b)[2]) - Math.abs(edgeMid(a)[2]));
    const sideEdge = shallowSideCandidates[0];
    expect(sideEdge).toBeDefined();
    expect(sideEdge.angle).toBeGreaterThan(18);
    expect(sideEdge.angle).toBeLessThan(22);

    const topEdge = r0.edges.find((e) => selectableCadModifierEdge(e, 25) && !isVerticalEdge(e) && Math.abs(edgeMid(e)[1] - 20) < 0.1)!;
    expect(topEdge).toBeDefined();

    // Step 0: fillet the ~19.7 deg vertical side edge.
    const p0 = await ask({ type: "preview", kind: "fillet", edgeIds: [sideEdge.id], amount: 0.4, quality: "draft", chamferAngle: 45, sessionId: r0.requestId });
    if (p0.type !== "preview") throw new Error("p0 failed");
    const afterStep0 = applyPreview(poly, p0, { kind: "fillet", amount: 0.4, edgeIds: [sideEdge.id] }, "step-0");

    // Stretch width 20 -> 40 and restore Step 0.
    const stretched: WorkplaneShape = { ...afterStep0, width: 40, size: 40 };
    const entry0 = stretched.edgeTreatmentHistory![0];
    const restored = restoreShapeBeforeEdgeTreatment(stretched, entry0);

    const rOld = await prepareShape(entry0.before, 25);
    const rFresh = await prepareShape(restored, 25);

    // Measure untreated stretched volume using a tiny top-edge? Better: compute exact untreated volume via tessellating nothing or comparing against a 0.01 fillet / checking side edge fillet delta.
    const topFreshForVol = rFresh.edges.find((e) => selectableCadModifierEdge(e, 25) && !isVerticalEdge(e) && Math.abs(edgeMid(e)[1] - 20) < 0.1)!;
    const tinyBaseline = await ask({ type: "preview", kind: "fillet", edgeIds: [topFreshForVol.id], amount: 0.01, quality: "draft", chamferAngle: 45, sessionId: rFresh.requestId });
    if (tinyBaseline.type !== "preview") throw new Error("tinyBaseline failed");
    const untreatedApproxVol = meshVolume(tinyBaseline.positions, tinyBaseline.indices);

    // Counter-proof (main hardcoded sharpAngle = 25): both matchers drop the shallow side edge.
    const oldEdges = edgesCarriedByPose(rOld.edges, poseChangeMatrix(entry0.before, restored));
    const selOld25 = selectable(oldEdges, 25);
    const selFresh25 = selectable(rFresh.edges, 25);
    expect(sameNumberedEdgeIds(oldEdges, [sideEdge.id], rFresh.edges, selFresh25, selOld25)).toBeNull();
    expect(matchingEdgeIds(oldEdges, [sideEdge.id], rFresh.edges, selFresh25)).toBeNull();

    // Panel edit path: resolveEditedEdgeIds -> ready handler -> kernel preview.
    const oldAngle = sharpAngleForEdges(oldEdges, [sideEdge.id], 25);
    const freshAngle = oldAngle < 25 ? 1 : 25;
    expect(oldAngle).toBeLessThan(25);
    expect(freshAngle).toBe(1);
    const selOld = selectable(oldEdges, oldAngle);
    const selFresh = selectable(rFresh.edges, freshAngle);
    const resolved = sameNumberedEdgeIds(oldEdges, [sideEdge.id], rFresh.edges, selFresh, selOld)
      ?? matchingEdgeIds(oldEdges, [sideEdge.id], rFresh.edges, selFresh);
    expect(resolved).toHaveLength(1);
    const matchedEdge = rFresh.edges.find((e) => e.id === resolved![0])!;
    expect(matchedEdge.angle).toBeGreaterThanOrEqual(1);
    expect(matchedEdge.angle).toBeLessThan(25);
    expect(selectableCadModifierEdge(matchedEdge, 25)).toBe(false);

    const existingFreshIds = new Set(rFresh.edges.map((e) => e.id));
    const { edgeIds: presetEdgeIds } = cadModifierPresetValues(
      { kind: "fillet", amount: 0.4, chamferAngle: 45, edgeIds: resolved! },
      "fillet",
      existingFreshIds,
    );
    const readySharpAngle = sharpAngleForEdges(rFresh.edges, presetEdgeIds, 25);
    expect(readySharpAngle).toBeLessThan(25);
    expect(selectableCadModifierEdge(matchedEdge, readySharpAngle)).toBe(true);

    const panelPreview = await ask({ type: "preview", kind: "fillet", edgeIds: resolved!, amount: 0.6, quality: "draft", chamferAngle: 45, sessionId: rFresh.requestId });
    if (panelPreview.type !== "preview") throw new Error("panel preview failed");
    expect(panelPreview.indices.length).toBeGreaterThan(0);
    expect(panelPreview.brep.length).toBeGreaterThan(0);
    expect(meshVolume(panelPreview.positions, panelPreview.indices)).toBeLessThan(untreatedApproxVol);

    // MCP change_edge_treatment path (stretched shallow-only, unstretched shallow-only, mixed sharp+shallow).
    const mcpFreshSet25 = new Set(selFresh25);
    expect(resolved!.filter((id) => mcpFreshSet25.has(id))).toEqual([]);

    const mcpStretchedAngle = sharpAngleForEdges(rFresh.edges, resolved!, 25);
    const mcpFreshSet = new Set(selectable(rFresh.edges, mcpStretchedAngle));
    expect(resolved!.filter((id) => mcpFreshSet.has(id))).toEqual(resolved);
    const mcpStretchedPreview = await ask({ type: "preview", kind: "fillet", edgeIds: resolved!, amount: 0.7, quality: "draft", chamferAngle: 45, sessionId: rFresh.requestId });
    if (mcpStretchedPreview.type !== "preview") throw new Error("mcp stretched preview failed");
    expect(mcpStretchedPreview.brep.length).toBeGreaterThan(0);

    // Unstretched shallow-only: resolveEditedEdgeIds short-circuits to stored [sideEdge.id].
    // Re-prepare entry0.before right before previewing on it (the worker keeps one active session).
    const rOldForMcp = await prepareShape(entry0.before, 25);
    const mcpUnstretchedSet25 = new Set(selectable(rOldForMcp.edges, 25));
    expect([sideEdge.id].filter((id) => mcpUnstretchedSet25.has(id))).toEqual([]);
    const mcpUnstretchedAngle = sharpAngleForEdges(rOldForMcp.edges, [sideEdge.id], 25);
    expect(mcpUnstretchedAngle).toBe(19);
    const mcpUnstretchedSet = new Set(selectable(rOldForMcp.edges, mcpUnstretchedAngle));
    expect([sideEdge.id].filter((id) => mcpUnstretchedSet.has(id))).toEqual([sideEdge.id]);
    const mcpUnstretchedPreview = await ask({ type: "preview", kind: "fillet", edgeIds: [sideEdge.id], amount: 0.7, quality: "draft", chamferAngle: 45, sessionId: rOldForMcp.requestId });
    if (mcpUnstretchedPreview.type !== "preview") throw new Error("mcp unstretched preview failed");
    expect(mcpUnstretchedPreview.brep.length).toBeGreaterThan(0);

    // Mixed sharp + shallow with passOverUnselectable: 25 deg drops the shallow edge, sharpAngleForEdges keeps both.
    const rFreshForMixed = await prepareShape(restored, 25);
    const mixedIds = [topFreshForVol.id, resolved![0]];
    expect(mixedIds.filter((id) => mcpFreshSet25.has(id))).toEqual([topFreshForVol.id]);
    const mcpMixedAngle = sharpAngleForEdges(rFreshForMixed.edges, mixedIds, 25);
    const mcpMixedSet = new Set(selectable(rFreshForMixed.edges, mcpMixedAngle));
    expect(mixedIds.filter((id) => mcpMixedSet.has(id))).toEqual(mixedIds);
    const mcpMixedPreview = await ask({ type: "preview", kind: "fillet", edgeIds: mixedIds, amount: 0.4, quality: "draft", chamferAngle: 45, sessionId: rFreshForMixed.requestId });
    if (mcpMixedPreview.type !== "preview") throw new Error("mcp mixed preview failed");
    expect(mcpMixedPreview.brep.length).toBeGreaterThan(0);

    // Relay path: Step 0 fillets a sharp top edge, Step 1 fillets a ~19.7 deg vertical side edge; stretch, change Step 0, relay Step 1.
    const rRelay0 = await prepareShape(poly, 25);
    const relayTop = rRelay0.edges.find((e) => selectableCadModifierEdge(e, 25) && !isVerticalEdge(e) && Math.abs(edgeMid(e)[1] - 20) < 0.1)!;
    const pRelay0 = await ask({ type: "preview", kind: "fillet", edgeIds: [relayTop.id], amount: 0.4, quality: "draft", chamferAngle: 45, sessionId: rRelay0.requestId });
    if (pRelay0.type !== "preview") throw new Error("pRelay0 failed");
    const afterRelay0 = applyPreview(poly, pRelay0, { kind: "fillet", amount: 0.4, edgeIds: [relayTop.id] }, "relay-0");

    const rRelay1 = await prepareShape(afterRelay0, 25);
    const relaySide = rRelay1.edges
      .filter((e) => e.selectable && e.manifold && !e.boundary && isVerticalEdge(e) && e.angle >= 1 && e.angle < 25)
      .sort((a, b) => Math.abs(edgeMid(b)[2]) - Math.abs(edgeMid(a)[2]))[0];
    expect(relaySide).toBeDefined();
    expect(relaySide.angle).toBeGreaterThan(18);
    expect(relaySide.angle).toBeLessThan(22);
    const pRelay1 = await ask({ type: "preview", kind: "fillet", edgeIds: [relaySide.id], amount: 0.4, quality: "draft", chamferAngle: 45, sessionId: rRelay1.requestId });
    if (pRelay1.type !== "preview") throw new Error("pRelay1 failed");
    const relayFinal = applyPreview(afterRelay0, pRelay1, { kind: "fillet", amount: 0.4, edgeIds: [relaySide.id] }, "relay-1");

    const relayStretched: WorkplaneShape = { ...relayFinal, width: 40, size: 40 };
    const relayEntry0 = relayStretched.edgeTreatmentHistory![0];
    const relayEntry1 = relayStretched.edgeTreatmentHistory![1];
    const relayRestored = restoreShapeBeforeEdgeTreatment(relayStretched, relayEntry0);
    const rRelayBase = await prepareShape(relayRestored, 25);
    const relayBaseTop = rRelayBase.edges.find((e) => selectableCadModifierEdge(e, 25) && !isVerticalEdge(e) && Math.abs(edgeMid(e)[1] - 20) < 0.1)!;
    const pRelay0Changed = await ask({ type: "preview", kind: "fillet", edgeIds: [relayBaseTop.id], amount: 0.7, quality: "draft", chamferAngle: 45, sessionId: rRelayBase.requestId });
    if (pRelay0Changed.type !== "preview") throw new Error("pRelay0Changed failed");
    const changed = applyPreview(relayRestored, pRelay0Changed, { kind: "fillet", amount: 0.7, edgeIds: [relayBaseTop.id] }, "relay-0-changed");
    const changedVol = meshVolume(pRelay0Changed.positions, pRelay0Changed.indices);

    const rRelayOld = await prepareShape(relayEntry1.before, 25);
    const rRelayFresh = await prepareShape(changed, 25);
    const relayOldEdges = edgesCarriedByPose(rRelayOld.edges, poseChangeMatrix(relayEntry1.appliedFrame, relayStretched));

    // Counter-proof (main hardcoded 25 deg): relay drops the shallow side edge.
    expect(matchingEdgeIds(relayOldEdges, [relaySide.id], rRelayFresh.edges, selectable(rRelayFresh.edges, 25), true)).toBeNull();

    const relayOldAngle = sharpAngleForEdges(relayOldEdges, [relaySide.id], 25);
    const relayFreshAngle = relayOldAngle < 25 ? 1 : 25;
    expect(relayOldAngle).toBeLessThan(25);
    expect(relayFreshAngle).toBe(1);
    const relayedIds = matchingEdgeIds(relayOldEdges, [relaySide.id], rRelayFresh.edges, selectable(rRelayFresh.edges, relayFreshAngle), true);
    expect(relayedIds).toHaveLength(1);
    const relayedEdge = rRelayFresh.edges.find((e) => e.id === relayedIds![0])!;
    expect(relayedEdge.angle).toBeGreaterThanOrEqual(1);
    expect(relayedEdge.angle).toBeLessThan(25);
    expect(selectableCadModifierEdge(relayedEdge, 25)).toBe(false);
    expect(selectableCadModifierEdge(relayedEdge, relayFreshAngle)).toBe(true);

    const relayPreview = await ask({ type: "preview", kind: "fillet", edgeIds: relayedIds!, amount: 0.4, quality: "draft", chamferAngle: 45, sessionId: rRelayFresh.requestId });
    if (relayPreview.type !== "preview") throw new Error("relay preview failed");
    expect(relayPreview.brep.length).toBeGreaterThan(0);
    expect(meshVolume(relayPreview.positions, relayPreview.indices)).toBeLessThan(changedVol);

    // Sharp-only >= 25 deg invariance on the real kernel (exact main behaviour).
    const rSharpBase = await prepareShape(poly, 25);
    expect(sharpAngleForEdges(rSharpBase.edges, [topEdge.id], 25)).toBe(25);
    const sharpAfter0 = applyPreview(poly, (await ask({ type: "preview", kind: "fillet", edgeIds: [topEdge.id], amount: 0.4, quality: "draft", chamferAngle: 45, sessionId: rSharpBase.requestId })) as Extract<CadModifierWorkerResponse, { type: "preview" }>, { kind: "fillet", amount: 0.4, edgeIds: [topEdge.id] }, "sharp-0");
    const sharpStretched: WorkplaneShape = { ...sharpAfter0, width: 40, size: 40 };
    const sharpEntry = sharpStretched.edgeTreatmentHistory![0];
    const sharpRestored = restoreShapeBeforeEdgeTreatment(sharpStretched, sharpEntry);
    const rSharpOld = await prepareShape(sharpEntry.before, 25);
    const rSharpFresh = await prepareShape(sharpRestored, 25);
    const sharpOldEdges = edgesCarriedByPose(rSharpOld.edges, poseChangeMatrix(sharpEntry.before, sharpRestored));
    expect(sharpAngleForEdges(sharpOldEdges, [topEdge.id], 25)).toBe(25);
    const sharpResolved = sameNumberedEdgeIds(sharpOldEdges, [topEdge.id], rSharpFresh.edges, selectable(rSharpFresh.edges, 25), selectable(sharpOldEdges, 25))
      ?? matchingEdgeIds(sharpOldEdges, [topEdge.id], rSharpFresh.edges, selectable(rSharpFresh.edges, 25));
    expect(sharpResolved).toHaveLength(1);
    expect(sharpAngleForEdges(rSharpFresh.edges, sharpResolved!, 25)).toBe(25);
    expect(sharpAngleForEdges(rSharpOld.edges, [topEdge.id], 25)).toBe(25);
  });

  it("uses the same +1e-3 angle tolerance as selectableCadModifierEdge and preserves >= 25 deg", async () => {
    const { sharpAngleForEdges } = await import("@/lib/edgeMatching");
    const { selectableCadModifierEdge } = await import("@/lib/cadModifierRuntime");

    const near25 = syntheticEdge(0, 24.9995, 0);
    const atTol25 = syntheticEdge(1, 24.999, 5);
    const belowTol25 = syntheticEdge(2, 24.998, 10);
    const smooth = syntheticEdge(3, 0.2, 15);
    const sharp = syntheticEdge(4, 90, 20);
    const near1 = syntheticEdge(5, 0.9995, 25);
    const shallow = syntheticEdge(6, 19.7, 30);
    const all = [near25, atTol25, belowTol25, smooth, sharp, near1, shallow];

    expect(selectableCadModifierEdge(near25, 25)).toBe(true);
    expect(sharpAngleForEdges(all, [0], 25)).toBe(25);
    expect(sharpAngleForEdges(all, [1], 25)).toBe(25);
    expect(selectableCadModifierEdge(belowTol25, 25)).toBe(false);
    expect(sharpAngleForEdges(all, [2], 25)).toBe(24);
    expect(sharpAngleForEdges(all, [3, 4], 25)).toBe(25);
    expect(selectableCadModifierEdge(near1, 1)).toBe(true);
    expect(sharpAngleForEdges(all, [5], 25)).toBe(1);
    expect(sharpAngleForEdges(all, [6], 15)).toBe(15);
    expect(sharpAngleForEdges(all, [4, 6], 25)).toBe(19);
  });

  it("wires sharpAngleForEdges into UI Edit ready, MCP change_edge_treatment, resolveEditedEdgeIds, and relaidEdgeTreatment", () => {
    const src = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

    const readyStart = src.indexOf('if (message.type === "ready") {');
    const readyEnd = src.indexOf('if (message.type === "preview") {', readyStart);
    expect(readyStart).toBeGreaterThan(-1);
    expect(readyEnd).toBeGreaterThan(readyStart);
    const readyBody = src.slice(readyStart, readyEnd);
    expect(readyBody).toContain("sharpAngleForEdges(message.edges, presetEdgeIds, gesenkteSchwelle ?? current.sharpAngle)");

    const treatStart = src.indexOf("const edgeTreatedShape = useCallback(");
    const treatEnd = src.indexOf("const applyCadModifierForMcp = useCallback(", treatStart);
    expect(treatStart).toBeGreaterThan(-1);
    expect(treatEnd).toBeGreaterThan(treatStart);
    const treatBody = src.slice(treatStart, treatEnd);
    expect(treatBody).toContain("options?: { lowerSharpAngleForEdges?: boolean; looseParts?: boolean; signal?: AbortSignal }");
    expect(treatBody).toContain("sharpAngleForEdges(response.edges, requestedIds, baseSharpAngle)");

    const mcpStart = src.indexOf("const changeEdgeTreatmentForMcp = useCallback(");
    const mcpEnd = src.indexOf("}, [commitShapes, edgeTreatedShape, relaidEdgeTreatment, resolveEditedEdgeIds]);", mcpStart);
    expect(mcpStart).toBeGreaterThan(-1);
    expect(mcpEnd).toBeGreaterThan(mcpStart);
    const mcpBody = src.slice(mcpStart, mcpEnd);
    expect(mcpBody).toContain("{ lowerSharpAngleForEdges: true, looseParts: numberedOnLooseParts(entry) }");

    const rStart = src.indexOf("const resolveEditedEdgeIds = useCallback(");
    const rEnd = src.indexOf("resolveEditedEdgeIdsRef.current = ", rStart);
    expect(rStart).toBeGreaterThan(-1);
    expect(rEnd).toBeGreaterThan(rStart);
    const rBody = src.slice(rStart, rEnd);
    expect(rBody).toContain("sharpAngleForEdges(oldEdges, storedIds, sharpAngle)");

    const lStart = src.indexOf("const relaidEdgeTreatment = useCallback(");
    const lEnd = src.indexOf("}, [edgeTreatedShape, prepareCadModifierForMcp]);", lStart);
    expect(lStart).toBeGreaterThan(-1);
    expect(lEnd).toBeGreaterThan(lStart);
    const lBody = src.slice(lStart, lEnd);
    expect(lBody).toContain("sharpAngleForEdges(oldEdges, storedIds, sharpAngle)");
    expect(lBody).toContain("sharpAngle: freshAngle");
  });
});
