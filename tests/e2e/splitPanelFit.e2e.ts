// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SplitPanel } from "@/components/workplane/SplitPanel";
import { setLanguage } from "@/lib/i18n";
import { SPLIT_CONNECTOR_DEFAULTS, type SplitConnectorOptions } from "@/lib/splitConnectors";
import { splitFitPlan, type SplitFitBed, type SplitFitPlan } from "@/lib/splitFit";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/*
 * The Split panel's third mode, Fit printer (splitFit.ts): instead of the plane's direction, position and tilt it shows
 * the plate with its margin, what the plate makes of the selection, and why it cannot cut when it cannot; a dovetail and
 * a lip are offered only for a part cut in one direction.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(async () => {
  await setLanguage("en", false);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

const corners = (width: number, depth: number, height: number): Array<[number, number, number]> => [[-width / 2, 0, -depth / 2], [width / 2, height, depth / 2]];

function mount(plan: SplitFitPlan | null, options: { refusal?: string | null; connectors?: Partial<SplitConnectorOptions>; overhang?: number; bed?: SplitFitBed } = {}) {
  const bedChanges: Array<Partial<SplitFitBed>> = [];
  const margins: number[] = [];
  let applied = 0;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(SplitPanel, {
      axis: "y",
      rotation: [0, 0],
      position: 20,
      min: 0,
      max: 40,
      targetCount: 1,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      picking: false,
      connectors: { ...SPLIT_CONNECTOR_DEFAULTS, ...options.connectors },
      connectorPreview: { state: "idle" },
      mode: "fit",
      fitBed: options.bed ?? { width: 180, depth: 180, height: 180 },
      fitBedSource: "The plate of the Test printer, from the design's settings.",
      fitMargin: 5,
      fitPlan: plan,
      fitOverhang: options.overhang ?? 0,
      fitRefusal: options.refusal ?? null,
      onFitBedChange: (patch) => bedChanges.push(patch),
      onFitMarginChange: (margin) => margins.push(margin),
      onPickToggle: () => {},
      onAxisChange: () => {},
      onAlignToWorkplane: () => {},
      onRotationChange: () => {},
      onPositionChange: () => {},
      onConnectorsChange: () => {},
      onApply: () => { applied += 1; },
      onCancel: () => {},
    }));
  });
  return { panel: container, bedChanges, margins, applied: () => applied };
}

const text = (panel: HTMLElement) => panel.textContent ?? "";
const fieldLabels = (panel: HTMLElement) => [...panel.querySelectorAll(".split-fit-control .range-property-name")].map((label) => label.textContent);
const summary = (panel: HTMLElement) => [...panel.querySelectorAll(".split-fit-summary span")].map((line) => line.textContent);
const modeButtons = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLButtonElement>(".split-mode-control button")];
const kindButton = (panel: HTMLElement, label: string) => [...panel.querySelectorAll<HTMLButtonElement>(".split-connector-control button")].find((button) => button.textContent === label)!;
const applyButton = (panel: HTMLElement) => panel.querySelector<HTMLButtonElement>(".split-panel-footer button.primary")!;

describe("the Split panel's Fit printer mode", () => {
  it("offers it as the third mode and shows the plate instead of the plane's direction, position and tilt", () => {
    const { panel } = mount(splitFitPlan(corners(400, 300, 20), { width: 180, depth: 180, height: 180 }, 5, 0));
    expect(modeButtons(panel).map((button) => button.textContent)).toEqual(["Split in two", "Stretch", "Fit printer", "By colour"]);
    expect(modeButtons(panel)[2].getAttribute("aria-pressed")).toBe("true");
    expect(panel.querySelector(".split-position-control")).toBeNull();
    expect(text(panel)).not.toContain("Pick face");
    expect(fieldLabels(panel)).toEqual(["Plate width", "Plate depth", "Build height (0: none)", "Margin to the edge"]);
    expect(text(panel)).toContain("The plate of the Test printer");
    expect(summary(panel)).toEqual(["3 × 2 × 1 = 6 pieces, each at most 133.33 × 150.00 × 20.00 mm before connectors."]);
  });

  it("says how far the connectors stand out, and asks for the diameter of a round plate", () => {
    const plan = splitFitPlan(corners(400, 100, 20), { width: 200, depth: 200, height: 0, round: true }, 5, 5.7);
    const { panel } = mount(plan, { connectors: { kind: "plugs" }, overhang: 5.7, bed: { width: 200, depth: 200, height: 0, round: true } });
    expect(fieldLabels(panel)).toEqual(["Plate diameter", "Build height (0: none)", "Margin to the edge"]);
    expect(summary(panel)).toContain("The connectors stand 5.70 mm out of a piece; that comes off its room.");
  });

  it("offers a dovetail and a lip only for a part cut in one direction", () => {
    const grid = mount(splitFitPlan(corners(400, 300, 20), { width: 180, depth: 180, height: 0 }, 5, 0), { connectors: { kind: "plugs" } });
    expect(kindButton(grid.panel, "Dovetail").disabled).toBe(true);
    expect(kindButton(grid.panel, "Lip").disabled).toBe(true);
    expect(kindButton(grid.panel, "Dowels").disabled).toBe(false);
    expect(kindButton(grid.panel, "Dovetail").title).toContain("one direction");
    act(() => root?.unmount());
    const row = mount(splitFitPlan(corners(400, 100, 20), { width: 180, depth: 180, height: 0 }, 5, 0), { connectors: { kind: "plugs" } });
    expect(kindButton(row.panel, "Dovetail").disabled).toBe(false);
  });

  it("says why it cannot cut and keeps Split greyed out then", () => {
    const { panel, applied } = mount(splitFitPlan(corners(100, 100, 20), { width: 180, depth: 180, height: 0 }, 5, 0), { refusal: "The selection fits the plate as it is: there is nothing to cut." });
    expect(summary(panel)).toEqual(["The selection fits the plate as it is: there is nothing to cut."]);
    expect(applyButton(panel).disabled).toBe(true);
    act(() => applyButton(panel).click());
    expect(applied()).toBe(0);
  });

  it("hands a changed plate side and margin to the editor", () => {
    const { panel, bedChanges, margins } = mount(splitFitPlan(corners(400, 300, 20), { width: 180, depth: 180, height: 180 }, 5, 0));
    const inputs = [...panel.querySelectorAll<HTMLInputElement>(".split-fit-control input[type=text], .split-fit-control input[inputmode]")];
    expect(inputs.length).toBeGreaterThanOrEqual(4);
    const commit = (input: HTMLInputElement, value: string) => act(() => {
      input.focus();
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      input.blur();
    });
    commit(inputs[0], "220");
    commit(inputs[3], "3");
    expect(bedChanges).toContainEqual({ width: 220 });
    expect(margins).toContain(3);
  });
});
