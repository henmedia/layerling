import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { CANNOT_HOLLOW_MESSAGE, pulleyShellPlanOf } from "@/lib/cadShell";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";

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
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(dir, "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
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
  const t0 = performance.now();
  await self.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const ms = Math.round(performance.now() - t0);
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  return { reply, ms };
}

function meshToBuffers(mesh: MeshData) {
  const positions = new Float32Array(mesh.vertices.length * 3);
  for (let i = 0; i < mesh.vertices.length; i += 1) {
    positions[i * 3] = mesh.vertices[i][0];
    positions[i * 3 + 1] = mesh.vertices[i][1];
    positions[i * 3 + 2] = mesh.vertices[i][2];
  }
  const indices = new Uint32Array(mesh.faces.length * 3);
  for (let i = 0; i < mesh.faces.length; i += 1) {
    indices[i * 3] = mesh.faces[i][0];
    indices[i * 3 + 1] = mesh.faces[i][1];
    indices[i * 3 + 2] = mesh.faces[i][2];
  }
  return { positions, indices };
}

function pictureFramePart(settings: PictureFrameSettings): CadModifierMeshPart {
  const asset = toolbarShapeAssets.find((a) => a.kind === "pictureFrame")!;
  const shape = { ...makeShapeFromAsset(asset), ...pictureFrameNaturalSize(settings), pictureFrame: settings, hole: false };
  const mesh = meshForShape(shape);
  const { positions, indices } = meshToBuffers(mesh);
  const enclosure = cadModifierEnclosureForShape(shape);
  return {
    positions,
    indices,
    hole: false,
    ...(enclosure ? { enclosure } : {}),
  };
}

describe("Audit gp30-08: cadModifier worker refuses multi-solid bodies whose pulleyShellPlan is refuse", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("refuses hinged and turn-button picture frames at once instead of shelling every solid, while single rectangular frames still hollow", async () => {
    void dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
    await import("@/workers/cadModifier.worker");

    for (const settings of [{ pictures: "hinge" }, { turnButtons: "one" }] as PictureFrameSettings[]) {
      const part = pictureFramePart(settings);
      expect(pulleyShellPlanOf([part])).toEqual({ kind: "refuse" });

      const prep = await ask({ type: "prepare", parts: [part], sharpAngle: 20 });
      expect(prep.reply.type).toBe("ready");
      if (prep.reply.type === "ready") {
        // Confirm these frames actually produce multiple solids (which previously bypassed baseSolids.length === 1).
        const owners = new Set(prep.reply.edges.map((e) => e.owner));
        expect(owners.size).toBeGreaterThan(1);
      }

      const preview = await ask({
        type: "preview",
        kind: "shell",
        edgeIds: [],
        amount: 2,
        shellOpenings: "top",
        shellEdges: "sharp",
      });
      expect(preview.reply.type).toBe("error");
      if (preview.reply.type === "error") {
        expect(preview.reply.message).toBe(CANNOT_HOLLOW_MESSAGE);
      }
      expect(preview.ms).toBeLessThan(1000);
      await ask({ type: "dispose" });
    }

    // Control 1: a plain single rectangular picture frame still hollows cleanly.
    const plain = pictureFramePart({ pictures: "single", hangers: "none", turnButtons: "none", outline: "rect" });
    const prepPlain = await ask({ type: "prepare", parts: [plain], sharpAngle: 20 });
    expect(prepPlain.reply.type).toBe("ready");
    const previewPlain = await ask({
      type: "preview",
      kind: "shell",
      edgeIds: [],
      amount: 1.5,
      shellOpenings: "top",
      shellEdges: "sharp",
    });
    expect(previewPlain.reply.type).toBe("preview");
    await ask({ type: "dispose" });

    // Control 2: a multi-solid group of two plain boxes still hollows cleanly.
    const boxAsset = toolbarShapeAssets.find((a) => a.kind === "box")!;
    const boxParts: CadModifierMeshPart[] = [-30, 30].map((x) => {
      const box = { ...makeShapeFromAsset(boxAsset), x, z: 0, width: 20, depth: 20, height: 20, hole: false };
      const { positions, indices } = meshToBuffers(meshForShape(box));
      return { positions, indices, hole: false };
    });
    expect(pulleyShellPlanOf(boxParts)).toBeNull();
    const prepBoxes = await ask({ type: "prepare", parts: boxParts, sharpAngle: 20 });
    expect(prepBoxes.reply.type).toBe("ready");
    const previewBoxes = await ask({
      type: "preview",
      kind: "shell",
      edgeIds: [],
      amount: 2,
      shellOpenings: "top",
      shellEdges: "sharp",
    });
    expect(previewBoxes.reply.type).toBe("preview");
    await ask({ type: "dispose" });
  }, 30_000);
});
