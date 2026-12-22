import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { textDisplayGeometry } from "@/lib/textFill";
import { DEFAULT_TEXT_LAYERS, textLayerShapes } from "@/lib/textLayers";
import { nameTagSource } from "@/lib/editorTextTags";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";

/*
 * A name tag with a cable channel (Discussion #2887) in the STEP file: the bottom layer is an exact body with the
 * channel cut into it, as large as the drawn one.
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

/** The drawn body's volume and box, in the text's own frame. */
function drawn(shape: WorkplaneShape) {
  const geometry = textDisplayGeometry(shape);
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const vertices = Array.from({ length: position.count }, (_, i) => [position.getX(i), position.getY(i), position.getZ(i)] as [number, number, number]);
  const count = (index?.count ?? position.count) / 3;
  const at = (i: number) => (index ? index.getX(i) : i);
  const faces = Array.from({ length: count }, (_, i) => [at(i * 3), at(i * 3 + 1), at(i * 3 + 2)] as [number, number, number]);
  geometry.dispose();
  return Math.abs(closedMeshVolume(vertices, faces));
}

async function stepVolume(shape: WorkplaneShape) {
  const result = await exportShapesToStep([shape]);
  expect(result.skipped).toEqual([]);
  const back = await brepApi.importSTEP(result.blob);
  expect(back.ok).toBe(true);
  const volume = back.ok ? brepApi.measureVolume(back.value) : null;
  expect(volume?.ok).toBe(true);
  return volume?.ok ? volume.value : 0;
}

const word: WorkplaneShape = { id: "t", name: "Tag", kind: "text", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0, width: 60, depth: 14, height: 1.2, size: 60, text: "Anna", font: "Sans" };

describe("a name tag's cable channel in the STEP file", () => {
  it.each([
    ["a usual USB cable", { diameter: 4, grip: 1, play: 0.2 }],
    ["a thick network cable", { diameter: 8, grip: 1.6, play: 0.2 }],
  ])("%s: the bottom layer is exact and has the drawn volume", async (_label, textCable) => {
    const layers = textLayerShapes({ ...word, textCable }, DEFAULT_TEXT_LAYERS);
    const bottom = layers.find((layer) => layer.textCable)!;
    expect(bottom).toBeTruthy();
    const cut = await stepVolume(bottom);
    const whole = await stepVolume({ ...bottom, textCable: undefined });
    const expected = drawn(bottom);
    expect(Math.abs(cut - expected) / expected).toBeLessThan(0.02);
    // The channel is really out of it, and as much as out of the drawn body.
    const removed = whole - cut;
    const drawnRemoved = drawn({ ...bottom, textCable: undefined }) - expected;
    expect(removed).toBeGreaterThan(0);
    expect(Math.abs(removed - drawnRemoved) / drawnRemoved).toBeLessThan(0.02);
  });

  it("cuts through the sharp corners that reach past the box", async () => {
    const layers = DEFAULT_TEXT_LAYERS.map((layer) => (layer.grow ? { ...layer, join: "miter" as const } : layer));
    const source = nameTagSource(word, { text: "K K", letterSize: 10, twoLines: true });
    const bottom = textLayerShapes({ ...source, textCable: { diameter: 4, grip: 1, play: 0.2 } }, layers).find((layer) => layer.textCable)!;
    const whole = { ...bottom, textCable: undefined };
    const removed = (await stepVolume(whole)) - (await stepVolume(bottom));
    const drawnRemoved = drawn(whole) - drawn(bottom);
    // A plug left at an end of the channel is some mm3.
    expect(Math.abs(removed - drawnRemoved)).toBeLessThan(2);
  });

  it("follows a turned, mirrored and raised tag", async () => {
    const bottom = textLayerShapes({ ...word, textCable: { diameter: 4, grip: 1, play: 0.2 } }, DEFAULT_TEXT_LAYERS).find((layer) => layer.textCable)!;
    const moved = { ...bottom, x: 20, z: -5, elevation: 7, rotation: 40, rotationX: 90, mirrorZ: true };
    expect(await stepVolume(moved)).toBeCloseTo(await stepVolume(bottom), 1);
  });
});
