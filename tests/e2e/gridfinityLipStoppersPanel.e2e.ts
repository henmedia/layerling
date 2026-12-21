// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * A Gridfinity bin's lip stoppers in its settings (Discussion #2724): a switch under the lip's chamfer on a bin with
 * the lip, off to begin with, none without the lip, filled to its top, on a bin of one cell, or on a tray or baseplate;
 * a click is one change.
 */
beforeAll(() => {
  // jsdom lays nothing out; the panel only scrolls itself back to the top.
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

/** The settings panel for a Gridfinity part with these fields. */
function mount(fields: Partial<WorkplaneShape>, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return container;
}

const rowNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")].find((row) => row.querySelector(".range-property-name")?.textContent === name);
const toggleNamed = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLLabelElement>("label.check-property")].find((row) => row.textContent === name);
const box = (panel: HTMLElement) => toggleNamed(panel, "Lip stoppers")?.querySelector("input");

const bin = { width: 83.5, depth: 41.5, height: 25.4, gridfinityType: "bin" as const, gridfinityLip: true };

describe("a Gridfinity bin's lip stoppers in its settings", () => {
  it("has a switch right under the lip's chamfer, in the lip's group, off to begin with", () => {
    const panel = mount(bin);
    const toggle = toggleNamed(panel, "Lip stoppers")!;
    expect(toggle.querySelector("input")!.checked).toBe(false);
    expect(rowNamed(panel, "Lip chamfer")!.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(toggle.compareDocumentPosition(toggleNamed(panel, "Magnet holes")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const text = panel.textContent ?? "";
    const section = text.indexOf("Lip, magnets and corners");
    expect(section).toBeGreaterThan(-1);
    expect(text.indexOf("Lip stoppers")).toBeGreaterThan(section);
  });

  it("shows the switch a bin has on", () => {
    expect(box(mount({ ...bin, gridfinityLipStoppers: true }))!.checked).toBe(true);
  });

  it("has no switch without the lip, filled to the lip's top, or on a tray or a baseplate", () => {
    expect(box(mount({ ...bin, height: 21, gridfinityLip: false, gridfinityLipStoppers: true }))).toBeUndefined();
    expect(box(mount({ ...bin, gridfinityFloorHeight: 25.4, gridfinityLipStoppers: true }))).toBeUndefined();
    expect(box(mount({ gridfinityType: "tray", width: 80, depth: 40, height: 20, gridfinityTrayRim: true, gridfinityLipStoppers: true }))).toBeUndefined();
    expect(box(mount({ gridfinityType: "baseplate", width: 84, depth: 42, height: 5, gridfinityLipStoppers: true }))).toBeUndefined();
  });

  it("has no switch on a bin of one cell, which has no unit line to put a stop at, and keeps the setting", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const panel = mount({ ...bin, width: 41.5, gridfinityLipStoppers: true }, (patch) => updates.push(patch));
    expect(box(panel)).toBeUndefined();
    expect(rowNamed(panel, "Lip chamfer")).toBeDefined();
    expect(updates).toEqual([]);
    expect(box(mount({ ...bin, width: 20.5, depth: 20.5, gridfinityHalfGrid: true }))).toBeUndefined();
    expect(box(mount({ ...bin, width: 41.5, gridfinityHalfGrid: true }))).toBeDefined();
  });

  it("says so under the switch when every unit line is left out, and not otherwise", () => {
    const note = "No stops on this bin: every unit line is left out.";
    const hint = (fields: Partial<WorkplaneShape>) => toggleNamed(mount({ ...bin, gridfinityLipStoppers: true, ...fields }), "Lip stoppers")!.nextElementSibling as HTMLElement;
    // A bin of 2 x 1 units has its only lines on the back and the front: both open, it builds no stop.
    const none = hint({ gridfinityOpenBack: true, gridfinityOpenFront: true });
    expect(none.textContent).toBe(note);
    expect(none.hidden).toBe(false);
    act(() => root?.unmount());
    const some = hint({ depth: 83.5 });
    expect(some.textContent).not.toContain(note);
    expect(some.hidden).toBe(true);
    act(() => root?.unmount());
    // Switched off, the same bin says nothing.
    const off = hint({ gridfinityLipStoppers: false, gridfinityOpenBack: true, gridfinityOpenFront: true });
    expect(off.textContent).not.toContain(note);
    expect(off.hidden).toBe(true);
  });

  it("switches the stoppers on in one change", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const input = box(mount(bin, (patch) => updates.push(patch)))!;
    act(() => input.click());
    expect(updates).toEqual([{ gridfinityLipStoppers: true }]);
  });

  it("switches them off in one change", () => {
    const updates: Partial<WorkplaneShape>[] = [];
    const input = box(mount({ ...bin, gridfinityLipStoppers: true }, (patch) => updates.push(patch)))!;
    act(() => input.click());
    expect(updates).toEqual([{ gridfinityLipStoppers: false }]);
  });
});
