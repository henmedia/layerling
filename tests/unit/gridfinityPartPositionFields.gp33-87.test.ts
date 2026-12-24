// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { gridfinityDividerPositions, gridfinityPartPositions } from "@/lib/gridfinityGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE, type WorkplaneWorkspaceSettings } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

// The dividers between the parts of a split compartment had grips in the view and no field in the panel (gp33-87).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const bin = (patch: Partial<WorkplaneShape> = {}) => ({
  id: "bin", kind: "gridfinity", name: "Bin", color: "#3b82f6", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 83.5, depth: 83.5, height: 21, gridfinityUnitsX: 2, gridfinityUnitsZ: 2, gridfinityHeightUnits: 3,
  gridfinityCompartmentsX: 2, gridfinityCompartmentsZ: 2, ...patch,
}) as WorkplaneShape;

/** The panel of a body that takes what is typed, as the editor does. */
function panel(start: WorkplaneShape, workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE) {
  let shape = start;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const onUpdate = vi.fn((patch: Partial<WorkplaneShape>) => { shape = { ...shape, ...patch }; });
  const draw = () => act(() => root!.render(createElement(ShapeInspector, {
    shape, snap: 1, snapOpen: false, workspace, onUpdate: onUpdate as never, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
  })));
  draw();
  const row = (id: string) => host!.querySelector<HTMLElement>(`[data-property="${id}"]`);
  const input = (id: string) => row(id)?.querySelector<HTMLInputElement>('.range-value-control input') ?? null;
  return {
    onUpdate, row, input,
    shape: () => shape,
    /** A change from elsewhere, such as an undo. */
    change(patch: Partial<WorkplaneShape>) {
      shape = { ...shape, ...patch };
      draw();
    },
    ids: () => [...host!.querySelectorAll<HTMLElement>('[data-property^="gridfinityPartPosition"]')].map((entry) => entry.dataset.property),
    type(id: string, text: string) {
      const field = input(id)!;
      act(() => {
        field.focus();
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, text);
        field.dispatchEvent(new Event("input", { bubbles: true }));
      });
      act(() => field.blur());
      draw();
    },
    /** Types without leaving the field, as before a list is used in Safari, which leaves the focus where it was. */
    draft(id: string, text: string) {
      const field = input(id)!;
      act(() => {
        field.focus();
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, text);
        field.dispatchEvent(new Event("input", { bubbles: true }));
      });
    },
    leave() {
      act(() => (document.activeElement as HTMLElement).blur());
      draw();
    },
    choose(label: string, value: string) {
      const field = [...host!.querySelectorAll<HTMLElement>(".select-property")].find((entry) => entry.querySelector("span")!.textContent!.trim() === label)!.querySelector("select")!;
      act(() => {
        field.value = value;
        field.dispatchEvent(new Event("change", { bubbles: true }));
      });
    },
  };
}
const round = (value: number) => Math.round(value * 100) / 100;

describe("the dividers between the parts of a split compartment have fields", () => {
  it("offers one for each divider, and none in a compartment that is not split", () => {
    const view = panel(bin({ gridfinityCompartmentSplits: [{ column: 0, row: 0, x: 3, z: 2 }] }));
    expect(view.ids()).toEqual(["gridfinityPartPositionX-0", "gridfinityPartPositionX-1", "gridfinityPartPositionZ-0"]);
    expect(view.row("gridfinityPartPositionX-1")!.textContent).toContain("Divider 2 from the left in the split compartment");
    expect(view.row("gridfinityPartPositionZ-0")!.textContent).toContain("Divider 1 from the back in the split compartment");
    view.choose("Column", "1");
    expect(view.ids()).toEqual([]);
  });

  it("shows where the divider stands and moves only that one, in the chosen compartment", () => {
    const view = panel(bin({ gridfinityCompartmentSplits: [{ column: 0, row: 0, z: 2 }, { column: 1, row: 1, x: 3 }] }));
    view.choose("Column", "1");
    view.choose("Row", "1");
    const before = gridfinityPartPositions(view.shape(), 1, 1, "x");
    expect(Number(view.input("gridfinityPartPositionX-0")!.value)).toBeCloseTo(before[0], 1);
    view.type("gridfinityPartPositionX-0", "10");
    expect(view.onUpdate).toHaveBeenCalledTimes(1);
    const after = gridfinityPartPositions(view.shape(), 1, 1, "x");
    expect(after.map(round)).toEqual([10, round(before[1])]);
    expect(view.shape().gridfinityCompartmentSplits![0]).toEqual({ column: 0, row: 0, z: 2 });
    expect(Number(view.input("gridfinityPartPositionX-0")!.value)).toBe(10);
  });

  it("keeps every part 6 mm wide, whatever is typed", () => {
    const view = panel(bin({ gridfinityCompartmentSplits: [{ column: 0, row: 0, x: 2 }] }));
    view.type("gridfinityPartPositionX-0", "500");
    const [widest] = gridfinityPartPositions(view.shape(), 0, 0, "x");
    view.type("gridfinityPartPositionX-0", "0");
    const [narrowest] = gridfinityPartPositions(view.shape(), 0, 0, "x");
    expect(round(narrowest)).toBe(6.6); // 6 mm and half of a 1.2 mm divider
    expect(widest).toBeGreaterThan(20);
    expect(widest).toBeLessThan(40);
  });

  it("reads and shows inches", () => {
    const view = panel(bin({ gridfinityCompartmentSplits: [{ column: 0, row: 0, x: 2 }] }), { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)" } as WorkplaneWorkspaceSettings);
    view.type("gridfinityPartPositionX-0", "0.5");
    expect(gridfinityPartPositions(view.shape(), 0, 0, "x").map(round)).toEqual([12.7]);
  });

  it("a tray has them too, and a locked bin's are disabled", () => {
    const tray = panel(bin({ gridfinityType: "tray", gridfinityCompartmentSplits: [{ column: 0, row: 0, x: 2 }] }));
    expect(tray.ids()).toEqual(["gridfinityPartPositionX-0"]);
    act(() => root!.unmount());
    host!.remove();
    const locked = panel(bin({ locked: true, gridfinityCompartmentSplits: [{ column: 0, row: 0, x: 2 }] }));
    expect(locked.input("gridfinityPartPositionX-0")!.disabled).toBe(true);
  });

  it("a number typed and not left goes to the compartment it was typed for when another one is chosen", () => {
    const view = panel(bin({ gridfinityCompartmentSplits: [{ column: 0, row: 0, x: 2 }, { column: 1, row: 0, x: 2, positionsX: [24] }] }));
    view.draft("gridfinityPartPositionX-0", "15");
    view.choose("Column", "1");
    view.leave();
    expect(gridfinityPartPositions(view.shape(), 0, 0, "x").map(round)).toEqual([15]);
    expect(gridfinityPartPositions(view.shape(), 1, 0, "x").map(round)).toEqual([24]);
    expect(Number(view.input("gridfinityPartPositionX-0")!.value)).toBe(24);
    expect(view.onUpdate).toHaveBeenCalledTimes(1);
  });

  it("and so does one typed for a divider of the bin when another divider is chosen", () => {
    const view = panel(bin({ gridfinityCompartmentsX: 3 }));
    const before = gridfinityDividerPositions(view.shape(), "x");
    view.draft("gridfinityDividerPositionX", "20");
    view.choose("Between columns", "1");
    view.leave();
    expect(gridfinityDividerPositions(view.shape(), "x").map(round)).toEqual([20, round(before[1])]);
    expect(Number(view.input("gridfinityDividerPositionX")!.value)).toBeCloseTo(before[1], 1);
  });

  it("choosing from the list with the keys leaves the list its focus", () => {
    const view = panel(bin({ gridfinityCompartmentSplits: [{ column: 0, row: 0, x: 2 }] }));
    const list = [...host!.querySelectorAll<HTMLElement>(".select-property")].find((entry) => entry.querySelector("span")!.textContent!.trim() === "Column")!.querySelector("select")!;
    act(() => list.focus());
    view.choose("Column", "1");
    expect(document.activeElement).toBe(list);
  });

  it("also when the one chosen next is not split and has no such row", () => {
    const view = panel(bin({ gridfinityCompartmentSplits: [{ column: 0, row: 0, x: 2 }] }));
    view.draft("gridfinityPartPositionX-0", "15");
    view.choose("Column", "1");
    expect(view.input("gridfinityPartPositionX-0")).toBeNull();
    expect(gridfinityPartPositions(view.shape(), 0, 0, "x").map(round)).toEqual([15]);
  });

  it("a number typed for a compartment or divider that is gone goes to no other one", () => {
    const splits = [{ column: 0, row: 0, x: 2, positionsX: [24] }, { column: 1, row: 0, x: 2 }];
    for (const [id, list] of [["gridfinityPartPositionX-0", "Column"], ["gridfinityDividerPositionX", "Between columns"]] as const) {
      const view = panel(bin({ gridfinityCompartmentsX: 3, gridfinityCompartmentSplits: splits }));
      view.choose(list, "1");
      view.draft(id, "15");
      // As an undo does, with the field still open.
      view.change({ gridfinityCompartmentsX: list === "Column" ? 1 : 2 });
      const left = view.shape();
      if (document.activeElement instanceof HTMLInputElement) view.leave();
      expect(view.onUpdate, id).not.toHaveBeenCalled();
      expect(view.shape(), id).toEqual(left);
      act(() => root!.unmount());
      host!.remove();
    }
  });

  it("the text of a compartment's label stays with it when typing goes on after another one is chosen", () => {
    const view = panel(bin({ gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back", text: "M3" }, { column: 1, row: 0, side: "back", text: "M4" }] }));
    const text = () => host!.querySelector<HTMLInputElement>(".text-property input")!;
    act(() => text().focus());
    view.choose("Column", "1");
    expect(text().value).toBe("M4");
    act(() => text().focus());
    view.change({ gridfinityCompartmentsX: 1 });
    expect(text().value).toBe("M3");
  });
});
