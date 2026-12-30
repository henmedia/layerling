import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { EXPORT_FORMATS } from "@/lib/exportFormat";

describe("export format slider in RTL (GP47-03)", () => {
  const css = readFileSync(resolve(process.cwd(), "apps/web/src/app/globals.css"), "utf8");

  it("anchors the sliding marker with inset-inline-start so RTL starts on the right", () => {
    const beforeBlock = css.match(/\.export-format-slider::before\s*\{([^}]+)\}/);
    expect(beforeBlock).not.toBeNull();
    expect(beforeBlock![1]).toContain("inset-inline-start: 3px;");
    expect(beforeBlock![1]).not.toMatch(/\bleft:\s*3px;/);
  });

  it("moves the marker leftward in RTL for every format after the first", () => {
    EXPORT_FORMATS.forEach((format, index) => {
      const rule = css.match(new RegExp(`html\\[dir="rtl"\\] \\.export-format-slider\\[data-format="${format}"\\]::before \\{\\s*transform: translateX\\((-?\\d+)%\\)`));
      expect(rule ? Number(rule[1]) : 0, format).toBe(index === 0 ? 0 : -index * 100);
    });
  });
});
