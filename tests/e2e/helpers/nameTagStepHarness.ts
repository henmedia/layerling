import { expect } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import manifoldModule from "manifold-3d";
import type { TagBack, TextLayer, WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { textDisplayGeometry } from "@/lib/textFill";
import { DEFAULT_TEXT_LAYERS, textLayerShapes, type TagFlush } from "@/lib/textLayers";
import { nameTagSource } from "@/lib/editorTextTags";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { textHasEdge } from "@/lib/textEdge";

export function installNameTagWindow() {
  (globalThis as unknown as { window: unknown }).window = {
    location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
  };
}

export async function initNameTagStepRuntime() {
  const { exportShapesToStep } = await import("@/lib/stepExport");
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  const brepApi = await loadBrepWithOcct();
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
  return { exportShapesToStep, brepApi };
}

export type NameTagStepCtx = Awaited<ReturnType<typeof initNameTagStepRuntime>>;

export function drawn(shape: WorkplaneShape) {
  const geometry = textDisplayGeometry(shape);
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const vertices = Array.from({ length: position.count }, (_, i) => [position.getX(i), position.getY(i), position.getZ(i)] as [number, number, number]);
  const count = (index?.count ?? position.count) / 3;
  const faces = Array.from({ length: count }, (_, f) => [0, 1, 2].map((c) => (index ? index.getX(f * 3 + c) : f * 3 + c)) as [number, number, number]);
  return closedMeshVolume(vertices, faces);
}

export async function stepVolume(ctx: NameTagStepCtx, shape: WorkplaneShape) {
  const result = await ctx.exportShapesToStep([shape]);
  expect(result.skipped).toEqual([]);
  const imported = await ctx.brepApi.importSTEP(result.blob);
  if (!imported.ok) throw new Error(String(imported.error.message));
  return ctx.brepApi.getSolids(imported.value).reduce((sum, solid) => {
    const volume = ctx.brepApi.measureVolume(solid);
    if (!volume.ok) throw new Error(String(volume.error.message));
    return sum + volume.value;
  }, 0);
}

export const word = { id: "n", name: "Anna", kind: "text", color: "#ffffff", x: 0, z: 0, width: 50, depth: 14, size: 50, height: 5, rotation: 0, text: "Anna", font: "Sans" } as WorkplaneShape;
export const back: TagBack = { text: "Hi 4", size: 8, font: "Sans", depth: 0.6 };

export const tag = (options: { layers?: readonly TextLayer[]; flush?: TagFlush; back?: TagBack; more?: Partial<WorkplaneShape>; keyring?: boolean } = {}) =>
  textLayerShapes(
    { ...nameTagSource(word, { text: "Anna", letterSize: 14 }), ...options.more },
    options.layers ?? DEFAULT_TEXT_LAYERS,
    [],
    options.keyring ? { side: "left", diameter: 4 } : null,
    options.flush ?? null,
    options.back ?? null,
  );

export const text = (more: Partial<WorkplaneShape>) => ({ ...word, width: 60, size: 60, height: 3, ...more }) as WorkplaneShape;

/** Every layer is in the file, and each as large as drawn: within 1 % and, for the letters' curves, 3 mm3. */
export async function expectAllLayers(ctx: NameTagStepCtx, layers: WorkplaneShape[]) {
  for (const layer of layers) {
    const mesh = drawn(layer);
    expect(Math.abs((await stepVolume(ctx, layer)) - mesh)).toBeLessThan(Math.min(3, mesh * 0.01) + 0.05);
  }
}

/** The edged body in the file is the drawn one to about one percent (its outlines are simplified by 0.02 mm), and less than the plain letters. */
export async function expectEdge(ctx: NameTagStepCtx, shape: WorkplaneShape) {
  expect(textHasEdge(shape)).toBe(true);
  const plain = { ...shape, textEdge: undefined };
  const mesh = drawn(shape);
  const removed = drawn(plain) - mesh;
  expect(removed).toBeGreaterThan(1);
  const edged = await stepVolume(ctx, shape);
  expect(Math.abs(edged - mesh)).toBeLessThan(mesh * 0.01 + 0.5);
  expect((await stepVolume(ctx, plain)) - edged).toBeGreaterThan(removed * 0.5);
}
