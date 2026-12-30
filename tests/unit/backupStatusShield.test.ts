// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { BackupStatusShield, BrowserBackupNote, backupStatus } from "@/components/DesignTabs";
import { DAY_MS, FOLDER_BACKUP_STALE_MS, folderBackupStale } from "@/lib/fileBackupRules";
import { t } from "@/lib/i18n";

/*
 * Discussion #2376: a calm start page while the backup folder works - no line, a green shield beside Settings whose
 * click shows the line with the last backup's time - and a red shield with the warning on the page when a backup needs
 * attention, including a folder that has taken no backup for a day although designs changed.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const now = Date.UTC(2026, 11, 7, 18, 0);
const folder = { name: "LAYERLING", permission: "granted" } as const;

describe("a folder that takes no backup any more", () => {
  it("is stale after a day without a backup while designs changed", () => {
    const last = now - FOLDER_BACKUP_STALE_MS;
    expect(FOLDER_BACKUP_STALE_MS).toBe(DAY_MS);
    expect(folderBackupStale({ lastFolderBackup: last, designs: [{ updatedAt: last + 1 }], now, failed: true })).toBe(true);
    // After a day away nothing has failed yet: the backup due is written first.
    expect(folderBackupStale({ lastFolderBackup: last, designs: [{ updatedAt: last + 1 }], now, failed: false })).toBe(false);
  });

  it("is not stale within the day, without changes, or before its first backup", () => {
    expect(folderBackupStale({ lastFolderBackup: now - FOLDER_BACKUP_STALE_MS + 1, designs: [{ updatedAt: now }], now, failed: true })).toBe(false);
    expect(folderBackupStale({ lastFolderBackup: now - 3 * DAY_MS, designs: [{ updatedAt: now - 4 * DAY_MS }], now, failed: true })).toBe(false);
    expect(folderBackupStale({ lastFolderBackup: null, designs: [{ updatedAt: now }], now, failed: true })).toBe(false);
  });
});

describe("the shield's state", () => {
  it("is active while the folder takes the backups", () => {
    expect(backupStatus({ folder, automaticWhen: "Dec 7, 16:48", folderStale: false, urgency: "changed" })).toBe("active");
  });

  it("is a problem when the folder takes none any more or the browser asks for it again", () => {
    expect(backupStatus({ folder, automaticWhen: "Dec 5, 14:10", folderStale: true, urgency: "changed" })).toBe("problem");
    expect(backupStatus({ folder: { name: "LAYERLING", permission: "prompt" }, automaticWhen: "", folderStale: false, urgency: "changed" })).toBe("problem");
  });

  it("is quiet for a folder just chosen, its first backup not written yet", () => {
    expect(backupStatus({ folder, automaticWhen: "", folderStale: false, urgency: "changed" })).toBeNull();
    expect(backupStatus({ folder, automaticWhen: "", folderStale: false, urgency: "urgent" })).toBe("problem");
  });

  it("is a problem while the backup is held back for a design without content, the folder being fine", () => {
    expect(backupStatus({ folder, automaticWhen: "Dec 7, 16:48", folderStale: false, held: "held", urgency: "current" })).toBe("problem");
    expect(backupStatus({ folder, automaticWhen: "", folderStale: false, held: "held", urgency: "current" })).toBe("problem");
  });

  it("is a problem when the last backup lies too far back, and quiet otherwise", () => {
    expect(backupStatus({ folder: "none", automaticWhen: "", folderStale: false, urgency: "overdue" })).toBe("problem");
    expect(backupStatus({ folder: "unsupported", automaticWhen: "", folderStale: false, urgency: "urgent" })).toBe("problem");
    expect(backupStatus({ folder: "none", automaticWhen: "", folderStale: false, urgency: "changed" })).toBeNull();
    expect(backupStatus({ folder: "unsupported", automaticWhen: "", folderStale: false, urgency: "current" })).toBeNull();
  });

  it("hides the problem state while a restore runs, while keeping an active folder shield (#3188)", () => {
    expect(backupStatus({ folder: "none", automaticWhen: "", folderStale: false, urgency: "urgent", restoring: true })).toBeNull();
    expect(backupStatus({ folder: "unsupported", automaticWhen: "", folderStale: false, urgency: "overdue", restoring: true })).toBeNull();
    expect(backupStatus({ folder, automaticWhen: "Dec 5, 14:10", folderStale: true, urgency: "changed", restoring: true })).toBeNull();
    expect(backupStatus({ folder, automaticWhen: "Dec 7, 16:48", folderStale: false, held: "held", urgency: "current", restoring: true })).toBeNull();
    expect(backupStatus({ folder: { name: "LAYERLING", permission: "prompt" }, automaticWhen: "", folderStale: false, urgency: "changed", restoring: true })).toBeNull();
    expect(backupStatus({ folder, automaticWhen: "Dec 7, 16:48", folderStale: false, urgency: "changed", restoring: true })).toBe("active");
  });
});

describe("on the start page", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
  });

  function render(element: ReturnType<typeof createElement>) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root!.render(element));
    return container;
  }

  it("shows no line while the folder takes the backups", () => {
    const page = render(createElement(BrowserBackupNote, { state: { kind: "current", at: now }, when: "", folder, automaticWhen: "Dec 7, 16:48" }));
    expect(page.querySelector(".browser-backup-note")).toBeNull();
  });

  it("warns in red, with a way to another folder, when the folder takes none any more", () => {
    let chosen = 0;
    const page = render(createElement(BrowserBackupNote, { state: { kind: "current", at: now }, when: "", folder, automaticWhen: "Dec 5, 14:10", folderStale: true, onChooseFolder: () => { chosen += 1; } }));
    const note = page.querySelector(".browser-backup-note.urgent")!;
    expect(note.getAttribute("role")).toBe("alert");
    expect(note.textContent).toContain(t("storageNotice.folderStale", { when: "Dec 5, 14:10" }));
    act(() => (note.querySelector("button.browser-backup-now") as HTMLButtonElement).click());
    expect(chosen).toBe(1);
  });

  it("names why the backup is held back, without asking for another folder", () => {
    const page = render(createElement(BrowserBackupNote, { state: { kind: "current", at: now }, when: "", folder, automaticWhen: "Dec 5, 14:10", folderStale: true, held: "held back for a design", onChooseFolder: () => {} }));
    const note = page.querySelector(".browser-backup-note.urgent")!;
    expect(note.textContent).toContain("held back for a design");
    expect(note.querySelector("button.browser-backup-now")).toBeNull();
  });

  it("an active shield has its label for screen readers and shows the line with the time and the tip on a click", () => {
    const page = render(createElement(BackupStatusShield, { status: "active", when: "Dec 7, 16:48" }));
    const button = page.querySelector("button.backup-status-button.active") as HTMLButtonElement;
    expect(button.getAttribute("aria-label")).toBe(t("storageNotice.statusActive"));
    expect(page.querySelector(".backup-status-popover")).toBeNull();
    act(() => button.click());
    const popover = page.querySelector(".backup-status-popover")!;
    expect(popover.textContent).toContain(t("storageNotice.automatic", { when: "Dec 7, 16:48" }));
    expect(popover.querySelector("a, button")).not.toBeNull();
    act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(page.querySelector(".backup-status-popover")).toBeNull();
  });

  it("a problem shows its name beside a red shield, and nothing shows without a state", () => {
    const page = render(createElement(BackupStatusShield, { status: "problem", when: "" }));
    const button = page.querySelector("button.backup-status-button.problem")!;
    expect(button.textContent).toBe(t("storageNotice.statusProblem"));
    act(() => root!.render(createElement(BackupStatusShield, { status: null, when: "" })));
    expect(page.querySelector(".backup-status-button")).toBeNull();
  });
});
