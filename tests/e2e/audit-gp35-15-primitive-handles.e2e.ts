import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { OcctKernel } from "occt-wasm";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierPrimitiveForAnalyticShape } from "@/lib/cadBakeMetadata";
import { canonicalizeShape } from "@/lib/workplaneShapes";

const { kernels } = await vi.hoisted(async () => ({ kernels: [] as OcctKernel[] }));

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => {
  const { dirname } = await import("node:path");
  const { fileURLToPath, pathToFileURL } = await import("node:url");
  const dir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
  return {
    ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
    CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(dir).href,
  };
});

vi.mock("occt-wasm", async (importOriginal) => {
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const dir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = (async (options: object) => {
    const made = await init({ ...options, wasm: join(dir, "occt-wasm.wasm") });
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
async function ask<T extends Omit<CadModifierWorkerRequest, "requestId">>(request: T) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await workerSelf.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply from cadModifier worker");
  return { id, reply };
}

function primitivePart(shape: WorkplaneShape): CadModifierMeshPart {
  const primitive = cadModifierPrimitiveForAnalyticShape(shape);
  if (!primitive) throw new Error(`Expected analytic primitive for ${shape.kind}`);
  return { hole: Boolean(shape.hole), primitive };
}

function makeShape(id: string, kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape>): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind,
    color: "#4a90d9",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    ...extra,
  });
}

describe("Audit gp35-15: reconstructPrimitiveSolid releases untransformed OCCT handles", () => {
  it("leaks zero OCCT handles when preparing transformed primitives and multi-primitive groups", async () => {
    void dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
    void join;
    void pathToFileURL;
    await import("@/workers/cadModifier.worker");
    const getCad = () => kernels[kernels.length - 1];

    const primitives: WorkplaneShape[] = [
      makeShape("box-tr", "box", { width: 24, depth: 18, height: 14, x: 8, z: -4, rotation: 30 }),
      makeShape("cyl-tr", "cylinder", { width: 20, depth: 20, height: 18, x: -6, z: 5, elevation: 2 }),
      makeShape("cone-tr", "cone", { width: 24, depth: 24, height: 20, baseRadius: 12, topRadius: 5, x: 4, z: 4, rotation: 15 }),
      makeShape("sphere-tr", "sphere", { width: 20, depth: 20, height: 20, x: 3, z: -2, elevation: 5 }),
      makeShape("torus-tr", "torus", { width: 30, depth: 30, height: 8, torusTube: 4, size: 30, x: 5, z: -3, rotation: 45 }),
    ];

    for (const shape of primitives) {
      const prep = await ask({ type: "prepare", parts: [primitivePart(shape)], sharpAngle: 25 });
      expect(prep.reply.type).toBe("ready");
      const cad = getCad();
      const afterPrepare = cad.shapeCount;
      const ex = await ask({ type: "preview", sessionId: prep.id, kind: "exact", edgeIds: [], amount: 1, quality: "draft", chamferAngle: 45 });
      expect(ex.reply.type).toBe("preview");
      if (ex.reply.type === "preview") {
        const mark = cad.checkpoint();
        const solid = cad.fromBREP(ex.reply.brep);
        const trueEdgeCount = cad.subShapeCount(solid, "edge");
        cad.releaseSince(mark);
        // Session holds only baseShape (1 handle) + its retained edge handles.
        expect(afterPrepare).toBe(1 + trueEdgeCount);
      }
      expect(cad.shapeCount).toBe(afterPrepare);
    }

    // Group of 6 separate transformed boxes: previously leaked 6 untransformed solid handles for the whole session.
    const boxes = Array.from({ length: 6 }, (_, i) =>
      primitivePart(makeShape(`b-${i}`, "box", { width: 10, depth: 10, height: 10 + i, x: i * 16, z: (i % 2) * 4, rotation: i * 15 })),
    );
    const groupPrep = await ask({ type: "prepare", parts: boxes, sharpAngle: 25 });
    expect(groupPrep.reply.type).toBe("ready");
    const cad = getCad();
    const groupHandles = cad.shapeCount;
    const groupExact = await ask({ type: "preview", sessionId: groupPrep.id, kind: "exact", edgeIds: [], amount: 1, quality: "draft", chamferAngle: 45 });
    expect(groupExact.reply.type).toBe("preview");
    if (groupExact.reply.type === "preview") {
      const mark = cad.checkpoint();
      const body = cad.fromBREP(groupExact.reply.brep);
      const trueEdgeCount = cad.subShapeCount(body, "edge");
      const solidCount = cad.subShapeCount(body, "solid");
      cad.releaseSince(mark);
      // Session holds baseShape (+ baseSolids if compound) + retained edges; zero leaked untransformed box handles.
      const expectedBase = solidCount > 1 ? 1 + solidCount : 1;
      expect(groupHandles).toBe(expectedBase + trueEdgeCount);
    }

    await ask({ type: "dispose" });
    expect(getCad().shapeCount).toBe(0);
  }, 120_000);
});
