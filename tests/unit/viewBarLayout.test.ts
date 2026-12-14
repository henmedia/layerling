// @vitest-environment jsdom
import { act, createElement, useRef } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import {
  shouldViewBarUseTwoColumns,
  useViewBarTwoColumns,
  VIEW_BAR_BOTTOM_MARGIN_PX,
} from "@/lib/viewBarLayout";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("shouldViewBarUseTwoColumns (Discussion #2645)", () => {
  it("stays in one column when the bar plus top and safety margin fit in the stage", () => {
    expect(VIEW_BAR_BOTTOM_MARGIN_PX).toBe(10);
    // Medium full bar unscaled: top 120 + height 840 + margin 10 = 970.
    expect(shouldViewBarUseTwoColumns({ stageHeight: 970, barTop: 120, oneColumnHeight: 840 })).toBe(false);
    expect(shouldViewBarUseTwoColumns({ stageHeight: 969, barTop: 120, oneColumnHeight: 840 })).toBe(true);
  });

  it("keeps a shortened bar in one column where the full bar would switch to two columns", () => {
    // 1440x900 window (~750 px work area), bar with 9-10 buttons hidden (~440 px tall scaled).
    expect(shouldViewBarUseTwoColumns({ stageHeight: 750, barTop: 120, oneColumnHeight: 440 })).toBe(false);
    // Only switches when the stage really becomes shorter than 120 + 440 + 10 = 570 px.
    expect(shouldViewBarUseTwoColumns({ stageHeight: 560, barTop: 120, oneColumnHeight: 440 })).toBe(true);
  });

  it("uses the bar's actual top (e.g. 96 px on short windows or 22 px when the view cube moves)", () => {
    expect(shouldViewBarUseTwoColumns({ stageHeight: 600, barTop: 120, oneColumnHeight: 500 })).toBe(true);
    expect(shouldViewBarUseTwoColumns({ stageHeight: 600, barTop: 22, oneColumnHeight: 500 })).toBe(false);
  });

  it("returns false for zero, negative or non-finite heights", () => {
    expect(shouldViewBarUseTwoColumns({ stageHeight: 0, barTop: 120, oneColumnHeight: 500 })).toBe(false);
    expect(shouldViewBarUseTwoColumns({ stageHeight: 800, barTop: 120, oneColumnHeight: 0 })).toBe(false);
    expect(shouldViewBarUseTwoColumns({ stageHeight: Number.NaN, barTop: 120, oneColumnHeight: 500 })).toBe(false);
  });
});

describe("useViewBarTwoColumns", () => {
  function mountHarness(options: { stageHeight: number; oneColumnHeight: number; twoColumnHeight: number; cssTop?: number; inlineTop?: string; enabled?: boolean; contentKey?: string }) {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    let current = { enabled: true, contentKey: "all", cssTop: 120, ...options };

    function Harness({ enabled, contentKey, inlineTop }: { enabled: boolean; contentKey: string; inlineTop?: string }) {
      const barRef = useRef<HTMLDivElement | null>(null);
      useViewBarTwoColumns(barRef, enabled, contentKey);
      return createElement(
        "main",
        {
          className: "workplane-stage",
          ref: (el: HTMLElement | null) => {
            if (!el) return;
            el.getBoundingClientRect = () => new DOMRect(0, 0, 1200, current.stageHeight);
          },
        },
        createElement("div", {
          className: "camera-controls",
          style: inlineTop ? { top: inlineTop } : undefined,
          ref: (el: HTMLDivElement | null) => {
            barRef.current = el;
            if (!el) return;
            el.getBoundingClientRect = () =>
              new DOMRect(0, 0, 52, el.dataset.twoColumns === "true" ? current.twoColumnHeight : current.oneColumnHeight);
          },
        }),
      );
    }

    const originalGetComputedStyle = window.getComputedStyle;
    window.getComputedStyle = ((el: Element) => {
      const style = originalGetComputedStyle(el);
      if (el instanceof HTMLElement && el.classList.contains("camera-controls")) {
        return new Proxy(style, {
          get(target, prop) {
            if (prop === "top") return el.style.top || `${current.cssTop}px`;
            const value = Reflect.get(target, prop, target);
            return typeof value === "function" ? value.bind(target) : value;
          },
        });
      }
      return style;
    }) as typeof window.getComputedStyle;

    act(() => root.render(createElement(Harness, { enabled: current.enabled, contentKey: current.contentKey, inlineTop: current.inlineTop })));

    return {
      bar: () => host.querySelector<HTMLElement>(".camera-controls")!,
      rerender: (next: Partial<typeof current>) => {
        current = { ...current, ...next };
        act(() => root.render(createElement(Harness, { enabled: current.enabled, contentKey: current.contentKey, inlineTop: current.inlineTop })));
      },
      unmount: () => {
        act(() => root.unmount());
        host.remove();
        window.getComputedStyle = originalGetComputedStyle;
      },
    };
  }

  it("sets data-two-columns when the one-column bar overflows and avoids feedback loops on re-measure", () => {
    const h = mountHarness({ stageHeight: 750, oneColumnHeight: 740, twoColumnHeight: 380 });
    expect(h.bar().dataset.twoColumns).toBe("true");
    // Re-measuring (e.g. window resize) still measures the one-column height (740), not the 380 px two-column height.
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(h.bar().dataset.twoColumns).toBe("true");
    // Hiding buttons makes the one-column bar shorter -> switches back to one column.
    h.rerender({ oneColumnHeight: 450, contentKey: "short" });
    expect(h.bar().dataset.twoColumns).toBeUndefined();
    h.unmount();
  });

  it("clears data-two-columns while collapsed and ignores dragged inline top", () => {
    const h = mountHarness({ stageHeight: 750, oneColumnHeight: 500, twoColumnHeight: 280, cssTop: 120, inlineTop: "320px" });
    // Even though inlineTop is 320px (320 + 500 + 10 > 750), CSS top is 120px (120 + 500 + 10 = 630 <= 750).
    expect(h.bar().dataset.twoColumns).toBeUndefined();
    expect(h.bar().style.top).toBe("320px");

    h.rerender({ stageHeight: 600, contentKey: "shorter-stage" });
    expect(h.bar().dataset.twoColumns).toBe("true");

    // Collapsed clears the attribute.
    h.rerender({ enabled: false });
    expect(h.bar().dataset.twoColumns).toBeUndefined();
    h.unmount();
  });

  it("coalesces observer/resize updates into one rAF, runs a settle pass on change, and cancels on unmount", () => {
    const originalRaf = window.requestAnimationFrame;
    const originalCancelRaf = window.cancelAnimationFrame;
    const originalRO = globalThis.ResizeObserver;

    let nextId = 1;
    const pending = new Map<number, FrameRequestCallback>();
    const cancelSpy = vi.fn((id: number) => {
      pending.delete(id);
    });
    window.requestAnimationFrame = vi.fn((cb: FrameRequestCallback) => {
      const id = nextId++;
      pending.set(id, cb);
      return id;
    });
    window.cancelAnimationFrame = cancelSpy;

    let resizeCallback: ResizeObserverCallback | null = null;
    class FakeResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;

    const flushRaf = () => {
      const entries = [...pending.entries()];
      pending.clear();
      for (const [, cb] of entries) cb(performance.now());
    };

    let measureCount = 0;
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    let stageHeight = 750;
    let oneColumnHeight = 740;

    function Harness() {
      const barRef = useRef<HTMLDivElement | null>(null);
      useViewBarTwoColumns(barRef, true, "all");
      return createElement(
        "main",
        {
          className: "workplane-stage",
          ref: (el: HTMLElement | null) => {
            if (!el) return;
            el.getBoundingClientRect = () => new DOMRect(0, 0, 1200, stageHeight);
          },
        },
        createElement("div", {
          className: "camera-controls",
          ref: (el: HTMLDivElement | null) => {
            barRef.current = el;
            if (!el) return;
            el.getBoundingClientRect = () => {
              measureCount++;
              return new DOMRect(0, 0, 52, el.dataset.twoColumns === "true" ? 380 : oneColumnHeight);
            };
          },
        }),
      );
    }

    const originalGetComputedStyle = window.getComputedStyle;
    window.getComputedStyle = ((el: Element) => {
      const style = originalGetComputedStyle(el);
      if (el instanceof HTMLElement && el.classList.contains("camera-controls")) {
        return new Proxy(style, {
          get(target, prop) {
            if (prop === "top") return "120px";
            const value = Reflect.get(target, prop, target);
            return typeof value === "function" ? value.bind(target) : value;
          },
        });
      }
      return style;
    }) as typeof window.getComputedStyle;

    try {
      act(() => root.render(createElement(Harness)));
      const bar = host.querySelector<HTMLElement>(".camera-controls")!;

      // Initial update ran synchronously and scheduled one settle pass because decision changed (false -> true).
      expect(bar.dataset.twoColumns).toBe("true");
      expect(measureCount).toBe(1);
      expect(pending.size).toBe(1);

      // Running the settle pass when nothing changed stops scheduling further frames.
      flushRaf();
      expect(bar.dataset.twoColumns).toBe("true");
      expect(measureCount).toBe(2);
      expect(pending.size).toBe(0);

      // Multiple triggers in the same frame (ResizeObserver + window resize) coalesce into a single rAF.
      stageHeight = 738;
      oneColumnHeight = 550; // 120 + 550 + 10 = 680 <= 738 -> one column
      resizeCallback?.([], {} as ResizeObserver);
      window.dispatchEvent(new Event("resize"));
      resizeCallback?.([], {} as ResizeObserver);
      expect(pending.size).toBe(1);
      expect(cancelSpy).toHaveBeenCalledTimes(2);
      // DOM has not been mutated inside ResizeObserver callback yet.
      expect(bar.dataset.twoColumns).toBe("true");

      // Next frame applies the change and schedules one settle pass.
      flushRaf();
      expect(bar.dataset.twoColumns).toBeUndefined();
      expect(measureCount).toBe(3);
      expect(pending.size).toBe(1);

      // Settle pass confirms stable state and stops.
      flushRaf();
      expect(bar.dataset.twoColumns).toBeUndefined();
      expect(measureCount).toBe(4);
      expect(pending.size).toBe(0);

      // Pending frame is cancelled on unmount.
      window.dispatchEvent(new Event("resize"));
      expect(pending.size).toBe(1);
      act(() => root.unmount());
      expect(pending.size).toBe(0);
    } finally {
      host.remove();
      window.getComputedStyle = originalGetComputedStyle;
      window.requestAnimationFrame = originalRaf;
      window.cancelAnimationFrame = originalCancelRaf;
      globalThis.ResizeObserver = originalRO;
    }
  });
});
