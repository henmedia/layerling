import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetViewBarsCache, normalizeViewBars, readViewBars, VIEW_BARS_STORAGE_KEY, writeViewBars } from "@/lib/viewBars";

describe("the bars over the 3D view (Discussion #2073)", () => {
  const stored = new Map<string, string>();
  beforeEach(() => {
    stored.clear();
    forgetViewBarsCache();
    vi.stubGlobal("window", {
      localStorage: { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("is as it always was until changed", () => {
    expect(readViewBars()).toEqual({ viewBar: true, measureBar: false, memoryBar: true });
  });

  it("takes only yes and no", () => {
    expect(normalizeViewBars({ viewBar: "no", measureBar: 1, memoryBar: 0 })).toEqual({ viewBar: true, measureBar: false, memoryBar: true });
    expect(normalizeViewBars([])).toEqual({ viewBar: true, measureBar: false, memoryBar: true });
  });

  it("keeps the choice in the browser", () => {
    writeViewBars({ viewBar: false, measureBar: true, memoryBar: false });
    expect(JSON.parse(stored.get(VIEW_BARS_STORAGE_KEY)!)).toEqual({ viewBar: false, measureBar: true, memoryBar: false });
    forgetViewBarsCache();
    expect(readViewBars()).toEqual({ viewBar: false, measureBar: true, memoryBar: false });
  });

  it("keeps the memory bar for a choice stored before it could be switched off", () => {
    stored.set(VIEW_BARS_STORAGE_KEY, JSON.stringify({ viewBar: false, measureBar: true }));
    expect(readViewBars()).toEqual({ viewBar: false, measureBar: true, memoryBar: true });
  });

  it("falls back on a broken entry", () => {
    stored.set(VIEW_BARS_STORAGE_KEY, "{");
    expect(readViewBars()).toEqual({ viewBar: true, measureBar: false, memoryBar: true });
  });
});
