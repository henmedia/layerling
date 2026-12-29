import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* Audit gp45-01: keep .export-dialog-footer sticky at the bottom of .export-dialog-body so the primary Export button stays visible on 1280x768 screens and with pinned ribbons. */

const css = readFileSync(new URL("../../apps/web/src/app/globals.css", import.meta.url), "utf8");

function rule(selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  expect(start, `selector ${selector} found`).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf("}", start));
}

describe("Audit gp45-01: Export dialog footer stays sticky", () => {
  it("pins .export-dialog-footer to the bottom of the scrolling export body", () => {
    const footer = rule(".export-dialog-footer");
    expect(footer).toContain("position: sticky;");
    expect(footer).toContain("bottom: 0;");
    expect(footer).toContain("background: #fff;");
  });
});
