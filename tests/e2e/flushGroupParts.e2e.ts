import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { FLUSH_NOISE, flushMove, numberedOnLooseParts } from "@/lib/cadFlushParts";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * Issue #3147: a hollowed frame standing on a plate of its own size, laid flush with Align. The two lay 0.000002 mm apart, the
 * kernel kept both walls, and each upright edge of the group came in two pieces. The parts are moved flush before they are
 * joined; a treatment stored before that is prepared with the parts where they lie, as its edges were numbered.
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

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;

let requestId = 0;
let cad: OcctKernel;

async function ask(request: object) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  return reply;
}

async function prepared(parts: CadModifierMeshPart[], more: object = {}) {
  const ready = await ask({ type: "prepare", parts, sharpAngle: 25, ...more });
  if (ready.type !== "ready") throw new Error(`not ready: ${JSON.stringify(ready).slice(0, 300)}`);
  return ready;
}

const box = (x: [number, number], y: [number, number], z: [number, number]) => cad.makeBoxFromCorners({ x: x[0], y: y[0], z: z[0] }, { x: x[1], y: y[1], z: z[1] });
/** The reported parts, about the middle of the group. */
const plate = () => box([-50.6, 50.6], [0, 1], [-30.5, 30.5]);
const frame = () => cad.cut(box([-50.6, 50.6], [1, 2], [-30.5, 30.5]), box([-49.2, 49.2], [0, 3], [-29.1, 29.1]));
const PLATE: [number, number, number] = [2.05039975753607e-6, 0, 1.227120776547963e-6];
const FRAME: [number, number, number] = [4.1007995861264135e-6, 0, 1.9774044091036558e-6];
const part = (shape: ShapeHandle, more: Partial<CadModifierMeshPart> = {}): CadModifierMeshPart => ({ brep: cad.toBREP(shape), ...more });
const reported = () => [part(cad.translate(plate(), ...PLATE)), part(cad.translate(frame(), ...FRAME))];

type Edges = Extract<CadModifierWorkerResponse, { type: "ready" }>["edges"];
/** The heights of the upright edges on the outside of the reported group. */
function uprights(edges: Edges) {
  return edges.flatMap(({ id, points }) => {
    const from = points.slice(0, 3);
    const to = points.slice(-3);
    const upright = Math.abs(from[0] - to[0]) < 1e-3 && Math.abs(from[2] - to[2]) < 1e-3;
    return upright && Math.abs(from[0]) > 50 ? [{ id, height: Math.abs(from[1] - to[1]) }] : [];
  });
}

describe("parts of a group that are flush but for rounding", () => {
  beforeAll(async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
  }, 120_000);

  it("gives the reported group whole upright edges, and chamfers them", async () => {
    const ready = await prepared(reported());
    expect(ready.flushParts).toBe(true);
    expect(ready.edges).toHaveLength(24);
    const found = uprights(ready.edges);
    expect(found).toHaveLength(4);
    for (const { height } of found) expect(height).toBeCloseTo(2, 4);
    const chamfered = await ask({ type: "preview", kind: "chamfer", edgeIds: found.map(({ id }) => id), amount: 1, quality: "draft", chamferAngle: 45, sessionId: ready.requestId });
    expect(chamfered.type).toBe("preview");
  }, 120_000);

  it("joins the parts where they lie for a treatment stored before, with the edges it was numbered on", async () => {
    const loose = await prepared(reported(), { looseParts: true });
    expect(loose.flushParts).toBeUndefined();
    expect(loose.edges).toHaveLength(40);
    // Beside the halves of the corners there are the slivers of the step between the two walls.
    const found = uprights(loose.edges).filter(({ height }) => height > 0.1);
    expect(found).toHaveLength(8);
    for (const { height } of found) expect(height).toBeCloseTo(1, 4);
    // The next body is joined flush again.
    expect((await prepared(reported())).edges).toHaveLength(24);
    expect(numberedOnLooseParts({ feature: {} })).toBe(true);
    expect(numberedOnLooseParts({ feature: { flushParts: true } })).toBe(false);
  }, 120_000);

  it("does so on a turned group, with a third part and with a hole", async () => {
    const turned = (shape: ShapeHandle) => cad.rotate(shape, { point: { x: 3, y: 4, z: 5 }, direction: { x: 1, y: 2, z: 3 } }, 0.7);
    const onTurned = await prepared([part(turned(cad.translate(plate(), ...PLATE))), part(turned(cad.translate(frame(), ...FRAME)))]);
    expect(onTurned.edges).toHaveLength(24);
    const third = cad.translate(frame(), -3e-6, 1, 2e-6);
    expect((await prepared([...reported(), part(third)])).edges).toHaveLength(24);
    // A hole through the plate: the round rims and their seam come on top, the upright edges stay whole.
    const bore = cad.translate(cad.rotate(cad.makeCylinder(5, 10), { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, -Math.PI / 2), 0, -2, 0);
    const bored = await prepared([...reported(), part(bore, { hole: true })]);
    expect(uprights(bored.edges)).toHaveLength(4);
  }, 120_000);

  it("leaves alone what is set apart on purpose, what is flush already and what does not touch", () => {
    const body = plate();
    expect(flushMove(cad, body, frame())).toBeNull();
    expect(flushMove(cad, body, cad.translate(frame(), 1e-3, 0, 0))).toBeNull();
    expect(flushMove(cad, body, cad.translate(frame(), 10 * FLUSH_NOISE, 0, 0))).toBeNull();
    // One side flush exactly, the other off by the rounding of a size: the flush side stays.
    expect(flushMove(cad, body, box([-50.6, 50.6 + 3e-6], [1, 2], [-30.5, 30.5]))).toBeNull();
    // In one plane with the plate's wall, but far from it.
    expect(flushMove(cad, body, cad.translate(box([-50.6, 50.6], [20, 22], [60, 80]), 2e-6, 0, 0))).toBeNull();
    const move = flushMove(cad, body, cad.translate(frame(), 2e-6, 3e-8, -1e-6))!;
    expect(move[0]).toBeCloseTo(-2e-6, 12);
    expect(move[1]).toBeCloseTo(-3e-8, 12);
    expect(move[2]).toBeCloseTo(1e-6, 12);
  });

  it("puts a tube on a disc round the same axis", async () => {
    const disc = () => cad.makeCylinder(5, 1);
    const tube = () => cad.cut(cad.translate(cad.makeCylinder(5, 1), 0, 0, 1), cad.makeCylinder(4, 9));
    const flush = await prepared([part(disc()), part(tube())]);
    const off = [part(disc()), part(cad.translate(tube(), 2e-6, -1e-6, 0))];
    expect((await prepared(off)).edges).toHaveLength(flush.edges.length);
    expect((await prepared(off, { looseParts: true })).edges.length).toBeGreaterThan(flush.edges.length);
  }, 120_000);
});
