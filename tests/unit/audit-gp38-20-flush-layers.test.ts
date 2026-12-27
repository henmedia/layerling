import { describe, expect, it } from "vitest";
import { DEFAULT_FLUSH_DEPTH, flushDepthFor, MAX_FLUSH_DEPTH, MIN_FLUSH_DEPTH, normalizeFlushLayer } from "@/lib/flushLayers";

/*
 * Audit gp38-20: normalizeFlushLayer validated depth > 0 and height > 0 before rounding to 0.001 mm,
 * returning { depth: 0 } or { height: 0 } for values below 0.0005 mm (non-idempotent on reload).
 * flushDepthFor also returned NaN when bottomHeight was NaN.
 */

describe("flushLayers normalization and clamping edge cases (audit gp38-20)", () => {
  it("rejects tiny positive depth or height that would round to 0", () => {
    expect(normalizeFlushLayer({ depth: 0.0004, height: 2 })).toBeUndefined();
    expect(normalizeFlushLayer({ depth: 0.8, height: 0.0004 })).toBeUndefined();
    expect(normalizeFlushLayer({ depth: 1e-7, height: 1e-7 })).toBeUndefined();
  });

  it("keeps valid normalized flush layers idempotent", () => {
    for (const input of [
      { depth: 0.0005, height: 0.0005 },
      { depth: 0.2, height: 2 },
      { depth: 0.8, height: 3, pocket: { grow: 1.5, join: "bevel", silhouette: true, plate: true } },
    ]) {
      const once = normalizeFlushLayer(input);
      expect(once).toBeDefined();
      expect(once!.depth).toBeGreaterThan(0);
      expect(once!.height).toBeGreaterThan(0);
      expect(normalizeFlushLayer(once)).toEqual(once);
    }
  });

  it("handles NaN bottomHeight without producing NaN while preserving Infinity and finite limits", () => {
    expect(flushDepthFor(0.8, Number.NaN)).toBe(0.8);
    expect(flushDepthFor(Number.NaN, Number.NaN)).toBe(DEFAULT_FLUSH_DEPTH);
    expect(flushDepthFor(10, Number.NaN)).toBe(MAX_FLUSH_DEPTH);
    expect(flushDepthFor(0.8, Number.POSITIVE_INFINITY)).toBe(0.8);
    expect(flushDepthFor(10, Number.POSITIVE_INFINITY)).toBe(MAX_FLUSH_DEPTH);
    expect(flushDepthFor(5, 2)).toBe(1.8);
    expect(flushDepthFor(0.05, 2)).toBe(MIN_FLUSH_DEPTH);
  });
});
