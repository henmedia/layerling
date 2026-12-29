import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* Audit gp45-01: TopActionPanel (Export/Import/Attachments) must sit above tool panels (.edge-modifier-panel, .split-panel, .vase-drawing-window) and below toasts/menus, and close before underlying tools on Escape. */

const css = readFileSync(new URL("../../apps/web/src/app/globals.css", import.meta.url), "utf8");
const editorSrc = readFileSync(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url), "utf8");

function zIndexOf(selector: string): number {
  const start = css.indexOf(`\n${selector} {`);
  expect(start, `selector ${selector} found`).toBeGreaterThan(-1);
  const block = css.slice(start, css.indexOf("}", start));
  const match = block.match(/z-index:\s*(\d+)/);
  expect(match, `z-index in ${selector}`).not.toBeNull();
  return Number(match![1]);
}

describe("Audit gp45-01: TopActionPanel stacking and Escape precedence", () => {
  it("layers .top-action-panel above tool panels and below notices and ribbon menus", () => {
    const topPanelZ = zIndexOf(".top-action-panel");
    const edgePanelZ = zIndexOf(".edge-modifier-panel");
    const splitPanelZ = zIndexOf(".split-panel");
    const statusZ = zIndexOf(".editor-status");

    expect(topPanelZ).toBeGreaterThan(edgePanelZ);
    expect(topPanelZ).toBeGreaterThan(splitPanelZ);
    expect(topPanelZ).toBeLessThan(statusZ);
  });

  it("closes topPanel before cancelling splitSession, edgeModifier, or other tool panels on Escape", () => {
    const splitEffect = editorSrc.indexOf("if (!splitSession) return;\n    const onKeyDown = (event: KeyboardEvent) => {");
    expect(splitEffect).toBeGreaterThan(-1);
    const splitWindow = editorSrc.slice(splitEffect, splitEffect + 1300);
    expect(splitWindow).toContain("if (topPanel)");
    expect(splitWindow).toContain("setTopPanel(null)");
    expect(splitWindow).toContain('event.key === "Enter" && !event.repeat && !topPanel');

    const edgeEffect = editorSrc.indexOf("if (!edgeModifier) return;\n    const onKeyDown = (event: KeyboardEvent) => {");
    expect(edgeEffect).toBeGreaterThan(-1);
    const edgeWindow = editorSrc.slice(edgeEffect, edgeEffect + 1300);
    expect(edgeWindow).toContain("if (topPanel)");
    expect(edgeWindow).toContain("setTopPanel(null)");
    expect(edgeWindow).toContain('event.key === "Enter" && !event.repeat && !topPanel');

    const mainEsc = editorSrc.indexOf('if (event.key === "Escape") {\n        // A drag that the work area cancels');
    expect(mainEsc).toBeGreaterThan(-1);
    const mainEscHead = editorSrc.slice(mainEsc, mainEsc + 600);
    expect(mainEscHead).toContain("if (topPanel)");
    expect(mainEscHead).toContain("setTopPanel(null)");
  });
});
