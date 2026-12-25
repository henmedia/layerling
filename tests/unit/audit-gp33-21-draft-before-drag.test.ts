// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { RangeProperty } from "@/components/workplane/ShapeInspector";
import { applyOnPressOutside, releaseControlForView } from "@/lib/blurActiveTextField";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/*
 * A number typed in the properties and not confirmed, then a handle dragged: the field kept the keyboard and its draft,
 * and the drag began at the old size (gp33-05, seen on the way). An untouched field kept its old number just the same.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => { while (cleanups.length) cleanups.pop()!(); });

/** The editor in small: the width as state, a field that takes its draft over on blur, the view that keeps it in a ref. */
function Editor({ started }: { started: (width: number) => void }) {
  const [width, setWidth] = useState(20);
  const [draft, setDraft] = useState<string | null>(null);
  const [viewDraft, setViewDraft] = useState("");
  return createElement("div", null,
    createElement("input", {
      className: "field",
      value: draft ?? String(width),
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => setDraft(event.target.value),
      onBlur: () => { if (draft !== null) { setWidth(Number(draft)); setDraft(null); } },
    }),
    createElement(View, { width, started, viewDraft, setViewDraft }));
}

function View({ width, started, viewDraft, setViewDraft }: { width: number; started: (width: number) => void; viewDraft: string; setViewDraft: (text: string) => void }) {
  const widthRef = useRef(width);
  useEffect(() => { widthRef.current = width; }, [width]);
  return createElement("div", { className: "plane", onPointerDownCapture: (event: React.PointerEvent) => void releaseControlForView(event.currentTarget, event.target) },
    // As beginTransform: it reads the shapes from a ref, prevents the press and keeps it to itself.
    createElement("button", { onPointerDown: (event: React.PointerEvent) => { event.preventDefault(); event.stopPropagation(); started(widthRef.current); } }, "handle"),
    createElement("input", { className: "in-view", value: viewDraft, onChange: (event: React.ChangeEvent<HTMLInputElement>) => setViewDraft(event.target.value) }));
}

function mount() {
  const starts: number[] = [];
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(createElement(Editor, { started: (width: number) => starts.push(width) })));
  cleanups.push(() => { act(() => root.unmount()); host.remove(); });
  return { host, starts, handle: host.querySelector("button")! };
}

function type(input: HTMLInputElement, text: string) {
  act(() => {
    input.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const press = (element: Element) => act(() => void element.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true })));

describe("A handle dragged after a number was typed and not confirmed", () => {
  it("takes the number over first, starts from it and gives the keys back", () => {
    const { host, starts, handle } = mount();
    const field = host.querySelector<HTMLInputElement>(".field")!;
    type(field, "35");
    press(handle);
    expect(starts).toEqual([35]);
    expect(document.activeElement).not.toBe(field);
    expect(field.value).toBe("35");
  });

  it("changes nothing when nothing was typed", () => {
    const { host, starts, handle } = mount();
    act(() => host.querySelector<HTMLInputElement>(".field")!.focus());
    press(handle);
    expect(starts).toEqual([20]);
  });

  it("lets a number field of the properties go that was not touched, so it shows and steps from the size after the drag", () => {
    // The real field, as a click on a handle leaves it: focused, its number selected, nothing typed (cross-read of gp33-05, no. 5).
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    let value = 20;
    const changes: number[] = [];
    const draw = () => act(() => root.render(createElement("div", null,
      createElement(RangeProperty, { id: "width", label: "Width", value, min: 1, max: 200, step: 0.1, workspace: DEFAULT_WORKPLANE_WORKSPACE, onChange: (next: number) => { changes.push(next); value = next; } } as never),
      createElement("div", { className: "plane", onPointerDownCapture: (event: React.PointerEvent) => void releaseControlForView(event.currentTarget, event.target) }, createElement("button", { className: "handle" }, "handle")))));
    draw();
    cleanups.push(() => { act(() => root.unmount()); host.remove(); });
    const field = host.querySelector<HTMLInputElement>(".range-value-control input")!;
    act(() => field.focus());
    press(host.querySelector(".handle")!);
    expect(document.activeElement).not.toBe(field);
    expect(changes).toEqual([]);
    value = 45;
    draw();
    expect(Number(field.value)).toBe(45);
    // Focused again (the click on the handle does it), Up goes on from there.
    act(() => field.focus());
    act(() => void field.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true })));
    expect(changes.at(-1)).toBeGreaterThan(45);
    expect(changes.at(-1)).toBeLessThan(60);
  });

  it("takes over what was typed in a number field of the properties, once, before the handle reads the size", () => {
    // The real field with the editor's own way round: a change goes up, comes down as shapes and into the view's ref (gp33-54).
    const changes: number[] = [];
    const starts: number[] = [];
    function Body() {
      const [width, setWidth] = useState(20);
      const widthRef = useRef(width);
      useEffect(() => { widthRef.current = width; }, [width]);
      return createElement("div", null,
        createElement(RangeProperty, { id: "width", label: "Width", value: width, min: 1, max: 200, step: 0.1, workspace: DEFAULT_WORKPLANE_WORKSPACE, onChange: (next: number) => { changes.push(next); setWidth(next); } } as never),
        createElement("div", { className: "plane", onPointerDownCapture: (event: React.PointerEvent) => void releaseControlForView(event.currentTarget, event.target) },
          createElement("button", { className: "handle", onPointerDown: (event: React.PointerEvent) => { event.preventDefault(); event.stopPropagation(); starts.push(widthRef.current); } }, "handle")));
    }
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(createElement(Body)));
    cleanups.push(() => { act(() => root.unmount()); host.remove(); });
    const field = host.querySelector<HTMLInputElement>(".range-value-control input")!;
    type(field, "35");
    expect(changes).toEqual([]);
    press(host.querySelector(".handle")!);
    expect(changes).toEqual([35]);
    expect(starts).toEqual([35]);
    expect(document.activeElement).not.toBe(field);
  });

  it("is asked by the plane the handles stand in, before they hear of the press", () => {
    const source = readFileSync(resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const plane = source.indexOf('<div className="workplane-plane" onPointerDownCapture={(event) => { if (releaseControlForView(event.currentTarget, event.target)');
    expect(plane).toBeGreaterThan(-1);
    const handles = source.indexOf("<TransformOverlay", plane);
    expect(handles).toBeGreaterThan(plane);
    expect(source.slice(plane, handles)).not.toContain("</section>");
  });

  it("takes the keys back from a tick in the view, not when its label is pressed", () => {
    const plane = document.createElement("div");
    plane.innerHTML = '<label><input type="checkbox"><span>For the AI</span></label><button>handle</button>';
    document.body.appendChild(plane);
    cleanups.push(() => plane.remove());
    const tick = plane.querySelector("input")!;
    tick.focus();
    expect(releaseControlForView(plane, plane.querySelector("span"))).toBe(false);
    expect(document.activeElement).toBe(tick);
    expect(releaseControlForView(plane, plane.querySelector("button"))).toBe(true);
    expect(document.activeElement).not.toBe(tick);
  });

  it("takes over what was typed in the view itself, too, and leaves a note, the tape's lengths and the corner's pair to go on", () => {
    // The number a move leaves was dropped, and a note kept Delete after a handle was dragged (measured in Edge, round 2).
    const { host, handle } = mount();
    const inside = host.querySelector<HTMLInputElement>(".in-view")!;
    type(inside, "7");
    press(inside);
    expect(document.activeElement).toBe(inside);
    press(handle);
    expect(document.activeElement).not.toBe(inside);

    const plane = document.createElement("div");
    plane.innerHTML = '<div class="note-card"><textarea></textarea><label><input class="x"></label><span>hint</span></div><div class="tape-length-field"><input class="a"><label><span>dx</span><input class="b"></label><label><span class="dy">dy</span><input></label></div><input class="one" data-corner-input="true"><input class="two" data-corner-input="true"><button>handle</button>';
    document.body.appendChild(plane);
    cleanups.push(() => plane.remove());
    for (const [field, goesOn] of [["textarea", ".note-card span"], [".a", ".tape-length-field span"], [".a", ".b"], [".b", ".dy"], [".b", ".tape-length-field"], [".x", ".note-card span"], [".one", ".two"]]) {
      const input = plane.querySelector<HTMLElement>(field)!;
      input.focus();
      expect(releaseControlForView(plane, plane.querySelector(goesOn))).toBe(false);
      expect(document.activeElement).toBe(input);
      expect(releaseControlForView(plane, plane.querySelector("button"))).toBe(true);
      expect(document.activeElement).not.toBe(input);
    }
  });

  it("applies a number typed at a mark once, before the handle reads the size, however the press comes", () => {
    const applied: number[] = [];
    const starts: number[] = [];
    function Mark() {
      const [width, setWidth] = useState(20);
      const [edit, setEdit] = useState<string | null>("35");
      const widthRef = useRef(width);
      useEffect(() => { widthRef.current = width; }, [width]);
      const commit = () => { if (edit === null) return; applied.push(Number(edit)); setWidth(Number(edit)); setEdit(null); };
      useEffect(() => (edit === null ? undefined : applyOnPressOutside(".mark", commit)));
      return createElement("div", { className: "plane", onPointerDownCapture: (event: React.PointerEvent) => void releaseControlForView(event.currentTarget, event.target) },
        createElement("button", { onPointerDown: () => starts.push(widthRef.current) }, "handle"),
        edit === null ? null : createElement("input", { className: "mark", value: edit, autoFocus: true, onChange: (event: React.ChangeEvent<HTMLInputElement>) => setEdit(event.target.value), onBlur: commit }));
    }
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(createElement(Mark)));
    cleanups.push(() => { act(() => root.unmount()); host.remove(); });
    press(host.querySelector(".mark")!);
    expect(applied).toEqual([]);
    press(host.querySelector("button")!);
    expect(applied).toEqual([35]);
    expect(starts).toEqual([35]);
  });

  it("is how the view applies the size, the corner's pair and the angle", () => {
    const source = readFileSync(resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    for (const wired of ['applyOnPressOutside(".dimension-input", () => commitDimensionEdit())', 'applyOnPressOutside("[data-corner-input]", () => commitCornerEdit())', 'applyOnPressOutside(".rotation-edit, .rotation-tick-target", () => commitRotationEdit())']) expect(source).toContain(wired);
  });
});
