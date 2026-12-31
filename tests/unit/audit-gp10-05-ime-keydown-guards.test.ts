// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, useRef } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { useToolbarCollapse } from "@/components/workplane/useToolbarCollapse";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function imeKey(key: string, mode: "isComposing" | "keyCode229" | "normal") {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    isComposing: mode === "isComposing",
  });
  if (mode === "keyCode229") {
    Object.defineProperty(event, "keyCode", { value: 229 });
  }
  return event;
}

function ToolbarHost() {
  const ref = useRef<HTMLDivElement | null>(null);
  useToolbarCollapse(ref, true);
  return createElement(
    "div",
    { ref },
    createElement("div", { className: "toolbar-section", "data-group": "edit", "data-open": "start" }),
  );
}

describe("IME composition keydown guards (audit gp10-05)", () => {
  it("useToolbarCollapse ignores Escape during IME composition and still closes on normal Escape", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    try {
      act(() => {
        root.render(createElement(ToolbarHost));
      });
      const section = host.querySelector<HTMLElement>(".toolbar-section")!;
      section.setAttribute("data-open", "start");
      expect(section.hasAttribute("data-open")).toBe(true);

      act(() => {
        document.dispatchEvent(imeKey("Escape", "isComposing"));
      });
      expect(section.hasAttribute("data-open")).toBe(true);

      act(() => {
        document.dispatchEvent(imeKey("Escape", "keyCode229"));
      });
      expect(section.hasAttribute("data-open")).toBe(true);

      act(() => {
        document.dispatchEvent(imeKey("Escape", "normal"));
      });
      expect(section.hasAttribute("data-open")).toBe(false);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("guards DrawingDimensionsWindow, SketchSettings, SketchWorkspace, and WorkplaneViewport keydown listeners against IME", () => {
    const read = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");

    const drawing = read("apps/web/src/components/workplane/DrawingDimensionsWindow.tsx");
    const drawingIdx = drawing.indexOf("const onKeyDown = (event: KeyboardEvent) => {");
    expect(drawingIdx).toBeGreaterThan(-1);
    expect(drawing.slice(drawingIdx, drawingIdx + 320)).toContain("event.isComposing || event.keyCode === 229");

    const settings = read("apps/web/src/components/workplane/SketchSettings.tsx");
    const settingsIdx = settings.indexOf("const holdKeys = (event: KeyboardEvent) => {");
    const settingsEnd = settings.indexOf("document.addEventListener", settingsIdx);
    expect(settingsIdx).toBeGreaterThan(-1);
    expect(settingsEnd).toBeGreaterThan(settingsIdx);
    const held = settings.slice(settingsIdx, settingsEnd);
    expect(held).toContain("event.isComposing || event.keyCode === 229");
    // The key is kept from the sketch and the editor first, composed or not.
    expect(held.indexOf("stopPropagation")).toBeLessThan(held.indexOf("isComposing"));

    const sketch = read("apps/web/src/components/SketchWorkspace.tsx");
    for (const marker of [
      "markEscapeHandled(event);\n      setArcPicks([]);",
      "traceRef.current.discardDraft();",
      "if (mirrorPicking) setMirrorPicking(false);",
      "markEscapeHandled(event);\n      setRelatePicking(null);",
    ]) {
      const idx = sketch.indexOf(marker);
      expect(idx).toBeGreaterThan(-1);
      expect(sketch.slice(Math.max(0, idx - 1200), idx)).toContain("event.isComposing || event.keyCode === 229");
    }

    const viewport = read("apps/web/src/components/WorkplaneViewport.tsx");
    const magnetIdx = viewport.indexOf("if (!magnetDrafting) return;");
    expect(magnetIdx).toBeGreaterThan(-1);
    expect(viewport.slice(magnetIdx, magnetIdx + 180)).toContain("event.isComposing || event.keyCode === 229");
  });
});
