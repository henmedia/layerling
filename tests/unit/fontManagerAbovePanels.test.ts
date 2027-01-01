import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(__dirname, "../../apps/web/src/app/globals.css"), "utf8");

const zIndexOf = (selector: string) => {
  const escaped = selector.replace(/[.]/g, "\\.");
  const rule = new RegExp(`(?:^|\\n)${escaped} \\{[^}]*?z-index:\\s*(\\d+)`).exec(css);
  return rule ? Number(rule[1]) : NaN;
};

describe("the window for one's own fonts (#3276)", () => {
  it("lies above the tool window whose font list opened it", () => {
    const fonts = zIndexOf(".edge-modifier-panel.font-manager-panel");
    expect(fonts).toBeGreaterThan(zIndexOf(".edge-modifier-panel"));
    // Light letters is a top panel, not an edge panel.
    expect(fonts).toBeGreaterThan(zIndexOf(".top-action-panel"));
  });

  it("closes first on Escape", () => {
    const editor = readFileSync(resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const escape = editor.indexOf("A drag that the work area cancels with this key");
    const fonts = editor.indexOf("if (fontManagerOpen) {", escape);
    expect(fonts).toBeGreaterThan(escape);
    expect(fonts).toBeLessThan(editor.indexOf("if (topPanel) {", escape));
  });
});
