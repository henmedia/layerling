import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { OcctKernel } from "occt-wasm";
import { describe, expect, it, vi } from "vitest";
import { cadModifierPrimitiveForAnalyticShape } from "@/lib/cadBakeMetadata";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * What the edge tool's worker answers where the kernel refuses (occt-wasm 5.23.1): a variable fillet that is too large
 * said "filletVariable: operation failed" in the kernel's own words, without the edge marked and without the search
 * for the largest size that fits; a scoop the kernel refuses did not mark its edges either. And a cone drawn on its
 * tip with a base radius of 0, which the worker built as a full cylinder of its width.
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

function meshVolume(positions: ArrayLike<number>, indices: ArrayLike<number>) {
  let volume = 0;
  for (let index = 0; index < indices.length; index += 3) {
    const [a, b, c] = [indices[index] * 3, indices[index + 1] * 3, indices[index + 2] * 3];
    volume += (positions[a] * (positions[b + 1] * positions[c + 2] - positions[b + 2] * positions[c + 1])
      - positions[a + 1] * (positions[b] * positions[c + 2] - positions[b + 2] * positions[c])
      + positions[a + 2] * (positions[b] * positions[c + 1] - positions[b + 1] * positions[c])) / 6;
  }
  return volume;
}

describe("refusals and a cone on its tip in the edge tool's worker", () => {
  it("answers a refused variable fillet and a refused scoop with the edges marked", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const { cadModifierSizeRefusal, cadModifierUserErrorMessage } = await import("@/lib/cadModifierRuntime");
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });

    const box = await ask({ type: "prepare", parts: [{ brep: cad.toBREP(cad.makeBox(10, 10, 10)) }], sharpAngle: 25 });
    if (box.type !== "ready") throw new Error(`not ready: ${JSON.stringify(box).slice(0, 200)}`);
    const edge = box.edges[0].id;
    // Far wider than the box: the kernel refuses it.
    const variable = await ask({ type: "preview", kind: "fillet", edgeIds: [edge], amount: 30, endAmount: 60, quality: "draft", chamferAngle: 45 });
    if (variable.type !== "error") throw new Error("a fillet wider than the box went through");
    expect(variable.message).not.toContain("filletVariable");
    expect(cadModifierSizeRefusal(variable.message)).toBe(true);
    expect(cadModifierUserErrorMessage(variable.message)).not.toBe(variable.message.replace("cannot", "can not"));
    expect(variable.failedEdgeIds).toEqual([edge]);
    // A size that fits still goes through.
    expect((await ask({ type: "preview", kind: "fillet", edgeIds: [edge], amount: 1, endAmount: 2, quality: "draft", chamferAngle: 45 })).type).toBe("preview");

    // A scoop on a cylinder's rim wider than the cylinder: the kernel's words stay, for the panel to translate, and the rim is marked.
    const cylinder = await ask({ type: "prepare", parts: [{ brep: cad.toBREP(cad.makeCylinder(5, 20)) }], sharpAngle: 25 });
    if (cylinder.type !== "ready") throw new Error("not ready");
    const rim = cylinder.edges.filter((entry) => {
      const zs: number[] = [];
      for (let index = 2; index < entry.points.length; index += 3) zs.push(entry.points[index]);
      return zs.length > 2 && zs.every((z) => Math.abs(z - 20) < 1e-4);
    }).map((entry) => entry.id);
    expect(rim.length).toBeGreaterThan(0);
    const scoop = await ask({ type: "preview", kind: "fillet", concave: true, edgeIds: rim, amount: 10, quality: "draft", chamferAngle: 45 });
    if (scoop.type !== "error") throw new Error("a scoop wider than the cylinder went through");
    expect(scoop.message).toContain("filletConcave:");
    expect(cadModifierUserErrorMessage(scoop.message)).not.toContain("filletConcave");
    expect(scoop.failedEdgeIds?.length).toBeGreaterThan(0);
    expect(scoop.failedEdgeIds!.every((id) => rim.includes(id))).toBe(true);
  }, 300_000);

  it("builds a cone with a base radius of 0 on its tip, not as a cylinder of its width", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const cone = (fields: Partial<WorkplaneShape>): WorkplaneShape => ({ id: "c", name: "Cone", kind: "cone", color: "#6e2786", x: 0, z: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 20, sides: 96, ...fields });
    const volumeOf = async (shape: WorkplaneShape) => {
      const primitive = cadModifierPrimitiveForAnalyticShape(shape);
      if (!primitive) throw new Error("no primitive");
      const ready = await ask({ type: "prepare", parts: [{ primitive }], sharpAngle: 25, faces: true, faceMesh: true });
      if (ready.type !== "ready") throw new Error(`not ready: ${JSON.stringify(ready).slice(0, 200)}`);
      const mesh = ready.faces!.mesh;
      return { volume: Math.abs(meshVolume(mesh.positions, mesh.indices)), primitive, positions: mesh.positions };
    };
    const coneVolume = (Math.PI / 3) * 100 * 20;
    // On its tip: a third of the cylinder, and its tip at the bottom.
    const tip = await volumeOf(cone({ baseRadius: 0, topRadius: 10 }));
    expect(tip.primitive).toMatchObject({ kind: "cone", baseRadius: 0, topRadius: 10 });
    expect(tip.volume / coneVolume).toBeGreaterThan(0.99);
    expect(tip.volume / coneVolume).toBeLessThan(1.001);
    let lowest = Infinity;
    let radiusAtLowest = 0;
    for (let index = 0; index < tip.positions.length; index += 3) {
      if (tip.positions[index + 1] < lowest - 1e-6) {
        lowest = tip.positions[index + 1];
        radiusAtLowest = Math.hypot(tip.positions[index], tip.positions[index + 2]);
      }
    }
    expect(radiusAtLowest).toBeLessThan(1e-6);
    // The top radius counts in millimetres, as the mesh is drawn, whatever the width says.
    const narrow = await volumeOf(cone({ baseRadius: 0, topRadius: 6 }));
    expect(narrow.volume / ((Math.PI / 3) * 36 * 20)).toBeGreaterThan(0.99);
    // A cone the usual way up, a truncated one and one without radii of its own are as before.
    expect((await volumeOf(cone({ baseRadius: 10, topRadius: 0 }))).primitive).toMatchObject({ baseRadius: 10, topRadius: 0 });
    expect((await volumeOf(cone({ baseRadius: 5, topRadius: 2 }))).primitive).toMatchObject({ baseRadius: 10, topRadius: 4 });
    expect((await volumeOf(cone({ topRadius: 3 }))).primitive).toMatchObject({ baseRadius: 10, topRadius: 3 });
    // Neither end with a radius is no body.
    expect(cadModifierPrimitiveForAnalyticShape(cone({ baseRadius: 0, topRadius: 0 }))).toBeNull();
  }, 300_000);
});
