import { beforeAll, describe, expect, it } from "vitest";
import { layeredTextShape, recoloredTagLayers, textLayerStack, iconLayerStack } from "@/lib/editorTextTags";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_TEXT_LAYERS, type TextLayer } from "@/lib/textLayers";
import { iconLayerProfile, ICON_TAG_LAYERS } from "@/lib/iconTag";
import { groupedShape } from "@/lib/editorBooleans";
import { localIdBase } from "@/lib/localIds";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { SketchPoint, SketchProfile, SketchSegment, TagBack, WorkplaneShape } from "@/types/layerling";

const squareProfile = (size = 40): SketchProfile => {
  const half = size / 2;
  const points: SketchPoint[] = [
    { id: "a", x: -half, z: -half },
    { id: "b", x: half, z: -half },
    { id: "c", x: half, z: half },
    { id: "d", x: -half, z: half },
  ];
  const segments: SketchSegment[] = points.map((p, i) => ({
    id: `s${i}`,
    kind: "line",
    startId: p.id,
    endId: points[(i + 1) % points.length].id,
  }));
  return { points, segments };
};

const baseText = (overrides: Partial<WorkplaneShape> = {}): WorkplaneShape =>
  canonicalizeShape({
    id: "txt-1",
    name: "Tag",
    kind: "text",
    color: "#ffffff",
    x: 0,
    z: 0,
    elevation: 0,
    width: 50,
    depth: 12,
    height: 1.2,
    size: 50,
    rotation: 0,
    text: "Anna",
    font: "Sans",
    ...overrides,
  });

const layers: TextLayer[] = DEFAULT_TEXT_LAYERS.map((l) => (l.silhouette ? { ...l, height: 3 } : l));
const back: TagBack = { text: "06 30", size: 4, depth: 0.8, fill: "#ffffff" };

beforeAll(async () => {
  await loadTextFonts();
});

describe("Audit gp19-39: recoloring tag layers keeps back-text fill color", () => {
  it("gives a bundled name tag's back fill a distinct localIdBase and keeps its color on bottom recolor", () => {
    const initial = layeredTextShape(baseText(), layers, [], "tag-1", { locked: false, hidden: false, name: "Tag" }, "Anna", { side: "left", diameter: 4 });
    const stack1 = textLayerStack(initial)!;
    const withBack = layeredTextShape(
      stack1.source,
      stack1.layers,
      stack1.ids,
      initial.id,
      initial,
      stack1.source.text,
      stack1.keyring,
      stack1.flush,
      back,
      stack1.keyring2,
    );
    const stack2 = textLayerStack(withBack)!;
    const bottomBefore = withBack.groupedShapes!.find((part) => part.textBack && !part.textBackFill)!;
    const fillBefore = withBack.groupedShapes!.find((part) => part.textBackFill)!;
    expect(localIdBase(fillBefore.id)).not.toBe(localIdBase(bottomBefore.id));

    const recolored = recoloredTagLayers(
      withBack,
      stack2.ids,
      stack2.layers.map((layer, index) => (index === stack2.layers.length - 1 ? { ...layer, color: "#00ff00" } : layer)),
    );
    const bottomAfter = recolored.groupedShapes!.find((part) => part.textBack && !part.textBackFill)!;
    const fillAfter = recolored.groupedShapes!.find((part) => part.textBackFill)!;
    expect(bottomAfter.color).toBe("#00ff00");
    expect(fillAfter.color).toBe("#ffffff");
  });

  it("keeps the back fill color of an already-saved name tag or icon tag whose fill id collided with the bottom layer", () => {
    const initial = layeredTextShape(baseText(), layers, [], "tag-2", { locked: false, hidden: false, name: "Tag" }, "Anna");
    const stack1 = textLayerStack(initial)!;
    const withBack = layeredTextShape(stack1.source, stack1.layers, stack1.ids, initial.id, initial, stack1.source.text, null, null, back, null);
    const stack2 = textLayerStack(withBack)!;
    const recoloredName = recoloredTagLayers(
      withBack,
      stack2.ids,
      stack2.layers.map((layer, index) => (index === stack2.layers.length - 1 ? { ...layer, color: "#00aa00" } : layer)),
    );
    expect(recoloredName.groupedShapes!.find((part) => part.textBack && !part.textBackFill)!.color).toBe("#00aa00");
    expect(recoloredName.groupedShapes!.find((part) => part.textBackFill)!.color).toBe("#ffffff");

    const area = squareProfile(40);
    const top = canonicalizeShape({ id: "l1-ungroup-111", name: "Icon 1", kind: "mesh", color: "#ffffff", x: 0, z: 0, elevation: 3, width: 40, depth: 40, height: 1.2, size: 40, rotation: 0, sketchProfile: iconLayerProfile(area, ICON_TAG_LAYERS[0]) });
    const bottom = canonicalizeShape({ id: "l2-ungroup-222", name: "Icon 2", kind: "mesh", color: "#2b2b2b", x: 0, z: 0, elevation: 0, width: 46, depth: 46, height: 3, size: 46, rotation: 0, sketchProfile: iconLayerProfile(area, ICON_TAG_LAYERS[2], undefined, undefined, back) });
    const fill = canonicalizeShape({ id: "l2-ungroup-222-back", name: "Icon back", kind: "mesh", color: "#ffffff", x: 0, z: 0, elevation: 0, width: 10, depth: 5, height: 0.8, size: 10, rotation: 0, sketchProfile: iconLayerProfile(area, ICON_TAG_LAYERS[2], undefined, undefined, back, true) });
    const bundled = canonicalizeShape({ ...groupedShape([top, bottom, fill])!, id: "itag", groupOperation: "bundle", layeredIcon: true });
    const iconStack = iconLayerStack(bundled)!;
    const recoloredIcon = recoloredTagLayers(
      bundled,
      iconStack.ids,
      iconStack.layers.map((layer, index) => (index === iconStack.layers.length - 1 ? { ...layer, color: "#ff00ff" } : layer)),
    );
    expect(recoloredIcon.groupedShapes!.find((part) => part.sketchProfile?.back && !part.sketchProfile?.backFill)!.color).toBe("#ff00ff");
    expect(recoloredIcon.groupedShapes!.find((part) => part.sketchProfile?.backFill)!.color).toBe("#ffffff");
  });
});
