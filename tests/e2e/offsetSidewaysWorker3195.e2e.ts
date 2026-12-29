import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { OcctKernel } from "occt-wasm";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Issue #3195 (round 2): A body without any level horizontal flat face takes the ordinary offset way
 * through the CAD modifier worker even when "Sides only" is ticked:
 * - a plain torus grows by its radii (so ring 10 / tube 8 grown by 5 becomes a spindle torus, matching unticked)
 * - a torus in a group takes its radii in offsetGroupByParts too
 * - a shaped cylinder without flat ends matches unticked, while one with flat ends keeps its height sideways
 */
const { occtDir } = await vi.hoisted(async () => {
  const path = await import("node:path");
  const url = await import("node:url");
  return { occtDir: path.dirname(url.fileURLToPath(import.meta.resolve("occt-wasm"))) };
});
const kernels: OcctKernel[] = [];

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDir).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = (async (options: object) => {
    const made = await init({ ...options, wasm: join(occtDir, "occt-wasm.wasm") });
    kernels.push(made);
    return made;
  }) as typeof original.OcctKernel.init;
  return original;
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const workerSelf: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = workerSelf;

let requestId = 0;
async function ask(request: Record<string, unknown>) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await workerSelf.onmessage!({ data: { ...request, requestId: id } as unknown as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  return reply;
}

async function offset(parts: CadModifierMeshPart[], change: Record<string, unknown> = {}) {
  const ready = await ask({ type: "prepare", parts, sharpAngle: 25 });
  if (ready.type !== "ready") return ready;
  return ask({ type: "preview", sessionId: requestId, kind: "offset", edgeIds: [], amount: 5, shellEdges: "round", quality: "standard", ...change });
}

function measure(reply: CadModifierWorkerResponse) {
  if (reply.type !== "preview") throw new Error(`no body: ${JSON.stringify(reply).slice(0, 300)}`);
  const cad = kernels[kernels.length - 1];
  const body = cad.fromBREP(reply.brep);
  const bounds = cad.getBoundingBox(body, false);
  const measured = {
    valid: cad.isValid(body),
    solids: cad.isSolid(body) ? 1 : cad.subShapeCount(body, "solid"),
    volume: cad.getVolume(body),
    bounds,
    width: bounds.xmax - bounds.xmin,
    height: bounds.ymax - bounds.ymin,
    depth: bounds.zmax - bounds.zmin,
  };
  cad.release(body);
  return measured;
}

function torusPart(majorRadius: number, minorRadius: number, translateY = minorRadius): CadModifierMeshPart {
  const outer = 2 * (majorRadius + minorRadius);
  return {
    hole: false,
    primitive: {
      kind: "torus",
      majorRadius,
      minorRadius,
      width: outer,
      depth: outer,
      height: 2 * minorRadius,
      transform: [1, 0, 0, 0, 0, 1, 0, translateY, 0, 0, 1, 0],
    },
  };
}

function boxPart(width: number, depth: number, height: number, bottom = 0): CadModifierMeshPart {
  return {
    hole: false,
    primitive: {
      kind: "box",
      width,
      depth,
      height,
      transform: [1, 0, 0, 0, 0, 1, 0, bottom, 0, 0, 1, 0],
    },
  };
}

function shapedCylinderPart(patch: Partial<WorkplaneShape>): CadModifierMeshPart {
  const shape = canonicalizeShape({
    id: "shaped",
    name: "Shaped",
    kind: "shapedCylinder",
    color: "#4a90d9",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    width: 36,
    depth: 24,
    height: 20,
    size: 36,
    ...patch,
  });
  const enclosure = cadModifierEnclosureForShape(shape);
  if (!enclosure) throw new Error("Expected shapedCylinder enclosure");
  return { hole: false, enclosure };
}

describe("CAD modifier worker sideways offset on bodies without flat ends (Issue #3195)", () => {
  it("grows a plain torus (ring 10 / tube 8 by 5) identically with and without Sides only", async () => {
    await import("@/workers/cadModifier.worker");
    const torus = torusPart(10, 8);
    const unticked = measure(await offset([torus], { amount: 5, offsetSideways: false }));
    const ticked = measure(await offset([torus], { amount: 5, offsetSideways: true }));
    expect(unticked).toMatchObject({ valid: true, solids: 1 });
    expect(ticked).toMatchObject({ valid: true, solids: 1 });
    expect(ticked.volume).toBeCloseTo(unticked.volume, 2);
    expect(ticked.width).toBeCloseTo(46, 3);
    expect(ticked.depth).toBeCloseTo(46, 3);
    expect(ticked.height).toBeCloseTo(26, 3);
    expect(ticked.bounds.xmin).toBeCloseTo(unticked.bounds.xmin, 3);
    expect(ticked.bounds.xmax).toBeCloseTo(unticked.bounds.xmax, 3);
    expect(ticked.bounds.ymin).toBeCloseTo(unticked.bounds.ymin, 3);
    expect(ticked.bounds.ymax).toBeCloseTo(unticked.bounds.ymax, 3);
    expect(ticked.bounds.zmin).toBeCloseTo(unticked.bounds.zmin, 3);
    expect(ticked.bounds.zmax).toBeCloseTo(unticked.bounds.zmax, 3);
  }, 120_000);

  it("grows a torus (ring 10 / tube 8 by 5) inside a group with Sides only via offsetGroupByParts", async () => {
    const group = [torusPart(10, 8, 8), boxPart(40, 10, 6, 0)];
    const tickedReply = await offset(group, { amount: 5, offsetSideways: true });
    const ticked = measure(tickedReply);
    expect(ticked).toMatchObject({ valid: true, solids: 1 });
    // Box grows sideways from 40 to 50 while keeping its y = 0..6 flat faces; torus grows to tube 13 (y = -5..21, diameter 46).
    expect(ticked.width).toBeCloseTo(50, 2);
    expect(ticked.depth).toBeCloseTo(46, 2);
    expect(ticked.bounds.ymin).toBeCloseTo(-5, 2);
    expect(ticked.bounds.ymax).toBeCloseTo(21, 2);
    // Verify the box's flat top stayed at y = 6 (did not rise to y = 11 as an unticked offset would).
    const cad = kernels[kernels.length - 1];
    const body = cad.fromBREP((tickedReply as Extract<CadModifierWorkerResponse, { type: "preview" }>).brep);
    const faces = cad.getSubShapes(body, "face");
    const boxTopY = faces
      .filter((f) => cad.surfaceType(f) === "plane")
      .map((f) => cad.getSurfaceCenterOfMass(f).y)
      .filter((y) => Math.abs(y - 6) < 0.05);
    faces.forEach((f) => cad.release(f));
    cad.release(body);
    expect(boxTopY.length).toBeGreaterThan(0);
  }, 120_000);

  it("keeps flat-ended shaped cylinders sideways and takes the ordinary way for double-domed ones", async () => {
    const flatShaped = shapedCylinderPart({ shapedTop: 0, shapedBottom: 0, shapedTopRim: 0, shapedBottomRim: 0 });
    const flatSideways = measure(await offset([flatShaped], { amount: 2, offsetSideways: true }));
    const flatAll = measure(await offset([flatShaped], { amount: 2, offsetSideways: false }));
    expect(flatSideways).toMatchObject({ valid: true, solids: 1 });
    expect(flatSideways.height).toBeCloseTo(20, 2);
    expect(flatSideways.width).toBeCloseTo(40, 2);
    expect(flatAll.height).toBeCloseTo(24, 2);

    const domedShaped = shapedCylinderPart({ shapedTop: 4, shapedBottom: 4, shapedTopRim: 1.5, shapedBottomRim: 1.5 });
    const domedSideways = measure(await offset([domedShaped], { amount: 2, offsetSideways: true }));
    const domedAll = measure(await offset([domedShaped], { amount: 2, offsetSideways: false }));
    expect(domedSideways).toMatchObject({ valid: true, solids: 1 });
    expect(domedSideways.volume).toBeCloseTo(domedAll.volume, 2);
    expect(domedSideways.width).toBeCloseTo(domedAll.width, 3);
    expect(domedSideways.height).toBeCloseTo(domedAll.height, 3);
    expect(domedSideways.depth).toBeCloseTo(domedAll.depth, 3);

    await ask({ type: "dispose" });
    expect(kernels[kernels.length - 1].shapeCount).toBe(0);
  }, 120_000);
});
