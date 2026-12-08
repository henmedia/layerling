// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { ShapeContextMenu } from "@/components/workplane/ShapeContextMenu";
import { SnapGridPointerMenu } from "@/components/workplane/SnapGridMenu";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import type { GridSize } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Round 24, point 8: Escape on a menu or panel that is not modal closes it and nothing else. The editor listens on
// the window later and skips a key marked as handled; without the mark it also dropped the tool or the selection.
const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
}

/** Escape as the editor would see it: its own listener on the window, in the bubble phase. */
function pressEscape() {
  let seenByEditor: { handled: boolean } | null = null;
  const editor = (event: KeyboardEvent) => {
    seenByEditor = { handled: escapeWasHandled(event) };
  };
  window.addEventListener("keydown", editor);
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  window.removeEventListener("keydown", editor);
  return seenByEditor as { handled: boolean } | null;
}

describe("Escape on a menu leaves the editor alone (round 24, point 8)", () => {
  it("the right-click menu closes and marks the key", () => {
    let closed = 0;
    mount(createElement(ShapeContextMenu, { x: 10, y: 10, label: "Menu", items: [{ key: "a", label: "A", onSelect: () => {} }], onClose: () => { closed += 1; } }));
    expect(pressEscape()).toEqual({ handled: true });
    expect(closed).toBe(1);
  });

  it("the snap grid menu closes and marks the key", () => {
    let closed = 0;
    mount(createElement(SnapGridPointerMenu, {
      x: 30,
      y: 40,
      units: "Metric (Default)",
      snap: "1.0 mm" as GridSize,
      onSnapChange: () => {},
      onClose: () => { closed += 1; },
    }));
    expect(pressEscape()).toEqual({ handled: true });
    expect(closed).toBe(1);
  });

  it("the unpinned shapes panel and the mesh simplify panel listen ahead of the editor and mark the key", () => {
    // Both need the whole toolbar or a WebGL view to render; the listeners are read from the source instead.
    const toolbar = readFileSync("apps/web/src/components/workplane/SecondaryToolbar.tsx", "utf8");
    const shapesPanel = toolbar.slice(toolbar.indexOf("if (!shapesOpen) return;"), toolbar.indexOf("if (!visibilityOpen) return;"));
    expect(shapesPanel).toContain("markEscapeHandled(event)");
    expect(shapesPanel).toContain("escapeWasHandled(event) || modalHoldsKeys()");
    expect(shapesPanel).toContain('document.addEventListener("keydown", closeOnEscape)');
    const simplify = readFileSync("apps/web/src/components/workplane/MeshSimplifyPanel.tsx", "utf8");
    const listener = simplify.slice(simplify.indexOf("const onKeyDown = (event: KeyboardEvent)"), simplify.indexOf('document.removeEventListener("keydown", onKeyDown)'));
    expect(listener).toContain("markEscapeHandled(event)");
    expect(listener).toContain("escapeWasHandled(event) || modalHoldsKeys()");
    expect(listener).toContain('document.addEventListener("keydown", onKeyDown)');
    // The fields inside keep their Esc (review round 24, R1): they mark it, which the panels' listeners read.
    expect(simplify).toContain('if (event.key === "Escape") markEscapeHandled(event.nativeEvent);');
    expect(readFileSync("apps/web/src/components/workplane/ShapeLibraryList.tsx", "utf8")).toContain("markEscapeHandled(event.nativeEvent);");
    expect(readFileSync("apps/web/src/components/workplane/MyShapesSection.tsx", "utf8")).toContain("markEscapeHandled(event.nativeEvent);");
  });

  it("a listener on the document runs after a field's handler and ahead of the editor on the window", () => {
    // React hydrates the whole document, so its handlers sit on the document and were added first.
    const order: string[] = [];
    const field = (event: KeyboardEvent) => {
      order.push("field");
      event.stopPropagation();
      markEscapeHandled(event);
    };
    const panel = (event: KeyboardEvent) => {
      if (escapeWasHandled(event)) return order.push("panel skipped");
      order.push("panel closed");
      markEscapeHandled(event);
    };
    const editor = (event: KeyboardEvent) => order.push(escapeWasHandled(event) ? "editor skipped" : "editor acted");
    document.addEventListener("keydown", field);
    document.addEventListener("keydown", panel);
    window.addEventListener("keydown", editor);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    document.removeEventListener("keydown", field);
    const plain: KeyboardEvent = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.body.dispatchEvent(plain);
    document.removeEventListener("keydown", panel);
    window.removeEventListener("keydown", editor);
    expect(order).toEqual(["field", "panel skipped", "panel closed", "editor skipped"]);
  });
});
