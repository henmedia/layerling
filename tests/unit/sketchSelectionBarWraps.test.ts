import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * With a whole sketch selected the bar holds more than a window of 1024 px is wide. It ran out on both sides and its
 * icons shrank to dots, because nothing let it go on in a second row.
 */
const css = readFileSync("apps/web/src/app/globals.css", "utf8").replace(/\r\n/g, "\n");
const rule = (selector: string) => {
  const at = css.indexOf(`\n${selector} {`);
  expect(at, selector).toBeGreaterThan(0);
  return css.slice(at, css.indexOf("}", at));
};

describe("the bar over a selection in the sketch", () => {
  it("goes on in a second row instead of running out of the window", () => {
    const bar = rule(".sketch-point-actions");
    expect(bar).toMatch(/flex-wrap: wrap;/);
    expect(bar).toMatch(/max-width: calc\(100% - \d+px\);/);
  });

  it("keeps the size of its icons", () => {
    expect(rule(".sketch-point-actions svg")).toMatch(/flex: none;/);
  });

  it("shows the icons alone on a phone, so that it does not cover the selection", () => {
    const at = css.indexOf(".sketch-point-actions button > svg + span");
    expect(at).toBeGreaterThan(0);
    expect(css.slice(css.lastIndexOf("@media", at), at)).toMatch(/^@media \(max-width: 720px\)/);
    expect(css.slice(at, css.indexOf("}", at))).toMatch(/display: none;/);
  });
});
