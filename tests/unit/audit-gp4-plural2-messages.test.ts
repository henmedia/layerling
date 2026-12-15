import { beforeAll, describe, expect, it } from "vitest";
import { backupDoneKey } from "@/lib/backupDownload";
import { ensureLanguageLoaded, translate, translatePlural } from "@/lib/i18n";

describe("audit gp4-plural2: case and count-after-noun regressions", () => {
  beforeAll(async () => {
    await Promise.all((["ar", "cs", "pl", "ro", "ru", "sl"] as const).map(ensureLanguageLoaded));
  });

  it("uses matching nominative verb in Slovenian status.exportSplinters", () => {
    const text = translate("sl", "status.exportSplinters", { count: 3 });
    expect(text).toContain("niso zapisani: drobni prosti kosci (3)");
  });

  it("places secondary shape counts after the noun in backupDoneWithShapes for cs and ro", () => {
    const keyMany = backupDoneKey(5, 3);
    expect(translatePlural("cs", 5, keyMany, keyMany, { shapes: 3, name: "a.zip" })).toBe(
      "Zálohováno 5 projektů do a.zip, vlastní tvary: 3",
    );
    const keyOneDesign = backupDoneKey(1, 3);
    expect(translatePlural("cs", 1, keyOneDesign, keyOneDesign, { shapes: 3, name: "a.zip" })).toBe(
      "Zálohován 1 projekt do a.zip, vlastní tvary: 3",
    );
    for (const [designs, shapes] of [[20, 25], [3, 25], [1, 25]] as const) {
      const key = backupDoneKey(designs, shapes);
      expect(translatePlural("ro", designs, key, key, { shapes, name: "a.zip" })).toContain("forme proprii (25)");
    }
  });

  it("places counts after nouns in multi-count and remaining counted messages", () => {
    expect(translate("cs", "status.importObjectParts", { name: "x.3mf", objects: 2, count: 2 })).toContain("objekty (2)");
    expect(translate("ro", "status.importColoredParts", { name: "x.3mf", count: 20 })).toContain("culori (20)");
    expect(translate("ro", "status.importObjectParts", { name: "x.3mf", objects: 20, count: 20 })).toContain("obiecte (20)");
    expect(translate("ar", "status.importObjectParts", { name: "x.3mf", objects: 3, count: 3 })).toContain("أجسام (3)");
    expect(translate("pl", "vaseCheck.lampSpokesNoRoom", { count: 3 })).toContain("ramiona (3)");
    expect(translate("cs", "vaseCheck.lampSpokesNoRoom", { count: 3 })).toContain("paprsky (3)");
    expect(translate("ro", "layerCheck.view.perSecond", { count: 25 })).toBe("straturi/s: 25");
    expect(translate("ar", "layerCheck.view.perSecond", { count: 5 })).toBe("طبقات/ث: 5");
    expect(translate("ar", "dashboard.minutesAgo", { count: 5 })).toBe("منذ 5 د");
  });
});
