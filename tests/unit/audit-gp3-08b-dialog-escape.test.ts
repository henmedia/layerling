// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { escapeWasHandled } from "@/lib/escapeHandled";
import type { FileBackupMeta } from "@/lib/fileBackupRules";
import type { HeightColourQuestion } from "@/lib/modelImport";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const pendingDeletes: Array<{ resolve: () => void; reject: (error: unknown) => void }> = [];
const sampleBackup: FileBackupMeta = {
  id: "b1",
  groupKey: "project:p1",
  projectId: "p1",
  fileName: "Part.lyl",
  projectName: "Part",
  kind: "snapshot",
  createdAt: 1_700_000_000_000,
  size: 1024,
  thumbnail: null,
};

vi.mock("@/lib/fileBackups", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/fileBackups")>();
  return {
    ...actual,
    listFileBackups: vi.fn(async () => [sampleBackup]),
    fileBackupsOfDesign: vi.fn(async () => [sampleBackup]),
    deleteFileBackups: vi.fn(() => new Promise<void>((resolve, reject) => {
      pendingDeletes.push({ resolve, reject });
    })),
  };
});

import { FileBackupsDialog } from "@/components/FileBackupsDialog";
import { useHeightColoursQuestion } from "@/components/HeightColoursQuestion";

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  pendingDeletes.length = 0;
  vi.restoreAllMocks();
});

describe("Audit gp3-08b: FileBackupsDialog and HeightColoursQuestion Escape + delete guards", () => {
  it("FileBackupsDialog marks native Escape handled so window listeners do not also fire, and ignores composing Escape", async () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const onClose = vi.fn();
    let windowSawUnhandledEscape = false;
    const onWindowKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !escapeWasHandled(event)) {
        windowSawUnhandledEscape = true;
      }
    };
    window.addEventListener("keydown", onWindowKey);

    try {
      await act(async () => {
        root!.render(createElement(FileBackupsDialog, { scope: null, onOpen: vi.fn(), onClose }));
        await Promise.resolve();
      });

      const card = host.querySelector<HTMLElement>(".file-backups-card")!;
      expect(card).not.toBeNull();

      // Composing Escape must not close the dialog.
      act(() => {
        card.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", isComposing: true, bubbles: true, cancelable: true }));
      });
      expect(onClose).not.toHaveBeenCalled();

      // Normal Escape closes the dialog and marks the native event handled before it reaches window.
      act(() => {
        card.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      });
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(windowSawUnhandledEscape).toBe(false);
    } finally {
      window.removeEventListener("keydown", onWindowKey);
    }
  });

  it("FileBackupsDialog sets busy during delete and ignores late rejection after unmount", async () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    vi.spyOn(window, "confirm").mockReturnValue(true);

    await act(async () => {
      root!.render(createElement(FileBackupsDialog, { scope: null, onOpen: vi.fn(), onClose: vi.fn() }));
      await Promise.resolve();
    });

    const buttons = () => Array.from(host!.querySelectorAll<HTMLButtonElement>(".file-backup-actions button"));
    expect(buttons().length).toBe(3);
    expect(buttons().every((btn) => !btn.disabled)).toBe(true);

    // Click Delete: buttons become disabled while deleteFileBackups is in flight.
    act(() => {
      buttons()[2].click();
    });
    expect(pendingDeletes.length).toBe(1);
    expect(buttons().every((btn) => btn.disabled)).toBe(true);

    // Unmount before deleteFileBackups rejects: no unhandled error.
    act(() => root!.unmount());
    root = null;
    await act(async () => {
      pendingDeletes[0].reject(new Error("storage gone"));
      await Promise.resolve();
    });
  });

  it("HeightColoursQuestion marks native Escape handled so window listeners do not also fire, and ignores composing Escape", async () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    let askFn: ((q: HeightColourQuestion) => Promise<boolean>) | null = null;
    function Harness() {
      const { ask, dialog } = useHeightColoursQuestion();
      askFn = ask;
      return dialog;
    }

    let windowSawUnhandledEscape = false;
    const onWindowKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !escapeWasHandled(event)) {
        windowSawUnhandledEscape = true;
      }
    };
    window.addEventListener("keydown", onWindowKey);

    try {
      act(() => {
        root!.render(createElement(Harness));
      });

      let answerPromise!: Promise<boolean>;
      act(() => {
        answerPromise = askFn!({ fileName: "sign.3mf", heights: [2, 4], colors: ["#ff0000", "#00ff00"] });
      });

      const keepBtn = host.querySelector<HTMLButtonElement>('[data-testid="height-colours-keep"]')!;
      expect(keepBtn).not.toBeNull();

      // Composing Escape must not dismiss the dialog.
      act(() => {
        keepBtn.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", isComposing: true, bubbles: true, cancelable: true }));
      });
      expect(host.querySelector('[data-testid="height-colours-keep"]')).not.toBeNull();

      // Normal Escape dismisses the dialog and marks the native event handled.
      act(() => {
        keepBtn.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      });
      expect(await answerPromise).toBe(false);
      expect(host.querySelector('[data-testid="height-colours-keep"]')).toBeNull();
      expect(windowSawUnhandledEscape).toBe(false);
    } finally {
      window.removeEventListener("keydown", onWindowKey);
    }
  });
});
