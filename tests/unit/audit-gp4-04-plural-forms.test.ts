import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { ensureLanguageLoaded, translatePlural } from "@/lib/i18n";
import { historyStepTextIn } from "@/lib/historyStepText";
import { MESSAGES_EN } from "@/lib/messages.en";
import { noticeHelpSection } from "@/lib/noticeHelp";

const SRC = resolve(__dirname, "../../apps/web/src");

describe("audit gp4-04: counted messages use the plural form of the language", () => {
  beforeAll(async () => {
    await Promise.all((["ru", "pl", "cs", "ro", "sl", "ar", "he"] as const).map((language) => ensureLanguageLoaded(language)));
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
    for (const language of ["ru", "pl", "cs", "ro", "sl", "ar", "he"] as const) {
      for (const count of [2, 3, 5, 11, 21, 100]) {
        const message = translatePlural(language, count, "status.bedOverhangOne", "status.bedOverhangMany", { printer: "A1 mini" });
        expect(noticeHelpSection(message, language), `${language} ${count}: ${message}`).toBe("faqPrinterFit");
      }
    }
  });

  it("leaves no direct t() call for a counted message that has plural forms", () => {
    const ru = readFileSync(resolve(SRC, "lib/messages.ru.ts"), "utf8");
    const keys = new Set([...ru.matchAll(/"([\w.]+)\.few":/g)].map((match) => match[1]));
    expect(keys.size).toBeGreaterThan(100);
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
});
