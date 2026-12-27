// @vitest-environment jsdom
import React, { act } from "react";
import { readBrowserBackLeaves, writeBrowserBackLeaves } from "@/lib/browserBackGuard";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { StartPageSettings } from "@/components/StartPageSettings";
import { applySettingsFile, browserSettingsFile } from "@/lib/applySettingsFile";
import {
  readStartCornerRulerPlace,
  readStartWithCornerRuler,
  writeStartCornerRulerPlace,
  writeStartWithCornerRuler,
} from "@/lib/cornerRulerStore";
import { readStartView, writeStartView, type DesignView } from "@/lib/designView";
import {
  MOVE_DIMENSIONS_ENABLED_STORAGE_KEY,
  ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY,
  readMoveDimensionsEnabled,
  readOriginDimensionsEnabled,
  readStartInPerspective,
  START_IN_PERSPECTIVE_STORAGE_KEY,
  writeEditorViewPreference,
} from "@/lib/editorViewPreferences";
import { DEFAULT_FILE_BACKUP_SETTINGS } from "@/lib/fileBackupRules";
import { readFileBackupSettings, writeFileBackupSettings } from "@/lib/fileBackups";
import { t } from "@/lib/i18n";
import {
  parseSettingsFile,
  readBrowserSettings,
  SETTINGS_FILE_FORMAT,
  SETTINGS_FILE_VERSION,
  settingsFileText,
} from "@/lib/settingsFile";

const CUSTOM_START_VIEW: DesignView = {
  orthographic: false,
  position: [120, 90, 150],
  target: [10, 0, -5],
  up: [0, 1, 0],
  zoom: 1.5,
};

afterEach(() => {
  window.localStorage.clear();
});

describe("audit gp21-01: settings file completeness and live UI sync", () => {
  it("always writes the eight browser settings and restores them across export -> reset -> import", () => {
    const empty = readBrowserSettings({ getItem: () => null });
    expect(empty.moveDimensionsEnabled).toBe(true);
    expect(empty.originDimensionsEnabled).toBe(true);
    expect(empty.startInPerspective).toBe(true);
    expect(empty.startView).toBeNull();
    expect(empty.startWithCornerRuler).toBe(false);
    expect(empty.browserBackLeaves).toBe(true);
    expect(empty.startCornerRulerPlace).toBe("origin");
    expect(empty.fileBackupSettings).toEqual(DEFAULT_FILE_BACKUP_SETTINGS);

    writeEditorViewPreference(MOVE_DIMENSIONS_ENABLED_STORAGE_KEY, false);
    writeEditorViewPreference(ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY, false);
    writeEditorViewPreference(START_IN_PERSPECTIVE_STORAGE_KEY, false);
    writeStartView(CUSTOM_START_VIEW);
    writeStartWithCornerRuler(true);
    writeStartCornerRulerPlace("plateCorner");
    writeBrowserBackLeaves(false);
    writeFileBackupSettings({ snapshotMinutes: 5, reminderDays: 14 });

    const exported = browserSettingsFile(new Date("2026-12-20T09:00:00Z"));
    expect(exported.browser.moveDimensionsEnabled).toBe(false);
    expect(exported.browser.originDimensionsEnabled).toBe(false);
    expect(exported.browser.startInPerspective).toBe(false);
    expect(exported.browser.startView).toEqual(CUSTOM_START_VIEW);
    expect(exported.browser.startWithCornerRuler).toBe(true);
    expect(exported.browser.browserBackLeaves).toBe(false);
    expect(exported.browser.startCornerRulerPlace).toBe("plateCorner");
    expect(exported.browser.fileBackupSettings).toEqual({ snapshotMinutes: 5, reminderDays: 14 });
    expect(Object.keys(exported.browser.fileBackupSettings ?? {}).sort()).toEqual(["reminderDays", "snapshotMinutes"]);

    const json = settingsFileText(exported);

    // Reset all eight to defaults / opposite values.
    window.localStorage.clear();
    writeEditorViewPreference(MOVE_DIMENSIONS_ENABLED_STORAGE_KEY, true);
    writeEditorViewPreference(ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY, true);
    writeEditorViewPreference(START_IN_PERSPECTIVE_STORAGE_KEY, true);
    writeStartView(null);
    writeStartWithCornerRuler(false);
    writeStartCornerRulerPlace("origin");
    writeBrowserBackLeaves(true);
    writeFileBackupSettings(DEFAULT_FILE_BACKUP_SETTINGS);

    const parsed = parseSettingsFile(json);
    expect(parsed).not.toBeNull();
    applySettingsFile(parsed!);

    expect(readMoveDimensionsEnabled()).toBe(false);
    expect(readOriginDimensionsEnabled()).toBe(false);
    expect(readStartInPerspective()).toBe(false);
    expect(readStartView()).toEqual(CUSTOM_START_VIEW);
    expect(readStartWithCornerRuler()).toBe(true);
    expect(readStartCornerRulerPlace()).toBe("plateCorner");
    expect(readBrowserBackLeaves()).toBe(false);
    expect(readFileBackupSettings()).toEqual({ snapshotMinutes: 5, reminderDays: 14 });

    // Explicit startView: null clears an existing start view.
    const clearing = parseSettingsFile(
      JSON.stringify({
        format: SETTINGS_FILE_FORMAT,
        version: SETTINGS_FILE_VERSION,
        workspace: {},
        browser: { startView: null },
      }),
    );
    expect(clearing?.browser.startView).toBeNull();
    applySettingsFile(clearing!);
    expect(readStartView()).toBeNull();
  });

  it("leaves this browser's eight values untouched when importing older files or malformed fields", () => {
    writeEditorViewPreference(MOVE_DIMENSIONS_ENABLED_STORAGE_KEY, false);
    writeEditorViewPreference(ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY, false);
    writeEditorViewPreference(START_IN_PERSPECTIVE_STORAGE_KEY, false);
    writeStartView(CUSTOM_START_VIEW);
    writeStartWithCornerRuler(true);
    writeStartCornerRulerPlace("plateCorner");
    writeBrowserBackLeaves(false);
    writeFileBackupSettings({ snapshotMinutes: 5, reminderDays: 14 });

    const older = parseSettingsFile(
      JSON.stringify({
        format: SETTINGS_FILE_FORMAT,
        version: SETTINGS_FILE_VERSION,
        workspace: {},
        browser: { theme: "dark" },
      }),
    );
    expect(older).not.toBeNull();
    expect(older!.browser.moveDimensionsEnabled).toBeUndefined();
    expect(older!.browser.originDimensionsEnabled).toBeUndefined();
    expect(older!.browser.startInPerspective).toBeUndefined();
    expect(older!.browser.startView).toBeUndefined();
    expect(older!.browser.startWithCornerRuler).toBeUndefined();
    expect(older!.browser.browserBackLeaves).toBeUndefined();
    expect(older!.browser.startCornerRulerPlace).toBeUndefined();
    expect(older!.browser.fileBackupSettings).toBeUndefined();

    applySettingsFile(older!);

    expect(readMoveDimensionsEnabled()).toBe(false);
    expect(readOriginDimensionsEnabled()).toBe(false);
    expect(readStartInPerspective()).toBe(false);
    expect(readStartView()).toEqual(CUSTOM_START_VIEW);
    expect(readStartWithCornerRuler()).toBe(true);
    expect(readStartCornerRulerPlace()).toBe("plateCorner");
    expect(readBrowserBackLeaves()).toBe(false);
    expect(readFileBackupSettings()).toEqual({ snapshotMinutes: 5, reminderDays: 14 });

    const malformed = parseSettingsFile(
      JSON.stringify({
        format: SETTINGS_FILE_FORMAT,
        version: SETTINGS_FILE_VERSION,
        workspace: {},
        browser: {
          moveDimensionsEnabled: "true",
          originDimensionsEnabled: 1,
          startInPerspective: null,
          startView: { orthographic: false, position: [0, 0, 0], target: [0, 0, 0], up: [0, 1, 0], zoom: 1 },
          startWithCornerRuler: "false",
          browserBackLeaves: "true",
          startCornerRulerPlace: "center",
          fileBackupSettings: { snapshotMinutes: 99, reminderDays: 14 },
        },
      }),
    );
    expect(malformed).not.toBeNull();
    expect(malformed!.browser.moveDimensionsEnabled).toBeUndefined();
    expect(malformed!.browser.originDimensionsEnabled).toBeUndefined();
    expect(malformed!.browser.startInPerspective).toBeUndefined();
    expect(malformed!.browser.startView).toBeUndefined();
    expect(malformed!.browser.startWithCornerRuler).toBeUndefined();
    expect(malformed!.browser.browserBackLeaves).toBeUndefined();
    expect(malformed!.browser.startCornerRulerPlace).toBeUndefined();
    expect(malformed!.browser.fileBackupSettings).toBeUndefined();

    applySettingsFile(malformed!);

    expect(readMoveDimensionsEnabled()).toBe(false);
    expect(readOriginDimensionsEnabled()).toBe(false);
    expect(readStartInPerspective()).toBe(false);
    expect(readStartView()).toEqual(CUSTOM_START_VIEW);
    expect(readStartWithCornerRuler()).toBe(true);
    expect(readStartCornerRulerPlace()).toBe("plateCorner");
    expect(readBrowserBackLeaves()).toBe(false);
    expect(readFileBackupSettings()).toEqual({ snapshotMinutes: 5, reminderDays: 14 });

    // Extra keys (e.g. a bogus folder handle) in fileBackupSettings are stripped.
    const withExtra = parseSettingsFile(
      JSON.stringify({
        format: SETTINGS_FILE_FORMAT,
        version: SETTINGS_FILE_VERSION,
        workspace: {},
        browser: {
          fileBackupSettings: { snapshotMinutes: 2, reminderDays: 0, folderHandle: { name: "secret" } },
        },
      }),
    );
    expect(withExtra?.browser.fileBackupSettings).toEqual({ snapshotMinutes: 2, reminderDays: 0 });
  });

  it("updates an open settings window immediately when a settings file is imported", () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root: Root = createRoot(container);

    try {
      act(() => {
        root.render(React.createElement(StartPageSettings, { onClose: () => {} }));
      });

      const clickTab = (label: string) => {
        const buttons = [...container.querySelectorAll<HTMLButtonElement>("nav button")];
        const target = buttons.find((btn) => btn.getAttribute("data-help") === label);
        expect(target, `expected settings nav tab "${label}"`).toBeTruthy();
        act(() => {
          target!.click();
        });
      };

      const checkboxByLabel = (labelText: string): HTMLInputElement => {
        const labels = [...container.querySelectorAll<HTMLLabelElement>("label.workspace-toggle")];
        const match = labels.find((label) => label.textContent?.includes(labelText));
        expect(match, `expected toggle "${labelText}"`).toBeTruthy();
        const input = match!.querySelector<HTMLInputElement>('input[type="checkbox"]');
        expect(input).toBeTruthy();
        return input!;
      };

      // Initially on Appearance tab: defaults are on, no start view.
      expect(checkboxByLabel(t("workspace.showMoveDimensions")).checked).toBe(true);
      expect(checkboxByLabel(t("workspace.showOriginDimensions")).checked).toBe(true);
      expect(checkboxByLabel(t("workspace.startInPerspective")).checked).toBe(true);
      const resetStartViewBtn = [...container.querySelectorAll<HTMLButtonElement>("button")].find((btn) =>
        btn.textContent?.includes(t("workspace.startViewStandard")),
      );
      expect(resetStartViewBtn).toBeTruthy();
      expect(resetStartViewBtn!.disabled).toBe(true);

      const imported = parseSettingsFile(
        JSON.stringify({
          format: SETTINGS_FILE_FORMAT,
          version: SETTINGS_FILE_VERSION,
          workspace: {},
          browser: {
            moveDimensionsEnabled: false,
            originDimensionsEnabled: false,
            startInPerspective: false,
            startView: CUSTOM_START_VIEW,
            startWithCornerRuler: true,
            startCornerRulerPlace: "plateCorner",
            fileBackupSettings: { snapshotMinutes: 5, reminderDays: 14 },
          },
        }),
      );
      expect(imported).not.toBeNull();

      act(() => {
        applySettingsFile(imported!);
      });

      // Appearance tab reflects imported values immediately without reopening.
      expect(checkboxByLabel(t("workspace.showMoveDimensions")).checked).toBe(false);
      expect(checkboxByLabel(t("workspace.showOriginDimensions")).checked).toBe(false);
      expect(checkboxByLabel(t("workspace.startInPerspective")).checked).toBe(false);
      expect(resetStartViewBtn!.disabled).toBe(false);

      // Importing startView: null disables the reset button live.
      const clearView = parseSettingsFile(
        JSON.stringify({
          format: SETTINGS_FILE_FORMAT,
          version: SETTINGS_FILE_VERSION,
          workspace: {},
          browser: { startView: null },
        }),
      );
      act(() => {
        applySettingsFile(clearView!);
      });
      expect(resetStartViewBtn!.disabled).toBe(true);

      // Switch to Measurement tab and verify live update on an already-mounted tab too.
      clickTab(t("workspace.measurement"));
      expect(checkboxByLabel(t("workspace.startWithCornerRuler")).checked).toBe(true);
      const placeSelect = container.querySelector<HTMLSelectElement>('[data-testid="start-corner-ruler-place"]');
      expect(placeSelect).toBeTruthy();
      expect(placeSelect!.value).toBe("plateCorner");

      // Import a change while Navigation tab is actively open.
      const updateRuler = parseSettingsFile(
        JSON.stringify({
          format: SETTINGS_FILE_FORMAT,
          version: SETTINGS_FILE_VERSION,
          workspace: {},
          browser: { startWithCornerRuler: true, startCornerRulerPlace: "origin" },
        }),
      );
      act(() => {
        applySettingsFile(updateRuler!);
      });
      expect(placeSelect!.value).toBe("origin");

      // Switch to Backups tab and verify live update while Backups tab is open.
      clickTab(t("backups.settingsTitle"));
      const backupSelects = [...container.querySelectorAll<HTMLSelectElement>(".workspace-backup-settings select")];
      expect(backupSelects.length).toBeGreaterThanOrEqual(2);
      expect(backupSelects[0].value).toBe("5");
      expect(backupSelects[1].value).toBe("14");

      const updateBackup = parseSettingsFile(
        JSON.stringify({
          format: SETTINGS_FILE_FORMAT,
          version: SETTINGS_FILE_VERSION,
          workspace: {},
          browser: { fileBackupSettings: { snapshotMinutes: 30, reminderDays: 0 } },
        }),
      );
      act(() => {
        applySettingsFile(updateBackup!);
      });
      expect(backupSelects[0].value).toBe("30");
      expect(backupSelects[1].value).toBe("0");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });
});
