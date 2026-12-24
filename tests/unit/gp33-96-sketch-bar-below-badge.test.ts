import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * The bar over a selection in the sketch lay on the green badge that picks what the sketch becomes: with a line or a point
 * selected "Extrusion sketch" could neither be read nor opened. jsdom lays nothing out, so this holds the two places.
 */
const css = readFileSync("apps/web/src/app/globals.css", "utf8").replace(/\r\n/g, "\n");
const rule = (selector: string, from = 0) => {
  const at = css.indexOf(`\n${selector} {`, from);
  expect(at, selector).toBeGreaterThan(0);
  return css.slice(at, css.indexOf("}", at));
};
const number = (text: string, property: string) => Number(new RegExp(`\\n\\s*${property}: (\\d+)`).exec(text)?.[1]);
/** The badge's one row: 11 px letters, a line of at most 1.5 of them, and its fields' 4 px above and below. */
const ROW = Math.ceil(11 * 1.5) + 8;

describe("the bar over a selection in the sketch keeps clear of the badge", () => {
  it("begins below it", () => {
    expect(number(rule(".sketch-point-actions"), "top")).toBeGreaterThanOrEqual(number(rule(".sketch-mode-badge"), "top") + ROW);
  });

  it("on a phone also below its second row, which the three fields of a sweep need", () => {
    const selector = "  .sketch-mode-badge:has(.sketch-sweep-end-size) ~ .sketch-point-actions,\n  .sketch-workspace-stage .sketch-mode-badge:has(.sketch-sweep-end-size) ~ .axis-lock-badge";
    const at = css.indexOf(`\n${selector} {`);
    expect(at).toBeGreaterThan(0);
    expect(css.slice(css.lastIndexOf("@media", at), at)).toMatch(/^@media \(max-width: 720px\)/);
    expect(number(rule(selector), "top")).toBeGreaterThanOrEqual(number(rule(".sketch-mode-badge"), "top") + 2 * ROW);
  });

  it("the axis lock's badge, shown while a point is held, is not hidden by the bar", () => {
    const lock = rule(".sketch-workspace-stage .axis-lock-badge");
    expect(number(lock, "z-index")).toBeGreaterThan(number(rule(".sketch-point-actions"), "z-index"));
    expect(rule(".axis-lock-badge")).toMatch(/pointer-events: none;/);
  });
});
