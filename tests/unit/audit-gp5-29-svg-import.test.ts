// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { importedShapeFromSvgWithReport } from "@/lib/svgImport";
import { setLanguage } from "@/lib/i18n";
import { localizedError } from "@/lib/userErrors";

describe("audit gp5-29: svgImport damaged files and page offset overflow", () => {
  const crashCases = [
    ["rect with rx=1e400", `<svg xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="10" height="10" rx="1e400"/></svg>`],
    ["circle with r=1e400", `<svg xmlns="http://www.w3.org/2000/svg"><circle cx="0" cy="0" r="1e400"/></svg>`],
    ["ellipse with rx=1e400", `<svg xmlns="http://www.w3.org/2000/svg"><ellipse cx="0" cy="0" rx="1e400" ry="10"/></svg>`],
    ["path starting with Q without M", `<svg xmlns="http://www.w3.org/2000/svg"><path d="Q 1 2 3 4"/></svg>`],
  ] as const;

  for (const [label, source] of crashCases) {
    it(`reports a localized SVG error instead of a raw TypeError for ${label}`, () => {
      setLanguage("de");
      let caught: unknown;
      try {
        importedShapeFromSvgWithReport("test.svg", source);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(Error);
      expect(caught).not.toBeInstanceOf(TypeError);
      const message = (caught as Error).message;
      expect(message).toMatch(/^SVG /);
      const localized = localizedError(message);
      expect(localized).not.toContain("Technische Angabe");
    });
  }

  it("does not put -Infinity into shape.x when viewBox x + width/2 overflows float64", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="1.5e308 0 1.5e308 100"><rect x="10" y="10" width="40" height="40"/></svg>`;
    const result = importedShapeFromSvgWithReport("extreme-viewbox.svg", svg, { keepPagePosition: true });
    expect(Number.isFinite(result.shape.x)).toBe(true);
    expect(Number.isFinite(result.shape.z)).toBe(true);
    expect(result.pageKept).toBe(false);
  });

  it("counts a path it cannot read as left out, beside one that comes in", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="10" height="10"/><circle cx="0" cy="0" r="1e400"/></svg>`;
    expect(importedShapeFromSvgWithReport("half.svg", svg).skippedShapes).toBe(1);
  });
});
