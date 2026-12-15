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
});
