import { beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { loadTextFonts } from "@/lib/textFonts";
import { displayTextOf, straightTextShapes } from "@/lib/textGeometry";
import { tagBackRegion } from "@/lib/tagBack";
import { fontPreview } from "@/lib/fontPreview";
import { textCharacters } from "@/lib/customFonts";
import { encodeBraille } from "@/lib/braille";
import { gridfinityLabelLetters } from "@/lib/gridfinityLabelText";

describe("audit gp46-05: decomposed NFD text normalizes to NFC across rendering, previews, subsets, and Braille", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  it("draws decomposed NFD European accents and Arabic Hamza identically to NFC instead of '?'", () => {
    for (const nfc of ["Grüße", "Café", "España", "Český", "Erdő", "أهلاً"]) {
      const nfd = nfc.normalize("NFD");
      expect(nfd).not.toBe(nfc);
      expect(displayTextOf({ text: nfd, font: "Sans" })).toBe(displayTextOf({ text: nfc, font: "Sans" }));
      expect(straightTextShapes({ text: nfd, font: "Sans" }, 20).length).toBe(
        straightTextShapes({ text: nfc, font: "Sans" }, 20).length,
      );
    }
  });

  it("leaves alone what the typeface draws as typed", () => {
    // Script has the accents as characters of their own, and lacks some letters put together with them.
    for (const text of ["café".normalize("NFD"), "o\u0328", "d\u0327"]) expect(displayTextOf({ text, font: "Script" })).toBe(text);
    // The ohm sign has a drawing of its own beside the Greek letter.
    for (const font of ["Multilanguage", "Rounded"]) expect(displayTextOf({ text: "\u2126 5", font })).toBe("\u2126 5");
  });

  it("matches NFC in tagBackRegion, fontPreview, textCharacters, and Gridfinity labels", async () => {
    const runtime = await Module();
    runtime.setup();
    const created: { delete(): void }[] = [];
    const keep = <T extends { delete(): void }>(x: T) => { created.push(x); return x; };
    try {
      const nfc = "Café\nGrüße";
      const nfd = nfc.normalize("NFD");
      const rNfc = tagBackRegion(runtime, keep, { text: nfc, size: 4, depth: 0.8, font: "Sans" }, { x: 0, z: 0 });
      const rNfd = tagBackRegion(runtime, keep, { text: nfd, size: 4, depth: 0.8, font: "Sans" }, { x: 0, z: 0 });
      expect(rNfc).not.toBeNull();
      expect(rNfd).not.toBeNull();
      expect(rNfd!.area()).toBeCloseTo(rNfc!.area(), 4);
    } finally {
      created.forEach((c) => c.delete());
    }

    expect(fontPreview("Sans", "Café".normalize("NFD"))).toEqual(fontPreview("Sans", "Café"));
    // A design keeps both forms: which one is drawn depends on what its font has.
    for (const char of [...textCharacters("Café"), "\u0301"]) expect(textCharacters("Café".normalize("NFD")).has(char)).toBe(true);

    const gfBase = {
      kind: "gridfinity" as const,
      gridfinityType: "bin" as const,
      gridfinityUnitsX: 2,
      gridfinityUnitsY: 1,
      gridfinityHeightUnits: 4,
      gridfinityLabelFront: true,
      gridfinityLabelFont: "Sans",
    };
    const gfNfc = gridfinityLabelLetters({ ...gfBase, gridfinityLabelFrontText: "Café" });
    const gfNfd = gridfinityLabelLetters({ ...gfBase, gridfinityLabelFrontText: "Café".normalize("NFD") });
    expect(gfNfd).toEqual(gfNfc);
  });

  it("treats NFD accented letters identically to NFC in Grade 1 Braille instead of silently dropping the accent", () => {
    const nfc = encodeBraille("Café");
    const nfd = encodeBraille("Café".normalize("NFD"));
    expect(nfd).toEqual(nfc);
  });
});
