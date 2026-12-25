import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { cadTreatmentInvertsFace } from "@/lib/cadInvertedFaces";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * A fillet or chamfer wider than half the flat face between its edges (#3017): on a capsule 6.2 mm wide, 5 mm round the
 * top came back from the kernel as a "valid" body with the top turned inside out, standing out over it as a lid. It is
 * refused now, so the edge tool offers the search for the largest size, and that search finds half the width.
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
async function ask(request: Omit<CadModifierWorkerRequest, "requestId"> & { type: string }) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  return reply;
}

describe("a fillet or chamfer wider than half the face between its edges", () => {
  it.each([[6.2, 17.6, 8], [10, 20, 20]])("is refused on a capsule %s x %s x %s mm", async (width, depth, height) => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    const radius = width / 2;
    const half = depth / 2 - radius;
    let body = cad.translate(cad.makeBox(width, 2 * half, height), -radius, -half, 0);
    for (const y of [-half, half]) body = cad.fuse(body, cad.translate(cad.makeCylinder(radius, height), 0, y, 0));
    const ready = await ask({ type: "prepare", parts: [{ brep: cad.toBREP(cad.unifySameDomain(body)) }], sharpAngle: 25 });
    if (ready.type !== "ready") throw new Error(`not ready: ${JSON.stringify(ready).slice(0, 200)}`);
    const edgeIds = ready.edges.filter((edge) => edge.points.every((value, index) => index % 3 !== 2 || Math.abs(value - height) < 1e-4)).map((edge) => edge.id);
    expect(edgeIds.length).toBe(4);
    for (const kind of ["fillet", "chamfer"] as const) {
      const preview = async (amount: number) => (await ask({ type: "preview", kind, edgeIds, amount, quality: "draft", chamferAngle: 45 })).type;
      for (const share of [0.5, 0.9, 0.99, 1]) expect(await preview(radius * share), `${kind} ${share} of half the width`).toBe("preview");
      // Not twice the radius: at 10 mm on the second capsule the kernel reads out of its memory in about half of all
      // orders of sizes, with or without the checks asked here, and that says nothing about the face.
      for (const share of [1.05, 1.3, 1.6, 1.9]) expect(await preview(radius * share), `${kind} ${share} of half the width`).toBe("error");
      const found = await ask({ type: "largest", kind, edgeIds, amount: radius * 1.61, chamferAngle: 45 });
      if (found.type !== "largest") throw new Error(`no size: ${JSON.stringify(found).slice(0, 200)}`);
      expect(found.amount).toBeGreaterThanOrEqual(radius - 0.011);
      expect(found.amount).toBeLessThanOrEqual(radius);
    }
    // One picked edge takes the whole outline along, since it runs on smoothly.
    expect((await ask({ type: "preview", kind: "fillet", edgeIds: edgeIds.slice(0, 1), amount: radius * 1.6, quality: "draft", chamferAngle: 45 })).type).toBe("error");
  }, 110_000);

  it("is told on the body itself: one closed edge, a flat chamfer angle, and an edge nobody treated beside it", async () => {
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    const at = (x: number, y: number) => ({ x, y, z: 0 });
    const topEdges = (body: ShapeHandle, height: number) => cad.getSubShapes(body, "edge").filter((edge) => {
      const { first, last } = cad.curveParameters(edge);
      return [first, (first + last) / 2, last].every((param) => Math.abs(cad.curvePointAtParam(edge, param).z - height) < 1e-6);
    });
    // The flat face takes the length of the chamfer, as in the edge tool.
    const topFace = (body: ShapeHandle, edge: ShapeHandle) => cad.getSubShapes(body, "face").find((face) => cad.surfaceType(face) === "plane" && cad.subShapesIndexed(face, edge, "edge")[0] >= 0 && Math.abs(cad.surfaceNormal(face, 0, 0).z) > 0.99)!;
    const treat = (body: ShapeHandle, edges: ShapeHandle[], kind: "fillet" | "chamfer", amount: number, chamferAngle = 45) => {
      const result = kind === "fillet" ? cad.fillet(body, edges, amount) : chamferAngle === 45 ? cad.chamfer(body, edges, amount) : cad.chamferDistAngle(body, edges, amount, chamferAngle, edges.map(() => topFace(body, edges[0])));
      return cadTreatmentInvertsFace(cad, body, edges, result, { kind, amount, chamferAngle });
    };

    const ellipse = cad.extrude(cad.makeFace(cad.makeWire([cad.makeEllipseEdge(at(0, 0), { x: 0, y: 0, z: 1 }, 8.8, 3.1)])), 0, 0, 8);
    expect(treat(ellipse, topEdges(ellipse, 8), "chamfer", 1)).toBe(false);
    expect(treat(ellipse, topEdges(ellipse, 8), "chamfer", 4)).toBe(true);

    // The same on a body with an overhang whose underside lies at that height and is left alone.
    const wall = cad.fuse(cad.translate(cad.makeBox(20, 4, 20), -10, 10, 0), cad.translate(cad.makeBox(20, 4, 4), -10, 6.5, 8));
    const block = cad.getSubShapes(cad.fuse(cad.fuse(wall, cad.translate(cad.makeBox(24, 20, 4), -12, -6, 0)), cad.translate(ellipse, 0, 0, 0)), "solid")[0];
    const rim = topEdges(block, 8).filter((edge) => cad.curveType(edge) === "ellipse");
    expect(rim.length).toBe(1);
    expect(treat(block, rim, "chamfer", 1)).toBe(false);
    expect(treat(block, rim, "chamfer", 3.8)).toBe(true);

    let capsule = cad.translate(cad.makeBox(6.2, 11.4, 8), -3.1, -5.7, 0);
    for (const y of [-5.7, 5.7]) capsule = cad.fuse(capsule, cad.translate(cad.makeCylinder(3.1, 8), 0, y, 0));
    capsule = cad.getSubShapes(cad.unifySameDomain(capsule), "solid")[0];
    expect(treat(capsule, topEdges(capsule, 8), "chamfer", 2.9, 20)).toBe(false);
    expect(treat(capsule, topEdges(capsule, 8), "chamfer", 4.5, 20)).toBe(true);

    // Two slots with a rib 0.2 mm wide between them: its edge lies 1 mm from the outer edge of the first slot.
    let plate = cad.translate(cad.makeBox(20, 20, 10), -10, -10, 0);
    for (const x of [-0.9, 0.1]) plate = cad.cut(plate, cad.translate(cad.makeBox(0.8, 10, 10), x, -5, 0));
    plate = cad.getSubShapes(plate, "solid")[0];
    const outer = topEdges(plate, 10).filter((edge) => {
      const { first, last } = cad.curveParameters(edge);
      const [from, to] = [cad.curvePointAtParam(edge, first), cad.curvePointAtParam(edge, last)];
      return Math.abs(Math.abs(from.x) - 0.9) < 1e-6 && Math.abs(from.x - to.x) < 1e-6;
    });
    expect(outer.length).toBe(2);
    expect(treat(plate, outer, "fillet", 1)).toBe(false);
  }, 110_000);
});
