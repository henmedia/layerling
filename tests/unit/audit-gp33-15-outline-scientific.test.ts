import { describe, expect, it } from "vitest";
import { checkedTypefaceData, outlineString, sanitizeStoredTypefaceData } from "@/lib/customFonts";

function fontWithOutline(o: string) {
  return {
    resolution: 1000,
    boundingBox: { xMin: 0, yMin: 0, xMax: 1000, yMax: 1000 },
    underlineThickness: 50,
    glyphs: {
      A: { ha: 600, x_min: 0, x_max: 600, o },
    },
  };
}

describe("Audit gp33-15: outlineString round() and scientific-notation outline validation", () => {
  it("accepts positive-exponent scientific notation emitted by outlineString() in checkedTypefaceData and sanitizeStoredTypefaceData", () => {
    const bigOutline = outlineString([
      { start: { x: 2e21, y: 0 }, segments: [{ type: "L", x: 2e21, y: 100 }, { type: "L", x: 0, y: 100 }] },
    ]);
    expect(bigOutline).toContain("2e+21");
    expect(() => checkedTypefaceData(fontWithOutline(bigOutline), "big")).not.toThrow();
    const sanitized = sanitizeStoredTypefaceData(fontWithOutline(bigOutline));
    expect((sanitized.glyphs as Record<string, { o: string }>).A.o).toBe(bigOutline);
  });

  it("does not overflow finite large coordinates to Infinity in outlineString()", () => {
    const hugeOutline = outlineString([
      { start: { x: 1e307, y: 0 }, segments: [{ type: "L", x: -1e307, y: 10 }, { type: "L", x: 0, y: 10 }] },
    ]);
    expect(hugeOutline).not.toContain("Infinity");
    expect(() => checkedTypefaceData(fontWithOutline(hugeOutline), "huge")).not.toThrow();
  });

  it("still rejects malformed plus signs, overflowing exponents, and unknown commands", () => {
    for (const bad of [
      "m 1e+400 0 l 10 0 l 10 10",
      "m + 0 l 10 0",
      "m 1+2 0 l 10 0",
      "m 1e+ 0 l 10 0",
      "m 1e+5 0 <script>",
      "m Infinity 0 l 10 0",
    ]) {
      expect(() => checkedTypefaceData(fontWithOutline(bad), "bad"), bad).toThrow();
      expect(() => sanitizeStoredTypefaceData(fontWithOutline(bad)), bad).toThrow();
    }
  });

  it("keeps bit-identical outlineString output for ordinary coordinates and matches old regex on 20,000 random non-plus strings", () => {
    let seed = 0x12345678;
    const next = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    // Ordinary coordinates (-1e6..1e6) must stay bit-identical to String(Math.round(v * 100) / 100).
    let coordDiffs = 0;
    for (let i = 0; i < 2000; i += 1) {
      const x = (next() - 0.5) * 2e6;
      const y = (next() - 0.5) * 2e6;
      const expected = `m ${String(Math.round(x * 100) / 100)} ${String(Math.round(y * 100) / 100)} l 10 0`;
      const actual = outlineString([{ start: { x, y }, segments: [{ type: "L", x: 10, y: 0 }] }]);
      if (actual !== expected) coordDiffs += 1;
    }
    expect(coordDiffs).toBe(0);

    // Old vs new regex on 20,000 random strings without '+': 0 differences.
    const oldRe = /^[mlqb0-9eE.\- ]*$/;
    const newRe = /^[mlqb0-9eE.+\- ]*$/;
    const alphabet = "mlqb0123456789eE.- xzAZ!@#$%^&*()_=/<>?;\n\t";
    let diffs = 0;
    for (let i = 0; i < 20_000; i += 1) {
      const len = Math.floor(next() * 24);
      let s = "";
      for (let j = 0; j < len; j += 1) {
        s += alphabet[Math.floor(next() * alphabet.length)];
      }
      if (oldRe.test(s) !== newRe.test(s)) diffs += 1;
    }
    expect(diffs).toBe(0);
  });
});
