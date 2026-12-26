// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { StartPageSettings } from "@/components/StartPageSettings";
import { t } from "@/lib/i18n";
import {
  DEFAULT_WORKPLANE_WORKSPACE,
  readWorkspaceDefault,
  saveWorkspaceDefault,
  WORKSPACE_DEFAULT_STORAGE_KEY,
} from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  window.localStorage.clear();
});

function mountStartPageSettings() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(React.createElement(StartPageSettings, { onClose: () => undefined }));
  });
  return container;
}

describe("Audit gp35-78: StartPageSettings syncs workspace default and snap across tabs", () => {
  it("picks up another tab's saved workspace default and does not overwrite it on a subsequent edit", () => {
    const host = mountStartPageSettings();

    // Tab 2 saves a new workspace default with a custom plate size, snap grid, and shape default.
    saveWorkspaceDefault(
      {
        ...DEFAULT_WORKPLANE_WORKSPACE,
        width: 300,
        depth: 280,
        sizePreset: "Custom",
        shapeCustomizations: { box: { color: "#112233", height: 42 } },
      },
      "0.5 mm",
    );
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: WORKSPACE_DEFAULT_STORAGE_KEY }));
    });

    // Tab 1 now toggles an unrelated setting (Show shadows on the Appearance tab).
    const labels = [...host.querySelectorAll<HTMLLabelElement>("label.workspace-toggle")];
    const shadowsLabel = labels.find((label) => label.textContent?.includes(t("workspace.showShadows")));
    expect(shadowsLabel).toBeTruthy();
    const checkbox = shadowsLabel!.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(checkbox).toBeTruthy();
    act(() => {
      checkbox!.click();
    });

    const stored = readWorkspaceDefault(window.localStorage);
    expect(stored).not.toBeNull();
    expect(stored!.workspace.showShadows).toBe(false);
    // Tab 2's plate size, shape default, and snap grid must survive Tab 1's edit.
    expect(stored!.workspace.width).toBe(300);
    expect(stored!.workspace.depth).toBe(280);
    expect(stored!.workspace.shapeCustomizations.box).toEqual({ color: "#112233", height: 42 });
    expect(stored!.snap).toBe("0.5 mm");
  });

  it("resets workspace default and snap back to app defaults when storage is cleared in another tab", () => {
    saveWorkspaceDefault({ ...DEFAULT_WORKPLANE_WORKSPACE, width: 320, showShadows: false }, "0.25 mm");
    const host = mountStartPageSettings();

    window.localStorage.clear();
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    });

    const labels = [...host.querySelectorAll<HTMLLabelElement>("label.workspace-toggle")];
    const shadowsLabel = labels.find((label) => label.textContent?.includes(t("workspace.showShadows")));
    const checkbox = shadowsLabel!.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(checkbox.checked).toBe(true);
  });
});
