// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useHeightColoursQuestion } from "@/components/HeightColoursQuestion";
import { PenHoverTips } from "@/components/PenHoverTips";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  vi.useRealTimers();
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

describe("audit 08b: HeightColoursQuestion promises and PenHoverTips listener stability", () => {
  it("useHeightColoursQuestion resolves pending promises with false on overwrite and unmount", async () => {
    let askFn!: ReturnType<typeof useHeightColoursQuestion>["ask"];
    function Harness() {
      const { ask, dialog } = useHeightColoursQuestion();
      askFn = ask;
      return dialog;
    }

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root!.render(createElement(Harness));
    });

    let first!: Promise<boolean>;
    let second!: Promise<boolean>;
    act(() => {
      first = askFn({ fileName: "a.3mf", heights: [2], colors: ["#ff0000", "#00ff00"] });
    });
    act(() => {
      second = askFn({ fileName: "b.3mf", heights: [3], colors: ["#0000ff", "#ffffff"] });
    });
    await expect(first).resolves.toBe(false);

    // Unmounting while second is still open resolves it with false instead of hanging forever.
    act(() => root!.unmount());
    root = null;
    await expect(second).resolves.toBe(false);
  });

  it("PenHoverTips keeps pending tooltip alive when skip callback identity changes", () => {
    vi.useFakeTimers();
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(display-mode: standalone)",
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;

    try {
      host = document.createElement("div");
      const btn = document.createElement("button");
      btn.title = "Rotate";
      document.body.appendChild(btn);
      document.body.appendChild(host);
      root = createRoot(host);

      act(() => {
        root!.render(createElement(PenHoverTips, { skip: () => false }));
      });

      // Hover with mouse (standalone app shows hover tips for mouse).
      const move = new MouseEvent("pointermove", { bubbles: true, cancelable: true });
      Object.defineProperty(move, "pointerType", { value: "mouse" });
      act(() => {
        btn.dispatchEvent(move);
      });

      // Parent re-renders with a fresh inline skip callback before the 350ms delay fires.
      act(() => {
        root!.render(createElement(PenHoverTips, { skip: () => false }));
      });

      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(host.querySelector('[role="tooltip"]')?.textContent).toBe("Rotate");
      btn.remove();
    } finally {
      window.matchMedia = origMatchMedia;
    }
  });
});
