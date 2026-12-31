// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceSettingsModal } from "@/components/workplane/WorkspaceSettingsModal";
import { buildSettingsFile, readBrowserSettings, settingsFileText } from "@/lib/settingsFile";
import {
  DEFAULT_WORKPLANE_WORKSPACE,
  saveWorkspaceDefault,
  WORKSPACE_DEFAULT_STORAGE_KEY,
} from "@/lib/workplaneSettings";
import { writeWorkspaceProfiles, WORKSPACE_PROFILES_STORAGE_KEY } from "@/lib/workspaceProfiles";
import type { GridSize, WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function renderSettingsModal(
  initialWorkspace: WorkplaneWorkspaceSettings,
  initialSnap: GridSize,
  onSnapSpy = vi.fn(),
  onWorkspaceSpy = vi.fn(),
) {
  let latestWorkspace = initialWorkspace;
  let latestSnap = initialSnap;

  function Harness() {
    const [workspace, setWorkspace] = useState(initialWorkspace);
    const [snap, setSnap] = useState(initialSnap);
    return createElement(WorkspaceSettingsModal, {
      workspace,
      snap,
      themePreference: "light",
      moveDimensionsEnabled: false,
      originDimensionsEnabled: false,
      startInPerspective: true,
      hasStartView: false,
      onWorkspaceChange: (next) => {
        latestWorkspace = next;
        onWorkspaceSpy(next);
        setWorkspace(next);
      },
      onSnapChange: (next) => {
        latestSnap = next;
        onSnapSpy(next);
        setSnap(next);
      },
      onThemePreferenceChange: () => {},
      onMoveDimensionsEnabledChange: () => {},
      onOriginDimensionsEnabledChange: () => {},
      onStartInPerspectiveChange: () => {},
      onMakeDefault: () => {},
      onClose: () => {},
    });
  }

  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(Harness)));
  return {
    container,
    getWorkspace: () => latestWorkspace,
    getSnap: () => latestSnap,
    onSnapSpy,
    onWorkspaceSpy,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

function findButton(container: HTMLElement, text: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    (entry) => entry.textContent?.trim() === text,
  );
  if (!button) throw new Error(`Button not found: ${text}`);
  return button;
}

function findSelectByLabel(container: HTMLElement, labelText: string): HTMLSelectElement {
  const label = [...container.querySelectorAll<HTMLLabelElement>("label")].find((entry) =>
    entry.textContent?.includes(labelText),
  );
  const select = label?.querySelector<HTMLSelectElement>("select");
  if (!select) throw new Error(`Select not found for label: ${labelText}`);
  return select;
}

/** Discussion #2541: "Use my default", "Use profile" and "Import settings" apply accuracy and snap grid when units match. */
describe("WorkspaceSettingsModal applying defaults, profiles and imported settings", () => {
  beforeEach(() => {
    window.localStorage.removeItem(WORKSPACE_DEFAULT_STORAGE_KEY);
    window.localStorage.removeItem(WORKSPACE_PROFILES_STORAGE_KEY);
  });

  afterEach(() => {
    window.localStorage.removeItem(WORKSPACE_DEFAULT_STORAGE_KEY);
    window.localStorage.removeItem(WORKSPACE_PROFILES_STORAGE_KEY);
  });

  it("applies accuracy, custom snap grid, and updates open window fields on Use my default with matching units", () => {
    const savedWorkspace: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      accuracy: 3,
      gridBlockPreset: "Custom",
      gridBlockSize: 12.5,
      customSnapGrids: [{ name: "Peg", size: 7.5 }],
      scale: "1:100 (meters)",
    };
    saveWorkspaceDefault(savedWorkspace, "custom:7.5:2");

    const designWorkspace: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      accuracy: 1,
      gridBlockPreset: "Custom",
      gridBlockSize: 20,
      scale: "1:10 (centimeters)",
    };
    const harness = renderSettingsModal(designWorkspace, "1.0 mm");
    try {
      act(() => findButton(harness.container, "Measurement").click());
      expect(findSelectByLabel(harness.container, "Accuracy").value).toBe("0.0");
      expect(findSelectByLabel(harness.container, "Snap Grid").value).toBe("1.0 mm");

      act(() => findButton(harness.container, "Use my default").click());

      expect(harness.getWorkspace().accuracy).toBe(3);
      expect(harness.getWorkspace().customSnapGrids).toEqual([{ name: "Peg", size: 7.5 }]);
      expect(harness.getWorkspace().units).toBe("Metric (Default)");
      expect(harness.getWorkspace().scale).toBe("1:10 (centimeters)");
      expect(harness.getSnap()).toBe("custom:7.5:2");
      expect(harness.onSnapSpy).toHaveBeenCalledWith("custom:7.5:2");

      // Open window fields reflect the new accuracy and snap grid immediately.
      expect(findSelectByLabel(harness.container, "Accuracy").value).toBe("0.000");
      expect(findSelectByLabel(harness.container, "Snap Grid").value).toBe("custom:7.5:2");

      // Grid size field on the Workplane tab uses the new gridBlockSize (12.5 mm) in the design's unit (cm) and new accuracy.
      act(() => findButton(harness.container, "Workplane").click());
      const customGridInput = [...harness.container.querySelectorAll<HTMLInputElement>("input")].find(
        (input) => input.value === "1.250",
      );
      expect(customGridInput).toBeDefined();
    } finally {
      harness.unmount();
    }
  });

  it("keeps accuracy and snap grid on Use my default when units differ", () => {
    const imperialDefault: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      units: "Imperial",
      inchFormat: "decimal",
      scale: "1:12 (feet)",
      accuracy: 3,
      gridBlockPreset: "1 in",
      gridBlockSize: 25.4,
    };
    saveWorkspaceDefault(imperialDefault, "1/16 in");

    const metricDesign: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      accuracy: 1,
      gridBlockPreset: "Custom",
      gridBlockSize: 20,
    };
    const harness = renderSettingsModal(metricDesign, "0.5 mm");
    try {
      act(() => findButton(harness.container, "Use my default").click());

      expect(harness.getWorkspace().units).toBe("Metric (Default)");
      expect(harness.getWorkspace().accuracy).toBe(1);
      expect(harness.getWorkspace().gridBlockSize).toBe(20);
      expect(harness.getSnap()).toBe("0.5 mm");
      expect(harness.onSnapSpy).not.toHaveBeenCalled();
    } finally {
      harness.unmount();
    }
  });

  it("applies accuracy and snap grid on Use profile only when units match", () => {
    const metricProfile: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      accuracy: 3,
    };
    const imperialProfile: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      units: "Imperial",
      accuracy: 1,
    };
    writeWorkspaceProfiles([
      { name: "Metric fine", workspace: metricProfile, snap: "0.25 mm" },
      { name: "Imperial coarse", workspace: imperialProfile, snap: "1/32 in" },
    ], window.localStorage);

    const harness = renderSettingsModal({ ...DEFAULT_WORKPLANE_WORKSPACE, accuracy: 2 }, "1.0 mm");
    try {
      const profileSelect = harness.container.querySelector<HTMLSelectElement>(
        '[data-testid="workspace-profiles"] select',
      )!;
      const applyButton = findButton(harness.container, "Use profile");

      act(() => {
        const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
        setter.call(profileSelect, "Metric fine");
        profileSelect.dispatchEvent(new Event("change", { bubbles: true }));
      });
      act(() => applyButton.click());
      expect(harness.getWorkspace().accuracy).toBe(3);
      expect(harness.getSnap()).toBe("0.25 mm");

      harness.onSnapSpy.mockClear();
      act(() => {
        const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
        setter.call(profileSelect, "Imperial coarse");
        profileSelect.dispatchEvent(new Event("change", { bubbles: true }));
      });
      act(() => applyButton.click());
      expect(harness.getWorkspace().units).toBe("Metric (Default)");
      expect(harness.getWorkspace().accuracy).toBe(3);
      expect(harness.getSnap()).toBe("0.25 mm");
      expect(harness.onSnapSpy).not.toHaveBeenCalled();
    } finally {
      harness.unmount();
    }
  });

  it("applies accuracy and snap grid on Import settings only when units match", async () => {
    const harness = renderSettingsModal({ ...DEFAULT_WORKPLANE_WORKSPACE, accuracy: 2 }, "1.0 mm");
    try {
      const fileInput = harness.container.querySelector<HTMLInputElement>('input[type="file"]')!;

      const metricJson = settingsFileText(buildSettingsFile({ ...DEFAULT_WORKPLANE_WORKSPACE, accuracy: 3 }, "0.25 mm", readBrowserSettings(window.localStorage), new Date("2026-12-09T00:00:00Z")));
      const metricFile = new File([metricJson], "metric.json", { type: "application/json" });
      Object.defineProperty(metricFile, "text", { value: async () => metricJson });
      Object.defineProperty(fileInput, "files", { value: [metricFile], configurable: true });
      await act(async () => {
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(harness.getWorkspace().accuracy).toBe(3);
      expect(harness.getSnap()).toBe("0.25 mm");

      harness.onSnapSpy.mockClear();
      const imperialJson = settingsFileText(buildSettingsFile({ ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", accuracy: 1 }, "1/16 in", readBrowserSettings(window.localStorage), new Date("2026-12-09T00:00:00Z")));
      const imperialFile = new File([imperialJson], "imperial.json", { type: "application/json" });
      Object.defineProperty(imperialFile, "text", { value: async () => imperialJson });
      Object.defineProperty(fileInput, "files", { value: [imperialFile], configurable: true });
      await act(async () => {
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(harness.getWorkspace().units).toBe("Metric (Default)");
      expect(harness.getWorkspace().accuracy).toBe(3);
      expect(harness.getSnap()).toBe("0.25 mm");
      expect(harness.onSnapSpy).not.toHaveBeenCalled();
    } finally {
      harness.unmount();
    }
  });
});
