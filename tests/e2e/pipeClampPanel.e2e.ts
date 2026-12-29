// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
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

function mount(fields: Partial<WorkplaneShape> = {}, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}, workspace = DEFAULT_WORKPLANE_WORKSPACE) {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "pipeClamp")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return container;
}

describe("the pipe clamp in the settings panel", () => {
  it("shows all settings and the ISO 4762 hardware buy line", () => {
    const panel = mount();
    expect(panel.textContent).toContain("Pipe diameter");
    expect(panel.textContent).toContain("Play");
    expect(panel.textContent).toContain("Wall");
    expect(panel.textContent).toContain("Width along the pipe");
    expect(panel.textContent).toContain("Gap");
    expect(panel.textContent).toContain("Screw size");
    expect(panel.textContent).toContain("Sink the screw head");
    expect(panel.textContent).toContain("Nut pocket");
    expect(panel.textContent).toContain("Parts");
    expect(panel.textContent).toContain("One piece");
    expect(panel.textContent).toContain("Two halves");
    expect(panel.textContent).toContain("Wall strap");
    expect(panel.textContent).not.toContain("Single ear");
    expect(panel.textContent).not.toContain("Needs at least");
    expect(panel.textContent).toContain("Buy: M4 × 12 socket head screw (ISO 4762), M4 nut.");
  });

  it("shows 2× hardware for two halves and explains the minimum width while standing at it", () => {
    const panel = mount({ pipeClampParts: "twoHalves", pipeClampScrewSize: "M8", height: 17.4 });
    expect(panel.textContent).not.toContain("Single ear");
    expect(panel.textContent).toContain("Buy: 2× M8 × 16 socket head screw (ISO 4762), 2× M8 nut.");
    expect(panel.textContent).toContain("Needs at least 17.4 mm width for this screw and pocket.");
  });

  it("hides gap, nut pocket and second pipe for wall strap and recommends wall screws without nuts", () => {
    const panel = mount({ pipeClampParts: "strap", pipeClampScrewSize: "M4", pipeClampScrewRows: 2, height: 30 });
    expect(panel.textContent).toContain("Wall strap");
    expect(panel.textContent).toContain("Single ear");
    expect(panel.textContent).toContain("Sink the screw head");
    expect(panel.textContent).toContain("Screws along the width");
    expect(panel.textContent).not.toContain("Gap");
    expect(panel.textContent).not.toContain("Nut pocket");
    expect(panel.textContent).not.toContain("Second pipe diameter");
    expect(panel.textContent).toContain("Buy: 4× wall screws for M4 (countersunk or pan head).");
    expect(panel.textContent).not.toContain("nut");
  });

  it("offers the stand-off plate for the wall strap only, and its thickness once it is on (Discussion #2730)", () => {
    const onePiece = mount({ pipeClampSpacer: true });
    expect(onePiece.textContent).not.toContain("Stand-off plate");
    expect(onePiece.textContent).not.toContain("Plate thickness");
    act(() => root?.unmount());
    container?.remove();
    const off = mount({ pipeClampParts: "strap" });
    expect(off.textContent).toContain("Stand-off plate");
    expect(off.textContent).not.toContain("Plate thickness");
    act(() => root?.unmount());
    container?.remove();
    const on = mount({ pipeClampParts: "strap", pipeClampSpacer: true });
    expect(on.textContent).toContain("Plate thickness");
  });

  it("offers the way back to the default on the rows only a wall strap or slots show (Discussion #2730)", () => {
    const labels = (panel: HTMLElement) => [...panel.querySelectorAll("button.property-reset")].map((button) => button.parentElement!.textContent);
    const changed = labels(mount({ pipeClampParts: "strap", pipeClampSingleEar: true, pipeClampSpacer: true, pipeClampSpacerThickness: 10, pipeClampSlots: true, pipeClampSlotWidth: 2 }));
    for (const label of ["Single ear", "Stand-off plate", "Plate thickness", "Flexible slots", "Slot width"]) {
      expect(changed.some((text) => text?.includes(label)), label).toBe(true);
    }
    expect(changed.some((text) => text?.includes("Slot spacing"))).toBe(false);
    act(() => root?.unmount());
    container?.remove();
    const plain = labels(mount({ pipeClampParts: "strap" }));
    expect(plain.some((text) => text?.includes("Stand-off plate") || text?.includes("Flexible slots"))).toBe(false);
    act(() => root?.unmount());
    container?.remove();
    // A wall too thin for slots, saved as the default, does not take the way back from the slots' measures.
    const thinDefault = { ...DEFAULT_WORKPLANE_WORKSPACE, shapeCustomizations: { pipeClamp: { pipeClampWall: 1.5 } } };
    const thin = labels(mount({ pipeClampWall: 4, pipeClampSlots: true, pipeClampSlotWidth: 2, pipeClampSlotPitch: 5, pipeClampSlotDepth: 2 }, () => {}, thinDefault));
    for (const label of ["Wall", "Slot width", "Slot spacing", "Slot depth"]) expect(thin.some((text) => text?.includes(label)), label).toBe(true);
  });

  it("offers the flexible slots with their three measures once they are on (Discussion #2725)", () => {
    const off = mount();
    expect(off.textContent).toContain("Flexible slots");
    expect(off.textContent).not.toContain("Slot width");
    const on = mount({ pipeClampSlots: true, pipeClampDiameter: 60, pipeClampWall: 5 });
    expect(on.textContent).toContain("Slot width");
    expect(on.textContent).toContain("Slot spacing");
    expect(on.textContent).toContain("Slot depth");
    expect(on.textContent).not.toContain("too thin");
  });

  it("says so when the wall is too thin for slots, and has no slots for a clamp for two pipes", () => {
    const thin = mount({ pipeClampSlots: true, pipeClampWall: 1.2 });
    expect(thin.textContent).toContain("The wall is too thin for slots: they need a wall of at least 1.7 mm.");
    expect(thin.textContent).not.toContain("Slot width");
    const double = mount({ pipeClampSlots: true, pipeClampDiameter2: 20 });
    expect(double.textContent).not.toContain("Flexible slots");
  });

  it("counts one wall screw per row in single-ear wall strap mode", () => {
    const oneRow = mount({ pipeClampParts: "strap", pipeClampSingleEar: true, pipeClampScrewSize: "M4" });
    expect(oneRow.textContent).toContain("Single ear");
    expect(oneRow.textContent).toContain("Buy: wall screw for M4 (countersunk or pan head).");
    expect(oneRow.textContent).not.toContain("2×");
    expect(oneRow.textContent).not.toContain("nut");

    act(() => root?.unmount());
    container?.remove();
    const twoRows = mount({ pipeClampParts: "strap", pipeClampSingleEar: true, pipeClampScrewSize: "M4", pipeClampScrewRows: 2, height: 30 });
    expect(twoRows.textContent).toContain("Buy: 2× wall screws for M4 (countersunk or pan head).");
  });

  it("offers P-clip after Wall strap, hides unused rows, keeps stored values and shows wall-screw hint (Discussion #2648)", () => {
    const panel = mount({ pipeClampParts: "pClip", pipeClampScrewSize: "M4", pipeClampWall: 4, pipeClampGap: 3, height: 1 });
    const select = panel.querySelector("select")!;
    const options = [...select.querySelectorAll("option")].map((o) => o.textContent);
    expect(options).toEqual(["One piece", "Two halves", "Wall strap", "P-clip"]);
    expect(panel.textContent).toContain("Gap");
    expect(panel.textContent).toContain("Flexible slots");
    expect(panel.textContent).toContain("Screws along the width");
    expect(panel.textContent).not.toContain("Second pipe diameter");
    expect(panel.textContent).not.toContain("Sink the screw head");
    expect(panel.textContent).not.toContain("Nut pocket");
    expect(panel.textContent).not.toContain("Single ear");
    expect(panel.textContent).not.toContain("Stand-off plate");
    expect(panel.textContent).toContain("Buy: wall screw for M4 (at least 12 mm for both tabs, plus wall).");
    expect(panel.textContent).not.toContain("nut");
    expect(panel.textContent).toContain("Needs at least 6.9 mm width for this screw.");
    expect(panel.textContent).not.toContain("and pocket");

    act(() => root?.unmount());
    container?.remove();
    const twoRows = mount({ pipeClampParts: "pClip", pipeClampScrewSize: "M4", pipeClampWall: 4, pipeClampGap: 3, pipeClampScrewRows: 2, height: 30 });
    expect(twoRows.textContent).toContain("Buy: 2× wall screws for M4 (at least 12 mm for both tabs, plus wall).");

    act(() => root?.unmount());
    container?.remove();
    // Switching from a double one-piece clamp to P-clip keeps stored pipeClampDiameter2 so switching back restores it.
    let lastPatch: Partial<WorkplaneShape> = {};
    const fromDouble = mount({ pipeClampParts: "onePiece", pipeClampDiameter2: 20 }, (patch) => { lastPatch = patch; });
    const partsSelect = fromDouble.querySelector("select")!;
    act(() => {
      partsSelect.value = "pClip";
      partsSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(lastPatch.pipeClampParts).toBe("pClip");
    expect(lastPatch.pipeClampDiameter2).toBeUndefined();
  });

  it("shows Ear length for onePiece, twoHalves and strap (not P-clip), with automatic hint, exact typed values (mm and inches) and stored-value reset arrow (Discussion #3176)", () => {
    const earRow = (panel: HTMLElement) => panel.querySelector<HTMLLabelElement>('label[data-property="pipeClampEarLength"]');
    const resetLabels = (panel: HTMLElement) => [...panel.querySelectorAll("button.property-reset")].map((button) => button.parentElement!.textContent);
    const typeValue = (input: HTMLInputElement, value: string) => {
      act(() => {
        input.focus();
      });
      act(() => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
        setter.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      act(() => {
        input.blur();
      });
    };

    // Visible in onePiece, twoHalves, strap; hidden in pClip.
    for (const parts of ["onePiece", "twoHalves", "strap"] as const) {
      const panel = mount({ pipeClampParts: parts });
      expect(earRow(panel), parts).not.toBeNull();
      expect(panel.textContent).toContain("Ear length");
      expect(panel.textContent).toContain("Automatic: as short as the screw and pockets allow.");
      expect(resetLabels(panel).some((text) => text?.includes("Ear length")), `${parts} automatic has no reset arrow`).toBe(false);
      act(() => root?.unmount());
      container?.remove();
    }

    // Automatic clamp with a different screw size (M8) still shows NO reset arrow.
    const autoM8 = mount({ pipeClampScrewSize: "M8", pipeClampEarLength: 0 });
    expect(resetLabels(autoM8).some((text) => text?.includes("Ear length"))).toBe(false);
    act(() => root?.unmount());
    container?.remove();

    // P-clip hides Ear length and switching to P-clip keeps stored pipeClampEarLength.
    let switchPatch: Partial<WorkplaneShape> = {};
    const fromSet = mount({ pipeClampParts: "twoHalves", pipeClampEarLength: 24 }, (patch) => { switchPatch = patch; });
    const partsSelect = fromSet.querySelector("select")!;
    act(() => {
      partsSelect.value = "pClip";
      partsSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(switchPatch.pipeClampParts).toBe("pClip");
    expect(switchPatch.pipeClampEarLength).toBeUndefined();
    act(() => root?.unmount());
    container?.remove();

    const pClip = mount({ pipeClampParts: "pClip", pipeClampEarLength: 24 });
    expect(earRow(pClip)).toBeNull();
    expect(pClip.textContent).not.toContain("Ear length");
    act(() => root?.unmount());
    container?.remove();

    // Typing a length in mm stores the exact value; typing at or below minEarLength stores 0.
    let typedPatch: Partial<WorkplaneShape> = {};
    const mmPanel = mount({}, (patch) => { typedPatch = patch; });
    const mmInput = earRow(mmPanel)!.querySelector<HTMLInputElement>('input[type="text"]')!;
    typeValue(mmInput, "20.25");
    expect(typedPatch.pipeClampEarLength).toBe(20.25);
    typeValue(mmInput, "5");
    expect(typedPatch.pipeClampEarLength).toBe(0);
    act(() => root?.unmount());
    container?.remove();

    // Typing a length in inches stores exact mm (no rounding drift).
    let inchPatch: Partial<WorkplaneShape> = {};
    const inchWorkspace = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)" };
    const inchPanel = mount({}, (patch) => { inchPatch = patch; }, inchWorkspace);
    const inchInput = earRow(inchPanel)!.querySelector<HTMLInputElement>('input[type="text"]')!;
    typeValue(inchInput, "1");
    expect(inchPatch.pipeClampEarLength).toBeCloseTo(25.4, 9);
    typeValue(inchInput, "0.75");
    expect(inchPatch.pipeClampEarLength).toBeCloseTo(19.05, 9);
    act(() => root?.unmount());
    container?.remove();

    // A set ear length hides the automatic hint, shows a reset arrow, and clicking reset restores 0.
    let resetPatch: Partial<WorkplaneShape> = {};
    const setPanel = mount({ pipeClampEarLength: 22 }, (patch) => { resetPatch = patch; });
    expect(setPanel.textContent).not.toContain("Automatic: as short as the screw and pockets allow.");
    const resetBtn = earRow(setPanel)!.querySelector<HTMLButtonElement>("button.property-reset");
    expect(resetBtn).not.toBeNull();
    act(() => {
      resetBtn!.click();
    });
    expect(resetPatch.pipeClampEarLength).toBe(0);
    act(() => root?.unmount());
    container?.remove();

    // A stored ear length shorter than a larger screw's minimum shows the minimum-length hint and reset arrow.
    const tooShort = mount({ pipeClampScrewSize: "M8", pipeClampEarLength: 12 });
    expect(tooShort.textContent).toContain("Needs at least");
    expect(earRow(tooShort)!.querySelector("button.property-reset")).not.toBeNull();
    act(() => root?.unmount());
    container?.remove();

    // With a saved default of 20 mm: a clamp at 20 mm shows no arrow; an automatic clamp (0) shows an arrow back to 20 mm.
    const savedWorkspace = { ...DEFAULT_WORKPLANE_WORKSPACE, shapeCustomizations: { pipeClamp: { pipeClampEarLength: 20 } } };
    const atSaved = mount({ pipeClampEarLength: 20 }, () => {}, savedWorkspace);
    expect(earRow(atSaved)!.querySelector("button.property-reset")).toBeNull();
    act(() => root?.unmount());
    container?.remove();

    let backToSaved: Partial<WorkplaneShape> = {};
    const autoWithSaved = mount({ pipeClampEarLength: 0 }, (patch) => { backToSaved = patch; }, savedWorkspace);
    const backBtn = earRow(autoWithSaved)!.querySelector<HTMLButtonElement>("button.property-reset");
    expect(backBtn).not.toBeNull();
    act(() => {
      backBtn!.click();
    });
    expect(backToSaved.pipeClampEarLength).toBe(20);
  });
});
