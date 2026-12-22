import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import manifoldModule from "manifold-3d";
import type { TagBack, TextLayer, WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { textDisplayGeometry } from "@/lib/textFill";
import { DEFAULT_TEXT_LAYERS, textLayerShapes, type TagFlush } from "@/lib/textLayers";
import { nameTagSource } from "@/lib/editorTextTags";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";

/*
 * Name tag layers that are more than raised letters - the pocket of a flat inlay (#215), text sunk into the back and
 * its fill - reach the STEP file as exact bodies, as large as the drawn ones.
 */

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let brepApi: Awaited<ReturnType<typeof import("@/lib/brepKernel").loadBrepWithOcct>>;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  brepApi = await loadBrepWithOcct();
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

function drawn(shape: WorkplaneShape) {
  const geometry = textDisplayGeometry(shape);
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const vertices = Array.from({ length: position.count }, (_, i) => [position.getX(i), position.getY(i), position.getZ(i)] as [number, number, number]);
  const count = (index?.count ?? position.count) / 3;
  const faces = Array.from({ length: count }, (_, f) => [0, 1, 2].map((c) => (index ? index.getX(f * 3 + c) : f * 3 + c)) as [number, number, number]);
  return closedMeshVolume(vertices, faces);
}

async function stepVolume(shape: WorkplaneShape) {
  const result = await exportShapesToStep([shape]);
  expect(result.skipped).toEqual([]);
  const imported = await brepApi.importSTEP(result.blob);
  if (!imported.ok) throw new Error(String(imported.error.message));
  return brepApi.getSolids(imported.value).reduce((sum, solid) => {
    const volume = brepApi.measureVolume(solid);
    if (!volume.ok) throw new Error(String(volume.error.message));
    return sum + volume.value;
  }, 0);
}

const word = { id: "n", name: "Anna", kind: "text", color: "#ffffff", x: 0, z: 0, width: 50, depth: 14, size: 50, height: 5, rotation: 0, text: "Anna", font: "Sans" } as WorkplaneShape;
const back: TagBack = { text: "Hi 4", size: 8, font: "Sans", depth: 0.6 };
const tag = (options: { layers?: readonly TextLayer[]; flush?: TagFlush; back?: TagBack; more?: Partial<WorkplaneShape>; keyring?: boolean } = {}) =>
  textLayerShapes(
    { ...nameTagSource(word, { text: "Anna", letterSize: 14 }), ...options.more },
    options.layers ?? DEFAULT_TEXT_LAYERS,
    [],
    options.keyring ? { side: "left", diameter: 4 } : null,
    options.flush ?? null,
    options.back ?? null,
  );

/** Every layer is in the file, and each as large as drawn: within 1 % and, for the letters' curves, 3 mm3. */
async function expectAllLayers(layers: WorkplaneShape[]) {
  for (const layer of layers) {
    const mesh = drawn(layer);
    expect(Math.abs((await stepVolume(layer)) - mesh)).toBeLessThan(Math.min(3, mesh * 0.01) + 0.05);
  }
}

describe("name tag layers in a STEP file", () => {
  it("cuts the pocket of a flat inlay, through a middle layer and into the bottom one", async () => {
    await expectAllLayers(tag({ flush: { depth: 0.8 } }));
  });

  it("cuts the pocket beside a key ring, with the cable channel and on a plate", async () => {
    await expectAllLayers(tag({ flush: { depth: 0.8 }, keyring: true }));
    await expectAllLayers(tag({ flush: { depth: 0.8 }, more: { textCable: { diameter: 4, grip: 1, play: 0.2 } } }));
    const plated = DEFAULT_TEXT_LAYERS.map((layer, index) => (index === 1 ? { ...layer, plate: true } : layer));
    await expectAllLayers(tag({ flush: { depth: 0.8 }, layers: plated }));
  });

  it("sinks the text on the back into the underside, with and without a flat inlay", async () => {
    const whole = tag();
    const sunk = tag({ back });
    await expectAllLayers(sunk);
    const last = sunk.length - 1;
    expect((await stepVolume(whole[last])) - (await stepVolume(sunk[last]))).toBeGreaterThan(10);
    await expectAllLayers(tag({ back, flush: { depth: 0.8 } }));
  });

  it("builds the coloured fill of the back text", async () => {
    const layers = tag({ back: { ...back, fill: "#ff0000" } });
    expect(layers.some((layer) => layer.textBackFill)).toBe(true);
    await expectAllLayers(layers);
  });

  it("leaves the layers of a flat inlay beside each other, not inside each other", async () => {
    const result = await exportShapesToStep(tag({ flush: { depth: 0.8 } }));
    const imported = await brepApi.importSTEP(result.blob);
    if (!imported.ok) throw new Error(String(imported.error.message));
    const solids = brepApi.getSolids(imported.value);
    const volume = (solid: (typeof solids)[number]) => {
      const measured = brepApi.measureVolume(solid);
      return measured.ok ? measured.value : NaN;
    };
    const whole = solids.reduce((sum, solid) => sum + volume(solid), 0);
    const joined = brepApi.fuseAll(solids as Parameters<typeof brepApi.fuseAll>[0]);
    if (!joined.ok) throw new Error(String(joined.error.message));
    const fused = brepApi.getSolids(joined.value).reduce((sum, solid) => sum + volume(solid), 0);
    expect(Math.abs(whole - fused)).toBeLessThan(2);
  });

  it("cuts the cable channel through the back text's fill, and takes no depth for none", async () => {
    await expectAllLayers(tag({ back: { ...back, fill: "#ff0000" }, more: { textCable: { diameter: 4, grip: 1, play: 0.2 } } }));
    const [thin] = tag({ back }).slice(-1);
    const flat = { ...thin, textBack: { ...thin.textBack!, depth: 0 } };
    const faces = async (shape: WorkplaneShape) => {
      const imported = await brepApi.importSTEP((await exportShapesToStep([shape])).blob);
      if (!imported.ok) throw new Error(String(imported.error.message));
      return brepApi.getFaces(imported.value).length;
    };
    expect(await faces(flat)).toBe(await faces({ ...flat, textBack: undefined }));
  });

  it("writes no empty body for a layer the pocket takes away whole", async () => {
    const same = [DEFAULT_TEXT_LAYERS[0], { ...DEFAULT_TEXT_LAYERS[0], color: "#ff0000" }, DEFAULT_TEXT_LAYERS[2]];
    const layers = tag({ layers: same, flush: { depth: 0.8 } });
    const result = await exportShapesToStep(layers);
    expect(result.skipped.map((entry) => entry.reason)).toEqual(["nothing is left of this name tag layer"]);
  });

  it("keeps the pocket in place on a turned and mirrored tag", async () => {
    const layers = tag({ flush: { depth: 0.8 } }).map((layer) => ({ ...layer, x: 20, z: -7, rotation: 35, rotationX: 90, mirrorX: true }));
    await expectAllLayers(layers);
  });
});
