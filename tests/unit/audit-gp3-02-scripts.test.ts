import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { analyseCatalogue } from "../../scripts/i18n-status.mjs";

const REPO_ROOT = resolve(__dirname, "../..");

describe("audit gp3-02: measure-main-thread open-lyl and i18n-status undefined values", () => {
  it("open-lyl skips earlier closed editors and passes a 2000ms timeout to list_objects", () => {
    const source = readFileSync(resolve(REPO_ROOT, "scripts/measure-main-thread.mjs"), "utf8");
    const openLylStart = source.indexOf('key: "open-lyl"');
    const exportStepStart = source.indexOf('key: "export-step"');
    expect(openLylStart).toBeGreaterThan(-1);
    expect(exportStepStart).toBeGreaterThan(openLylStart);
    const openLylBlock = source.slice(openLylStart, exportStepStart);
    expect(openLylBlock).toContain("earlier.has(editor.editorNumber)");
    expect(openLylBlock).toContain('mcp("list_objects", {}, 2000)');
  });

  it("analyseCatalogue reports undefined entries only as missing, not as placeholder mismatches", () => {
    const english = { greeting: "Hello {name}", plain: "World" };
    const catalogue = { greeting: undefined, plain: "Welt" } as unknown as Record<string, string>;
    const result = analyseCatalogue(english, catalogue);
    expect(result.missing).toEqual(["greeting"]);
    expect(result.mismatched).toEqual([]);
    expect(result.empty).toEqual([]);
  });
});
