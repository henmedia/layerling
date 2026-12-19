import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { layeredTextShape, textLayerStack } from "@/lib/editorTextTags";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { NAME_TAG_LAYERS } from "@/lib/nameTag";
import { loadTextFonts } from "@/lib/textFonts";
import { textLayerShapes, textLayersOf, type NameTagKeyring } from "@/lib/textLayers";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const baseText = (overrides: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "t",
  name: "Name",
  kind: "text",
  color: "#ffffff",
  x: 0,
  z: 0,
  elevation: 0,
  rotation: 0,
  width: 60,
  depth: 20,
  height: 1.2,
  size: 60,
  text: "Name",
  font: "Sans",
  ...overrides,
} as WorkplaneShape);

describe("Audit gp19-39: mirrored name tag layers keep place and order on rebuild", () => {
  it.each<[string, Partial<WorkplaneShape>, NameTagKeyring]>([
    ["mirrorX with left keyring", { mirrorX: true }, { side: "left", diameter: 4 }],
    ["mirrorZ with top keyring", { mirrorZ: true }, { side: "top", diameter: 4 }],
    ["mirrorY with left keyring", { mirrorY: true }, { side: "left", diameter: 4 }],
    ["mirrorX + mirrorY + mirrorZ with rotation and left keyring", { mirrorX: true, mirrorY: true, mirrorZ: true, rotation: 30 }, { side: "left", diameter: 4 }],
    ["unmirrored with left keyring (invariance)", {}, { side: "left", diameter: 4 }],
  ])("%s", (_label, mirrorPatch, keyring) => {
    const tag = layeredTextShape(baseText(), NAME_TAG_LAYERS, [], "tag", { locked: false, hidden: false, name: "Name" }, undefined, keyring);
    const mirrored = { ...tag, ...mirrorPatch } as WorkplaneShape;
    const placed = restoreGroupedChildren(mirrored);
    const stack = textLayerStack(mirrored)!;
    const rebuilt = textLayerShapes(stack.source, stack.layers, stack.ids, stack.keyring, stack.flush, stack.back, stack.keyring2);

    expect(rebuilt).toHaveLength(placed.length);
    for (let i = 0; i < placed.length; i += 1) {
      expect(rebuilt[i].x).toBeCloseTo(placed[i].x, 2);
      expect(rebuilt[i].z).toBeCloseTo(placed[i].z, 2);
      expect(rebuilt[i].elevation ?? 0).toBeCloseTo(placed[i].elevation ?? 0, 2);
      expect(rebuilt[i].height).toBeCloseTo(placed[i].height, 6);
    }

    // Re-reading the rebuilt bundle gives the same layer stack and order.
    const reread = textLayersOf(rebuilt)!;
    expect(reread.layers.map((layer) => layer.height)).toEqual(NAME_TAG_LAYERS.map((layer) => layer.height));
  });

  it("keeps tag back fill on the outer face of a mirrorY name tag", () => {
    const tag = layeredTextShape(baseText(), NAME_TAG_LAYERS, [], "tag", { locked: false, hidden: false, name: "Name" }, undefined, { side: "left", diameter: 4 }, null, { text: "HI", size: 4, depth: 0.4, fill: "#123456" });
    const mirrored = { ...tag, mirrorY: true } as WorkplaneShape;
    const placed = restoreGroupedChildren(mirrored);
    const stack = textLayerStack(mirrored)!;
    const rebuilt = textLayerShapes(stack.source, stack.layers, stack.ids, stack.keyring, stack.flush, stack.back, stack.keyring2);

    const placedFill = placed.find((part) => part.textBackFill)!;
    const rebuiltFill = rebuilt.find((part) => part.textBackFill)!;
    expect(rebuiltFill.x).toBeCloseTo(placedFill.x, 2);
    expect(rebuiltFill.z).toBeCloseTo(placedFill.z, 2);
    expect(rebuiltFill.elevation ?? 0).toBeCloseTo(placedFill.elevation ?? 0, 2);
  });
});
