import { describe, expect, it } from "vitest";
import { svgToProfile } from "@/lib/vase/svg-import.mjs";

describe("audit gp11-03: vase svgToProfile scanline crossings", () => {
  it("does not overflow the call stack when a path crosses a scanline more than 125,000 times", () => {
    // 130,000 zigzag segments crossing every horizontal scanline between y=0 and y=10.
    // Previously `Math.min(...xs)` / `Math.max(...xs)` threw RangeError: Maximum call stack size exceeded.
    const parts = ["M 0 0"];
    for (let i = 1; i <= 130_000; i += 1) {
      parts.push(`L ${(i * 0.001).toFixed(3)} ${i % 2 === 0 ? 0 : 10}`);
    }
    parts.push("Z");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="130mm" height="10mm" viewBox="0 0 130 10"><path d="${parts.join(" ")}"/></svg>`;

    const result = svgToProfile(svg);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.height).toBeCloseTo(10, 1);
      expect(result.diameter).toBeCloseTo(130, 0);
    }
  });

  it("gives the exact same profile for a normal silhouette", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="60mm" height="100mm" viewBox="0 0 60 100"><path d="M 10 0 L 50 0 L 60 50 L 45 100 L 15 100 L 0 50 Z"/></svg>`;
    const result = svgToProfile(svg);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.height).toBeCloseTo(100, 1);
      expect(result.diameter).toBeCloseTo(60, 1);
    }
  });
});
