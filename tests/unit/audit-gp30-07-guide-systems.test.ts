import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Audit gp30-07: chapter 03 lists energyChain in Systems across all 27 languages", () => {
  it("mentions {{ui:shape.energyChain}} on the {{ui:library.section.systems}} overview line in every guide language", () => {
    const locales = readdirSync("docs/guide")
      .filter((entry) => entry !== "images" && statSync(path.join("docs/guide", entry)).isDirectory())
      .sort();
    expect(locales).toHaveLength(27);

    const missing: string[] = [];
    for (const locale of locales) {
      const file = readdirSync(path.join("docs/guide", locale)).find((name) => name.startsWith("03-"));
      expect(file, locale).toBeDefined();
      const lines = readFileSync(path.join("docs/guide", locale, file!), "utf8").split(/\r?\n/);
      const systemsLine = lines.find((line) => line.includes("{{ui:library.section.systems}}"));
      expect(systemsLine, `${locale}/${file}`).toBeDefined();
      if (!systemsLine!.includes("{{ui:shape.energyChain}}")) missing.push(locale);
    }
    expect(missing).toEqual([]);
  });
});
