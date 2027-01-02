import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");
const globalsCss = readFileSync(resolve(root, "apps/web/src/app/globals.css"), "utf8");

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

describe("Audit gp57-36: PlateBar clearance beside docked Inspector, per-row width, and active chip contrast", () => {
  it("keeps .plate-bar clear of the docked .shape-inspector starting at 701px (covers 820px, 853px 150%, 1024px)", () => {
    const match = globalsCss.match(/@media\s*\(min-width:\s*701px\)(?:\s*and\s*\(max-width:\s*1199px\))?\s*\{[\s\S]*?\.workplane-stage:has\(>\s*\.shape-inspector(?::not\([^)]*\))*\)\s*\.plate-bar\s*\{([^}]+)\}/);
    expect(match).not.toBeNull();
    expect(match![1]).toContain("left: calc(50% -");
    expect(match![1]).toContain("max-width: calc(100% -");
  });

  it("gives .plate-bar-per-row enough max-width for longer translated labels without clipping at 130px", () => {
    const match = globalsCss.match(/\.plate-bar-per-row\s*\{([^}]+)\}/);
    expect(match).not.toBeNull();
    const maxW = match![1].match(/max-width:\s*(\d+)px/);
    expect(maxW).not.toBeNull();
    expect(Number(maxW![1])).toBeGreaterThanOrEqual(180);
  });

  it("gives .plate-bar-chip.active >= 4.5:1 contrast with white text", () => {
    const match = globalsCss.match(/\.plate-bar-chip\.active\s*\{([^}]+)\}/);
    expect(match).not.toBeNull();
    const fg = match![1].match(/color:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    const bg = match![1].match(/background:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
    expect(fg).toBeDefined();
    expect(bg).toBeDefined();
    expect(contrast(fg!, bg!)).toBeGreaterThanOrEqual(4.5);
  });
});
