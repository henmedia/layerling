import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");
const globalsCss = readFileSync(resolve(root, "apps/web/src/app/globals.css"), "utf8");
const sketchImageCss = readFileSync(resolve(root, "apps/web/src/app/sketchImage.css"), "utf8");

function parseHex(hex: string): [number, number, number] {
  const digits = hex.replace("#", "");
  const full = digits.length === 3 ? [...digits].map((d) => d + d).join("") : digits;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance([r, g, b]: [number, number, number]) {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(fg: string, bg: string) {
  const l1 = luminance(parseHex(fg));
  const l2 = luminance(parseHex(bg));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe("Audit gp57-39: Sketch tool windows contrast (stroke note, range units, shape options unit)", () => {
  it("gives .sketch-stroke-note >= 4.5:1 in light and dark themes", () => {
    const light = globalsCss.match(/\.sketch-stroke-note\s*\{([^}]+)\}/);
    expect(light).not.toBeNull();
    const lightColor = light![1].match(/color:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    expect(lightColor).toBeDefined();
    expect(contrast(lightColor!, "#edeae6")).toBeGreaterThanOrEqual(4.5);

    const dark = globalsCss.match(/html\[data-theme="dark"\]\s*\.sketch-stroke-note\s*\{([^}]+)\}/);
    expect(dark).not.toBeNull();
    const darkColor = dark![1].match(/color:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    expect(darkColor).toBeDefined();
    expect(contrast(darkColor!, "#342b22")).toBeGreaterThanOrEqual(6.5);
  });

  it("gives .sketch-image-range-row span >= 4.5:1 in light and dark themes", () => {
    const light = sketchImageCss.match(/\.sketch-image-range-row span\s*\{([^}]+)\}/);
    expect(light).not.toBeNull();
    const lightColor = light![1].match(/color:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    expect(lightColor).toBeDefined();
    expect(contrast(lightColor!, "#edeae6")).toBeGreaterThanOrEqual(4.5);

    const dark = sketchImageCss.match(/html\[data-theme="dark"\]\s*\.sketch-image-range-row span\s*\{([^}]+)\}/);
    expect(dark).not.toBeNull();
    const darkColor = dark![1].match(/color:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    expect(darkColor).toBeDefined();
    expect(contrast(darkColor!, "#342b22")).toBeGreaterThanOrEqual(6.5);
  });

  it("gives .sketch-shape-options .unit >= 4.5:1 in light theme", () => {
    const light = globalsCss.match(/\.sketch-shape-options \.unit\s*\{([^}]+)\}/);
    expect(light).not.toBeNull();
    const lightColor = light![1].match(/color:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    expect(lightColor).toBeDefined();
    expect(contrast(lightColor!, "#fdfcfa")).toBeGreaterThanOrEqual(4.5);
  });
});
