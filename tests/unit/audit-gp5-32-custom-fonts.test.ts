import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { storeCustomFont } from "@/lib/customFontStore";
import { customFontEntry, resetCustomFontsForTests } from "@/lib/textFonts";

describe("Audit gp5-32: customFontStore, FontManagerPanel, CurvedTextCircleOverlay", () => {
  afterEach(() => {
    resetCustomFontsForTests();
  });

  it("X2: storeCustomFont does not leave the font registered in memory when IndexedDB fails", async () => {
    const id = "custom:0123456789abcdef";
    const fakeData = {
      glyphs: { A: { ha: 600, x_min: 0, x_max: 600, o: "m 0 0 l 600 0 l 300 700" } },
      familyName: "BrokenDBFont",
      ascender: 800,
      descender: -200,
      underlinePosition: -100,
      underlineThickness: 50,
      boundingBox: { xMin: 0, yMin: -200, xMax: 600, yMax: 800 },
      resolution: 1000,
      original_font_information: { format: 0, fullName: "BrokenDBFont" },
    } as unknown as FontData;

    // In node/jsdom without IndexedDB, withStore throws; the font must NOT remain registered.
    await expect(storeCustomFont({ id, name: "BrokenDBFont", data: fakeData })).rejects.toThrow();
    expect(customFontEntry(id)).toBeNull();
  });

  it("X3: FontManagerPanel unregisters deleted unused font even if panel unmounts before IndexedDB resolves", () => {
    const source = readFileSync(join(process.cwd(), "apps/web/src/components/workplane/FontManagerPanel.tsx"), "utf8");
    const blockStart = source.indexOf("deleteStoredCustomFont(font.id).then(");
    expect(blockStart).toBeGreaterThan(-1);
    const block = source.slice(blockStart, blockStart + 450);
    // unregisterCustomFont must NOT be skipped by an early `if (!mountedRef.current) return;`
    expect(block.indexOf("unregisterCustomFont(font.id)")).toBeGreaterThan(-1);
    expect(block).not.toMatch(/if\s*\(!mountedRef\.current\)\s*return;[\s\S]*unregisterCustomFont/);
  });

  it("X1: WorkplaneViewport re-syncs CurvedTextCircleOverlay when fonts finish loading (drawRound)", () => {
    const source = readFileSync(join(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const idx = source.indexOf("syncCurvedTextCircleOverlay(state, showsCurvedTextCircle");
    expect(idx).toBeGreaterThan(-1);
    const snippet = source.slice(idx, idx + 140);
    expect(snippet).toContain("[selectedShape, drawRound]");
  });
});
