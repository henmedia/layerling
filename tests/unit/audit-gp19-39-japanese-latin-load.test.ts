import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import {
  JAPANESE_FONT,
  japaneseTypefaceLoaded,
  loadGlyphsForText,
  loadTextFonts,
  resetJapaneseTypefaceForTests,
  setJapaneseTypefaceFetcherForTests,
  textFont,
} from "@/lib/textFonts";
import { surfaceTextOutline } from "@/lib/surfaceTextOutline";

let fakeJapaneseData: FontData;

beforeAll(async () => {
  await loadTextFonts();
  // Build a distinct typeface from Serif so Latin outlines differ unambiguously from Multilanguage.
  fakeJapaneseData = textFont("Serif").data as unknown as FontData;
});

afterEach(() => {
  resetJapaneseTypefaceForTests();
  vi.restoreAllMocks();
});

describe("Audit gp19-39: loadGlyphsForText loads Japanese font for Latin/digit text", () => {
  it("loads the Japanese typeface when font is Japanese even without kana/kanji", async () => {
    const fetcher = vi.fn(async () => fakeJapaneseData);
    setJapaneseTypefaceFetcherForTests(fetcher);
    expect(japaneseTypefaceLoaded()).toBe(false);

    await loadGlyphsForText("Tokyo 123", JAPANESE_FONT);

    expect(fetcher).toHaveBeenCalledWith("base");
    expect(japaneseTypefaceLoaded()).toBe(true);
  });

  it("surfaceTextOutline uses the Japanese typeface instead of Multilanguage for Latin text on cold load", async () => {
    const fetcher = vi.fn(async () => fakeJapaneseData);
    setJapaneseTypefaceFetcherForTests(fetcher);

    const coldOutline = await surfaceTextOutline({ content: "Tokyo", font: JAPANESE_FONT, size: 10 });
    expect(fetcher).toHaveBeenCalledWith("base");
    expect(japaneseTypefaceLoaded()).toBe(true);

    const multiOutline = await surfaceTextOutline({ content: "Tokyo", font: "Multilanguage", size: 10 });
    const serifOutline = await surfaceTextOutline({ content: "Tokyo", font: "Serif", size: 10 });
    expect(coldOutline).toEqual(serifOutline);
    expect(coldOutline).not.toEqual(multiOutline);
  });

  it("swallows offline fetch rejection in textFont when Japanese font is requested before loading", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on("unhandledRejection", onUnhandled);
    try {
      setJapaneseTypefaceFetcherForTests(async () => {
        throw new Error("offline");
      });
      const fallback = textFont(JAPANESE_FONT);
      expect(fallback).toBe(textFont("Multilanguage"));
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });
});
