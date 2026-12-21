// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { FileBackupSettingsSection } from "@/components/workplane/FileBackupSettingsSection";
import {
  DEFAULT_FILE_BACKUP_SETTINGS,
  FILE_BACKUP_SETTINGS_STORAGE_KEY,
} from "@/lib/fileBackupRules";

afterEach(() => {
  window.localStorage.clear();
});

describe("audit gp22-02: fileBackupSettings cross-tab storage sync", () => {
  it("syncs FileBackupSettingsSection when another tab updates or clears localStorage", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    let root: Root | null = null;
    try {
      await act(async () => {
        root = createRoot(container);
        root.render(React.createElement(FileBackupSettingsSection, { canShowBackups: false }));
      });
      const selects = () => Array.from(container.querySelectorAll<HTMLSelectElement>("select"));
      expect(selects().map((select) => select.value)).toEqual([
        String(DEFAULT_FILE_BACKUP_SETTINGS.snapshotMinutes),
        String(DEFAULT_FILE_BACKUP_SETTINGS.reminderDays),
      ]);

      // Cross-tab update: localStorage changes in another tab and fires a storage event.
      window.localStorage.setItem(
        FILE_BACKUP_SETTINGS_STORAGE_KEY,
        JSON.stringify({ snapshotMinutes: 5, reminderDays: 14 }),
      );
      await act(async () => {
        window.dispatchEvent(new StorageEvent("storage", { key: FILE_BACKUP_SETTINGS_STORAGE_KEY }));
      });
      expect(selects().map((select) => select.value)).toEqual(["5", "14"]);

      // Unrelated storage key does not alter the displayed values.
      await act(async () => {
        window.dispatchEvent(new StorageEvent("storage", { key: "layerling.unrelated" }));
      });
      expect(selects().map((select) => select.value)).toEqual(["5", "14"]);

      // Cross-tab localStorage.clear() fires a storage event with key === null.
      window.localStorage.clear();
      await act(async () => {
        window.dispatchEvent(new StorageEvent("storage", { key: null }));
      });
      expect(selects().map((select) => select.value)).toEqual([
        String(DEFAULT_FILE_BACKUP_SETTINGS.snapshotMinutes),
        String(DEFAULT_FILE_BACKUP_SETTINGS.reminderDays),
      ]);
    } finally {
      if (root) {
        await act(async () => {
          root!.unmount();
        });
      }
      container.remove();
    }
  });

  it("syncs start page fileBackupSettings on cross-tab storage events and cleans up", () => {
    const pageSource = readFileSync(
      path.resolve(process.cwd(), "apps/web/src/app/page.tsx"),
      "utf8",
    );
    const start = pageSource.indexOf("const [fileBackupSettings, setFileBackupSettings]");
    expect(start).toBeGreaterThan(-1);
    const block = pageSource.slice(start, start + 700);
    expect(block).toContain("FILE_BACKUP_SETTINGS_STORAGE_KEY");
    expect(block).toContain('window.addEventListener("storage"');
    expect(block).toContain('window.removeEventListener("storage"');
  });
});
