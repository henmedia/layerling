import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { CadModifierEdge, CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Guarding test for the order of numbered edges in `cadModifier.worker` (Audit gp9-03):
 * Edge numbers are persisted in `edgeTreatmentHistory[].feature.edgeIds`. Any change to cut/union
 * order or solid construction that renumbers edges would make editing a stored fillet hit other
 * edges even when volume and edge counts still agree. Each tuple below is
 * `[id, selectable (1|0), meanX, meanY, meanZ]` in mm.
 */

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
vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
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

type EdgePlace = readonly [id: number, selectable: 0 | 1, x: number, y: number, z: number];

function edgeMean(edge: CadModifierEdge): [number, number, number] {
  let sx = 0, sy = 0, sz = 0, n = 0;
  for (let i = 0; i + 2 < edge.points.length; i += 3) {
    sx += edge.points[i];
    sy += edge.points[i + 1];
    sz += edge.points[i + 2];
    n += 1;
  }
  return [sx / n, sy / n, sz / n];
}

function expectEdgeOrder(actual: readonly CadModifierEdge[], expected: readonly EdgePlace[]) {
  expect(actual).toHaveLength(expected.length);
  expected.forEach(([id, selectable, ex, ey, ez], index) => {
    const edge = actual[index]!;
    expect(edge.id).toBe(id);
    expect(edge.selectable ? 1 : 0).toBe(selectable);
    const [ax, ay, az] = edgeMean(edge);
    expect(Math.hypot(ax - ex, ay - ey, az - ez), `edge #${id} moved from [${ex},${ey},${ez}] to [${ax.toFixed(2)},${ay.toFixed(2)},${az.toFixed(2)}]`).toBeLessThan(0.02);
  });
}

async function prepareShape(shape: WorkplaneShape) {
  vi.stubGlobal("WebAssembly", WebAssembly);
  await import("@/workers/cadModifier.worker");
  const { restoreGroupedChildrenForEdges } = await import("@/lib/editorBooleans");
  const { cadModifierPrimitiveForBakedShape, cadModifierPrimitiveForAnalyticShape, importedStepPartForShape } = await import("@/lib/cadBakeMetadata");
  const { cadModifierProfileForShape } = await import("@/lib/cadProfileExtrusion");
  const entries = shape.groupedShapes?.length ? restoreGroupedChildrenForEdges(shape) : [{ shape, scope: [] as number[] }];
  const parts: CadModifierMeshPart[] = entries.map(({ shape: part, scope }) => {
    const stepPart = importedStepPartForShape(part);
    if (stepPart) return { step: stepPart.step, brepTransform: stepPart.brepTransform, hole: Boolean(part.hole), ...(scope.length ? { scope } : {}) } as CadModifierMeshPart;
    const primitive = cadModifierPrimitiveForBakedShape(part) ?? cadModifierPrimitiveForAnalyticShape(part);
    const profile = primitive ? null : cadModifierProfileForShape(part);
    if (!primitive && !profile) throw new Error(`no exact part for ${part.kind}`);
    return { ...(primitive ? { primitive } : { profile }), hole: Boolean(part.hole), ...(scope.length ? { scope } : {}) } as CadModifierMeshPart;
  });
  const ready = await ask({ type: "prepare", parts, sharpAngle: 25 });
  if (ready.type !== "ready") throw new Error("not ready");
  return ready.edges;
}

const base = { color: "#3b82f6", x: 0, z: 0, elevation: 0, rotation: 0, locked: false, hidden: false } as const;

/** Number and place only. */
const PLATE_WITH_POCKETS_EDGES: readonly (readonly [id: number, x: number, y: number, z: number])[] = [
  [0, -30, 0, 0], [1, -30, 5, 20], [2, -30, 10, 0], [3, -30, 5, -20],
  [4, 0, 0, -20], [5, 30, 0, 0], [6, 0, 0, 20], [7, 0, 10, 20],
  [8, 30, 5, 20], [9, 0, 10, -20], [10, 30, 10, 0], [11, -19.84, 10, -10],
  [12, 0.17, 10, -10], [13, -19.86, 10, 10], [14, 0, 10, 13.5], [15, -3.5, 10, 10],
  [16, 3.5, 10, 10], [17, 0, 10, 6.5], [18, 20.18, 10, -10], [19, 20, 10, 15.5],
  [20, 25.5, 10, 10], [21, 20, 10, 4.5], [22, 14.5, 10, 10], [23, 30, 5, -20],
  [24, -16, 8, -10], [25, -19.84, 6, -10], [26, 4.5, 8, -10], [27, 0.17, 6, -10],
  [28, -17, 7, 10], [29, -19.86, 4, 10], [30, -3.5, 8, 13.5], [31, 3.5, 8, 13.5],
  [32, 0, 6, 13.5], [33, -3.5, 8, 6.5], [34, -3.5, 6, 10], [35, 3.5, 8, 6.5],
  [36, 3.5, 6, 10], [37, 0, 6, 6.5], [38, 25, 8, -10], [39, 20.18, 6, -10],
  [40, 14.5, 8, 15.5], [41, 25.5, 8, 15.5], [42, 20, 6, 15.5], [43, 25.5, 8, 4.5],
  [44, 25.5, 6, 10], [45, 14.5, 8, 4.5], [46, 20, 6, 4.5], [47, 14.5, 6, 10],
];

const PLATE_WITH_HOLES_EDGES: readonly EdgePlace[] = [
  [0, 1, -30, 0, 0], [1, 1, -30, 5, 20], [2, 1, -30, 10, 0], [3, 1, -30, 5, -20],
  [4, 1, 0, 0, -20], [5, 1, 0, 0, 20], [6, 1, 30, 0, 0], [7, 1, -14.82, 0, 0],
  [8, 1, 15.18, 0, 0], [9, 1, 0, 10, 20], [10, 1, 30, 5, 20], [11, 1, 0, 10, -20],
  [12, 1, 30, 10, 0], [13, 1, -14.82, 10, 0], [14, 1, 15.18, 10, 0], [15, 1, 30, 5, -20],
  [16, 0, -10, 5, 0], [17, 0, 20, 5, 0],
];

const GROUP_WITH_NESTED_HOLES_EDGES: readonly EdgePlace[] = [
  [0, 1, -15, 0, 0], [1, 1, -15, 7.5, 15], [2, 1, -15, 15, 0], [3, 1, -15, 7.5, -15],
  [4, 1, 0, 0, -15], [5, 1, 0, 0, 15], [6, 1, 15, 0, 0], [7, 1, 0, 0, 5],
  [8, 1, -5, 0, 0], [9, 1, 0, 0, -5], [10, 1, 5, 0, 0], [11, 1, 10.14, 0, 0],
  [12, 1, 0, 15, 15], [13, 1, 15, 7.5, 15], [14, 1, 0, 15, -15], [15, 1, 15, 15, 0],
  [16, 1, 0, 15, 5], [17, 1, -5, 15, 0], [18, 1, 0, 15, -5], [19, 1, 5, 15, 0],
  [20, 1, 10.14, 15, 0], [21, 1, 15, 7.5, -15], [22, 1, -5, 7.5, 5], [23, 1, 5, 7.5, 5],
  [24, 1, -5, 7.5, -5], [25, 1, 5, 7.5, -5], [26, 0, 13, 7.5, 0],
];

const BUNDLE_PART_0_EDGES: readonly EdgePlace[] = [
  [0, 1, -25, 0, 0], [1, 1, -25, 5, 10], [2, 1, -25, 10, 0], [3, 1, -25, 5, -10],
  [4, 1, -5, 0, 0], [5, 1, -5, 5, 10], [6, 1, -5, 10, 0], [7, 1, -5, 5, -10],
  [8, 1, -15, 0, -10], [9, 1, -15, 0, 10], [10, 1, -15, 10, -10], [11, 1, -15, 10, 10],
];

const BUNDLE_PART_1_EDGES: readonly EdgePlace[] = [
  [0, 1, 15.23, 12, 0], [1, 0, 23, 6, 0], [2, 1, 15.23, 0, 0],
];

const ROUNDED_BOX_EDGES: readonly EdgePlace[] = [
  [0, 1, 16, 10, -15], [1, 1, 18.46, 20, -13.46], [2, 1, 20, 10, -11], [3, 1, 18.46, 0, -13.46],
  [4, 1, 20, 20, 0], [5, 1, 20, 10, 11], [6, 1, 20, 0, 0], [7, 1, 18.46, 20, 13.46],
  [8, 1, 16, 10, 15], [9, 1, 18.46, 0, 13.46], [10, 1, 0, 20, 15], [11, 1, -16, 10, 15],
  [12, 1, 0, 0, 15], [13, 1, -18.46, 20, 13.46], [14, 1, -20, 10, 11], [15, 1, -18.46, 0, 13.46],
  [16, 1, -20, 20, 0], [17, 1, -20, 10, -11], [18, 1, -20, 0, 0], [19, 1, -18.46, 20, -13.46],
  [20, 1, -16, 10, -15], [21, 1, -18.46, 0, -13.46], [22, 1, 0, 20, -15], [23, 1, 0, 0, -15],
];

const IMPORTED_STEP_EDGES: readonly EdgePlace[] = [
  [0, 1, 0, 4, -2.5], [1, 1, 0, 0, -10], [2, 1, 0, 4, -17.5], [3, 1, 0, 8, -10],
  [4, 1, 10, 0, -2.5], [5, 1, 10, 8, -2.5], [6, 1, 20, 4, -2.5], [7, 1, 20, 8, -10],
  [8, 1, 10, 8, -17.5], [9, 1, 10.14, 8, -10], [10, 1, 10, 0, -17.5], [11, 1, 20, 4, -17.5],
  [12, 1, 20, 0, -10], [13, 1, 10.14, 0, -10], [14, 0, 13, 4, -10],
];

describe("edge-number order guard for stored edge references (Audit gp9-03)", () => {
  it("keeps fixed numbered edge positions on plate with holes, nested-hole group, bundle, rounded box, and imported STEP", async () => {
    const { groupedShape, restoreGroupedChildren } = await import("@/lib/editorBooleans");
    const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
    const { importedShapeFromStep } = await import("@/lib/stepImport");

    // 1. Plate with holes
    const plate = groupedShape([
      { ...base, id: "plate", name: "Plate", kind: "box", width: 60, depth: 40, height: 10, size: 60 },
      { ...base, id: "h1", name: "Hole 1", kind: "cylinder", hole: true, x: -15, z: 0, width: 10, depth: 10, height: 12, elevation: -1, size: 10 },
      { ...base, id: "h2", name: "Hole 2", kind: "cylinder", hole: true, x: 15, z: 0, width: 10, depth: 10, height: 12, elevation: -1, size: 10 },
    ])!;
    expectEdgeOrder(await prepareShape(plate), PLATE_WITH_HOLES_EDGES);

    // 2. Group with nested holes
    const inner = groupedShape([
      { ...base, id: "ib", name: "InnerBox", kind: "box", width: 30, depth: 30, height: 15, size: 30 },
      { ...base, id: "ih", name: "InnerHole", kind: "box", hole: true, width: 10, depth: 10, height: 18, elevation: -1, size: 10 },
    ])!;
    const nested = groupedShape([
      inner,
      { ...base, id: "oh", name: "OuterHole", kind: "cylinder", hole: true, x: 10, z: 0, width: 6, depth: 6, height: 18, elevation: -1, size: 6 },
    ])!;
    expectEdgeOrder(await prepareShape(nested), GROUP_WITH_NESTED_HOLES_EDGES);

    // 3. Bundle (part order and each part's edge order)
    const bundle = groupedShape([
      { ...base, id: "b-box", name: "Box", kind: "box", x: -15, width: 20, depth: 20, height: 10, size: 20 },
      { ...base, id: "b-cyl", name: "Cyl", kind: "cylinder", x: 15, width: 16, depth: 16, height: 12, size: 16 },
    ], { operation: "bundle" })!;
    const bundleParts = restoreGroupedChildren(bundle);
    expect(bundleParts.map((part) => part.kind)).toEqual(["box", "cylinder"]);
    expectEdgeOrder(await prepareShape(bundleParts[0]!), BUNDLE_PART_0_EDGES);
    expectEdgeOrder(await prepareShape(bundleParts[1]!), BUNDLE_PART_1_EDGES);

    // 4. Rounded box
    const roundedBox: WorkplaneShape = {
      ...base, id: "rbox", name: "RoundedBox", kind: "roundedBox",
      width: 40, depth: 30, height: 20, size: 40, cornerFillet: 4, topBottomFillet: 0, roundedBoxQuality: 2,
    };
    expectEdgeOrder(await prepareShape(roundedBox), ROUNDED_BOX_EDGES);

    // 5. Imported STEP
    await loadBrepWithOcct();
    const cad = occtKernel()!;
    const rawSolid = cad.unifySameDomain(cad.cut(cad.makeBox(20, 15, 8), cad.translate(cad.makeCylinder(3, 12), 10, 7.5, -2)));
    const stepText = cad.exportStep(rawSolid);
    const stepShape = await importedShapeFromStep("guard.step", new TextEncoder().encode(stepText).buffer as ArrayBuffer);
    expectEdgeOrder(await prepareShape(stepShape), IMPORTED_STEP_EDGES);
  });

  // Holes cut in one batch instead of one by one gave these edges other numbers, with the same volume and counts (pass 8).
  it("keeps the numbers of a plate with many pockets", async () => {
    const { groupedShape } = await import("@/lib/editorBooleans");
    const pockets: readonly (readonly ["cylinder" | "box", number, number, number, number])[] = [
      ["cylinder", -20, -10, 8, 6],
      ["cylinder", -20, 10, 6, 4],
      ["cylinder", 0, -10, 9, 6],
      ["box", 0, 10, 7, 6],
      ["box", 0, 10, 4, 6],
      ["cylinder", 20, -10, 10, 6],
      ["box", 20, 10, 11, 6],
      ["cylinder", 20, 10, 6, 6],
    ];
    const plate = groupedShape([
      { ...base, id: "plate", name: "Plate", kind: "box", width: 60, depth: 40, height: 10, size: 60 },
      ...pockets.map(([kind, x, z, width, elevation], index) => ({ ...base, id: `p${index}`, name: "Pocket", kind, hole: true, x, z, width, depth: width, height: 12, elevation, size: width })),
    ])!;
    const edges = await prepareShape(plate);
    expect(edges.map((edge) => edge.id)).toEqual(PLATE_WITH_POCKETS_EDGES.map(([id]) => id));
    PLATE_WITH_POCKETS_EDGES.forEach(([id, ...place], index) => {
      const at = edgeMean(edges[index]);
      expect(Math.hypot(at[0] - place[0], at[1] - place[1], at[2] - place[2]), `edge #${id} is now at ${at.map((value) => value.toFixed(2)).join(", ")}`).toBeLessThan(0.02);
    });
  });
});
