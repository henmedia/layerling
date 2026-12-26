import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = (file: string) => readFileSync(resolve(process.cwd(), "apps/web/src/app", file), "utf8").replace(/\r\n/g, "\n");

const contrast = (a: string, b: string) => {
  const light = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((part) => (part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
    .reduce((sum, part, index) => sum + part * [0.2126, 0.7152, 0.0722][index], 0);
  const [high, low] = [light(a), light(b)].sort((one, two) => two - one);
  return (high + 0.05) / (low + 0.05);
};

describe("Audit gp35-17: DrawingDimensionsWindow narrow-screen layout and Import panel dark contrast", () => {
  it("fits DrawingDimensionsWindow and InteractiveHelp inside narrow viewports without 84px left offset overflow", () => {
    const source = css("drawingDimensions.css");
    const mediaStart = source.indexOf("@media (max-width: 900px)");
    expect(mediaStart).toBeGreaterThan(-1);
    const block = source.slice(mediaStart, mediaStart + 600);
    expect(block).toContain(".edge-modifier-panel.drawing-dimensions-window");
    expect(block).toContain("left: 8px;");
    expect(block).toContain("width: calc(100vw - 16px);");
    expect(block).toContain("min-width: 0;");

    const focus = css("focusMode.css");
    expect(focus).toContain(".edge-modifier-panel:not(.vase-drawing-window, .drawing-dimensions-window, .interactive-help-window)");

    const globals = css("globals.css");
    const helpStart = globals.indexOf(".interactive-help-window {");
    expect(helpStart).toBeGreaterThan(-1);
    const helpBlock = globals.slice(helpStart, helpStart + 450);
    expect(helpBlock).toContain("@media (max-width: 520px)");
    expect(helpBlock).toContain("left: 14px;");
  });

  it("gives dark-theme readable contrast to Import drop-zone icon/hint and LYL button subtitle", () => {
    const source = css("globals.css");
    const svgMatch = /html\[data-theme="dark"\] \.import-drop-zone svg \{\n {2}color: (#[0-9a-f]{6});/i.exec(source);
    expect(svgMatch).not.toBeNull();
    expect(contrast(svgMatch![1], "#35281b")).toBeGreaterThan(4.5);

    const hintMatch = /html\[data-theme="dark"\] \.import-drop-zone span,\nhtml\[data-theme="dark"\] \.open-lyl-project-button small \{\n {2}color: (#[0-9a-f]{6});/i.exec(source);
    expect(hintMatch).not.toBeNull();
    expect(contrast(hintMatch![1], "#35281b")).toBeGreaterThan(4.5);
  });
});
