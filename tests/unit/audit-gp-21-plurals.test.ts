import { afterEach, describe, expect, it } from "vitest";
import { analyseCatalogue } from "../../scripts/i18n-status.mjs";
import { setLanguage, tPlural } from "@/lib/i18n";
import { MESSAGES_EN } from "@/lib/messages.en";

describe("audit gp-21: Intl.PluralRules helper and plural forms", () => {
  afterEach(async () => {
    await setLanguage("en", false);
  });

  it("picks singular and plural forms in English and German", async () => {
    await setLanguage("en", false);
    expect(tPlural(1, "status.deletedOne", "status.deletedMany")).toBe("Deleted 1 shape");
    expect(tPlural(3, "status.deletedOne", "status.deletedMany")).toBe("Deleted 3 shapes");

    await setLanguage("de", false);
    expect(tPlural(1, "status.carryPlacedOne", "status.carryPlaced")).toBe("1 Teil auf die Fläche gesetzt");
    expect(tPlural(4, "status.carryPlacedOne", "status.carryPlaced")).toBe("4 Teile auf die Fläche gesetzt");
  });

  it("picks one/few/many variants in Russian, including 21 without falling back to hardcoded 1", async () => {
    await setLanguage("ru", false);
    expect(tPlural(1, "status.deletedOne", "status.deletedMany")).toBe("Удалена 1 фигура");
    expect(tPlural(2, "status.deletedOne", "status.deletedMany")).toBe("Удалены 2 объекта");
    expect(tPlural(5, "status.deletedOne", "status.deletedMany")).toBe("Удалено 5 объектов");
    expect(tPlural(21, "status.deletedOne", "status.deletedMany")).toBe("Удалён 21 объект");
  });

  it("picks few/many/two variants in Polish, Czech, Slovenian, Arabic and Hebrew", async () => {
    await setLanguage("pl", false);
    expect(tPlural(2, "status.deletedOne", "status.deletedMany")).toBe("Usunięto 2 obiekty");
    expect(tPlural(5, "status.deletedOne", "status.deletedMany")).toBe("Usunięto 5 obiektów");

    await setLanguage("cs", false);
    expect(tPlural(2, "status.deletedOne", "status.deletedMany")).toBe("Smazány 2 objekty");

    await setLanguage("sl", false);
    expect(tPlural(2, "status.deletedOne", "status.deletedMany")).toBe("Izbrisana 2 predmeta");
    expect(tPlural(3, "status.deletedOne", "status.deletedMany")).toBe("Izbrisani 3 predmeti");
    expect(tPlural(101, "status.deletedOne", "status.deletedMany")).toBe("Izbrisan 101 predmet");

    await setLanguage("ar", false);
    expect(tPlural(2, "status.deletedOne", "status.deletedMany")).toBe("حُذف جسمان (2)");
    expect(tPlural(3, "status.deletedOne", "status.deletedMany")).toBe("حُذفت 3 أجسام");
    expect(tPlural(11, "status.deletedOne", "status.deletedMany")).toBe("حُذف 11 جسمًا");

    await setLanguage("he", false);
    expect(tPlural(2, "status.deletedOne", "status.deletedMany")).toBe("נמחקו שני גופים (2)");
  });

  it("replaces all 10 English (s) messages with clean singular/plural pairs", async () => {
    const pairs = [
      ["status.importSvgSkippedOne", "status.importSvgSkipped", { name: "a.svg" }],
      ["status.drawingDimensionsDroppedOne", "status.drawingDimensionsDropped", undefined],
      ["status.carryPlacedOne", "status.carryPlaced", undefined],
      ["newFromSelection.bodyOne", "newFromSelection.body", undefined],
      ["selectionSets.savedOne", "selectionSets.saved", { name: "Set" }],
      ["selectionSets.selectedOne", "selectionSets.selected", { name: "Set" }],
      ["status.lidBoltsOne", "status.lidBolts", { travel: "4" }],
      ["status.lidSnapHooksOne", "status.lidSnapHooks", { arm: "8" }],
      ["status.lidTurnButtonsOne", "status.lidTurnButtons", undefined],
      ["status.lidHookClaspsOne", "status.lidHookClasps", undefined],
    ] as const;

    await setLanguage("en", false);
    for (const [oneKey, manyKey, values] of pairs) {
      expect(MESSAGES_EN[oneKey]).not.toContain("(s)");
      expect(MESSAGES_EN[manyKey]).not.toContain("(s)");
      const one = tPlural(1, oneKey, manyKey, values);
      const two = tPlural(2, oneKey, manyKey, values);
      expect(one).toContain("1");
      expect(two).toContain("2");
      expect(one).not.toBe(two);
    }
  });

  it("validates plural suffix keys in analyseCatalogue", () => {
    const english = { "a.many": "{count} items" };
    expect(analyseCatalogue(english, { "a.many": "{count} элементов", "a.many.few": "{count} элемента" })).toMatchObject({
      missing: [],
      unknown: [],
      empty: [],
      mismatched: [],
    });
    expect(analyseCatalogue(english, { "a.many": "{count} элементов", "a.many.few": "без числа", "b.unknown.few": "{count}" })).toMatchObject({
      unknown: ["b.unknown.few"],
      mismatched: ["a.many.few"],
    });
  });
});
