// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { WorkspaceSettingsModal } from "@/components/workplane/WorkspaceSettingsModal";
import { setLanguage, t } from "@/lib/i18n";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = () => {};
}

let container: HTMLDivElement | null = null;
let root: Root | null = null;

beforeEach(() => {
  setLanguage("en");
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) {
    act(() => root!.unmount());
    root = null;
  }
  container?.remove();
  container = null;
  localStorage.clear();
});

function renderModal(
  workspace: WorkplaneWorkspaceSettings,
  onWorkspaceChange: (next: WorkplaneWorkspaceSettings) => void,
) {
  act(() => {
    root!.render(
      createElement(WorkspaceSettingsModal, {
        open: true,
        workspace,
        snapGrid: DEFAULT_SNAP_GRID,
        themePreference: "system",
        moveDimensionsEnabled: true,
        originDimensionsEnabled: false,
        startInPerspective: true,
        hasStartView: false,
        onWorkspaceChange,
        onSnapChange: () => {},
        onMoveDimensionsEnabledChange: () => {},
        onOriginDimensionsEnabledChange: () => {},
        onStartInPerspectiveChange: () => {},
        onResetStartView: () => {},
        onMakeDefault: () => {},
        onClose: () => {},
      }),
    );
  });
}

function selectPulley() {
  const shapesTab = Array.from(container!.querySelectorAll("button")).find(
    (btn) => btn.textContent?.trim() === t("workspace.shapeDefaults"),
  );
  expect(shapesTab, "Shapes tab button").toBeDefined();
  act(() => {
    shapesTab!.click();
  });
  const shapeSelect = Array.from(container!.querySelectorAll("select")).find((select) =>
    Array.from(select.options).some((opt) => opt.value === "pulley"),
  );
  expect(shapeSelect).toBeDefined();
  act(() => {
    shapeSelect!.value = "pulley";
    shapeSelect!.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function inputForLabel(labelText: string): HTMLInputElement {
  const labels = Array.from(container!.querySelectorAll("label"));
  const match = labels.find((label) => {
    const span = label.querySelector("span");
    return span?.textContent?.trim() === labelText;
  });
  expect(match, `label "${labelText}"`).toBeDefined();
  const input = match!.querySelector("input");
  expect(input, `input for "${labelText}"`).not.toBeNull();
  return input!;
}

describe("the pulley's teeth in the settings window", () => {
  const show = (teeth: number, pulleyGroove?: "htd8" | "gt2") => {
    renderModal({ ...DEFAULT_WORKPLANE_WORKSPACE, shapeCustomizations: { pulley: { teeth, pulleyGroove } } }, () => {});
  };

  it("are the ones a new pulley is made with, also right after the belt is chosen", () => {
    show(12);
    selectPulley();
    expect(inputForLabel(t("prop.teeth")).value).toBe("12");
    // A saved 12 stays for the GT2 belt; HTD 8M starts at 22, and that is what the pulley gets.
    show(12, "htd8");
    expect(inputForLabel(t("prop.teeth")).value).toBe("22");
    show(12, "gt2");
    expect(inputForLabel(t("prop.teeth")).value).toBe("12");
    show(40, "htd8");
    expect(inputForLabel(t("prop.teeth")).value).toBe("40");
  });
});
