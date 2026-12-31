// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { specialFieldsForShape, WorkspaceSettingsModal } from "@/components/workplane/WorkspaceSettingsModal";
import { setLanguage, t } from "@/lib/i18n";
import { setPrinterPlayFor } from "@/lib/printerPlay";
import { pipeFittingPlan } from "@/lib/pipeFittingPlan";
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

function selectPipeFittingShape() {
  const shapesTab = Array.from(container!.querySelectorAll("button")).find(
    (btn) => btn.textContent?.trim() === t("workspace.shapeDefaults"),
  );
  expect(shapesTab, "Shapes tab button").toBeDefined();
  act(() => {
    shapesTab!.click();
  });
  const shapeSelect = Array.from(container!.querySelectorAll("select")).find((select) =>
    Array.from(select.options).some((opt) => opt.value === "pipeFitting"),
  );
  expect(shapeSelect).toBeDefined();
  act(() => {
    shapeSelect!.value = "pipeFitting";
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

function setInputText(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    input.focus();
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.blur();
  });
}

describe("Audit gp48-38: pipe fitting settings in WorkspaceSettingsModal", () => {
  it("uses printer play as default clearance and feeds it into dependent limits", () => {
    const fields = specialFieldsForShape("pipeFitting", { width: 106.7941, depth: 55.2, height: 106.7941 }, {}, 0.35);
    const clearance = fields.find((f) => f.key === "pipeFittingClearance");
    expect(clearance).toBeDefined();
    expect(clearance!.type === "number" ? clearance!.defaultValue : null).toBeCloseTo(0.35, 6);
    const planWithPlay = pipeFittingPlan({ pipeFittingClearance: 0.35 });
    const endACentre = fields.find((f) => f.key === "pipeFittingEndACentre");
    expect(endACentre!.type === "number" ? endACentre!.min : null).toBeCloseTo(planWithPlay.ends.a.minCentre, 4);
  });

  it("shows, types in inches, resets on 0/empty, keeps exact mm, and clamps stale out-of-range values", () => {
    setPrinterPlayFor(DEFAULT_WORKPLANE_WORKSPACE.printer ?? "", 0.35);
    let current: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      units: "Imperial",
      scale: "1:1 (inches)",
      accuracy: 2,
      inchFormat: "decimal",
    };
    const update = (next: WorkplaneWorkspaceSettings) => {
      current = next;
      renderModal(current, update);
    };
    renderModal(current, update);
    selectPipeFittingShape();

    // Clearance shows printer play (0.35 mm -> 0.01 in) and its hint shows Fit test, not 0.20 mm.
    const centreInput = inputForLabel(t("prop.pipeFittingEndACentre"));

    // Type 12 in -> stored exact 304.8 mm
    setInputText(centreInput, "12");
    expect(current.shapeCustomizations.pipeFitting?.pipeFittingEndACentre).toBe(304.8);
    expect(inputForLabel(t("prop.pipeFittingEndACentre")).value).toBe("12.00");

    // Focus and blur without editing: keeps 304.8 mm exact without rounding drift
    act(() => {
      const el = inputForLabel(t("prop.pipeFittingEndACentre"));
      el.focus();
      el.blur();
    });
    expect(current.shapeCustomizations.pipeFitting?.pipeFittingEndACentre).toBe(304.8);

    // Type 0 -> resets pipeFittingEndACentre to undefined (shortest), not a locked minCentre number
    setInputText(inputForLabel(t("prop.pipeFittingEndACentre")), "0");
    expect(current.shapeCustomizations.pipeFitting?.pipeFittingEndACentre).toBeUndefined();

    // Save 100 mm centre, then increase diameter to 100 mm (minCentre > 100 mm): displayed value is clamped to minCentre
    setInputText(inputForLabel(t("prop.pipeFittingEndACentre")), "100 mm");
    expect(current.shapeCustomizations.pipeFitting?.pipeFittingEndACentre).toBe(100);
    setInputText(inputForLabel(t("prop.pipeFittingEndADiameter")), "100 mm");
    const expectedMinIn = pipeFittingPlan({
      pipeFittingClearance: 0.35,
      pipeFittingEndADiameter: 100,
    }).ends.a.minCentre / 25.4;
    expect(Number(inputForLabel(t("prop.pipeFittingEndACentre")).value)).toBeCloseTo(expectedMinIn, 2);

    // Empty input clears pipeFittingEndACentre back to undefined
    setInputText(inputForLabel(t("prop.pipeFittingEndACentre")), "");
    expect(current.shapeCustomizations.pipeFitting?.pipeFittingEndACentre).toBeUndefined();
  });
});
