import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, tPlural } from "@/lib/i18n";
import { LANGUAGES } from "@/lib/languages";

const FILES = import.meta.glob("../../apps/web/src/lib/messages.*.ts", { eager: true }) as Record<
  string,
  Record<string, Record<string, string>>
>;

function catalogueOf(language: string) {
  const entry = Object.entries(FILES).find(([path]) => path.endsWith(`/messages.${language}.ts`));
  return entry ? entry[1][`MESSAGES_${language.toUpperCase().replace(/-/g, "_")}`] : undefined;
}

describe("audit gp2-04: lidLatches, lidSliders and lidDrawLatches singular/plural forms", () => {
  afterEach(async () => {
    await setLanguage("en", false);
  });

  it("picks clean singular and plural forms in English and German without latch(es) or slash forms", async () => {
    await setLanguage("en", false);
    expect(tPlural(1, "status.lidLatchesOne", "status.lidLatches", { pin: "3 mm" })).toBe(
      "1 latch with a clip beside the lid, pins 3 mm.",
    );
    expect(tPlural(2, "status.lidLatchesOne", "status.lidLatches", { pin: "3 mm" })).toBe(
      "2 latches with clips beside the lid, pins 3 mm.",
    );
    expect(tPlural(1, "status.lidSlidersOne", "status.lidSliders", { travel: "6" })).toContain("1 slide latch:");
    expect(tPlural(2, "status.lidSlidersOne", "status.lidSliders", { travel: "6" })).toContain("2 slide latches:");
    expect(tPlural(1, "status.lidDrawLatchesOne", "status.lidDrawLatches", { clamp: "2" })).toContain("1 draw latch,");
    expect(tPlural(2, "status.lidDrawLatchesOne", "status.lidDrawLatches", { clamp: "2" })).toContain("2 draw latches,");

    await setLanguage("de", false);
    expect(tPlural(1, "status.lidLatchesOne", "status.lidLatches", { pin: "3 mm" })).toBe(
      "1 Verschluss mit Clip neben dem Deckel, Stifte 3 mm.",
    );
    expect(tPlural(2, "status.lidLatchesOne", "status.lidLatches", { pin: "3 mm" })).toBe(
      "2 Verschlüsse mit Clips neben dem Deckel, Stifte 3 mm.",
    );
    expect(tPlural(1, "status.lidDrawLatchesOne", "status.lidDrawLatches", { clamp: "2" })).toContain("1 Spannverschluss,");
    expect(tPlural(2, "status.lidDrawLatchesOne", "status.lidDrawLatches", { clamp: "2" })).toContain("2 Spannverschlüsse,");
  });

  it("leaves no parenthesized or slash singular/plural suffixes on the three lid latch keys in any language", () => {
    const keys = [
      "status.lidLatches",
      "status.lidLatchesOne",
      "status.lidSliders",
      "status.lidSlidersOne",
      "status.lidDrawLatches",
      "status.lidDrawLatchesOne",
    ];
    for (const language of LANGUAGES) {
      const cat = catalogueOf(language)!;
      for (const key of keys) {
        const val = cat[key];
        expect(val, `${language}:${key}`).toBeTruthy();
        expect(val, `${language}:${key}`).not.toMatch(/\p{L}\((?:s|es|e|en|i|oare)\)(?!\p{L})/iu);
        expect(val, `${language}:${key}`).not.toContain("/");
      }
    }
  });
});
