// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SketchSettings } from "@/components/workplane/SketchSettings";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { DEFAULT_WORKPLANE_WORKSPACE, snapGridForShortcut, snapGridOptions } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  vi.restoreAllMocks();
});

describe("Audit gp45-07: French AZERTY snap-grid shortcut and SketchSettings key handling", () => {
  it("steps the snap grid coarser when Shift+Period produces '.' (French AZERTY layout)", () => {
    const metric = snapGridOptions("Metric");
    const azertyPeriod = { key: ".", code: "Period", altKey: false, ctrlKey: false, metaKey: false, shiftKey: true };
    expect(snapGridForShortcut(azertyPeriod, metric, "1.0 mm")).toBe("2.0 mm");
    expect(snapGridForShortcut(azertyPeriod, metric, "Off")).toBe("0.1 mm");
    // Unshifted German/US comma & Shift+Comma (";") and Alt+Shift+digit stay unaffected
    expect(snapGridForShortcut({ key: ",", code: "Comma", altKey: false, ctrlKey: false, metaKey: false, shiftKey: false }, metric, "1.0 mm")).toBe("0.5 mm");
    expect(snapGridForShortcut({ key: ";", code: "Comma", altKey: false, ctrlKey: false, metaKey: false, shiftKey: true }, metric, "1.0 mm")).toBeNull();
    expect(snapGridForShortcut({ key: "1", code: "Digit1", altKey: true, ctrlKey: false, metaKey: false, shiftKey: true }, metric, "1.0 mm")).toBeNull();
  });

  it("lets Ctrl+S reach window and ignores already-handled Escape in SketchSettings", async () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(createElement(SketchSettings, {
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snap: "1.0 mm",
        themePreference: "light",
        onChange: vi.fn(),
      }));
    });

    await act(async () => {
      window.dispatchEvent(new Event("layerling:open-workspace-settings"));
      await new Promise((r) => setTimeout(r, 30));
    });

    const onSaveSeen = vi.fn();
    window.addEventListener("keydown", onSaveSeen);
    try {
      act(() => {
        document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "s", code: "KeyS", ctrlKey: true, bubbles: true, cancelable: true }));
      });
      expect(onSaveSeen).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("keydown", onSaveSeen);
    }

    const handledEsc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    markEscapeHandled(handledEsc);
    act(() => {
      document.body.dispatchEvent(handledEsc);
    });
    expect(handledEsc.defaultPrevented).toBe(false);
  });
});
