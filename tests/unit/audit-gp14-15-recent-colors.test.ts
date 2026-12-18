// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  KEPT_COLOR_LIMIT,
  RECENT_COLOR_LIMIT,
  readKeptColors,
  readRecentColors,
  useKeptColors,
  useRecentColors,
} from "@/lib/recentColors";

const RECENT_KEY = "layerling.recentColors";
const KEPT_KEY = "layerling.keptColors";

describe("audit gp14-15: recentColors huge storage, quota fallback, and storage clear sync", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    window.localStorage.clear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    });
    act(() => root.unmount());
    container.remove();
  });

  it("stops scanning huge localStorage arrays once the limit of unique colours is reached", () => {
    const huge = Array.from({ length: 40_000 }, (_, i) => `#${(i % 100000).toString(16).padStart(6, "0")}`);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(huge));
    window.localStorage.setItem(KEPT_KEY, JSON.stringify(huge));

    const t0 = performance.now();
    const recent = readRecentColors();
    const kept = readKeptColors();
    const elapsedMs = performance.now() - t0;

    expect(recent).toHaveLength(RECENT_COLOR_LIMIT);
    expect(kept).toHaveLength(KEPT_COLOR_LIMIT);
    expect(recent[0]).toBe("#000000");
    expect(kept[0]).toBe("#000000");
    // O(N^2) filter+indexOf over 40k unique items takes >500 ms; early-exit Set takes <30 ms.
    expect(elapsedMs).toBeLessThan(100);
  });

  it("keeps multiple colours in memory across calls when localStorage.setItem throws QuotaExceededError", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    });

    let recentApi!: ReturnType<typeof useRecentColors>;
    let keptApi!: ReturnType<typeof useKeptColors>;
    const palette: readonly string[] = [];

    function Harness() {
      recentApi = useRecentColors(palette);
      keptApi = useKeptColors();
      return null;
    }

    act(() => root.render(React.createElement(Harness)));

    act(() => {
      recentApi.remember("#112233");
    });
    act(() => {
      recentApi.remember("#445566");
    });
    expect(recentApi.colors).toEqual(["#445566", "#112233"]);

    act(() => {
      keptApi.toggle("#112233");
    });
    act(() => {
      keptApi.toggle("#445566");
    });
    expect(keptApi.colors).toEqual(["#112233", "#445566"]);

    // Toggling an in-memory kept colour removes it.
    act(() => {
      keptApi.toggle("#112233");
    });
    expect(keptApi.colors).toEqual(["#445566"]);
  });

  it("clears both recent and kept colours when another tab clears localStorage (event.key === null)", () => {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(["#112233"]));
    window.localStorage.setItem(KEPT_KEY, JSON.stringify(["#445566"]));

    let recentApi!: ReturnType<typeof useRecentColors>;
    let keptApi!: ReturnType<typeof useKeptColors>;
    const palette: readonly string[] = [];

    function Harness() {
      recentApi = useRecentColors(palette);
      keptApi = useKeptColors();
      return null;
    }

    act(() => root.render(React.createElement(Harness)));
    expect(recentApi.colors).toEqual(["#112233"]);
    expect(keptApi.colors).toEqual(["#445566"]);

    window.localStorage.clear();
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    });
    expect(recentApi.colors).toEqual([]);
    expect(keptApi.colors).toEqual([]);
  });
});
