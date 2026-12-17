// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SplitPanel } from "@/components/workplane/SplitPanel";
import { setLanguage } from "@/lib/i18n";
import { SPLIT_CONNECTOR_DEFAULTS } from "@/lib/splitConnectors";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/*
 * The Split panel's fourth mode, By colour (colorSplit.ts): instead of the plane it lists the colours found, each a
 * piece, with the depth the colours reach into the body, and the checkbox that sends the pieces too large for the
 * plate on through Fit printer, with its plate and connectors.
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

function mount(options: { colors?: string[] | null; refusal?: string | null; depth?: number; fit?: boolean } = {}) {
  const fits: boolean[] = [];
  const depths: number[] = [];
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
      connectors: SPLIT_CONNECTOR_DEFAULTS,
      connectorPreview: { state: "idle" },
      mode: "colors",
      fitBed: { width: 180, depth: 180, height: 180 },
      fitBedSource: "The plate of the Test printer, from the design's settings.",
      fitMargin: 5,
      fitPlan: null,
      fitOverhang: 0,
      fitRefusal: null,
      colors: options.colors === undefined ? ["#4dabf7", "#e03131", "#2f9e44"] : options.colors,
      colorRefusal: options.refusal ?? null,
      colorDepth: options.depth ?? 0,
      colorFit: options.fit ?? true,
      onColorDepthChange: (depth: number) => depths.push(depth),
      onColorFitChange: (fit: boolean) => fits.push(fit),
      onFitBedChange: () => {},
      onFitMarginChange: () => {},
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
  return { panel: container, fits, depths, applied: () => applied };
}

const text = (panel: HTMLElement) => panel.textContent ?? "";
const modeButtons = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLButtonElement>(".split-mode-control button")];
const applyButton = (panel: HTMLElement) => panel.querySelector<HTMLButtonElement>(".split-panel-footer button.primary")!;
const fitCheck = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLInputElement>(".edge-modifier-check input")].find((input) => input.parentElement?.textContent?.includes("too large for the printer"))!;

describe("the Split panel's By colour mode", () => {
  it("offers it as the fourth mode and lists the colours, each a piece, instead of the plane", () => {
    const { panel } = mount();
    expect(modeButtons(panel).map((button) => button.textContent)).toEqual(["Split in two", "Stretch", "Fit printer", "By colour"]);
    expect(modeButtons(panel)[3].getAttribute("aria-pressed")).toBe("true");
    expect(panel.querySelector(".split-position-control")).toBeNull();
    expect(text(panel)).not.toContain("Pick face");
    expect(text(panel)).toContain("Colours found: 3. Each becomes a piece:");
    const swatches = [...panel.querySelectorAll<HTMLElement>(".split-color-list li")];
    expect(swatches.map((item) => item.textContent)).toEqual(["Colour 1 (what is left of the body)", "Colour 2", "Colour 3"]);
    expect(swatches[1].querySelector<HTMLElement>(".split-color-swatch")!.style.backgroundColor).toBe("rgb(224, 49, 49)");
    expect(applyButton(panel).textContent).toBe("Split by colour");
    expect(applyButton(panel).disabled).toBe(false);
  });

  it("explains the automatic depth, and an inlay at most as deep as the depth set", () => {
    const automatic = mount();
    expect(text(automatic.panel)).toContain("as deep into the body as its size suggests");
    act(() => root?.unmount());
    const set = mount({ depth: 3 });
    expect(text(set.panel)).toContain("at most this deep into the body");
  });

  it("lists only as many colours as become pieces, and says the others stay with the piece around them", () => {
    const many = Array.from({ length: 18 }, (_, index) => `#${(index * 13).toString(16).padStart(2, "0")}3030`);
    const { panel } = mount({ colors: many });
    expect(panel.querySelectorAll(".split-color-list li")).toHaveLength(16);
    expect(text(panel)).toContain("Colours found: 16.");
    expect(text(panel)).toContain("Only the 16 colours with the most area become pieces");
  });

  it("says why it cannot cut and keeps the button greyed out then", () => {
    const { panel, applied } = mount({ colors: null, refusal: "The selection has only one colour." });
    expect(panel.querySelector(".split-color-summary")!.textContent).toBe("The selection has only one colour.");
    expect(applyButton(panel).disabled).toBe(true);
    act(() => applyButton(panel).click());
    expect(applied()).toBe(0);
  });

  it("shows the plate and the connectors while the pieces too large are cut to fit, and neither without", () => {
    const on = mount();
    expect(fitCheck(on.panel).checked).toBe(true);
    expect(text(on.panel)).toContain("The plate of the Test printer");
    expect(on.panel.querySelector(".split-connector-control")).not.toBeNull();
    act(() => fitCheck(on.panel).click());
    expect(on.fits).toEqual([false]);
    act(() => root?.unmount());
    const off = mount({ fit: false });
    expect(text(off.panel)).not.toContain("The plate of the Test printer");
    expect(off.panel.querySelector(".split-connector-control")).toBeNull();
  });
});
