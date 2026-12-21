import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { resolveSvgStylesAndRects } from "@/lib/svgImport";
import { stepBodyColors } from "@/lib/stepColors";

describe("Audit gp8-06: linear-time parsing without catastrophic regex backtracking", () => {
  it("handles long malformed polygon points in SVG without ReDoS", () => {
    if (typeof globalThis.DOMParser === "undefined") {
      const dom = new JSDOM("");
      (globalThis as any).DOMParser = dom.window.DOMParser;
      (globalThis as any).XMLSerializer = dom.window.XMLSerializer;
    }
    const longBadPoints = "1".repeat(50_000) + "x";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><polygon points="${longBadPoints}"/></svg>`;
    const t0 = performance.now();
    resolveSvgStylesAndRects(svg);
    expect(performance.now() - t0).toBeLessThan(500);
  });

  it("handles malformed STEP files with many unterminated #id= entries in linear time", () => {
    const malformed = "STYLED_ITEM(\n" + "#1=a".repeat(20_000);
    const t0 = performance.now();
    const colors = stepBodyColors(malformed);
    expect(performance.now() - t0).toBeLessThan(500);
    expect(colors.size).toBe(0);
  });
});
