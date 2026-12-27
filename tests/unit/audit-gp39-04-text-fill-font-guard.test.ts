import { afterEach, beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type { SketchStroke, WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { textEdgeFootFloats, textFillIsEmpty } from "@/lib/textFill";
import { loadTextFonts, registerCustomFont, resetCustomFontsForTests, textFont, textFontsLoaded } from "@/lib/textFonts";

const stroke = (align: SketchStroke["align"], width: number): SketchStroke => ({
  width,
  align,
  join: "miter",
  cap: "flat",
});

function makeText(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "text-1",
    name: "Text",
    kind: "text",
    color: "#d97813",
    x: 0,
    z: 0,
    elevation: 0,
    width: 40,
    depth: 22,
    height: 4,
    size: 40,
    rotation: 0,
    text: "Ag",
    ...overrides,
  };
}

let beforeFontsEmpty: boolean | null = false;
let beforeFontsFloats: boolean | null = false;
const preFontNarrow = makeText({ id: "pre-narrow", textStroke: stroke("shrink", 5) });
const preFontEdged = makeText({ id: "pre-edged", textEdge: { kind: "chamfer", size: 2, side: "bottom" } });

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);

  expect(textFontsLoaded()).toBe(false);
  beforeFontsEmpty = textFillIsEmpty(preFontNarrow);
  beforeFontsFloats = textEdgeFootFloats(preFontEdged);

  await loadTextFonts();
});

afterEach(() => {
  resetCustomFontsForTests();
});

describe("textFillIsEmpty and textEdgeFootFloats font loading and custom font revision cache", () => {
  it("returns null without throwing before text fonts finish loading, then evaluates once loaded", () => {
    expect(beforeFontsEmpty).toBeNull();
    expect(beforeFontsFloats).toBeNull();

    // Same shape object references now compute the real results after fonts load.
    expect(textFillIsEmpty(preFontNarrow)).toBe(true);
    expect(textEdgeFootFloats(preFontEdged)).toBe(true);
  });

  it("invalidates cached textFillIsEmpty and textEdgeFootFloats on the same shape when a custom font arrives", () => {
    const customId = "custom:0123456789abcdef";
    // Before custom font arrives, falls back to Multilanguage where "I" is thin enough to vanish at 2 mm shrink.
    const narrowShape = makeText({
      id: "custom-narrow",
      font: customId,
      text: "I",
      width: 20,
      depth: 20,
      size: 20,
      textStroke: stroke("shrink", 3),
    });
    const edgedShape = makeText({
      id: "custom-edged",
      font: customId,
      text: "I",
      width: 20,
      depth: 20,
      size: 20,
      height: 10,
      textEdge: { kind: "chamfer", size: 3.5, side: "bottom" },
    });

    expect(textFillIsEmpty(narrowShape)).toBe(true);
    expect(textEdgeFootFloats(edgedShape)).toBe(true);

    // Register a custom font whose "I" is a wide solid square (1000x1000 font units), so 3 mm shrink / 3.5 mm edge leave plenty of material.
    const baseData = structuredClone(textFont("Multilanguage").data as {
      glyphs: Record<string, { ha: number; x_min: number; x_max: number; o: string }>;
      resolution: number;
      boundingBox: { yMin: number; yMax: number; xMin: number; xMax: number };
      underlineThickness: number;
    });
    baseData.glyphs["I"] = {
      ha: 1000,
      x_min: 0,
      x_max: 1000,
      o: "m 0 0 l 1000 0 l 1000 1000 l 0 1000 z ",
    };
    registerCustomFont(
      {
        id: customId,
        name: "Block",
        sourceName: "block.ttf",
        data: baseData as never,
      },
      true,
    );

    // Same shape object references must recompute against the newly registered custom font.
    expect(textFillIsEmpty(narrowShape)).toBe(false);
    expect(textEdgeFootFloats(edgedShape)).toBe(false);
  });
});
