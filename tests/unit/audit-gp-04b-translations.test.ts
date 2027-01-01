import { describe, expect, it } from "vitest";
import { MESSAGES_EN } from "@/lib/messages.en";

const MESSAGE_FILES = import.meta.glob("../../apps/web/src/lib/messages.*.ts", { eager: true }) as Record<
  string,
  Record<string, Record<string, string>>
>;

function catalogueOf(language: string) {
  const entry = Object.entries(MESSAGE_FILES).find(([path]) => path.endsWith(`/messages.${language}.ts`));
  return entry ? entry[1][`MESSAGES_${language.toUpperCase().replace(/-/g, "_")}`] : undefined;
}

function placeholdersOf(text: string): string[] {
  return [...text.matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((m) => m[0]).sort();
}

const COMPLETED_LANGUAGES = [
  "nb",
  "pt-br",
  "ro",
  "fi",
  "he",
  "ko",
  "ja",
  "ms",
  "hu",
  "pt-pt",
  "tr",
  "th",
] as const;

const VESA_KEYS = [
  "shape.vesaPlate",
  "shape.vesaPlate75",
  "shape.vesaPlate100",
  "vesaPlate.pattern",
  "vesaPlate.pattern75",
  "vesaPlate.pattern100",
  "vesaPlate.thickness",
  "vesaPlate.hole",
  "vesaPlate.corner",
  "vesaPlate.info",
  "vesaPlate.noRoom",
] as const;

const EXTRA_46_KEYS = [
  "dashboard.moveSelectedTitle",
  "sketch.flipCurve",
  "sketch.flipCurveHint",
  "shortcuts.resizeHandle",
  "shortcuts.rotateRingSteps",
  "shortcuts.cruiseModifiers",
  "shortcuts.frameReverse",
  "shortcuts.edgeFaceAdd",
  "shortcuts.edgeSingle",
  "shortcuts.layerStep",
  "shortcuts.layerPage",
  "shortcuts.layerEnds",
  "shortcuts.layerPlay",
  "shortcuts.layerFinding",
  "shortcuts.drawingUndo",
  "shortcuts.drawingDelete",
  "shortcuts.drawingEscape",
  "status.sketchCurveFlipped",
  ...VESA_KEYS,
  "library.vesselsNote",
  "fan.part.body",
  "fan.part.inlet",
  "fan.part.outlet",
  "fan.part.hub",
  "fan.part.lug",
  "fan.part.screwHole",
  "fan.part.screwHoleBelow",
  "foldingHandle.part.eye",
  "foldingHandle.part.arm",
  "foldingHandle.part.lug",
  "foldingHandle.part.pin",
  "foldingHandle.part.bar",
  "foldingHandle.part.tray",
  "frenchCleat.part.rail",
  "frenchCleat.part.bevel",
  "frenchCleat.part.screwHole",
  "sketch.solidEmpty",
  "notice.movedManyToFolder",
  "notice.movedManyToRoot",
] as const;

const BIDI_MARKS = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\u061C]/;

describe("audit gp-04b: missing interface translations filled in 12 languages", () => {
  const enKeys = Object.keys(MESSAGES_EN);

  it.each(COMPLETED_LANGUAGES)("%s defines every English key with non-empty text", (lang) => {
    const cat = catalogueOf(lang);
    expect(cat, lang).toBeDefined();
    const missing = enKeys.filter((k) => !(k in cat!));
    expect(missing, `${lang} missing keys`).toEqual([]);
    const empty = enKeys.filter((k) => !cat![k]?.trim());
    expect(empty, `${lang} empty values`).toEqual([]);
  });

  it.each(COMPLETED_LANGUAGES)("%s preserves all English placeholders", (lang) => {
    const cat = catalogueOf(lang)!;
    const mismatches: string[] = [];
    for (const k of enKeys) {
      const enPh = placeholdersOf(MESSAGES_EN[k as keyof typeof MESSAGES_EN]);
      const langPh = placeholdersOf(cat[k]);
      if (enPh.length !== langPh.length || enPh.some((p, i) => p !== langPh[i])) {
        mismatches.push(`${k}: expected [${enPh.join(", ")}], got [${langPh.join(", ")}]`);
      }
    }
    expect(mismatches, `${lang} placeholder mismatches`).toEqual([]);
  });

  it("places newly translated keys in English order", () => {
    const enOrder = new Map(enKeys.map((k, i) => [k, i]));
    for (const lang of COMPLETED_LANGUAGES) {
      const cat = catalogueOf(lang)!;
      const keys = Object.keys(cat);
      const checked = ["ms", "hu", "pt-pt", "tr", "th"].includes(lang) ? EXTRA_46_KEYS : VESA_KEYS;
      for (const k of checked) {
        const enIdx = enOrder.get(k)!;
        const prevEn = enKeys[enIdx - 1];
        const nextEn = enKeys[enIdx + 1];
        const langIdx = keys.indexOf(k);
        expect(langIdx, `${lang}:${k}`).toBeGreaterThan(keys.indexOf(prevEn));
        expect(langIdx, `${lang}:${k}`).toBeLessThan(keys.indexOf(nextEn));
      }
    }
  });

  it("contains no stray bidi marks in newly translated he and th keys", () => {
    const he = catalogueOf("he")!;
    for (const k of VESA_KEYS) {
      // A closed pair round a measure keeps its order (audit-gp52-03-rtl-measures); anything else is stray.
      expect(BIDI_MARKS.test(he[k].replace(/\u2066([^\u2066\u2069]*×[^\u2066\u2069]*)\u2069/g, "$1")), `he:${k}`).toBe(false);
    }
    const th = catalogueOf("th")!;
    for (const k of EXTRA_46_KEYS) {
      expect(BIDI_MARKS.test(th[k]), `th:${k}`).toBe(false);
    }
  });
});
