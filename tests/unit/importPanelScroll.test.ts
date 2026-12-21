import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Discussion #2909: on a low window the Import panel ran off the bottom with no way to scroll, and once moved its
// cards were squeezed to their least height so their texts ran into each other.
const css = readFileSync(new URL("../../apps/web/src/app/globals.css", import.meta.url), "utf8");

function rule(selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  expect(start, selector).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf("}", start));
}

describe("Import panel on a low window (#2909)", () => {
  it("ends above the status bar and scrolls, as Export does", () => {
    const body = rule(".import-action-panel .top-action-body");
    expect(body).toContain("max-height: calc(100dvh - var(--editor-toolbar-height) - var(--editor-footer-height) - 96px)");
    expect(body).toContain("overflow-y: auto");
  });

  it("keeps each card as tall as its text when the panel is cut to the room left", () => {
    expect(rule(".top-action-body")).toContain("grid-auto-rows: max-content");
  });
});
