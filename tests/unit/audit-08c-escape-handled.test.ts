// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ObjectListPanel } from "@/components/workplane/ObjectListPanel";
import { PlateBar } from "@/components/workplane/PlateBar";
import { QrCodePanel } from "@/components/workplane/QrCodePanel";
import { escapeWasHandled } from "@/lib/escapeHandled";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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
  return host;
}

function dispatchEscape(target: EventTarget) {
  const ev = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  act(() => {
    target.dispatchEvent(ev);
  });
  return { handled: escapeWasHandled(ev), prevented: ev.defaultPrevented };
}

describe("Escape marks handled so only the topmost control closes", () => {
  it("QrCodePanel marks Escape handled when focus is on a button inside the panel", () => {
    const onClose = vi.fn();
    const host = mount(createElement(QrCodePanel, { onClose, onCreate: async () => {} }));
    const button = host.querySelector<HTMLButtonElement>(".top-action-body button")!;
    expect(button).toBeTruthy();
    button.focus();
    const result = dispatchEscape(button);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ handled: true, prevented: true });
  });

  it("PlateBar inline rename marks Escape handled and prevents default", () => {
    const onRename = vi.fn();
    const host = mount(createElement(PlateBar, {
      plates: [{ label: "Plate 1", name: "Main", bodies: 1, overhangs: 0 }],
      active: 0,
      selectionCount: 0,
      perRow: 0,
      onPerRow: () => {},
      onSelect: () => {},
      onAdd: () => {},
      onShowAll: () => {},
      onSelectBodies: () => {},
      onRename,
      onMove: () => {},
      onRemove: () => {},
      onArrange: () => {},
      onExport: () => {},
      onClose: () => {},
    }));
    const chip = host.querySelector<HTMLButtonElement>(".plate-bar-chip")!;
    act(() => chip.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
    const input = host.querySelector<HTMLInputElement>(".plate-bar-rename")!;
    expect(input).toBeTruthy();
    const result = dispatchEscape(input);
    expect(result).toEqual({ handled: true, prevented: true });
    expect(onRename).not.toHaveBeenCalled();
    expect(host.querySelector(".plate-bar-rename")).toBeNull();
  });

  it("ObjectListPanel folder rename marks Escape handled and prevents default", () => {
    const onFolderRename = vi.fn();
    const shape = {
      id: "s1",
      kind: "box",
      name: "Box 1",
      listFolder: "Parts",
      x: 0,
      y: 0,
      z: 0,
      width: 20,
      depth: 20,
      height: 20,
      color: "#cccccc",
      mode: "solid",
    } as unknown as WorkplaneShape;
    const host = mount(createElement(ObjectListPanel, {
      shapes: [shape],
      selectedIds: [],
      onSelectShape: () => {},
      onToggleLock: () => {},
      onToggleHidden: () => {},
      onRenameShape: () => {},
      folders: {
        onCreate: () => {},
        onArrange: () => {},
        onRename: onFolderRename,
        onRemove: () => {},
        onToggleHidden: () => {},
        onToggleLock: () => {},
      },
      onClose: () => {},
    }));
    const folderLabel = host.querySelector<HTMLElement>('li[data-folder="Parts"] .outliner-label-group')!;
    expect(folderLabel).toBeTruthy();
    act(() => folderLabel.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
    const input = host.querySelector<HTMLInputElement>("input.outliner-rename-input")!;
    expect(input).toBeTruthy();
    const result = dispatchEscape(input);
    expect(result).toEqual({ handled: true, prevented: true });
    expect(onFolderRename).not.toHaveBeenCalled();
  });

  it("ToolInsertPanel enlarged preview Escape listener marks Escape handled and respects modalHoldsKeys", () => {
    const src = readFileSync("apps/web/src/components/workplane/ToolInsertPanel.tsx", "utf8");
    const block = src.slice(src.indexOf("if (!enlarged) return;"), src.indexOf("}, [enlarged]);"));
    expect(block).toContain("markEscapeHandled(event)");
    expect(block).toContain("modalHoldsKeys()");
    expect(block).toContain("event.isComposing");
  });
});
