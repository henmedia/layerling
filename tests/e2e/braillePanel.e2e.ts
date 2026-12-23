// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { BRAILLE_ISO_DEFAULTS } from "@/lib/braille";
import { loadLiblouis } from "@/lib/brailleLiblouis";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function mount(fields: Partial<WorkplaneShape> = {}, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}) {
  const asset = libraryShapeAssets.find((entry) => entry.id === "braille")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return { panel: container, shape };
}

describe("Braille in the settings panel", () => {
  it("shows multi-line text, ISO 17049 defaults, plate settings and disabled ISO reset when at standard", () => {
    const { panel } = mount();
    const textarea = panel.querySelector<HTMLTextAreaElement>(".text-property textarea");
    expect(textarea).toBeTruthy();
    expect(textarea!.value).toBe("Braille");

    const rangeNames = [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")]
      .map((row) => row.querySelector(".range-property-name")?.textContent);
    expect(rangeNames).toEqual([
      "Plate thickness",
      "Plate margin",
      "Dot base diameter",
      "Dot height",
      "Dot spacing",
      "Cell spacing",
      "Line spacing",
    ]);

    const isoBtn = [...panel.querySelectorAll<HTMLButtonElement>("button.property-subheading-action")]
      .find((btn) => btn.textContent === "ISO 17049");
    expect(isoBtn).toBeTruthy();
    expect(isoBtn!.disabled).toBe(true);
  });

  it("lists skipped characters when text has unsupported symbols", () => {
    const { panel } = mount({ brailleText: "Käse €5" });
    const warning = panel.querySelector(".property-warning");
    expect(warning?.textContent).toBe("Not in braille here: ä, €");
  });

  it("shows a quiet ISO 17049 hint when out of range and resets all five dot/spacing values on click", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const { panel } = mount({ brailleDotDiameter: 2.2, brailleDotHeight: 0.9 }, (patch) => patches.push(patch));
    const visibleHints = [...panel.querySelectorAll<HTMLElement>(".property-hint:not([hidden])")]
      .map((el) => el.textContent ?? "");
    expect(visibleHints.some((text) => text.includes("Outside the ISO 17049 range"))).toBe(true);

    const isoBtn = [...panel.querySelectorAll<HTMLButtonElement>("button.property-subheading-action")]
      .find((btn) => btn.textContent === "ISO 17049")!;
    expect(isoBtn.disabled).toBe(false);
    act(() => isoBtn.click());
    expect(patches.at(-1)).toMatchObject(BRAILLE_ISO_DEFAULTS);
  });

  it("hides plate thickness and margin when backing plate is switched off", () => {
    const { panel } = mount({ braillePlate: false });
    const rangeNames = [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")]
      .map((row) => row.querySelector(".range-property-name")?.textContent);
    expect(rangeNames).not.toContain("Plate thickness");
    expect(rangeNames).not.toContain("Plate margin");
    expect(rangeNames).toContain("Dot base diameter");
  });

  it("shows updated plate size and visible margin hint when plate width is sized independently", () => {
    const { panel } = mount({ brailleText: "Grüße 1a", braillePlateWidth: 150 });
    const visibleHints = [...panel.querySelectorAll<HTMLElement>(".property-hint:not([hidden])")]
      .map((el) => el.textContent ?? "");
    expect(visibleHints.some((text) => text.includes("150 × 12.5 × 2.5 mm"))).toBe(true);
    expect(visibleHints.some((text) => text.includes("Drag or type width and depth to size the plate independently"))).toBe(true);
  });

  it("shows the Grade selector with help hint and switches to Grade 2 (UEB) with translated cells", async () => {
    await loadLiblouis();
    const patches: Partial<WorkplaneShape>[] = [];
    const { panel } = mount({ brailleText: "necessary" }, (patch) => patches.push(patch));

    const select = panel.querySelector<HTMLSelectElement>(".select-property select");
    expect(select).toBeTruthy();
    expect(select!.value).toBe("grade1");
    const optionTexts = [...select!.options].map((o) => o.textContent);
    expect(optionTexts).toEqual(["Grade 1 (uncontracted)", "Grade 2 (contracted, UEB)", "ASCII braille (BRF)"]);

    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
      setter.call(select, "grade2");
      select!.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const last = patches.at(-1);
    expect(last?.brailleGrade).toBe("grade2");
    expect(last?.brailleCells).toHaveLength(3);
  });

  it("accepts direct 6-dot Unicode Braille without warning and flags 8-dot patterns", () => {
    const { panel } = mount({ brailleText: "\u2800\u2803\u283F" });
    expect(panel.querySelector(".property-warning")).toBeNull();

    act(() => root?.unmount());
    container?.remove();
    const { panel: panel8 } = mount({ brailleText: "a\u2840" });
    expect(panel8.querySelector(".property-warning")?.textContent).toBe("Not in braille here: \u2840");
  });
});
