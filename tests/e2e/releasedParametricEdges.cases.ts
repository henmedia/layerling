// The tests of releasedParametricEdges.part1.e2e.ts and releasedParametricEdges.part2.e2e.ts, which share them out via partOfTests.ts.
import crypto from "node:crypto";
import fs from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { beforeAll, describe, expect, vi } from "vitest";
import { itOfPart } from "../unit/partOfTests";
import type { CadModifierEdge, CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierPrimitiveForAnalyticShape, cadModifierPrimitiveForBakedShape } from "@/lib/cadBakeMetadata";
import {
  cadModifierEnclosureForShape,
  cadModifierEnergyChainForShape,
  cadModifierGridfinityForShape,
  cadModifierHelicalGearForShape,
  cadModifierHirthForShape,
  cadModifierProfileForShape,
  cadModifierSpringForShape,
  cadModifierThreadForShape,
} from "@/lib/cadProfileExtrusion";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeHasShapeDeform } from "@/lib/workplaneShapes";

/*
 * Guard for the edge numbering of exact parametric catalog shapes (and an open cylinder after hollowing) as prepared by
 * cadModifier.worker.ts. Saved edge treatments store `feature.edgeIds`, so any kernel or builder change that reorders
 * edges breaks saved designs even when volume and edge counts still match.
 *
 * The stored hashes were generated from released v1.219.0 (`c940bff0b2`), NOT from current main.
 * Note: `skadisRail` and `skadisRailPeg` already differed between v1.219.0 and main (commit 639d9d479f / #2449 changed
 * slot depth and peg height by 0.85 mm), so their new geometry was deliberately not stored under v1.219.0.
 */

const FIGURES_PATH = join(__dirname, "..", "fixtures", "released-designs", "v1.219.0-parametric-edges.json");
const STORED = JSON.parse(fs.readFileSync(FIGURES_PATH, "utf8")) as Record<string, { count: number; hash: string }>;
const SHAPE_IDS = Object.keys(STORED);

function occtDir() {
  return dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
}

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDir()).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(occtDir(), "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});

const replies: CadModifierWorkerResponse[] = [];
const inside: {
  postMessage: (message: CadModifierWorkerResponse) => void;
  onmessage: ((event: { data: CadModifierWorkerRequest }) => void | Promise<void>) | null;
} = {
  postMessage: (message) => replies.push(message),
  onmessage: null,
};

let nextRequestId = 0;
async function ask(request: Omit<CadModifierWorkerRequest, "requestId"> & { type: string }) {
  nextRequestId += 1;
  const id = nextRequestId;
  replies.length = 0;
  await inside.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no worker reply");
  if (reply.type === "error") throw new Error(reply.message);
  return reply;
}

function round4(value: number): number {
  const rounded = Math.round(value * 1e4) / 1e4;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function edgeGeometricSignature(edge: CadModifierEdge): string {
  const pts = edge.points;
  const last = pts.length - 3;
  let length = 0;
  for (let i = 0; i + 5 < pts.length; i += 3) {
    length += Math.hypot(pts[i + 3] - pts[i], pts[i + 4] - pts[i + 1], pts[i + 5] - pts[i + 2]);
  }
  const half = length * 0.5;
  let acc = 0;
  let mx = pts[0];
  let my = pts[1];
  let mz = pts[2];
  for (let i = 0; i + 5 < pts.length; i += 3) {
    const seg = Math.hypot(pts[i + 3] - pts[i], pts[i + 4] - pts[i + 1], pts[i + 5] - pts[i + 2]);
    if (acc + seg >= half) {
      const t = seg > 0 ? (half - acc) / seg : 0;
      mx = pts[i] + (pts[i + 3] - pts[i]) * t;
      my = pts[i + 1] + (pts[i + 4] - pts[i + 1]) * t;
      mz = pts[i + 2] + (pts[i + 5] - pts[i + 2]) * t;
      break;
    }
    acc += seg;
  }
  return [
    edge.id,
    edge.selectable ? 1 : 0,
    `${round4(pts[0])},${round4(pts[1])},${round4(pts[2])}`,
    `${round4(mx)},${round4(my)},${round4(mz)}`,
    `${round4(pts[last])},${round4(pts[last + 1])},${round4(pts[last + 2])}`,
    round4(length),
  ].join("|");
}

export function hashPreparedEdges(edges: readonly CadModifierEdge[]): { count: number; hash: string } {
  const lines = edges.map(edgeGeometricSignature);
  const hash = crypto.createHash("sha256").update(lines.join("\n")).digest("hex").slice(0, 32);
  return { count: edges.length, hash };
}

function exactPartForShape(shape: WorkplaneShape): CadModifierMeshPart | null {
  if (shapeHasShapeDeform(shape)) {
    const lofted = cadModifierProfileForShape(shape);
    return lofted ? { profile: lofted, hole: false } : null;
  }
  const primitive = cadModifierPrimitiveForBakedShape(shape) ?? cadModifierPrimitiveForAnalyticShape(shape);
  if (primitive) return { primitive, hole: false };
  const profile = cadModifierProfileForShape(shape, { single: true });
  if (profile) return { profile, hole: false };
  const thread = cadModifierThreadForShape(shape);
  if (thread) return { thread, hole: false };
  const spring = cadModifierSpringForShape(shape);
  if (spring) return { spring, hole: false };
  const helicalGear = cadModifierHelicalGearForShape(shape);
  if (helicalGear) return { helicalGear, hole: false };
  const gridfinity = cadModifierGridfinityForShape(shape);
  if (gridfinity) return { gridfinity, hole: false };
  const hirth = cadModifierHirthForShape(shape);
  if (hirth) return { hirth, hole: false };
  const energyChain = cadModifierEnergyChainForShape(shape);
  if (energyChain) return { energyChain, hole: false };
  const enclosure = cadModifierEnclosureForShape(shape);
  if (enclosure) return { enclosure, hole: false };
  return null;
}

const assetsById = new Map([...toolbarShapeAssets, ...libraryShapeAssets].map((asset) => [asset.id, asset]));

async function prepareCatalogEntry(entryId: string): Promise<CadModifierEdge[]> {
  if (entryId === "cylinder:hollowTop") {
    const cylAsset = assetsById.get("cylinder")!;
    const cylShape = canonicalizeShape(makeShapeFromAsset(cylAsset, { x: 0, z: 0, elevation: 0 }));
    const prepCyl = await ask({ type: "prepare", parts: [exactPartForShape(cylShape)!], sharpAngle: 25 });
    if (prepCyl.type !== "ready") throw new Error("cylinder prepare failed");
    const hollowed = await ask({
      type: "preview",
      kind: "shell",
      edgeIds: [],
      amount: 2,
      quality: "draft",
      chamferAngle: 45,
      shellOpenings: "top",
      shellEdges: "round",
      sessionId: prepCyl.requestId,
    });
    if (hollowed.type !== "preview" || !hollowed.brep) throw new Error("cylinder shell preview failed");
    const prepHollow = await ask({ type: "prepare", parts: [{ brep: hollowed.brep, hole: false }], sharpAngle: 25 });
    if (prepHollow.type !== "ready") throw new Error("hollowed cylinder prepare failed");
    return prepHollow.edges;
  }
  const asset = assetsById.get(entryId);
  expect(asset, `catalog asset ${entryId}`).toBeDefined();
  const inserted = canonicalizeShape(makeShapeFromAsset(asset!, { x: 0, z: 0, elevation: 0 }));
  // Only a heart saved before v1.219.0 kept edge numbers: it has no heartTipFront, new hearts are turned tip to the front.
  const shape = inserted.kind === "heart" ? { ...inserted, heartTipFront: undefined } : inserted;
  const part = exactPartForShape(shape);
  expect(part, `exact CAD part for ${entryId}`).not.toBeNull();
  const ready = await ask({ type: "prepare", parts: [part!], sharpAngle: 25 });
  if (ready.type !== "ready") throw new Error(`${entryId}: unexpected ${ready.type}`);
  return ready.edges;
}

const it = itOfPart([1, 69]);

describe("parametric catalog shapes keep v1.219.0 edge numbering in cadModifier.worker", () => {
  beforeAll(async () => {
    (globalThis as unknown as { self: unknown }).self = inside;
    await import("@/workers/cadModifier.worker");
  });

  it.each(SHAPE_IDS)("%s matches v1.219.0 edge-order signature", async (entryId) => {
    const edges = await prepareCatalogEntry(entryId);
    const actual = hashPreparedEdges(edges);
    const expected = STORED[entryId];
    expect(actual.count, `${entryId} edge count`).toBe(expected.count);
    expect(actual.hash, `${entryId} edge-order signature hash`).toBe(expected.hash);
  });

  it("detects when two edge numbers are swapped on a prepared body", async () => {
    const edges = await prepareCatalogEntry("cylinder:hollowTop");
    const expected = STORED["cylinder:hollowTop"];
    expect(hashPreparedEdges(edges)).toEqual(expected);

    // Swap edge 3 and edge 4 (the exact permutation occt-wasm 5.31.1 caused on cyl_openTop).
    const swapped = edges.map((edge) => {
      if (edge.id === 3) return { ...edges[4]!, id: 3 };
      if (edge.id === 4) return { ...edges[3]!, id: 4 };
      return edge;
    });
    const afterSwap = hashPreparedEdges(swapped);
    expect(afterSwap.count).toBe(expected.count);
    expect(afterSwap.hash).not.toBe(expected.hash);
  });
});
