import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { CadModifierEdge, CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";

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
  return [sx / n, sy / n, sz / n];
}

async function prepareShape(shape: WorkplaneShape) {
  vi.stubGlobal("WebAssembly", WebAssembly);
  await import("@/workers/cadModifier.worker");
  const { cadModifierPrimitiveForBakedShape, cadModifierPrimitiveForAnalyticShape } = await import("@/lib/cadBakeMetadata");
  const { cadModifierProfileForShape } = await import("@/lib/cadProfileExtrusion");
  const primitive = cadModifierPrimitiveForBakedShape(shape) ?? cadModifierPrimitiveForAnalyticShape(shape);
  const profile = primitive ? null : cadModifierProfileForShape(shape);
  const part: CadModifierMeshPart = shape.cadBrep
    ? { brep: shape.cadBrep, hole: false }
    : { ...(primitive ? { primitive } : { profile: profile! }), hole: false };
  const ready = await ask({ type: "prepare", parts: [part], sharpAngle: 25 });
  if (ready.type !== "ready") throw new Error("not ready");
  return ready.edges;
}

const base = { color: "#3b82f6", x: 0, z: 0, elevation: 0, rotation: 0, locked: false, hidden: false } as const;

describe("stored edge treatment editing and relaying after resize, mirror, or turn", () => {
  it("rematches stored edgeIds on a stretched cylinder where edge 0 becomes the unselectable seam", async () => {
    const { edgesCarriedByPose, matchingEdgeIds } = await import("@/lib/edgeMatching");
    const { poseChangeMatrix } = await import("@/lib/shellRebuildPose");

    const cylRound: WorkplaneShape = { ...base, id: "cyl-1", name: "Cylinder", kind: "cylinder", width: 20, depth: 20, height: 20, size: 20 };
    const cylOval: WorkplaneShape = { ...cylRound, width: 40, size: 40 };

    const eRound = await prepareShape(cylRound);
    const eOval = await prepareShape(cylOval);

    const topRound = eRound.find((e) => e.selectable && Math.abs(edgeMid(e)[1] - 20) < 0.05)!;
    expect(topRound.id).toBe(0);
    // On the stretched oval cylinder, edge 0 is now the unselectable seam.
    expect(eOval.find((e) => e.id === 0)?.selectable).toBe(false);

    const carried = edgesCarriedByPose(eRound, poseChangeMatrix(cylRound, cylOval));
    const matched = matchingEdgeIds(carried, [topRound.id], eOval, eOval.filter((e) => e.selectable).map((e) => e.id));
    expect(matched).toEqual([1]);
    const topOval = eOval.find((e) => e.id === matched![0])!;
    expect(topOval.selectable).toBe(true);
    expect(edgeMid(topOval)[1]).toBeCloseTo(20, 2);
  });

  it("carries edge positions across mirrorX and rotation so relayed fillets hit the same logical edge", async () => {
    const { edgesCarriedByPose, matchingEdgeIds } = await import("@/lib/edgeMatching");
    const { poseChangeMatrix } = await import("@/lib/shellRebuildPose");

    const box0: WorkplaneShape = { ...base, id: "box-1", name: "Box", kind: "box", width: 30, depth: 20, height: 10, size: 30 };
    const boxMirrorX: WorkplaneShape = { ...box0, mirrorX: true };
    const boxRot90: WorkplaneShape = { ...box0, rotation: 90 };

    const e0 = await prepareShape(box0);
    const eMX = await prepareShape(boxMirrorX);
    const eRot = await prepareShape(boxRot90);

    // Pick the single left-top edge at x = -15, y = 10, z = 0
    const leftTop = e0.find((e) => {
      const m = edgeMid(e);
      return Math.abs(m[0] + 15) < 0.1 && Math.abs(m[1] - 10) < 0.1;
    })!;
    expect(leftTop).toBeDefined();

    // After mirrorX, the logical edge is at x = +15, y = 10, z = 0
    const carriedMX = edgesCarriedByPose(e0, poseChangeMatrix(box0, boxMirrorX));
    const matchedMX = matchingEdgeIds(carriedMX, [leftTop.id], eMX, eMX.filter((e) => e.selectable).map((e) => e.id), true);
    expect(matchedMX).toHaveLength(1);
    const midMX = edgeMid(eMX.find((e) => e.id === matchedMX![0])!);
    expect(midMX[0]).toBeCloseTo(15, 2);
    expect(midMX[1]).toBeCloseTo(10, 2);

    // After rotation=90 (CCW about Y), x = -15 rotates to z = +15, x = 0, y = 10
    const carriedRot = edgesCarriedByPose(e0, poseChangeMatrix(box0, boxRot90));
    const matchedRot = matchingEdgeIds(carriedRot, [leftTop.id], eRot, eRot.filter((e) => e.selectable).map((e) => e.id), true);
    expect(matchedRot).toHaveLength(1);
    const midRot = edgeMid(eRot.find((e) => e.id === matchedRot![0])!);
    expect(midRot[0]).toBeCloseTo(0, 2);
    expect(midRot[1]).toBeCloseTo(10, 2);
    expect(midRot[2]).toBeCloseTo(15, 2);
  });

  it("keeps the numbers of a stretched crescent and finds those of a cylinder and a cone anew (review of gp9-03)", async () => {
    const { matchingEdgeIds, sameNumberedEdgeIds } = await import("@/lib/edgeMatching");
    const { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } = await import("@/lib/shapeCatalog");
    const pick = (edges: CadModifierEdge[]) => edges.filter((edge) => edge.selectable).map((edge) => edge.id);
    for (const kind of ["crescent", "cylinder", "cone"]) {
      const made = { ...base, ...makeShapeFromAsset([...toolbarShapeAssets, ...libraryShapeAssets].find((asset) => asset.kind === kind)!, 0, 0), x: 0, z: 0, elevation: 0 } as WorkplaneShape;
      const width = made.width ?? made.size;
      const before = await prepareShape(made);
      const after = await prepareShape({ ...made, width: width * 3, depth: (made.depth ?? made.size) * (kind === "crescent" ? 3 : 1), size: width * 3 });
      const heights = new Map(after.map((edge) => [edge.id, edgeMid(edge)[1]]));
      const picked = pick(before);
      expect(picked.length, kind).toBeGreaterThan(0);
      for (const id of picked) {
        const found = sameNumberedEdgeIds(before, [id], after, pick(after), pick(before)) ?? matchingEdgeIds(before, [id], after, pick(after));
        expect(found, `${kind} ${id}`).toHaveLength(1);
        if (kind === "crescent") expect(found).toEqual([id]);
        expect(heights.get(found![0])!, `${kind} ${id}`).toBeCloseTo(edgeMid(before.find((edge) => edge.id === id)!)[1], 2);
      }
    }
  });

  it("wires pose-carried edge rematching into LayerlingEditor edit and relay paths", () => {
    const editorSrc = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editorSrc).toContain("edgesCarriedByPose");
    expect(editorSrc).toContain("poseChangeMatrix");
    expect(editorSrc).toContain("resolveEditedEdgeIds");
  });
});
