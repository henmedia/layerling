import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const globals = () => readFileSync(resolve(process.cwd(), "apps/web/src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");

describe("Audit gp45-07: small window & large text layout fit (footer, export format tabs, title settings)", () => {
  it("keeps editor footer links readable via horizontal scroll on narrow screens instead of crushing them", () => {
    const css = globals();
    const start = css.indexOf("@media (max-width: 600px) {\n  .dashboard-legal.editor-legal");
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, start + 500);
    expect(block).toContain("overflow-x: auto;");
    expect(block).toContain(".dashboard-legal.editor-legal .dashboard-legal-group a");
    expect(block).toContain("flex: 0 0 auto;");
  });

  it("keeps the sponsor pill inside the 30px editor footer at 125% and 150% text size", () => {
    const css = globals();
    const start = css.indexOf(".dashboard-legal.editor-legal a.dashboard-legal-sponsor {");
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, css.indexOf("}", start) + 1);
    expect(block).toContain("margin-block: 0;");
    expect(block).toContain("line-height: 1.15;");
  });

  it("gives ExportPanel format buttons tighter inline padding so STEP/PNG do not clip at 125% text size", () => {
    const css = globals();
    const start = css.indexOf(".export-format-slider button {");
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, css.indexOf("}", start) + 1);
    expect(block).toContain("padding: 0 2px;");
  });

  it("keeps the title-row settings button within the 44px title row instead of protruding above y=0", () => {
    const css = globals();
    const start = css.indexOf(".toolbar-title-row-actions .toolbar-title-settings {");
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, css.indexOf("}", start) + 1);
    expect(block).toContain("height: 32px;");
  });
});
