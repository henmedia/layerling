import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { carriedOntoFace } from "@/lib/carryOntoFace";
import { loadTextFonts, registerCustomFont, resetCustomFontsForTests } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

function mockFontData(glyphs: Record<string, { ha: number; x_min: number; x_max: number; o: string }>): FontData {
  return {
    familyName: "MockCarryFont",
    resolution: 1000,
    ascender: 1000,
    descender: 0,
    boundingBox: { xMin: 0, xMax: 1000, yMin: 0, yMax: 1000 },
    underlineThickness: 50,
    glyphs,
  } as unknown as FontData;
}

const CUSTOM_FONT_ID = "custom:0123456789abcdef";

describe("Audit gp35-86: carryOntoFace caches invalidate when fonts change", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  afterEach(() => {
    resetCustomFontsForTests();
  });

  function registerGlyph(o: string, xMax: number, complete: boolean) {
    registerCustomFont(
      {
        id: CUSTOM_FONT_ID,
        name: "MockCarryFont",
        data: mockFontData({ A: { ha: 1000, x_min: 0, x_max: xMax, o } }),
      },
      complete,
    );
  }

  function makeBox(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
    return {
      id: "lead-box",
      name: "Box",
      kind: "box",
      color: "#3b82f6",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      width: 4,
      depth: 4,
      size: 4,
      height: 4,
      ...overrides,
    } as WorkplaneShape;
  }

  function makeText(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
    return {
      id: "txt-1",
      name: "Text",
      kind: "text",
      color: "#cf101b",
      font: CUSTOM_FONT_ID,
      text: "A",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      width: 20,
      depth: 20,
      size: 20,
      height: 4,
      ...overrides,
    } as WorkplaneShape;
  }

  it("invalidates rotatedNormalSpanCache when a custom font changes normal extent", () => {
    const lead = makeBox();
    // Standing on edge relative to the lead box, so its extent along face normal depends on glyph depth.
    const text = makeText({ rotationX: 90 });

    registerGlyph("m 0 0 l 200 0 l 200 200 l 0 200 l 0 0", 200, false);
    const levelTarget = { point: { x: 0, y: 10, z: 0 }, normal: { x: 0, y: 1, z: 0 } };
    const wallTarget = { point: { x: 0, y: 20, z: 5 }, normal: { x: 0, y: 0, z: 1 } };
    const beforeLevel = carriedOntoFace([lead, text], ["lead-box", "txt-1"], levelTarget, "lead-box").get("txt-1")!;
    const beforeWall = carriedOntoFace([lead, text], ["lead-box", "txt-1"], wallTarget, "lead-box").get("txt-1")!;

    registerGlyph("m 0 0 l 1000 0 l 1000 100 l 0 100 l 0 0", 1000, true);

    const afterLevelSameRef = carriedOntoFace([lead, text], ["lead-box", "txt-1"], levelTarget, "lead-box").get("txt-1")!;
    const afterLevelClone = carriedOntoFace([{ ...lead }, { ...text }], ["lead-box", "txt-1"], levelTarget, "lead-box").get("txt-1")!;
    expect(Math.abs((afterLevelClone.elevation ?? 0) - (beforeLevel.elevation ?? 0))).toBeGreaterThan(5);
    expect(afterLevelSameRef.elevation).toBeCloseTo(afterLevelClone.elevation ?? 0, 5);

    const afterWallSameRef = carriedOntoFace([lead, text], ["lead-box", "txt-1"], wallTarget, "lead-box").get("txt-1")!;
    const afterWallClone = carriedOntoFace([{ ...lead }, { ...text }], ["lead-box", "txt-1"], wallTarget, "lead-box").get("txt-1")!;
    expect(Math.abs((afterWallClone.z ?? 0) - (beforeWall.z ?? 0))).toBeGreaterThan(5);
    expect(afterWallSameRef.z).toBeCloseTo(afterWallClone.z ?? 0, 5);
  });

  it("invalidates carryExtentCache when a custom font changes in-plane footprint", () => {
    const lead = makeBox({ z: 0 });
    // Flat text offset in Z: its Z depth (20 mm vs 2 mm) moves the selection's in-plane foot center in Z,
    // which normalFix along (0, 1, 0) never touches.
    const text = makeText({ z: 20 });

    registerGlyph("m 0 0 l 200 0 l 200 200 l 0 200 l 0 0", 200, false);
    const levelTarget = { point: { x: 0, y: 10, z: 0 }, normal: { x: 0, y: 1, z: 0 } };
    const before = carriedOntoFace([lead, text], ["lead-box", "txt-1"], levelTarget, "lead-box").get("txt-1")!;

    registerGlyph("m 0 0 l 1000 0 l 1000 100 l 0 100 l 0 0", 1000, true);

    const afterSameRef = carriedOntoFace([lead, text], ["lead-box", "txt-1"], levelTarget, "lead-box").get("txt-1")!;
    const afterClone = carriedOntoFace([{ ...lead }, { ...text }], ["lead-box", "txt-1"], levelTarget, "lead-box").get("txt-1")!;
    expect(Math.abs((afterClone.z ?? 0) - (before.z ?? 0))).toBeGreaterThan(3);
    expect(afterSameRef.z).toBeCloseTo(afterClone.z ?? 0, 5);
  });
});
