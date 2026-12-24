// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SelectionInspector, ShapeInspector } from "@/components/workplane/ShapeInspector";
import { setLanguage } from "@/lib/i18n";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

Element.prototype.scrollTo ??= (() => {}) as never;

let root: Root | null = null;
let host: HTMLElement;
beforeEach(() => {
  setLanguage("en");
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host.remove();
});

const cylinder = (id: string) => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "cylinder")!, { x: 0, z: 0 }), id }) as WorkplaneShape;
const slider = (name: string) => [...host.querySelectorAll<HTMLInputElement>('input[type="range"]')].find((input) => input.getAttribute("aria-label") === name)!;
const field = (name: string) => slider(name).closest(".range-property")!.querySelector<HTMLInputElement>('input[type="text"]')!;
const set = (input: HTMLInputElement, value: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});
const press = (input: HTMLInputElement) => act(() => { input.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true })); });
const letGo = () => act(() => { window.dispatchEvent(new MouseEvent("pointerup")); });

/** What the editor hears: "hold", "over" and the measures changed in between. */
function open(count: number) {
  const heard: string[] = [];
  const hold = (active: boolean) => { heard.push(active ? "hold" : "over"); };
  const change = (patch: Partial<WorkplaneShape>) => { heard.push(Object.keys(patch).filter((key) => ["width", "height"].includes(key)).join("+")); };
  function Panel() {
    const [shapes, setShapes] = useState(() => Array.from({ length: count }, (_, index) => cylinder(`c${index}`)));
    const common = { snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onSnapChange: () => {}, onSnapOpenChange: () => {}, onInteractionActiveChange: hold };
    if (count === 1) return createElement(ShapeInspector, { ...common, shape: shapes[0], onUpdate: (patch: Partial<WorkplaneShape>) => { change(patch); setShapes([{ ...shapes[0], ...patch } as WorkplaneShape]); } } as never);
    return createElement(SelectionInspector, {
      ...common, shapes,
      onResizeParts: (changes: { id: string; patch: Partial<WorkplaneShape> }[]) => {
        change(changes[0].patch);
        setShapes(shapes.map((shape) => ({ ...shape, ...changes.find((entry) => entry.id === shape.id)?.patch }) as WorkplaneShape));
      },
      onHoleChange: () => {}, onColorChange: () => {}, onLockedChange: () => {},
    } as never);
  }
  act(() => root!.render(createElement(Panel)));
  heard.length = 0;
  return heard;
}

/** The editor writes a step to undo at every "over" that something changed before. */
describe("Audit gp33-12: a slider pressed while a number is still being typed in another row", () => {
  it.each([["one body", 1], ["several bodies", 2]])("keeps its drag one change, with the typed number a change before it: %s", (_what, count) => {
    const heard = open(count);
    act(() => field("Height").focus());
    set(field("Height"), "45");
    press(slider("Diameter"));
    act(() => field("Height").blur());
    set(slider("Diameter"), "30");
    set(slider("Diameter"), "32");
    letGo();
    const typed = heard.findIndex((entry) => entry.includes("height"));
    const drag = heard.slice(typed + 1);
    expect(heard.slice(0, typed)).toEqual(["hold", "hold"]);
    expect(drag[0]).toBe("over");
    expect(drag[1]).toBe("hold");
    expect(drag.slice(2, -1).every((entry) => entry.includes("width"))).toBe(true);
    expect(drag.slice(2, -1).length).toBe(2);
    expect(drag.at(-1)).toBe("over");
  });
  it("sets the number still typed in the slider's own row, and lets go with the slider", () => {
    const heard = open(1);
    act(() => field("Diameter").focus());
    set(field("Diameter"), "45");
    press(slider("Diameter"));
    expect(document.activeElement).not.toBe(field("Diameter"));
    set(slider("Diameter"), "30");
    letGo();
    expect(heard).toEqual(["hold", "width", "width", "over"]);
  });
});
