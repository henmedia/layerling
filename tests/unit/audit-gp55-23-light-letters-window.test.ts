import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.resolve("apps/web/src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");

/** The declarations of the last rule with exactly this selector, which wins where the same one stands twice. */
function rule(selector: string): Record<string, string> {
  const at = css.lastIndexOf(`\n${selector} {\n`);
  expect(at, `no rule ${selector}`).toBeGreaterThanOrEqual(0);
  const body = css.slice(css.indexOf("{", at) + 1, css.indexOf("}", at));
  return Object.fromEntries(body.split(";").map((line) => line.split(":").map((part) => part.trim())).filter((pair) => pair.length === 2));
}

const hex = (color: string) => (color.length === 4 ? `#${[...color.slice(1)].map((digit) => digit + digit).join("")}` : color);
function luminance(color: string) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex(color).slice(at, at + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(one: string, other: string) {
  const [low, high] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

describe("the text of the windows from the shape library (Light letters, Tool insert)", () => {
  it("reads well on the button that makes the body, in both themes, pointed at or not", () => {
    for (const selector of [".top-action-body .icon-tag-ok", 'html[data-theme="dark"] .top-action-body .icon-tag-ok']) {
      const { color, background } = rule(selector);
      expect(contrast(color, background), selector).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast("#ffffff", rule(".top-action-body .icon-tag-ok:hover:not(:disabled)").background)).toBeGreaterThanOrEqual(4.5);
  });

  it("reads well in the sentence at the top with the dark theme", () => {
    // The ground of these windows in the dark, as measured in the browser.
    expect(contrast(rule(':where(html[data-theme="dark"]) .top-action-body p').color, "#2c2117")).toBeGreaterThanOrEqual(4.5);
  });

  it("reads well in the reason why a body could not be made and in the warnings, with the dark theme", () => {
    const at = css.indexOf('\nhtml[data-theme="dark"] .top-action-body .icon-tag-error,');
    expect(at).toBeGreaterThanOrEqual(0);
    const block = css.slice(at, css.indexOf("}", at));
    for (const selector of [".shape-inspector .icon-tag-card-error", ".qr-code-text small.qr-code-warning", ".qr-code-panel small.qr-code-warning", ".light-letters-panel .light-letters-warning"]) expect(block).toContain(selector);
    expect(contrast(/color: (#\w+)/.exec(block)![1], "#2c2117")).toBeGreaterThanOrEqual(4.5);
  });

  it("reads well in the name beside a font", () => {
    const { color } = rule(".font-picker-current small,\n.font-picker-option small");
    expect(color).toBe("var(--muted-strong)");
    expect(contrast(rule(":root")["--muted-strong"] ?? "#74624e", "#f8f2ea")).toBeGreaterThanOrEqual(4.5);
  });
});
