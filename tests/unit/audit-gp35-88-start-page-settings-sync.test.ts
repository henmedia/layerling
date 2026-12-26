// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { StartPageSettings } from "@/components/StartPageSettings";
import { t } from "@/lib/i18n";
import { syncWorkspaceDefaultWithServer } from "@/lib/serverWorkspaceDefault";
import {
  DEFAULT_WORKPLANE_WORKSPACE,
  readWorkspaceDefault,
  saveShapeDefaultsForNewDesigns,
  saveWorkspaceDefault,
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

describe("Audit gp35-88: StartPageSettings syncs same-tab workspace default pulls and saves", () => {
  it("picks up a server default pulled in the same tab and does not overwrite it on a subsequent edit", async () => {
    const host = mountStartPageSettings();

    const serverFetch = (async () => ({
      ok: true,
      json: async () => ({
        enabled: true,
        settings: {
          workspace: {
            ...DEFAULT_WORKPLANE_WORKSPACE,
            width: 350,
            depth: 310,
            sizePreset: "Custom",
            units: "Imperial",
          },
          snap: "0.25 mm",
        },
      }),
    })) as unknown as typeof fetch;

    await act(async () => {
      const outcome = await syncWorkspaceDefaultWithServer(window.localStorage, serverFetch);
      expect(outcome).toBe("pulled");
    });

    const labels = [...host.querySelectorAll<HTMLLabelElement>("label.workspace-toggle")];
    const shadowsLabel = labels.find((label) => label.textContent?.includes(t("workspace.showShadows")));
    expect(shadowsLabel).toBeTruthy();
    const checkbox = shadowsLabel!.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    act(() => {
      checkbox.click();
    });

    const stored = readWorkspaceDefault(window.localStorage);
    expect(stored).not.toBeNull();
    expect(stored!.workspace.showShadows).toBe(false);
    expect(stored!.workspace.width).toBe(350);
    expect(stored!.workspace.depth).toBe(310);
    expect(stored!.workspace.units).toBe("Imperial");
    expect(stored!.snap).toBe("0.25 mm");
  });

  it("preserves same-tab shape default changes written while StartPageSettings is open", () => {
    saveWorkspaceDefault({ ...DEFAULT_WORKPLANE_WORKSPACE, width: 220 }, "1 mm");
    const host = mountStartPageSettings();

    act(() => {
      expect(saveShapeDefaultsForNewDesigns("box", { color: "#224466", height: 33 }, window.localStorage)).toBe(true);
    });

    const labels = [...host.querySelectorAll<HTMLLabelElement>("label.workspace-toggle")];
    const shadowsLabel = labels.find((label) => label.textContent?.includes(t("workspace.showShadows")));
    const checkbox = shadowsLabel!.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    act(() => {
      checkbox.click();
    });

    const stored = readWorkspaceDefault(window.localStorage);
    expect(stored?.workspace.showShadows).toBe(false);
    expect(stored?.workspace.shapeCustomizations.box).toEqual({ color: "#224466", height: 33 });
  });
});
