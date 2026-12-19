// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dialogFocusables, keepTabInDialog } from "@/lib/useModalDialog";
import { AttachmentViewer } from "@/components/workplane/AttachmentViewer";
import { GuideModal } from "@/components/workplane/GuideModal";
import { ShortcutsModal } from "@/components/workplane/ShortcutsModal";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ROOT = resolve(__dirname, "../..");

describe("audit gp14-18: modal backdrop buttons are excluded from Tab order and useModalDialog focus trap", () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(() => {
    if (root) {
      act(() => root!.unmount());
      root = null;
    }
    if (host) {
      host.remove();
      host = null;
    }
  });

  it("dialogFocusables and keepTabInDialog skip natively focusable elements with tabindex=-1", () => {
    host = document.createElement("div");
    host.innerHTML = `
      <div role="dialog" aria-modal="true">
        <button id="first" type="button">First</button>
        <button id="last" type="button">Last</button>
        <button id="backdrop" type="button" tabindex="-1" class="workspace-modal-backdrop" aria-label="Close"></button>
        <a id="skip-link" href="#x" tabindex="-1">Skip</a>
        <input id="skip-input" type="text" tabindex="-1" />
      </div>
    `;
    document.body.appendChild(host);
    const dialog = host.querySelector<HTMLElement>('[role="dialog"]')!;
    const stops = dialogFocusables(dialog);
    expect(stops.map((el) => el.id)).toEqual(["first", "last"]);

    const last = host.querySelector<HTMLElement>("#last")!;
    const first = host.querySelector<HTMLElement>("#first")!;
    last.focus();
    const prevented = vi.fn();
    expect(keepTabInDialog(dialog, { key: "Tab", shiftKey: false, preventDefault: prevented })).toBe(true);
    expect(prevented).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(first);

    first.focus();
    expect(keepTabInDialog(dialog, { key: "Tab", shiftKey: true, preventDefault: prevented })).toBe(true);
    expect(document.activeElement).toBe(last);
  });

  it("GuideModal, ShortcutsModal, and AttachmentViewer exclude .workspace-modal-backdrop from dialogFocusables", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    // GuideModal
    act(() => {
      root!.render(createElement(GuideModal, { open: true, onClose: vi.fn() }));
    });
    const guideDialog = host.querySelector<HTMLElement>('[aria-modal="true"]')!;
    const guideBackdrop = guideDialog.querySelector<HTMLButtonElement>(".workspace-modal-backdrop")!;
    expect(guideBackdrop).not.toBeNull();
    expect(guideBackdrop.tabIndex).toBe(-1);
    expect(dialogFocusables(guideDialog)).not.toContain(guideBackdrop);

    // ShortcutsModal
    act(() => {
      root!.render(createElement(ShortcutsModal, { open: true, onClose: vi.fn() }));
    });
    const shortcutsDialog = host.querySelector<HTMLElement>('[aria-modal="true"]')!;
    const shortcutsBackdrop = shortcutsDialog.querySelector<HTMLButtonElement>(".workspace-modal-backdrop")!;
    expect(shortcutsBackdrop).not.toBeNull();
    expect(shortcutsBackdrop.tabIndex).toBe(-1);
    expect(dialogFocusables(shortcutsDialog)).not.toContain(shortcutsBackdrop);

    // AttachmentViewer
    act(() => {
      root!.render(createElement(AttachmentViewer, {
        attachment: {
          id: "att-1",
          name: "readme.txt",
          mediaType: "text/plain",
          bytes: new TextEncoder().encode("hello"),
          addedAt: "2026-01-01T00:00:00.000Z",
        },
        onClose: vi.fn(),
        onDownload: vi.fn(),
      }));
    });
    const viewerDialog = host.querySelector<HTMLElement>('[aria-modal="true"]')!;
    const viewerBackdrop = viewerDialog.querySelector<HTMLButtonElement>(".workspace-modal-backdrop")!;
    expect(viewerBackdrop).not.toBeNull();
    expect(viewerBackdrop.tabIndex).toBe(-1);
    expect(dialogFocusables(viewerDialog)).not.toContain(viewerBackdrop);
  });

  it("every .workspace-modal-backdrop button across all five modal files has tabIndex={-1}", () => {
    const files = [
      "apps/web/src/components/FileBackupsDialog.tsx",
      "apps/web/src/components/workplane/AttachmentViewer.tsx",
      "apps/web/src/components/workplane/GuideModal.tsx",
      "apps/web/src/components/workplane/ShortcutsModal.tsx",
      "apps/web/src/components/workplane/WorkspaceSettingsModal.tsx",
    ];
    for (const rel of files) {
      const src = readFileSync(resolve(ROOT, rel), "utf8");
      const matches = src.match(/<button\b[^>]*workspace-modal-backdrop[^>]*>/g) ?? [];
      expect(matches.length, rel).toBeGreaterThan(0);
      for (const tag of matches) {
        expect(tag, rel).toContain("tabIndex={-1}");
      }
    }
  });
});
