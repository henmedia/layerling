// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { useMovablePanel } from "@/lib/useMovablePanel";
import { ObjectListPanel } from "@/components/workplane/ObjectListPanel";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function pointerEvent(type: string, init: { button?: number; pointerId?: number; clientX?: number; clientY?: number } = {}) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: init.button ?? 0,
    clientX: init.clientX ?? 20,
    clientY: init.clientY ?? 20,
  });
  Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 7 });
  Object.defineProperty(event, "pointerType", { value: "mouse" });
  return event;
}

function makeBox(id: string, name: string): WorkplaneShape {
  return canonicalizeShape({
    id,
    kind: "box",
    name,
    x: 0,
    z: 0,
    width: 20,
    depth: 20,
    height: 20,
    elevation: 0,
    rotationY: 0,
    color: "#3b82f6",
  });
}

describe("lostpointercapture cleanup (audit gp10-08, C04)", () => {
  it("useMovablePanel clears dragging on lostpointercapture and does not double-store after pointerup", () => {
    const area = document.createElement("div");
    area.getBoundingClientRect = () => ({ left: 0, top: 0, right: 600, bottom: 400, width: 600, height: 400, x: 0, y: 0, toJSON: () => ({}) });
    Object.defineProperty(area, "clientWidth", { value: 600, configurable: true });
    Object.defineProperty(area, "clientHeight", { value: 400, configurable: true });
    document.body.appendChild(area);
    const root = createRoot(area);
    const key = "test:movable-panel-gp10-08";
    window.localStorage.removeItem(key);
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    function Panel() {
      const movable = useMovablePanel<HTMLDivElement>(key, { area: () => area });
      return createElement(
        "div",
        { ref: movable.panelRef, "data-dragging": String(movable.dragging), style: movable.style },
        createElement("div", { "data-testid": "handle", ...movable.handleProps }, "Title"),
      );
    }

    try {
      act(() => {
        root.render(createElement(Panel));
      });
      const panel = area.firstElementChild as HTMLElement;
      panel.getBoundingClientRect = () => ({ left: 10, top: 10, right: 160, bottom: 110, width: 150, height: 100, x: 10, y: 10, toJSON: () => ({}) });
      Object.defineProperty(panel, "offsetWidth", { value: 150, configurable: true });
      Object.defineProperty(panel, "offsetHeight", { value: 100, configurable: true });
      const handle = area.querySelector<HTMLElement>('[data-testid="handle"]')!;
      handle.hasPointerCapture = () => false;
      handle.releasePointerCapture = () => {};

      // 1. Capture lost during drag must clear dragging state.
      act(() => {
        handle.dispatchEvent(pointerEvent("pointerdown", { pointerId: 5, clientX: 20, clientY: 20 }));
      });
      expect(panel.getAttribute("data-dragging")).toBe("true");
      act(() => {
        handle.dispatchEvent(pointerEvent("lostpointercapture", { pointerId: 5 }));
      });
      expect(panel.getAttribute("data-dragging")).toBe("false");

      // 2. Normal pointerup followed by lostpointercapture must only persist once.
      setItemSpy.mockClear();
      act(() => {
        handle.dispatchEvent(pointerEvent("pointerdown", { pointerId: 6, clientX: 20, clientY: 20 }));
        handle.dispatchEvent(pointerEvent("pointermove", { pointerId: 6, clientX: 120, clientY: 90 }));
      });
      act(() => {
        handle.dispatchEvent(pointerEvent("pointerup", { pointerId: 6, clientX: 120, clientY: 90 }));
        handle.dispatchEvent(pointerEvent("lostpointercapture", { pointerId: 6, clientX: 120, clientY: 90 }));
      });
      expect(panel.getAttribute("data-dragging")).toBe("false");
      const keyWrites = setItemSpy.mock.calls.filter(([k]) => k === key);
      expect(keyWrites.length).toBe(1);
    } finally {
      setItemSpy.mockRestore();
      act(() => root.unmount());
      area.remove();
      window.localStorage.removeItem(key);
    }
  });

  it("ObjectListPanel cancels drag on lostpointercapture without committing reorder", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onMoveShape = vi.fn();
    const shapes = [makeBox("a", "Box A"), makeBox("b", "Box B")];

    try {
      act(() => {
        root.render(
          createElement(ObjectListPanel, {
            open: true,
            shapes,
            selectedIds: [],
            onSelect: () => {},
            onToggleVisible: () => {},
            onToggleLocked: () => {},
            onRename: () => {},
            onDelete: () => {},
            onMoveShape,
            onClose: () => {},
          }),
        );
      });
      const handle = host.querySelector<HTMLElement>(".outliner-drag-handle");
      expect(handle).not.toBeNull();

      act(() => {
        handle!.dispatchEvent(pointerEvent("pointerdown", { pointerId: 9, clientX: 10, clientY: 10 }));
      });
      expect(host.querySelector(".outliner-item.dragging")).not.toBeNull();

      act(() => {
        handle!.dispatchEvent(pointerEvent("lostpointercapture", { pointerId: 9, clientX: 10, clientY: 100 }));
      });
      expect(host.querySelector(".outliner-item.dragging")).toBeNull();
      expect(onMoveShape).not.toHaveBeenCalled();
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it("wires onLostPointerCapture safely in SketchWorkspace, ShapeInspector, ShapeMenuPanel, and WorkspaceSettingsModal", () => {
    const read = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");

    const sketch = read("apps/web/src/components/SketchWorkspace.tsx");
    const sketchCancelIdx = sketch.indexOf("onPointerCancel={(event) => {");
    expect(sketchCancelIdx).toBeGreaterThan(-1);
    const sketchSlice = sketch.slice(sketchCancelIdx, sketchCancelIdx + 700);
    expect(sketchSlice).toContain("onLostPointerCapture=");
    expect(sketchSlice).not.toContain("finishPointerAction");

    const inspector = read("apps/web/src/components/workplane/ShapeInspector.tsx");
    const scrubIdx = inspector.indexOf("onPointerUp={endScrub}");
    expect(scrubIdx).toBeGreaterThan(-1);
    expect(inspector.slice(scrubIdx, scrubIdx + 180)).toContain("onLostPointerCapture={endScrub}");

    const menu = read("apps/web/src/components/workplane/ShapeMenuPanel.tsx");
    const handleUpIdx = menu.indexOf("onPointerUp={onHandleUp}");
    expect(handleUpIdx).toBeGreaterThan(-1);
    expect(menu.slice(handleUpIdx, handleUpIdx + 180)).toContain("onLostPointerCapture={onHandleUp}");

    const wsModal = read("apps/web/src/components/workplane/WorkspaceSettingsModal.tsx");
    const gripCancelIdx = wsModal.indexOf("onPointerCancel={(event) => { if (drag?.pointerId === event.pointerId) setDrag(null); }}");
    expect(gripCancelIdx).toBeGreaterThan(-1);
    expect(wsModal.slice(gripCancelIdx, gripCancelIdx + 220)).toContain("onLostPointerCapture={(event) => { if (drag?.pointerId === event.pointerId) setDrag(null); }}");
  });
});
