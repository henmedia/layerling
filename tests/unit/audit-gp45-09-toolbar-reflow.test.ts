// @vitest-environment jsdom
import { act, createElement, useRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useToolbarCollapse } from "@/components/workplane/useToolbarCollapse";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Audit gp45-09: useToolbarCollapse avoids forced reflow on unchanged renders", () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  let resizeCallback: (() => void) | null = null;
  let origResizeObserver: typeof ResizeObserver | undefined;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    origResizeObserver = globalThis.ResizeObserver;
    resizeCallback = null;
    globalThis.ResizeObserver = class MockResizeObserver {
      constructor(cb: () => void) { resizeCallback = cb; }
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    if (origResizeObserver) globalThis.ResizeObserver = origResizeObserver;
    else delete (globalThis as unknown as { ResizeObserver?: unknown }).ResizeObserver;
  });

  it("does not read clientWidth on re-renders when toolbar layout inputs are unchanged, but refits on ResizeObserver or button changes", () => {
    let widthReads = 0;
    let fakeWidth = 1200;
    let contentEl: HTMLDivElement | null = null;

    function Harness({ tick, extraButton }: { tick: number; extraButton: boolean }) {
      const ref = useRef<HTMLDivElement | null>(null);
      useToolbarCollapse(ref, true);
      return createElement(
        "div",
        {
          ref: (el: HTMLDivElement | null) => {
            if (el && el !== contentEl) {
              contentEl = el;
              Object.defineProperty(el, "clientWidth", {
                configurable: true,
                get: () => {
                  widthReads += 1;
                  return fakeWidth;
                },
              });
            }
            ref.current = el;
          },
          "data-tick": tick,
        },
        createElement("div", { className: "toolbar-section", "data-group": "edit", "data-collapse": "1" },
          createElement("button", { type: "button" }, "A"),
          extraButton ? createElement("button", { type: "button" }, "B") : null,
        ),
      );
    }

    act(() => root.render(createElement(Harness, { tick: 0, extraButton: false })));
    const readsAfterMount = widthReads;
    expect(readsAfterMount).toBeGreaterThan(0);

    // 10 unrelated re-renders (e.g. typing, color change, selection change): zero clientWidth reads.
    for (let t = 1; t <= 10; t += 1) {
      act(() => root.render(createElement(Harness, { tick: t, extraButton: false })));
    }
    expect(widthReads).toBe(readsAfterMount);

    // Adding a button (e.g. Show hidden appearing) triggers a refit.
    act(() => root.render(createElement(Harness, { tick: 11, extraButton: true })));
    expect(widthReads).toBeGreaterThan(readsAfterMount);

    const readsAfterButton = widthReads;
    // ResizeObserver notification when width actually changes triggers a refit.
    fakeWidth = 800;
    act(() => resizeCallback?.());
    expect(widthReads).toBeGreaterThan(readsAfterButton);
  });
});
