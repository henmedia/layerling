// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { TopActionPanel } from "@/components/workplane/TopActionPanel";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  vi.restoreAllMocks();
});

function baseTopActionProps(onClose: () => void) {
  return {
    panel: "export" as const,
    projectName: "Widget",
    shapeCount: 1,
    estimateShapes: [],
    selectedCount: 0,
    totalShapeCount: 1,
    onlyBody: false,
    stepExporting: false,
    lylExporting: false,
    drawingExporting: false,
    fileExporting: false,
    sharedProjectsEnabled: false,
    linkedLylFileName: null,
    linkedSlicerFile: null,
    workspaceHistoryLimit: 50 as const,
    attachments: [],
    attachmentsLocked: false,
    onAttachmentsChange: vi.fn(),
    onAttachmentDownload: vi.fn(),
    onAttachmentView: vi.fn(),
    onAttachmentNotice: vi.fn(),
    onClose,
    onPickProjectFile: vi.fn(),
    onPickInsertProjectFile: vi.fn(),
    onInsertDesignFile: vi.fn(),
    onPickReferenceImage: vi.fn(),
    onPickFile: vi.fn(),
    onImportFiles: vi.fn(),
    onExport: vi.fn(),
    onExportStep: vi.fn(),
    onExportDrawing: vi.fn(),
    onExportLyl: vi.fn(),
    onExportSvg: vi.fn(),
    onExportDxf: vi.fn(),
    onExportImage: vi.fn(),
  };
}

describe("Audit gp14-17: Export panel Escape + focus restore and MovableToolPanel focusOnOpen", () => {
  it("TopActionPanel export closes on Escape from auto-focused filename input, ignores composing Escape, and restores opener focus on unmount", () => {
    host = document.createElement("div");
    const opener = document.createElement("button");
    opener.textContent = "Export";
    document.body.appendChild(opener);
    document.body.appendChild(host);
    root = createRoot(host);

    opener.focus();
    expect(document.activeElement).toBe(opener);

    const onClose = vi.fn();
    let windowSawUnhandledEscape = false;
    const onWindowKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.isComposing && !escapeWasHandled(event)) windowSawUnhandledEscape = true;
    };
    window.addEventListener("keydown", onWindowKey);

    try {
      act(() => {
        root!.render(createElement(TopActionPanel, baseTopActionProps(onClose)));
      });

      const nameInput = host.querySelector<HTMLInputElement>("#export-file-name")!;
      expect(nameInput).not.toBeNull();
      expect(document.activeElement).toBe(nameInput);

      // Composing Escape must not close the panel.
      act(() => {
        nameInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", isComposing: true, bubbles: true, cancelable: true }));
      });
      expect(onClose).not.toHaveBeenCalled();

      // Normal Escape from the auto-focused filename input closes Export and marks Escape handled.
      act(() => {
        nameInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      });
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(windowSawUnhandledEscape).toBe(false);

      // Unmounting returns focus to the opener button instead of dropping to body.
      act(() => {
        root!.render(null);
      });
      expect(document.activeElement).toBe(opener);
    } finally {
      window.removeEventListener("keydown", onWindowKey);
      opener.remove();
    }
  });

  it("MovableToolPanel with focusOnOpen preserves child autoFocus and does not steal focus moved elsewhere on unmount", () => {
    host = document.createElement("div");
    const opener = document.createElement("button");
    opener.textContent = "Open";
    const other = document.createElement("button");
    other.textContent = "Other";
    document.body.appendChild(opener);
    document.body.appendChild(other);
    document.body.appendChild(host);
    root = createRoot(host);

    try {
      opener.focus();
      act(() => {
        root!.render(
          createElement(MovableToolPanel, {
            className: "test-panel",
            ariaLabel: "Test",
            focusOnOpen: true,
            children: () => createElement("input", { type: "text", autoFocus: true, "data-testid": "inner-input" }),
          }),
        );
      });

      const innerInput = host.querySelector<HTMLInputElement>('[data-testid="inner-input"]')!;
      expect(document.activeElement).toBe(innerInput);

      // Moving focus to another outside control before closing: unmount must not steal focus back to opener.
      act(() => {
        other.focus();
      });
      act(() => {
        root!.render(null);
      });
      expect(document.activeElement).toBe(other);
    } finally {
      opener.remove();
      other.remove();
    }
  });

  it("names the file after the one selected body, with the loose holes that cut it along (PR #3187)", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    const body = { id: "a", name: "Deckel", nameTyped: true, kind: "box", color: "#888888", x: 0, z: 0, size: 10, height: 10, rotation: 0 } as WorkplaneShape;
    const nameOf = (estimateShapes: WorkplaneShape[], selectionLeavesOut: { selected: number; total: number } | null) => {
      root = createRoot(host!);
      act(() => root!.render(createElement(TopActionPanel, { ...baseTopActionProps(vi.fn()), estimateShapes, selectionLeavesOut })));
      const name = host!.querySelector<HTMLInputElement>("#export-file-name")!.value;
      act(() => root!.unmount());
      root = null;
      return name;
    };
    const hole = { ...body, id: "b", name: "Loch", hole: true };
    expect(nameOf([body, hole], { selected: 1, total: 2 })).toBe("Deckel");
    expect(nameOf([body, { ...hole, hole: false }], { selected: 2, total: 3 })).toBe("Widget");
    // The whole design keeps its own name.
    expect(nameOf([body, hole], null)).toBe("Widget");
  });
});
