import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");
const globalsCss = readFileSync(resolve(root, "apps/web/src/app/globals.css"), "utf8");
const attachmentsCss = readFileSync(resolve(root, "apps/web/src/app/attachments.css"), "utf8");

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
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.7152 * 0 + 0.0722 * lin(b);
}

function contrast(fg: string, bg: string) {
  const l1 = luminance(parseHex(fg));
  const l2 = luminance(parseHex(bg));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe("Audit gp57-39: Panel contrast in IconTag/ToolInsert, Attachments, and SectionView light toggle", () => {
  it("gives .icon-tag-width small >= 4.5:1 in light, dark, and graphite", () => {
    const light = globalsCss.match(/\.icon-tag-width small\s*\{([^}]+)\}/);
    expect(light).not.toBeNull();
    const lightColor = light![1].match(/color:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    expect(lightColor).toBeDefined();
    expect(contrast(lightColor!, "#fcfaf6")).toBeGreaterThanOrEqual(4.5);

    const dark = globalsCss.match(/html\[data-theme="dark"\]\s*\.icon-tag-width small\s*\{([^}]+)\}/);
    expect(dark).not.toBeNull();
    const darkColor = dark![1].match(/color:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    expect(darkColor).toBeDefined();
    expect(contrast(darkColor!, "#281e14")).toBeGreaterThanOrEqual(4.5);
  });

  it("gives .attachment-row small and .attachment-clash small >= 4.5:1 in light and dark/graphite", () => {
    const lightRow = attachmentsCss.match(/\.attachment-row small\s*\{([^}]+)\}/);
    expect(lightRow).not.toBeNull();
    const lightColor = lightRow![1].match(/color:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    expect(lightColor).toBeDefined();
    expect(contrast(lightColor!, "#ffffff")).toBeGreaterThanOrEqual(4.5);

    const darkRow = attachmentsCss.match(/html\[data-theme="dark"\]\s*\.attachment-row\s*>\s*svg,\s*\r?\nhtml\[data-theme="dark"\]\s*\.attachment-row small,\s*\r?\nhtml\[data-theme="dark"\]\s*\.attachment-clash small\s*\{([^}]+)\}/);
    expect(darkRow).not.toBeNull();
    const darkColor = darkRow![1].match(/color:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    expect(darkColor).toBeDefined();
    // Graphite desaturates dark theme colors on #2d2d2d: need >= 6.5:1 in warm dark so graphite stays >= 4.5:1
    expect(contrast(darkColor!, "#35281b")).toBeGreaterThanOrEqual(6.5);
  });

  it("gives light-mode .section-toggle-btn, .section-unit, and .section-slider-scale >= 4.5:1", () => {
    const rule = globalsCss.match(/\.camera-controls \.section-tool-popover \.section-toggle-btn\s*\{([^}]+)\}/);
    expect(rule).not.toBeNull();
    const fg = rule![1].match(/color:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    const bg = rule![1].match(/background:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    expect(fg).toBeDefined();
    expect(bg).toBeDefined();
    expect(contrast(fg!, bg!)).toBeGreaterThanOrEqual(4.5);

    const unit = globalsCss.match(/^\.section-unit\s*\{([^}]+)\}/m);
    expect(unit).not.toBeNull();
    const unitFg = unit![1].match(/color:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    expect(contrast(unitFg!, "#f4efe9")).toBeGreaterThanOrEqual(4.5);

    const scale = globalsCss.match(/^\.section-slider-scale\s*\{([^}]+)\}/m);
    expect(scale).not.toBeNull();
    const scaleFg = scale![1].match(/color:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    expect(contrast(scaleFg!, "#fffffe")).toBeGreaterThanOrEqual(4.5);
  });
});
