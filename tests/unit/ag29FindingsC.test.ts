import { readFileSync } from "node:fs";
import { join } from "node:path";
import { strFromU8, unzipSync } from "fflate";
import manifoldModule, { type CrossSection, type ManifoldToplevel } from "manifold-3d";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { shapeText } from "@/lib/arabicShaping";
import { commonJapaneseCharacters, level2JapaneseCharacters } from "@/lib/japaneseText";
import { MAX_CUSTOM_FONT_CHARACTERS, customFontRanks, customFontScript, hangulRarity, typefaceFromFontFile } from "@/lib/customFonts";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { layeredIconShape } from "@/lib/editorTextTags";
import { fontPreview } from "@/lib/fontPreview";
import { ICON_TAG_LAYERS } from "@/lib/iconTag";
import { exportLylProject, type LylProjectDocumentV1 } from "@/lib/lylProject";
import { tagBackRegion } from "@/lib/tagBack";
import { shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import * as textFonts from "@/lib/textFonts";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { SketchPoint, SketchSegment, WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 29, part C: text on a tag's back, the font preview, fonts of one's own.
 */

vi.mock("@/lib/textFonts", async (original) => {
  const actual = await original<typeof import("@/lib/textFonts")>();
  return { ...actual, ensureJapaneseGlyphs: vi.fn(), loadGlyphsForText: vi.fn(async () => undefined) };
});

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  await textFonts.loadTextFonts();
});

beforeEach(() => textFonts.resetCustomFontsForTests());
afterEach(() => vi.restoreAllMocks());

const keep = (section: CrossSection) => section;

describe("finding 6: the back text", () => {
  it("draws Hebrew and Arabic shaped and in reading order, as the front does, before mirroring", () => {
    const font = textFonts.textFont("Multilanguage");
    const spy = vi.spyOn(font, "generateShapes");
    for (const text of ["שלום", "سلام"]) {
      spy.mockClear();
      tagBackRegion(runtime, keep, { text, size: 4, depth: 0.8, font: "Multilanguage" }, { x: 0, z: 0 })?.delete();
      const drawn = spy.mock.calls.map(([line]) => line).filter((line) => line !== "H");
      expect(drawn).toEqual([shapeText(text, (char) => Boolean((font.data as { glyphs?: Record<string, unknown> }).glyphs?.[char]))]);
      expect(drawn[0]).not.toBe(text);
    }
  });

  it("asks for the Japanese face for kana or kanji on the back", () => {
    vi.mocked(textFonts.ensureJapaneseGlyphs).mockClear();
    tagBackRegion(runtime, keep, { text: "電話 03", size: 4, depth: 0.8 }, { x: 0, z: 0 })?.delete();
    expect(textFonts.ensureJapaneseGlyphs).toHaveBeenCalledWith("電話 03");
  });

  it("an icon tag waits for the back text's letters before its layers are baked", async () => {
    const half = 10;
    const points: SketchPoint[] = [
      { id: "a", x: -half, z: -half }, { id: "b", x: half, z: -half }, { id: "c", x: half, z: half }, { id: "d", x: -half, z: half },
    ];
    const segments: SketchSegment[] = points.map((point, index) => ({ id: `s${index}`, type: "line", startId: point.id, endId: points[(index + 1) % points.length].id }));
    vi.mocked(textFonts.loadGlyphsForText).mockRejectedValueOnce(new Error("letters first"));
    await expect(layeredIconShape({ points, segments }, ICON_TAG_LAYERS, { x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 }, [], "keep", {}, null, null, { text: "東京", size: 4, depth: 0.8 }))
      .rejects.toThrow("letters first");
    expect(textFonts.loadGlyphsForText).toHaveBeenCalledWith("東京", undefined);
  });

  it("the font preview shapes right-to-left text too", () => {
    const font = textFonts.textFont("Multilanguage");
    const spy = vi.spyOn(font, "generateShapes");
    fontPreview("Multilanguage", "שלום", 31);
    expect(spy.mock.calls[0]?.[0]).toBe("םולש");
  });
});

describe("finding 8: a font with more characters than are kept", () => {
  const kept = (has: Set<string>, language: string) => {
    const rank = customFontRanks(has, language);
    return new Set([...has].sort((a, b) => rank(a) - rank(b) || a.codePointAt(0)! - b.codePointAt(0)!).slice(0, MAX_CUSTOM_FONT_CHARACTERS));
  };
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => String.fromCodePoint(from + index));
  const latin = range(0x20, 0x7e);

  it("keeps the common Hangul syllables of a Korean font, which came late by code point", () => {
    // Latin, the jamo, every syllable and the KS X 1001 hanja (here: the Japanese common kanji stand in for them).
    const korean = new Set([...latin, ...range(0x3131, 0x318e), ...range(0xac00, 0xd7a3), ...commonJapaneseCharacters()]);
    expect(customFontScript(korean, "en")).toBe("korean");
    const keptKorean = kept(korean, "en");
    for (const char of "한국어 하파 없다 않다 읽다 왜 괜찮아 됐다 짧다 얇다 끓다 Ab") expect(keptKorean.has(char), char).toBe(true);
    expect(hangulRarity("가")).toBe(0);
    expect(hangulRarity("A")).toBeNull();
  });

  it("goes by the browser's language for a pan-CJK font with Hangul", () => {
    const pan = new Set([...latin, ...range(0x4e00, 0x9fff), ...range(0xac00, 0xd7a3)]);
    expect(customFontScript(pan, "ko-KR")).toBe("korean");
    expect(customFontScript(pan, "zh-CN")).toBe("simplified");
    expect(customFontScript(pan, "ja")).toBe("japanese");
  });

  it("keeps Arabic letters and their forms in a large font", () => {
    const arabic = [...range(0x0621, 0x064a), ...range(0xfe70, 0xfefc), ...range(0xfb50, 0xfbb1)];
    const big = new Set([...latin, ...range(0x4e00, 0x9fff), ...commonJapaneseCharacters(), ...level2JapaneseCharacters(), ...arabic]);
    for (const language of ["ja", "zh-CN", "zh-TW"]) {
      const keptBig = kept(big, language);
      for (const char of arabic) expect(keptBig.has(char), `${language} ${char.codePointAt(0)!.toString(16)}`).toBe(true);
    }
  });
});

describe("finding 9: fonts of one's own", () => {
  const notoPath = join(process.cwd(), "apps/web/src/fonts/three/ttf/kenpixel.ttf");
  const fileBytes = (path: string) => {
    const buffer = readFileSync(path);
    return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
  };

  it("a stood-up text or bin (a mesh with its parametric source) still brings its letters along", async () => {
    const typeface = await typefaceFromFontFile(fileBytes(notoPath), "kenpixel.ttf", runtime);
    textFonts.registerCustomFont(typeface, true);
    const source = { width: 40, depth: 10, height: 3, size: 40, rotation: 0, rotationX: 90, rotationZ: 0 };
    const text = { id: "t", name: "Text", kind: "mesh", color: "#000", x: 0, z: 0, size: 40, width: 40, depth: 10, height: 3, rotation: 0, text: "Zug 7", font: typeface.id, parametricSource: { kind: "text", ...source } } as WorkplaneShape;
    const bin = { id: "g", name: "Bin", kind: "mesh", color: "#000", x: 0, z: 0, size: 40, width: 40, depth: 40, height: 20, rotation: 0, gridfinityLabelFont: typeface.id, gridfinityCompartmentLabels: [{ text: "Q9" }], parametricSource: { kind: "gridfinity", ...source } } as unknown as WorkplaneShape;
    const bytes = await exportLylProject({
      projectName: "Fonts", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes: [text, bin],
      history: [editorHistoryEntry([text, bin], [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const document = JSON.parse(strFromU8(unzipSync(bytes)["project.json"])) as LylProjectDocumentV1;
    expect(document.fonts).toHaveLength(1);
    const glyphs = Object.keys((document.fonts![0].typeface as { glyphs: object }).glyphs);
    for (const char of "7Q9") expect(glyphs, char).toContain(char);
  });

  it("a tag is drawn again when the font of its back text gains letters", async () => {
    const typeface = await typefaceFromFontFile(fileBytes(notoPath), "kenpixel.ttf", runtime);
    const tag = { id: "t", name: "Tag", kind: "text", color: "#000", x: 0, z: 0, size: 40, width: 40, depth: 10, height: 3, rotation: 0, text: "Abc", font: "Sans", textBack: { text: "Zug", size: 4, depth: 0.6, font: typeface.id } } as WorkplaneShape;
    const before = [shapeGeometrySignature(tag), tapeShapeTopologyKey(tag)];
    textFonts.registerCustomFont(typeface, true);
    expect(shapeGeometrySignature(tag)).not.toBe(before[0]);
    expect(tapeShapeTopologyKey(tag)).not.toBe(before[1]);
  });

  it("a tab picks up a font another tab keeps", async () => {
    const opened: number[] = [];
    const fake = { open: vi.fn(() => {
      const request: { onerror?: () => void; error: null } = { error: null };
      opened.push(1);
      queueMicrotask(() => request.onerror?.());
      return request;
    }) };
    vi.stubGlobal("indexedDB", fake);
    try {
      const { loadStoredCustomFonts } = await import("@/lib/customFontStore");
      await loadStoredCustomFonts();
      expect(opened).toHaveLength(1);
      const other = new BroadcastChannel("layerling-fonts");
      other.postMessage("changed");
      other.close();
      await vi.waitFor(() => expect(opened.length).toBe(2));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
