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

  it("moved, keeps its title bar whole and lets the panel's own limit count", () => {
    expect(rule(".top-action-panel header")).toContain("flex-shrink: 0");
    expect(rule(".top-action-panel.floating > .export-dialog-body,\n.top-action-panel.floating > .top-action-body")).toContain("max-height: none");
  });

  it("ends higher below the focus bar and in the preview", () => {
    const focus = readFileSync(new URL("../../apps/web/src/app/focusMode.css", import.meta.url), "utf8");
    expect(focus).toContain('html[data-focus-bar="over-panels"] .import-action-panel:not(.floating, .tool-insert-large) > .top-action-body {\n  max-height: calc(100dvh - var(--editor-toolbar-height) - 144px);');
    expect(focus).toContain('html[data-view-mode="preview"] .import-action-panel:not(.floating, .tool-insert-large) > .top-action-body {\n  max-height: calc(100dvh - 140px);');
  });
});
