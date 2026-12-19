// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { AttachmentsPanel } from "@/components/workplane/AttachmentsPanel";
import { AttachmentViewer } from "@/components/workplane/AttachmentViewer";
import { CommandPalette } from "@/components/workplane/CommandPalette";
import { MyShapesSection, type CustomShapeEntry } from "@/components/workplane/MyShapesSection";
import type { ProjectAttachment } from "@/types/layerling";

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

const SAMPLE_ATTACHMENTS: ProjectAttachment[] = [
  { id: "a1", name: "notes.txt", mediaType: "text/plain", bytes: new Uint8Array([65, 66]), byteLength: 2, sha256: "111", addedAt: 1 },
  { id: "a2", name: "spec.txt", mediaType: "text/plain", bytes: new Uint8Array([67, 68]), byteLength: 2, sha256: "222", addedAt: 2 },
];

const SAMPLE_SHAPES: CustomShapeEntry[] = [
  { id: "s1", name: "Bracket", thumbnail: "", location: "browser", folderId: null },
  { id: "s2", name: "Clip", thumbnail: "", location: "browser", folderId: null },
];

describe("Audit gp14-17: list delete focus retention and modal Escape marking", () => {
  it("AttachmentsPanel keeps focus inside the panel on inline remove confirm, cancel, and deletion", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    function Harness() {
      const [items, setItems] = useState<ProjectAttachment[]>(SAMPLE_ATTACHMENTS);
      return createElement(AttachmentsPanel, {
        attachments: items,
        locked: false,
        onChange: setItems,
        onDownload: vi.fn(),
        onView: vi.fn(),
        onNotice: vi.fn(),
      });
    }

    act(() => {
      root!.render(createElement(Harness));
    });

    const panel = host.querySelector<HTMLElement>(".attachments-panel")!;
    const removeButtons = () => Array.from(panel.querySelectorAll<HTMLButtonElement>(".attachment-actions button"));

    // Click Remove (last button of first row): inline confirm replaces it, focus must not drop to body.
    const firstRowButtons = Array.from(panel.querySelectorAll(".attachment-row")[0].querySelectorAll<HTMLButtonElement>("button"));
    const trashBtn = firstRowButtons[firstRowButtons.length - 1];
    act(() => {
      trashBtn.focus();
      trashBtn.click();
    });
    expect(panel.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(document.body);

    // Click Cancel on the inline confirm: focus must stay inside the panel.
    const confirmRowButtons = Array.from(panel.querySelectorAll(".attachment-row")[0].querySelectorAll<HTMLButtonElement>("button"));
    const cancelBtn = confirmRowButtons[confirmRowButtons.length - 1];
    act(() => {
      cancelBtn.focus();
      cancelBtn.click();
    });
    expect(panel.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(document.body);

    // Click Remove again, then confirm removal: row unmounts, focus must stay inside the panel.
    const trashBtn2 = Array.from(panel.querySelectorAll(".attachment-row")[0].querySelectorAll<HTMLButtonElement>("button")).pop()!;
    act(() => {
      trashBtn2.focus();
      trashBtn2.click();
    });
    const confirmDangerBtn = panel.querySelector<HTMLButtonElement>(".attachment-row button.danger")!;
    act(() => {
      confirmDangerBtn.focus();
      confirmDangerBtn.click();
    });
    expect(panel.querySelectorAll(".attachment-row").length).toBe(1);
    expect(panel.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(document.body);
    expect(removeButtons().length).toBeGreaterThan(0);
  });

  it("MyShapesSection keeps focus inside the section on inline delete confirm, cancel, and deletion", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    function Harness() {
      const [items, setItems] = useState<CustomShapeEntry[]>(SAMPLE_SHAPES);
      return createElement(MyShapesSection, {
        shapes: items,
        folders: [],
        serverAvailable: false,
        canSave: false,
        defaultName: "Part",
        onInsert: vi.fn(),
        onSave: vi.fn(async () => true),
        onRename: vi.fn(),
        onDelete: (id) => setItems((prev) => prev.filter((item) => item.id !== id)),
        onMoveToServer: vi.fn(),
        onMoveToFolder: vi.fn(),
        onCreateFolder: vi.fn(async () => null),
        onRenameFolder: vi.fn(async () => null),
        onDeleteFolder: vi.fn(),
        onBackup: vi.fn(),
        onLoad: vi.fn(),
        onShown: vi.fn(),
        onDragDone: vi.fn(),
      });
    }

    act(() => {
      root!.render(createElement(Harness));
    });

    const section = host.querySelector<HTMLElement>(".my-shapes-section")!;
    const firstTileActions = () => Array.from(section.querySelectorAll(".my-shape-tile-actions")[0].querySelectorAll<HTMLButtonElement>("button"));

    // Click Delete (last action button): inline confirm replaces it, focus must not drop to body.
    const deleteBtn = firstTileActions().pop()!;
    act(() => {
      deleteBtn.focus();
      deleteBtn.click();
    });
    expect(section.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(document.body);

    // Cancel inline delete: focus must stay inside the section.
    const cancelBtn = firstTileActions().pop()!;
    act(() => {
      cancelBtn.focus();
      cancelBtn.click();
    });
    expect(section.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(document.body);

    // Open delete confirm and confirm delete: tile unmounts, focus must stay inside the section.
    const deleteBtn2 = firstTileActions().pop()!;
    act(() => {
      deleteBtn2.focus();
      deleteBtn2.click();
    });
    const confirmBtn = section.querySelector<HTMLButtonElement>(".my-shape-tile-actions button.danger")!;
    act(() => {
      confirmBtn.focus();
      confirmBtn.click();
    });
    expect(section.querySelectorAll(".my-shape-tile-actions").length).toBe(1);
    expect(section.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(document.body);
  });

  it("CommandPalette and AttachmentViewer mark native Escape handled and AttachmentViewer ignores composing Escape", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const onClosePalette = vi.fn();
    let windowSawUnhandledEscape = false;
    const onWindowKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.isComposing && !escapeWasHandled(event)) windowSawUnhandledEscape = true;
    };
    window.addEventListener("keydown", onWindowKey);

    const origScroll = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = vi.fn();
    try {
      act(() => {
        root!.render(createElement(CommandPalette, {
          commands: [{ id: "c1", label: "Box", group: "Shapes", keywords: ["box"], enabled: true, run: () => {} }],
          onClose: onClosePalette,
        }));
      });

      const input = document.body.querySelector<HTMLInputElement>(".command-palette input")!;
      expect(input).not.toBeNull();
      const paletteEsc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      act(() => {
        input.dispatchEvent(paletteEsc);
      });
      expect(onClosePalette).toHaveBeenCalledTimes(1);
      expect(escapeWasHandled(paletteEsc)).toBe(true);
      expect(windowSawUnhandledEscape).toBe(false);

      // AttachmentViewer: composing Escape ignored, normal Escape marks native event handled.
      const onCloseViewer = vi.fn();
      act(() => {
        root!.render(createElement(AttachmentViewer, {
          attachment: SAMPLE_ATTACHMENTS[0],
          onClose: onCloseViewer,
        }));
      });
      const card = host.querySelector<HTMLElement>(".attachment-viewer .workspace-modal-card")!;
      expect(card).not.toBeNull();
      act(() => {
        card.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", isComposing: true, bubbles: true, cancelable: true }));
      });
      expect(onCloseViewer).not.toHaveBeenCalled();

      const viewerEsc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      act(() => {
        card.dispatchEvent(viewerEsc);
      });
      expect(onCloseViewer).toHaveBeenCalledTimes(1);
      expect(escapeWasHandled(viewerEsc)).toBe(true);
      expect(windowSawUnhandledEscape).toBe(false);
    } finally {
      Element.prototype.scrollIntoView = origScroll;
      window.removeEventListener("keydown", onWindowKey);
    }
  });
});
