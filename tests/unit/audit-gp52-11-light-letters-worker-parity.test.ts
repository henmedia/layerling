import manifoldModule from "manifold-3d";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { packValue, unpackValue } from "@/lib/geometryTransfer";
import { LIGHT_LETTERS_DEFAULTS, normalizeLightLettersSettings, type LightLettersSettings, type LightOutline } from "@/lib/lightLetters";
import { extractLightTextLines, lightLettersPlan } from "@/lib/lightLettersPlan";
import { loadGlyphsForText, loadTextFonts, registerCustomFont, resetCustomFontsForTests, textFont } from "@/lib/textFonts";

/*
 * Audit gp52-11: verifies bit-for-bit identical LightLettersPlan outputs between direct main-thread
 * lightLettersPlan(runtime, settings, outline) and the worker path (extractLightTextLines + packValue/unpackValue
 * round-trip into lightLettersPlan) across 60+ settings covering every source, base, cover, stand, strip/guide,
 * mount/cable/through, custom places, problem cases, built-in fonts, scripts (Latin, German, Polish, Romanian,
 * Greek, Cyrillic, Arabic, Hebrew), and a registered custom font.
 */

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

const CUSTOM_FONT_ID = "custom:gp52-11-parity-test";

const SQUARE_OUTLINE: LightOutline = {
  rings: [[[0, 0], [80, 0], [80, 80], [0, 80]]],
};

const HOLLOW_OUTLINE: LightOutline = {
  rings: [
    [[0, 0], [100, 0], [100, 100], [0, 100]],
    [[25, 25], [25, 75], [75, 75], [75, 25]],
  ],
};

const MULTI_PIECE_OUTLINE: LightOutline = {
  rings: [
    [[0, 0], [45, 0], [45, 60], [0, 60]],
    [[60, 0], [105, 0], [105, 60], [60, 60]],
    [[20, -25], [32, -25], [32, -13], [20, -13]],
  ],
};

type Case = {
  name: string;
  patch: Partial<LightLettersSettings>;
  outline?: LightOutline | null;
};

const set = (patch: Partial<LightLettersSettings>): LightLettersSettings => normalizeLightLettersSettings({ ...LIGHT_LETTERS_DEFAULTS, ...patch });

const CASES: Case[] = [
  // 1-4: every base (letters, bar, contour, plate)
  { name: "base=letters default", patch: { text: "HI", base: "letters" } },
  { name: "base=bar", patch: { text: "HI", base: "bar", barWidth: 12, baseThickness: 3 } },
  { name: "base=contour", patch: { text: "HI", base: "contour", margin: 6, baseThickness: 3 } },
  { name: "base=plate", patch: { text: "HI", base: "plate", margin: 8, baseThickness: 4 } },

  // 5-7: every cover (on, in, fused)
  { name: "cover=on", patch: { text: "AB", cover: "on", coverThickness: 1.4, grip: 0.2 } },
  { name: "cover=in", patch: { text: "AB", cover: "in", coverThickness: 1.6, wall: 3 } },
  { name: "cover=fused", patch: { text: "AB", cover: "fused", coverThickness: 1.2, depth: 30 } },

  // 8-13: cover x base combinations
  { name: "cover=fused base=bar", patch: { text: "OX", cover: "fused", base: "bar", baseThickness: 4 } },
  { name: "cover=fused base=contour", patch: { text: "OX", cover: "fused", base: "contour", baseThickness: 3 } },
  { name: "cover=fused base=plate", patch: { text: "OX", cover: "fused", base: "plate", baseThickness: 3 } },
  { name: "cover=in base=bar", patch: { text: "OX", cover: "in", base: "bar" } },
  { name: "cover=in base=contour", patch: { text: "OX", cover: "in", base: "contour" } },
  { name: "cover=in base=plate", patch: { text: "OX", cover: "in", base: "plate" } },

  // 14-21: every stand (none, each, linked, whole) x options
  { name: "stand=none", patch: { text: "OK", stand: "none" } },
  { name: "stand=each", patch: { text: "OK", stand: "each", standHeight: 16, standDepth: 45 } },
  { name: "stand=linked", patch: { text: "OK", stand: "linked", standCable: true, standScrews: true } },
  { name: "stand=whole", patch: { text: "OK", stand: "whole", standCable: true, standScrews: true } },
  { name: "stand=each no cable/screws", patch: { text: "OK", stand: "each", standCable: false, standScrews: false } },
  { name: "stand=linked base=bar", patch: { text: "OK", stand: "linked", base: "bar" } },
  { name: "stand=whole cover=fused", patch: { text: "OK", stand: "whole", cover: "fused", standCable: true } },
  { name: "stand=each cover=fused base=plate", patch: { text: "OK", stand: "each", cover: "fused", base: "plate" } },

  // 22-27: stripPlace (back, wall) x guide (none, mark, rails) x strip widths
  { name: "stripPlace=back guide=none", patch: { text: "L", stripPlace: "back", guide: "none" } },
  { name: "stripPlace=back guide=mark", patch: { text: "L", stripPlace: "back", guide: "mark" } },
  { name: "stripPlace=back guide=rails", patch: { text: "L", stripPlace: "back", guide: "rails" } },
  { name: "stripPlace=wall", patch: { text: "L", stripPlace: "wall", strip: 8, stripHeight: 2.5 } },
  { name: "strip=12 narrow warning", patch: { text: "Oi%", strip: 12, height: 80 } },
  { name: "large letter multi-row strip", patch: { text: "O", height: 220, depth: 30, strip: 8, guide: "rails" } },

  // 28-35: mount, cable, through combinations
  { name: "mount=none cable=none through=none", patch: { text: "HI", mount: "none", cable: "none", through: "none" } },
  { name: "mount=screws cable=first through=cable", patch: { text: "HI", mount: "screws", cable: "first", through: "cable" } },
  { name: "mount=keyholes cable=every through=strip", patch: { text: "HI", mount: "keyholes", cable: "every", through: "strip", screw: 4 } },
  { name: "mount=keyholes base=plate", patch: { text: "HI", mount: "keyholes", base: "plate" } },
  { name: "mount=screws base=bar", patch: { text: "HI", mount: "screws", base: "bar" } },
  { name: "cable=every wall exit via places", patch: { text: "HI", cable: "every", places: [{ kind: "cable", letter: 0, x: 1, y: 0.5 }] } },
  { name: "custom mount place on plate", patch: { text: "HI", base: "plate", mount: "keyholes", places: [{ kind: "mount", letter: 0, x: 0.05, y: 0.1 }] } },
  { name: "custom stand places", patch: { text: "HI", stand: "whole", standCable: true, standScrews: true, places: [{ kind: "standScrew", letter: -1, x: 0.25, y: 0.5 }, { kind: "standCable", letter: -1, x: 0.5, y: 0.9 }] } },

  // 36-43: every built-in font + multi-line alignments
  { name: "font=Multilanguage", patch: { text: "Ai", font: "Multilanguage" } },
  { name: "font=Sans", patch: { text: "Ai", font: "Sans" } },
  { name: "font=Serif", patch: { text: "Ai", font: "Serif" } },
  { name: "font=Script", patch: { text: "Hi", font: "Script", spacing: 0 } },
  { name: "font=Monospace", patch: { text: "Ai", font: "Monospace" } },
  { name: "font=Rounded", patch: { text: "Ai", font: "Rounded" } },
  { name: "font=Stencil", patch: { text: "Ai", font: "Stencil" } },
  { name: "multiline align=left", patch: { text: "SUN\nRISE", align: "left", spacing: 5 } },
  { name: "multiline align=center", patch: { text: "SUN\nRISE", align: "center", base: "bar" } },
  { name: "multiline align=right", patch: { text: "SUN\nRISE", align: "right", stand: "linked" } },

  // 46-54: several scripts + custom font
  { name: "German umlauts and sharp s", patch: { text: "Grüße", font: "Multilanguage" } },
  { name: "Polish diacritics", patch: { text: "Łódź", font: "Script" } },
  { name: "Romanian comma below", patch: { text: "ȘȚ", font: "Sans" } },
  { name: "Greek script", patch: { text: "ΑΒΓ", font: "Sans" } },
  { name: "Cyrillic script", patch: { text: "Свет", font: "Sans" } },
  { name: "Arabic script RTL", patch: { text: "نور", font: "Sans" } },
  { name: "Arabic script multi-word RTL", patch: { text: "سلام نور", font: "Multilanguage" } },
  { name: "Hebrew script RTL", patch: { text: "אור", font: "Sans" } },
  { name: "Custom font", patch: { text: "AB", font: CUSTOM_FONT_ID } },
  { name: "Custom font with base=contour stand=whole", patch: { text: "AB", font: CUSTOM_FONT_ID, base: "contour", stand: "whole" } },

  // 56-63: source=outline across bases, covers, stands
  { name: "outline square default", patch: { source: "outline", height: 90 }, outline: SQUARE_OUTLINE },
  { name: "outline hollow cover=in", patch: { source: "outline", height: 100, cover: "in", wall: 2 }, outline: HOLLOW_OUTLINE },
  { name: "outline hollow cover=fused", patch: { source: "outline", height: 100, cover: "fused", guide: "rails" }, outline: HOLLOW_OUTLINE },
  { name: "outline multi-piece base=bar", patch: { source: "outline", height: 80, base: "bar", through: "cable" }, outline: MULTI_PIECE_OUTLINE },
  { name: "outline multi-piece base=contour", patch: { source: "outline", height: 80, base: "contour" }, outline: MULTI_PIECE_OUTLINE },
  { name: "outline multi-piece base=plate stand=whole", patch: { source: "outline", height: 80, base: "plate", stand: "whole" }, outline: MULTI_PIECE_OUTLINE },
  { name: "outline multi-piece stand=linked", patch: { source: "outline", height: 80, stand: "linked", standScrews: true }, outline: MULTI_PIECE_OUTLINE },
  { name: "outline stripPlace=wall", patch: { source: "outline", height: 90, stripPlace: "wall" }, outline: HOLLOW_OUTLINE },

  // 64-68: problem cases & edge cases
  { name: "problem=empty text", patch: { text: "   " } },
  { name: "problem=empty outline", patch: { source: "outline" }, outline: null },
  { name: "problem=solid", patch: { text: "I", height: 20, wall: 8 } },
  { name: "problem=shallow", patch: { text: "O", depth: 8, back: 4, stripHeight: 4 } },
  { name: "problem=large", patch: { text: "A".repeat(101) } },
];

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  await loadTextFonts();
  // Register a real custom font derived from Sans to exercise custom font lookup & extraction.
  const sansData = textFont("Sans").data as FontData;
  registerCustomFont({ id: CUSTOM_FONT_ID, name: "GP52 Test Font", data: sansData }, true);
});

afterAll(() => {
  resetCustomFontsForTests();
});

describe("audit gp52-11: worker-path lightLettersPlan parity over 65+ settings", () => {
  it(`has at least 60 distinct test settings (actual: ${CASES.length})`, () => {
    expect(CASES.length).toBeGreaterThanOrEqual(60);
  });

  it("produces bit-for-bit identical plans number by number across every setting", async () => {
    for (const testCase of CASES) {
      const settings = set(testCase.patch);
      const outline = testCase.outline ?? null;
      if (settings.source === "text") {
        await loadGlyphsForText(settings.text, settings.font);
      }
      const direct = lightLettersPlan(runtime, settings, outline);

      // Simulate the exact worker round-trip: extract outlines on page -> pack -> unpack in worker -> lightLettersPlan -> pack -> unpack on page.
      const textLines = settings.source === "text" ? extractLightTextLines(settings) : null;
      const reqPacked = packValue({ settings, outline, textLines });
      const received = new Map<unknown[], number>();
      const reqUnpacked = unpackValue(reqPacked.value, reqPacked.buffers, [], received) as {
        settings: LightLettersSettings;
        outline: LightOutline | null;
        textLines: ReturnType<typeof extractLightTextLines> | null;
      };
      const workerBuilt = lightLettersPlan(runtime, reqUnpacked.settings, reqUnpacked.outline, reqUnpacked.textLines);
      const resPacked = packValue(workerBuilt, received);
      const workerPlan = unpackValue(resPacked.value, resPacked.buffers, reqPacked.lists);

      expect(workerPlan, `Mismatch for case: ${testCase.name}`).toEqual(direct);
    }
  }, 60_000);
});
