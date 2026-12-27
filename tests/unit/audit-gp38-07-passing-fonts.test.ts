// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { availableTextFont, customFontEntry, customFontList, loadTextFonts, readingPassingFonts, registerCustomFont, resetCustomFontsForTests, textFontLabel, unregisterCustomFont } from "@/lib/textFonts";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const glyph = { ha: 700, x_min: 0, x_max: 600, o: "m 0 0 l 600 0 l 300 700 l 0 0 " };
const fontData = (extra: Record<string, typeof glyph> = {}) => ({
  glyphs: { A: glyph, b: glyph, " ": { ...glyph, o: "" }, ...extra },
  familyName: "TestFace",
  ascender: 800,
  descender: -200,
  underlinePosition: -100,
  underlineThickness: 50,
  boundingBox: { xMin: 0, xMax: 600, yMin: -200, yMax: 800 },
  resolution: 1000,
  original_font_information: {},
}) as never;

async function designWithFont(id: string, name: string) {
  registerCustomFont({ id, name, data: fontData() }, true);
  const text = {
    id: "t1", name: "Text", kind: "text", color: "#d99000",
    x: 0, y: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 8, height: 3, rotation: 0,
    text: "Ab", font: id,
  } as unknown as WorkplaneShape;
  const bytes = await exportLylProject({
    projectName: "Font design", createdAt: 1, modifiedAt: 1,
    shapes: [text], notes: [], history: [], historyIndex: 0, assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  });
  resetCustomFontsForTests();
  return bytes;
}

beforeAll(async () => {
  await loadTextFonts();
});

beforeEach(() => {
  resetCustomFontsForTests();
});

describe("Audit gp38-07: passing fonts never leak into picker, defaults, or textFontLabel", () => {
  it("a passing read of the same subset font id does not overwrite the open design's font label", async () => {
    const id = "custom:aaaaaaaaaaaaaaaa";
    const openBytes = await designWithFont(id, "Open Design Font");
    const passingBytes = await designWithFont(id, "Passing Other Name");

    await importLylProject(openBytes);
    expect(textFontLabel(id)).toBe("Open Design Font");

    const done = readingPassingFonts();
    try {
      await importLylProject(passingBytes, { inPassing: true });
      expect(textFontLabel(id)).toBe("Open Design Font");
      expect(customFontList().find((font) => font.id === id)?.name).toBe("Open Design Font");
    } finally {
      done();
    }
    expect(textFontLabel(id)).toBe("Open Design Font");
    expect(availableTextFont(id)).toBe(id);
  });

  it("seeded random passing/open/complete/unregister sequence preserves picker, defaults, and labels", () => {
    const rng = mulberry32(0x380701);
    const ids = ["custom:aaaaaaaaaaaaaaaa", "custom:bbbbbbbbbbbbbbbb", "custom:cccccccccccccccc", "custom:dddddddddddddddd"];
    const activeReaders: Array<() => void> = [];
    const permanent = new Set<string>();
    const completeSet = new Set<string>();
    const expectedName = new Map<string, string>();

    for (let step = 0; step < 200; step += 1) {
      const op = Math.floor(rng() * 6);
      const id = ids[Math.floor(rng() * ids.length)];
      if (op === 0) {
        activeReaders.push(readingPassingFonts());
      } else if (op === 1 && activeReaders.length > 0) {
        const [done] = activeReaders.splice(Math.floor(rng() * activeReaders.length), 1);
        done();
      } else if (op === 2 && activeReaders.length > 0) {
        registerCustomFont({ id, name: `Passing-${step}`, data: fontData({ Z: glyph }) }, false, true);
      } else if (op === 3) {
        const name = `Open-${id.slice(-2)}`;
        registerCustomFont({ id, name, data: fontData() }, false, false);
        permanent.add(id);
        if (!completeSet.has(id)) expectedName.set(id, name);
      } else if (op === 4) {
        const name = `Complete-${id.slice(-2)}`;
        registerCustomFont({ id, name, data: fontData() }, true, false);
        permanent.add(id);
        completeSet.add(id);
        expectedName.set(id, name);
      } else if (op === 5 && permanent.size > 0) {
        const gone = [...permanent][Math.floor(rng() * permanent.size)];
        unregisterCustomFont(gone);
        permanent.delete(gone);
        completeSet.delete(gone);
        expectedName.delete(gone);
      }

      const listed = new Map(customFontList().map((font) => [font.id, font.name]));
      for (const candidate of ids) {
        const isPerm = permanent.has(candidate);
        expect(listed.has(candidate)).toBe(isPerm);
        expect(availableTextFont(candidate)).toBe(isPerm ? candidate : undefined);
        expect(textFontLabel(candidate)).toBe(isPerm ? expectedName.get(candidate) : null);
        if (isPerm) expect(listed.get(candidate)).toBe(expectedName.get(candidate));
        if (activeReaders.length === 0 && !isPerm) expect(customFontEntry(candidate)).toBeNull();
      }
    }
    while (activeReaders.length) activeReaders.pop()!();
  });
});
