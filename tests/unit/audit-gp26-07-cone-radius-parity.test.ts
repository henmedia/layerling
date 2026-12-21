// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { WorkspaceSettingsModal } from "@/components/workplane/WorkspaceSettingsModal";
import { t } from "@/lib/i18n";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE, type WorkspaceSettings } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = () => {};
}

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function mount(element: ReturnType<typeof createElement>) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(element));
  return host;
}

function setInputAndBlur(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    input.focus();
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  act(() => {
    input.blur();
  });
}

function findLabeledInput(container: HTMLElement, labelText: string): HTMLInputElement {
  for (const label of Array.from(container.querySelectorAll("label"))) {
    const span = label.querySelector("span");
    if (span && span.textContent?.trim() === labelText) {
      const input = label.querySelector<HTMLInputElement>('input[type="text"]');
      if (input) return input;
    }
  }
  for (const row of Array.from(container.querySelectorAll(".property-row"))) {
    const label = row.querySelector("label, .property-label, span");
    if (label && label.textContent?.trim() === labelText) {
      const input = row.querySelector<HTMLInputElement>('input[type="text"]');
      if (input) return input;
    }
  }
  throw new Error(`Could not find text input for label "${labelText}"`);
}

describe("Audit gp26-07: cone baseRadius/topRadius width+depth parity in WorkspaceSettingsModal and ShapeInspector", () => {
  it("updates both width and depth when setting cone Bottom Radius in WorkspaceSettingsModal so new cones stay round", () => {
    const updates: WorkspaceSettings[] = [];
    const initial: WorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      shapeCustomizations: {
        cone: { width: 20, depth: 20, baseRadius: 10 },
      },
    };
    const container = mount(createElement(WorkspaceSettingsModal, {
      workspace: initial,
      snap: 1,
      themePreference: "system",
      moveDimensionsEnabled: true,
      originDimensionsEnabled: false,
      startInPerspective: true,
      onWorkspaceChange: (next) => updates.push(next),
      onSnapChange: vi.fn(),
      onMoveDimensionsEnabledChange: vi.fn(),
      onOriginDimensionsEnabledChange: vi.fn(),
      onStartInPerspectiveChange: vi.fn(),
      hasStartView: false,
      onResetStartView: vi.fn(),
      onMakeDefault: vi.fn(),
      onClose: vi.fn(),
    }));

    // Switch to the Shapes section via the tab/nav button.
    const shapesLabel = t("workspace.shapeDefaults");
    const shapesButton = Array.from(container.querySelectorAll("button")).find((btn) => btn.textContent?.includes(shapesLabel));
    expect(shapesButton).toBeTruthy();
    act(() => shapesButton!.click());

    // Select "cone" in the shape picker.
    const picker = container.querySelector<HTMLSelectElement>(".workspace-shape-picker select")!;
    expect(picker).toBeTruthy();
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
      setter.call(picker, "cone");
      picker.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const bottomRadiusInput = findLabeledInput(container, t("prop.baseRadius"));
    setInputAndBlur(bottomRadiusInput, "15");

    expect(updates.length).toBeGreaterThan(0);
    const coneCustom = updates[updates.length - 1].shapeCustomizations.cone;
    expect(coneCustom).toMatchObject({ baseRadius: 15, width: 30, depth: 30 });

    // A newly created cone from those defaults must be round (30 x 30), not oval (30 x 20).
    const coneAsset = toolbarShapeAssets.find((entry) => entry.kind === "cone")!;
    const created = makeShapeFromAsset(coneAsset, { x: 0, z: 0, elevation: 0 }, coneCustom);
    expect(created.width).toBe(30);
    expect(created.depth).toBe(30);
    expect(created.baseRadius).toBe(15);
  });

  it("syncs width, depth, and size when editing Top Radius on a tip-down cone (baseRadius === 0) while leaving normal cones unchanged", () => {
    const coneAsset = toolbarShapeAssets.find((entry) => entry.kind === "cone")!;
    const tipDownCone: WorkplaneShape = {
      ...makeShapeFromAsset(coneAsset, { x: 0, z: 0, elevation: 0 }),
      id: "cone-tipdown",
      baseRadius: 0,
      topRadius: 10,
      width: 20,
      depth: 20,
      size: 20,
      height: 20,
    };

    const tipDownUpdates: Array<Partial<WorkplaneShape>> = [];
    const container1 = mount(createElement(ShapeInspector, {
      shape: tipDownCone,
      snap: 1,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: (patch) => tipDownUpdates.push(patch),
      onSnapChange: vi.fn(),
      onSnapOpenChange: vi.fn(),
      onUnitsChange: vi.fn(),
      showStuds: false,
      onObjectSnapChange: vi.fn(),
      onSnapHighlightChange: vi.fn(),
    }));

    const topRadiusInput1 = container1.querySelector<HTMLInputElement>('[data-property="topRadius"] input[type="text"]')!;
    expect(topRadiusInput1).toBeTruthy();
    setInputAndBlur(topRadiusInput1, "15");

    expect(tipDownUpdates.length).toBeGreaterThan(0);
    expect(tipDownUpdates[tipDownUpdates.length - 1]).toMatchObject({
      topRadius: 15,
      width: 30,
      depth: 30,
      size: 30,
    });

    // Clean unmount before second render.
    act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;

    // Normal cone (baseRadius > 0): changing Top Radius must NOT alter base width/depth (#1477).
    const normalCone: WorkplaneShape = {
      ...makeShapeFromAsset(coneAsset, { x: 0, z: 0, elevation: 0 }),
      id: "cone-normal",
      baseRadius: 10,
      topRadius: 0,
      width: 20,
      depth: 20,
      size: 20,
      height: 20,
    };
    const normalUpdates: Array<Partial<WorkplaneShape>> = [];
    const container2 = mount(createElement(ShapeInspector, {
      shape: normalCone,
      snap: 1,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: (patch) => normalUpdates.push(patch),
      onSnapChange: vi.fn(),
      onSnapOpenChange: vi.fn(),
      onUnitsChange: vi.fn(),
      showStuds: false,
      onObjectSnapChange: vi.fn(),
      onSnapHighlightChange: vi.fn(),
    }));

    const topRadiusInput2 = container2.querySelector<HTMLInputElement>('[data-property="topRadius"] input[type="text"]')!;
    expect(topRadiusInput2).toBeTruthy();
    setInputAndBlur(topRadiusInput2, "15");
    expect(normalUpdates.length).toBeGreaterThan(0);
    const normalPatch = normalUpdates[normalUpdates.length - 1];
    expect(normalPatch.topRadius).toBe(15);
    expect("width" in normalPatch).toBe(false);
    expect("depth" in normalPatch).toBe(false);
    expect("size" in normalPatch).toBe(false);
  });
});
