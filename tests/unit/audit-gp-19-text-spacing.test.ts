import { beforeAll, describe, expect, it } from "vitest";
import { loadTextFonts, textFont } from "@/lib/textFonts";
import { curvedTextLayout, spacedFont } from "@/lib/textGeometry";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  await loadTextFonts();
});

function glyphHa(font: ReturnType<typeof textFont>, char: string): number {
  const data = font.data as unknown as { glyphs?: Record<string, { ha?: number }> };
  return data.glyphs?.[char]?.ha ?? 0;
}

function makeCurvedTextShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "curved-text-test",
    kind: "text",
    name: "Text",
    color: "#3b82f6",
    width: 40,
    depth: 10,
    height: 4,
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    text: "iii",
    font: "Multilanguage",
    textCurved: true,
    textRadius: 20,
    textSpacing: -50,
    ...overrides,
  };
}

describe("audit gp-19: spacedFont floors negative glyph advances at a small positive value", () => {
  it("floors narrow glyphs that would go negative at textSpacing = -50 without altering non-negative advances", () => {
    const base = textFont("Multilanguage");
    const resolution = (base.data as unknown as { resolution?: number }).resolution || 1000;
    const extra = (resolution * -50) / 100;
    const spaced = spacedFont(base, -50);

    for (const narrow of ["i", ".", "l"]) {
      const baseHa = glyphHa(base, narrow);
      expect(baseHa + extra).toBeLessThan(0);
      expect(glyphHa(spaced, narrow)).toBe(1);
    }

    for (const wide of ["M", "W"]) {
      const baseHa = glyphHa(base, wide);
      expect(baseHa + extra).toBeGreaterThanOrEqual(0);
      expect(glyphHa(spaced, wide)).toBe(baseHa + extra);
    }
  });

  it("keeps curvedTextLayout advancing forward for narrow glyphs at textSpacing = -50", () => {
    for (const text of ["iii", "..."]) {
      const layout = curvedTextLayout(makeCurvedTextShape({ text, textSpacing: -50 }));
      expect(layout.glyphs).toHaveLength(3);
      const xs = layout.glyphs.map((entry) => entry.matrix.elements[12]);
      expect(xs[1]).toBeGreaterThan(xs[0]);
      expect(xs[2]).toBeGreaterThan(xs[1]);
    }
  });

  it("still triggers arc-length shrink in curvedTextLayout for long narrow strings at textSpacing = -50", () => {
    const shortLayout = curvedTextLayout(makeCurvedTextShape({ text: "iii", textRadius: 5, textSpacing: -50 }));
    const longLayout = curvedTextLayout(makeCurvedTextShape({ text: "i".repeat(3000), textRadius: 5, textSpacing: -50 }));
    expect(longLayout.options.size).toBeLessThan(shortLayout.options.size);
  });
});
