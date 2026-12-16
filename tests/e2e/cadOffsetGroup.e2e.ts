import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { OcctKernel } from "occt-wasm";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * Discussion #2761: a grille cut out of a panel with 0.1 mm clearance was refused with any clearance but 0. The kernel
 * cannot offset a joined body whose parts end flush in one plane (the flange with the inside of the frame); each part
 * alone it can, and the parts grown and joined are the group grown.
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
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;

let requestId = 0;
async function ask(request: Record<string, unknown>) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as unknown as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  return reply;
}

/** A box as a closed mesh, by its middle (x, z), its sizes and its bottom. */
function box(x: number, z: number, width: number, depth: number, height: number, bottom = 0, hole = false): CadModifierMeshPart {
  const [x0, x1, y0, y1, z0, z1] = [x - width / 2, x + width / 2, bottom, bottom + height, z - depth / 2, z + depth / 2];
  const corners = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const faces = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  return { positions: new Float32Array(corners.flat()), indices: new Uint32Array(faces.flat()), hole };
}

const frame = () => [box(0, -48, 100, 4, 10), box(0, 48, 100, 4, 10), box(-48, 0, 4, 100, 10), box(48, 0, 4, 100, 10)];
const slats = () => Array.from({ length: 11 }, (_, index) => box(0, -40 + index * 8, 96, 2, 8));
/** The flange lies on the frame and ends flush with its inside face (z = -46). */
const flange = () => box(0, -52, 108, 12, 3, 10);

async function offset(parts: CadModifierMeshPart[], change: Record<string, unknown> = {}) {
  const ready = await ask({ type: "prepare", parts, sharpAngle: 25 });
  if (ready.type !== "ready") return ready;
  return ask({ type: "preview", sessionId: requestId, kind: "offset", edgeIds: [], amount: 0.1, shellEdges: "round", quality: "standard", ...change });
}

function measure(reply: CadModifierWorkerResponse) {
  if (reply.type !== "preview") throw new Error(`no body: ${JSON.stringify(reply).slice(0, 300)}`);
  const cad = kernels[kernels.length - 1];
  const body = cad.fromBREP(reply.brep);
  const bounds = cad.getBoundingBox(body, false);
  const measured = { valid: cad.isValid(body), solids: cad.isSolid(body) ? 1 : cad.subShapeCount(body, "solid"), volume: cad.getVolume(body), width: bounds.xmax - bounds.xmin, height: bounds.ymax - bounds.ymin, depth: bounds.zmax - bounds.zmin };
  cad.release(body);
  return measured;
}

describe("offsetting a group whose parts end flush (Discussion #2761)", () => {
  it("grows the grille part by part, as one exact closed body", async () => {
    await import("@/workers/cadModifier.worker");
    const grown = measure(await offset([...frame(), ...slats(), flange()]));
    expect(grown).toMatchObject({ valid: true, solids: 1 });
    expect([grown.width, grown.height, grown.depth].map((value) => Number(value.toFixed(3)))).toEqual([108.2, 13.2, 108.2]);
    // Sharp corners: every box grows to a box, so the volume is that of the boxes' union and can be worked out.
    const sharp = measure(await offset([...frame(), ...slats(), flange()], { shellEdges: "sharp" }));
    const ring = (100.2 * 100.2 - 91.8 * 91.8) * 10.2;
    // Between the frame: 91.8 long, 2.2 wide, 8.2 high. The flange reaches 0.1 below the frame's top and 0.1 above it.
    const lamellae = 11 * 91.8 * 2.2 * 8.2;
    const top = 108.2 * 12.2 * 3.2 - 100.2 * 4.2 * 0.2;
    // The flange's grown bottom dips into the two side bars of the frame, behind the front bar.
    expect(sharp.volume).toBeCloseTo(ring + lamellae + top, 0);
    expect(sharp.volume).toBeGreaterThan(grown.volume);
  }, 120_000);

  it("grows it sideways only, keeping the height", async () => {
    const grown = measure(await offset([...frame(), ...slats(), flange()], { offsetSideways: true }));
    expect(grown.valid).toBe(true);
    expect([grown.width, grown.height, grown.depth].map((value) => Number(value.toFixed(3)))).toEqual([108.2, 13, 108.2]);
  }, 120_000);

  it("leaves a group with a hole in it, and a shrink, to the other ways", async () => {
    const holed = await offset([...frame(), ...slats(), flange(), box(40, -54, 4, 4, 30, -5, true)]);
    expect(holed.type).toBe("error");
    expect((await offset([...frame(), ...slats(), flange()], { offsetShrink: true })).type).toBe("error");
  }, 120_000);

  it("grows a group of holes only as it grows solids, and lets go of everything after", async () => {
    const grown = measure(await offset([...frame(), ...slats(), flange()].map((part) => ({ ...part, hole: true }))));
    expect(grown.solids).toBe(1);
    await ask({ type: "dispose" });
    expect(kernels[kernels.length - 1].shapeCount).toBe(0);
  }, 120_000);
});
