import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { nameTagFinishedWidth, nameTagLetterSizeFor, textLetterSize, textLetterSizePatch } from "@/lib/nameTag";
import { loadTextFonts } from "@/lib/textFonts";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { DEFAULT_TEXT_LAYERS, textLayerShapes, textLayersOf, type TextLayer } from "@/lib/textLayers";
import type { WorkplaneShape } from "@/types/layerling";

// The name tag card's finished width: the bottom layer's, without the key ring tab, set by making the letters bigger or smaller.
beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const text = (overrides: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "t", name: "Text", kind: "text", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 60, depth: 20, height: 1.2, size: 60, text: "Dave Smith", font: "Sans", ...overrides,
});

describe("a name tag's finished width", () => {
  const layerSets: TextLayer[][] = [
    DEFAULT_TEXT_LAYERS,
    DEFAULT_TEXT_LAYERS.map((layer, index) => ({ ...layer, grow: index === 0 ? 0 : index * 2.5, ...(index === 2 ? { join: "miter" as const } : {}) })),
  ];

  it("is the letters' width and twice the widest layer's extra width, and the letter size that gives a width follows from it", () => {
    layerSets.forEach((layers) => {
      const base = { ...text(), ...textLetterSizePatch(text(), 9) };
      const shapes = textLayerShapes(base, layers);
      const stack = textLayersOf([...shapes].reverse())!;
      const reach = 2 * Math.max(0, ...stack.layers.map((layer) => layer.grow));
      const perSize = stack.source.width / textLetterSize(stack.source);
      // As the card shows it.
      const finished = stack.source.width + reach;
      expect(shapes[shapes.length - 1].width).toBeCloseTo(finished, 1);
      // And the other way round: the letter size for a finished width builds a tag of that width.
      [30, 45, 80].forEach((wanted) => {
        const size = (wanted - reach) / perSize;
        const source = { ...stack.source, ...textLetterSizePatch(stack.source, size) };
        const built = textLayerShapes(source, stack.layers);
        expect(built[built.length - 1].width).toBeCloseTo(wanted, 1);
      });
    });
  });

  it("is worked out by the card's helpers, and there is none for a curved, stretched or top to bottom text", () => {
    layerSets.forEach((layers) => {
      const base = { ...text(), ...textLetterSizePatch(text(), 9) };
      const shapes = textLayerShapes(base, layers);
      const stack = textLayersOf([...shapes].reverse())!;
      expect(nameTagFinishedWidth(stack.source, stack.layers)).toBeCloseTo(shapes[shapes.length - 1].width, 1);
      [30, 45, 80].forEach((wanted) => {
        const size = nameTagLetterSizeFor(stack.source, stack.layers, wanted)!;
        const built = textLayerShapes({ ...stack.source, ...textLetterSizePatch(stack.source, size) }, stack.layers);
        expect(built[built.length - 1].width).toBeCloseTo(wanted, 1);
      });
      expect(nameTagLetterSizeFor(stack.source, stack.layers, 0.01, 1, 60)).toBe(1);
      expect(nameTagLetterSizeFor(stack.source, stack.layers, 5000, 1, 60)).toBe(60);
    });
    const layers = DEFAULT_TEXT_LAYERS;
    const stack = textLayersOf([...textLayerShapes(text(), layers)].reverse())!;
    [{ textCurved: true }, { textStretch: true }, { textVertical: true }].forEach((change) => {
      expect(nameTagFinishedWidth({ ...stack.source, ...change }, layers)).toBeNull();
      expect(nameTagLetterSizeFor({ ...stack.source, ...change }, layers, 40)).toBeNull();
    });
  });
});
