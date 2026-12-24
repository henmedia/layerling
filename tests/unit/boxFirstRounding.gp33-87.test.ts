// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SelectionInspector, ShapeInspector } from "@/components/workplane/ShapeInspector";
import { cornerRadiusDragPatch, endRadiusDragPatch } from "@/lib/roundedBoxGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// A Box has the corner dot and the edge dot in the view, and had no number for either in the panel (gp33-87).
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

const box = (patch: Partial<WorkplaneShape> = {}) => ({
  id: "box", kind: "box", name: "Box", color: "#d41721", x: 0, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 30, height: 12, ...patch,
}) as WorkplaneShape;

function panel(start: WorkplaneShape) {
  let shape = start;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const holds: boolean[] = [];
  const onUpdate = vi.fn((patch: Partial<WorkplaneShape>) => { shape = { ...shape, ...patch }; });
  // One function for every drawing, as the editor's: the panel lets go of the editor when it gets another.
  const onInteractionActiveChange = (active: boolean) => { holds.push(active); };
  const draw = () => act(() => root!.render(createElement(ShapeInspector, {
    shape, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: onUpdate as never, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
    onInteractionActiveChange,
  })));
  draw();
  const row = (id: string) => host!.querySelector<HTMLElement>(`[data-property="${id}"]`);
  const set = (field: HTMLInputElement, value: string) => act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return {
    onUpdate, row, draw, set, holds,
    shape: () => shape,
    slider: (id: string) => row(id)!.querySelector<HTMLInputElement>('input[type="range"]')!,
    type(id: string, text: string) {
      const field = row(id)!.querySelector<HTMLInputElement>(".range-value-control input")!;
      act(() => field.focus());
      set(field, text);
      act(() => field.blur());
      draw();
    },
  };
}

describe("a Box has its corner and its edge rounding as numbers", () => {
  it("typed, they do what the dots do", () => {
    const corners = panel(box());
    corners.type("cornerFillet", "3");
    expect(corners.onUpdate.mock.calls.map(([patch]) => patch)).toEqual([cornerRadiusDragPatch(box() as never, -3)]);
    act(() => root!.unmount());
    host!.remove();
    const edges = panel(box());
    edges.type("topBottomFillet", "2");
    expect(edges.onUpdate.mock.calls.map(([patch]) => patch)).toEqual([endRadiusDragPatch(box() as never, -2)]);
  });

  it("go no further than half the shorter side and half the height", () => {
    const view = panel(box());
    view.type("cornerFillet", "500");
    expect(view.shape()).toMatchObject({ kind: "roundedBox", cornerFillet: 10, topBottomFillet: 0 });
    act(() => root!.unmount());
    host!.remove();
    const edges = panel(box());
    edges.type("topBottomFillet", "500");
    expect(edges.shape()).toMatchObject({ kind: "roundedBox", cornerFillet: 0, topBottomFillet: 6 });
  });

  it("0 leaves the Box a Box", () => {
    const view = panel(box());
    view.type("cornerFillet", "0");
    view.type("topBottomFillet", "0");
    expect(view.onUpdate).not.toHaveBeenCalled();
    expect(view.shape().kind).toBe("box");
  });

  for (const id of ["cornerFillet", "topBottomFillet"] as const) {
    it(`${id}: the slider under the pointer is the same one before and after the body became a Rounded box`, () => {
      const view = panel(box());
      const slider = view.slider(id);
      // Taken out of the page and put back, the browser would let go of it.
      let moved = 0;
      const observer = new MutationObserver((entries) => entries.forEach((entry) => {
        if ([...entry.addedNodes, ...entry.removedNodes].some((node) => node.contains(slider))) moved += 1;
      }));
      observer.observe(host!, { childList: true, subtree: true });
      view.holds.length = 0;
      act(() => { slider.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 0 })); });
      view.set(slider, "1");
      view.draw();
      expect(view.shape()).toMatchObject({ kind: "roundedBox", [id]: 1 });
      view.set(slider, "2");
      view.draw();
      // Held from the press to the release, the body's change of kind within it: the editor makes one step to undo of it.
      expect(view.holds).toEqual([true]);
      act(() => { slider.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, button: 0 })); });
      expect(view.holds).toEqual([true, false]);
      observer.takeRecords().forEach((entry) => {
        if ([...entry.addedNodes, ...entry.removedNodes].some((node) => node.contains(slider))) moved += 1;
      });
      observer.disconnect();
      expect(moved).toBe(0);
      expect(view.slider(id)).toBe(slider);
      expect(view.shape()).toMatchObject({ [id]: 2 });
    });
  }

  /** A double click on the slider as the browser sends it: the first press moves the value, the second one nothing. */
  function doubleClick(view: ReturnType<typeof panel>, id: string, value: string) {
    view.holds.length = 0;
    view.onUpdate.mockClear();
    const send = (type: string, detail = 0) => act(() => { view.slider(id).dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, detail })); });
    for (const press of [1, 2]) {
      send("pointerdown");
      send("mousedown", press);
      if (press === 1) view.set(view.slider(id), value);
      view.draw();
      send("pointerup");
      send("mouseup", press);
      send("click", press);
    }
    send("dblclick", 2);
    view.draw();
    return { holds: [...view.holds], changes: view.onUpdate.mock.calls.length };
  }

  for (const id of ["cornerFillet", "topBottomFillet"] as const) {
    it(`${id}: a double click on the slider ends as the Box it was, in as many steps as on another slider`, () => {
      const view = panel(box());
      const other = doubleClick(view, "height", "15");
      const start = view.shape();
      expect(doubleClick(view, id, "4")).toEqual(other);
      expect(view.onUpdate.mock.calls[0][0]).toMatchObject({ kind: "roundedBox", [id]: 4 });
      expect(canonicalizeShape(view.shape())).toEqual(canonicalizeShape(start));
      expect(Number(view.slider(id).value)).toBe(0);
      // A Rounded box that was one before the double click goes to its own default, as ever.
      view.type(id, "3");
      doubleClick(view, id, "4");
      expect(view.shape().kind).toBe("roundedBox");
    });
  }

  it("a double tap beside the knob, which sends no press here, does not go by an older press", () => {
    const now = vi.spyOn(Date, "now");
    try {
      const view = panel(box());
      const press = () => {
        act(() => { view.slider("cornerFillet").dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 0 })); });
        act(() => { view.slider("cornerFillet").dispatchEvent(new MouseEvent("pointerup", { bubbles: true, button: 0 })); });
      };
      now.mockReturnValue(100_000);
      press();
      view.set(view.slider("cornerFillet"), "4");
      view.draw();
      press();
      // Soon after the presses as well as long after them: the taps count no clicks.
      for (const later of [101_400, 160_000]) {
        now.mockReturnValue(later);
        act(() => { view.slider("cornerFillet").dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); });
        view.draw();
        expect(view.shape().kind).toBe("roundedBox");
      }
    } finally {
      now.mockRestore();
    }
  });

  it("back from the first rounding nothing of the Box is lost, held to the editor's form at each step", () => {
    const variants: Array<Partial<WorkplaneShape>> = [{}, { hole: true }, { rotation: 30, rotationX: 20 }, { cornerFillet: 2, topBottomFillet: 1 }, { height: 0.5 }, { boxFrame: true, boxFrameX: 5 }, { flareBottom: 2 }];
    for (const variant of variants) {
      const start = canonicalizeShape(box(variant));
      const rounded = canonicalizeShape({ ...start, kind: "roundedBox", cornerFillet: 4, topBottomFillet: 0 });
      expect(canonicalizeShape({ ...rounded, kind: "box", cornerFillet: start.cornerFillet, topBottomFillet: start.topBottomFillet }), JSON.stringify(variant)).toEqual(start);
    }
  });

  it("only where the dots are: not on an image plate, a hole with corner relief or a box rounded the old way", () => {
    for (const patch of [{ hole: true, cornerRelief: 3 }, { imagePlate: {} }, { radius: 2 }] as unknown as Partial<WorkplaneShape>[]) {
      const view = panel(box(patch));
      expect(view.row("height"), JSON.stringify(patch)).not.toBeNull();
      expect(view.row("cornerFillet"), JSON.stringify(patch)).toBeNull();
      expect(view.row("topBottomFillet"), JSON.stringify(patch)).toBeNull();
      act(() => root!.unmount());
      host!.remove();
    }
  });

  it("several boxes selected are offered their sizes and nothing that would change their kind", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => root!.render(createElement(SelectionInspector, {
      shapes: [box(), box({ id: "b" })], workspace: DEFAULT_WORKPLANE_WORKSPACE, snap: 1, snapOpen: false,
      onSetHole: vi.fn(), onSetColor: vi.fn(), onToggleLocked: vi.fn(), onResizeParts: vi.fn(), onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
    } as never)));
    const ids = [...host.querySelectorAll<HTMLElement>("[data-property]")].map((entry) => entry.dataset.property);
    expect(ids).toContain("height");
    expect(ids).not.toContain("cornerFillet");
  });
});
