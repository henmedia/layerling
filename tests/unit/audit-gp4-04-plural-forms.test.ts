import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { backupDoneKey } from "@/lib/backupDownload";
import { ensureLanguageLoaded, translatePlural } from "@/lib/i18n";
import { historyStepTextIn } from "@/lib/historyStepText";
import { MESSAGES_EN } from "@/lib/messages.en";
import { noticeHelpSection } from "@/lib/noticeHelp";
import { SEVERAL_PLURALS_LANGUAGES } from "./everyLanguage.fixtures";

const SRC = resolve(__dirname, "../../apps/web/src");

describe("audit gp4-04: counted messages use the plural form of the language", () => {
  beforeAll(async () => {
    await Promise.all(SEVERAL_PLURALS_LANGUAGES.map((language) => ensureLanguageLoaded(language)));
  });

  it("says a history step in the plural form of its count", () => {
    const deleted = (count: number) => historyStepTextIn("ru", { key: "historyStep.deletedMany", values: { count } });
    expect(deleted(3)).toBe("Удалены 3 объекта");
    expect(deleted(5)).toBe("Удалено 5 объектов");
    expect(deleted(21)).toBe("Удалён 21 объект");
    expect(historyStepTextIn("en", { key: "historyStep.deletedMany", values: { count: 3 } })).toBe(MESSAGES_EN["historyStep.deletedMany"].replace("{count}", "3"));
  });

  it("keeps the measure and the steps without a count", () => {
    expect(historyStepTextIn("pl", { key: "historyStep.roundedMany", values: { count: 2 }, detail: { kind: "length", mm: 5 } })).toBe("Zaokrąglono krawędzie 2 obiektów (5 mm)");
    expect(historyStepTextIn("en", { key: "historyStep.changed" })).toBe(MESSAGES_EN["historyStep.changed"]);
  });

  it("adds the Romanian de from twenty on only", () => {
    expect(translatePlural("ro", 3, "status.filletedOne", "status.filletedMany")).toBe("3 muchii rotunjite");
    expect(translatePlural("ro", 20, "status.filletedOne", "status.filletedMany")).toBe("20 de muchii rotunjite");
  });

  it("chooses the form of the cut faces by their number, not by the number of connectors", () => {
    const fit = (faces: number, count: number) => translatePlural("ru", faces, "split.connectorsFitOne", "split.connectorsFitMany", { faces, count });
    expect(fit(2, 21)).toBe("На 2 срезах поместится: 21.");
    expect(fit(21, 2)).toBe("На 21 срезе поместится: 2.");
  });

  it("finds the FAQ answer for every plural form of a message", () => {
    for (const language of SEVERAL_PLURALS_LANGUAGES) {
      for (const count of [2, 3, 5, 11, 21, 100]) {
        const message = translatePlural(language, count, "status.bedOverhangOne", "status.bedOverhangMany", { printer: "A1 mini" });
        expect(noticeHelpSection(message, language), `${language} ${count}: ${message}`).toBe("faqPrinterFit");
      }
    }
  });

  it("uses a singular of the language for 1 where the message has none of its own", () => {
    const shapes = (language: "ro" | "ru" | "uk" | "en", count: number) => translatePlural(language, count, "dashboard.shapeCount", "dashboard.shapeCount");
    expect(shapes("ro", 1)).toBe("1 formă");
    expect(shapes("ro", 3)).toBe("3 forme");
    expect(shapes("ro", 20)).toBe("20 de forme");
    expect(shapes("ru", 1)).toBe("1 фигура");
    expect(shapes("uk", 1)).toBe("1 фігура");
    expect(shapes("uk", 21)).toBe("21 фігура");
    expect(shapes("uk", 3)).toBe("3 фігури");
    expect(shapes("uk", 11)).toBe("11 фігур");
    expect(shapes("en", 1)).toBe(MESSAGES_EN["dashboard.shapeCount"].replace("{count}", "1"));
    expect(translatePlural("ro", 1, "status.filletedOne", "status.filletedMany")).not.toContain("de muchii");
  });

  it("gives the notice after a backup the plural form of its designs, not of its shapes", () => {
    const key = backupDoneKey(3, 21);
    expect(translatePlural("pl", 3, key, key, { shapes: 21, name: "a.zip" })).toBe("Kopia zapasowa w a.zip: 3 projekty, własne kształty: 21");
  });

  it("leaves no direct t() call for a counted message that has plural forms", () => {
    const ru = readFileSync(resolve(SRC, "lib/messages.ru.ts"), "utf8");
    const keys = new Set([...ru.matchAll(/"([\w.]+)\.few":/g)].map((match) => match[1]));
    expect(keys.size).toBeGreaterThan(150);
    const direct: string[] = [];
    for (const file of readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter((name) => /\.tsx?$/.test(name))) {
      const source = readFileSync(resolve(SRC, file), "utf8");
      // The key argument of t(...), also where a condition picks it from several.
      for (const call of source.matchAll(/(?<![\w.])t\(([^,;]{0,300}?),/g)) {
        for (const key of call[1].matchAll(/"([\w.]+)"/g)) if (keys.has(key[1])) direct.push(`${file}: ${key[1]}`);
      }
    }
    expect(direct).toEqual([]);
  });

  it("uses Arabic neutral base wording for 100/200/0 without plural noun directly after the number", () => {
    expect(translatePlural("ar", 100, "status.faceToolCreated", "status.faceToolCreatedMany", { depth: "5 mm" })).toBe("سُحبت الأوجه (100) إلى الخارج بمقدار 5 mm");
    expect(translatePlural("ar", 100, "status.faceToolPocketCreated", "status.faceToolPocketsCreated", { depth: "5 mm" })).toBe("قُطعت الجيوب (100) بعمق 5 mm في الأوجه");
    expect(translatePlural("ar", 100, "status.alignedMiddleOne", "status.alignedMiddleMany", { alignment: "X" })).toBe("وُضع منتصف الأشكال (100) على الجانب: X");
    expect(translatePlural("ar", 100, "status.mcpAlignedMiddleOne", "status.mcpAlignedMiddleMany", { alignment: "X" })).toBe("وضع MCP منتصف الأجسام (100) على الجانب: X");
    expect(translatePlural("ar", 100, "status.mirroredOneAcross", "status.mirroredManyAcross", { axis: "X", name: "Box" })).toBe("عُكست الأشكال (100) (X) عبر منتصف Box");
  });

  it("uses plural forms for the remaining *Many and counted historyStep keys", () => {
    expect(translatePlural("ru", 2, "sketch.sweepManyPaths", "sketch.sweepManyPaths")).toContain("Найдены 2 отдельные траектории");
    expect(translatePlural("uk", 2, "sketch.sweepManyPaths", "sketch.sweepManyPaths")).toContain("Знайдено 2 окремі шляхи");
    expect(translatePlural("pl", 3, "status.sketchMadeConstruction", "status.sketchManyMadeConstruction")).toBe("Zmieniono 3 linie na konstrukcyjne");
    expect(translatePlural("ar", 2, "status.sketchMadeSolid", "status.sketchManyMadeSolid")).toBe("تم تحويل خطين (2) إلى خطوط عادية");
    expect(translatePlural("cs", 3, "status.addedToGroup", "status.addedManyToGroup", { group: "G" })).toBe("Přidány 3 díly do „G“");
    expect(translatePlural("ro", 20, "notice.movedManyToFolder", "notice.movedManyToFolder", { folder: "F" })).toBe("20 de designuri mutate în folderul F.");
    expect(translatePlural("ro", 3, "notice.movedManyToRoot", "notice.movedManyToRoot")).toBe("3 designuri mutate la nivelul de sus.");
    expect(historyStepTextIn("ru", { key: "historyStep.copiesOf", values: { count: 3, name: "Box" } })).toBe("Сделаны 3 копии Box");
    expect(historyStepTextIn("sl", { key: "historyStep.grouped", values: { count: 2, name: "G" } })).toBe("Združena 2 objekta v G");
    expect(historyStepTextIn("he", { key: "historyStep.splitOne", values: { count: 2, name: "Box" } })).toBe("Box פוצל לשני גופים (2)");
  });
});
