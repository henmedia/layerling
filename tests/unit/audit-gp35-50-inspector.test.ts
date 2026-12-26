// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as inspector from "@/components/workplane/ShapeInspector";
import type { ShapeInspectorUpdateOptions } from "@/components/workplane/ShapeInspector";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { loftMiddleRange } from "@/lib/loftGeometry";
import * as catalog from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { ShapeCustomization, WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

let root: Root | null = null;
let host: HTMLElement | null = null;
let latest: WorkplaneShape;

function close() {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
}
afterEach(close);

const asset = (id: string) => (Object.values(catalog) as unknown[]).flatMap((entry) => (Array.isArray(entry) ? entry : [entry])).find((entry) => (entry as { id?: string; kind?: string } | null)?.id === id && (entry as { kind?: string }).kind) as Parameters<typeof catalog.makeShapeFromAsset>[0];
const make = (id: string, fields: ShapeCustomization = {}, patch: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...catalog.makeShapeFromAsset(asset(id), undefined, fields), id: "part", ...patch } as WorkplaneShape);

function open(start: WorkplaneShape, lock = false, saved: typeof DEFAULT_WORKPLANE_WORKSPACE.shapeCustomizations = {}) {
  if (root) close();
  latest = start;
  function Panel() {
    const [shape, setShape] = useState(start);
    latest = shape;
    return createElement(inspector.ShapeInspector, {
      shape, snap: 1, snapOpen: false, workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, shapeCustomizations: saved },
      onUpdate: (patch: Partial<WorkplaneShape>, options?: ShapeInspectorUpdateOptions) => setShape((now) => canonicalizeShape({ ...now, ...patchFromInspector(now, patch, options, lock, null) } as WorkplaneShape)),
      onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
    });
  }
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(Panel)));
  for (const header of host.querySelectorAll<HTMLElement>('.property-card-header[aria-expanded="false"]')) act(() => header.click());
}

const setValue = (input: HTMLInputElement | HTMLSelectElement, value: string) => {
  const proto = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(input, value);
};
const field = (id: string) => host!.querySelector<HTMLInputElement>(`label.range-property[data-property="${id}"] input[type="text"]`)!;
const slider = (id: string) => host!.querySelector<HTMLInputElement>(`label.range-property[data-property="${id}"] input[type="range"]`)!;
function write(id: string, value: string) {
  const input = field(id);
  act(() => input.focus());
  act(() => {
    setValue(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return input;
}
function type(id: string, value: string) {
  const input = write(id, value);
  act(() => input.blur());
}
function choose(value: string, label?: string) {
  const select = [...host!.querySelectorAll<HTMLSelectElement>("label.select-property select")].find((entry) => [...entry.options].some((option) => option.value === value) && (!label || entry.closest("label")!.textContent!.startsWith(label)))!;
  act(() => {
    setValue(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

describe("audit gp35-50 (1): loftMiddleRange keeps close neighbours and low bodies keep a valid height range", () => {
  const section = (at: number, width: number) => ({ at, outline: "round" as const, width, depth: width, corner: 0, sides: 6, offsetX: 0, offsetZ: 0 });

  it("keeps all three sections when editing a section squeezed within normalizeLoftMiddles tolerance", () => {
    const middles = [section(0.5, 10), section(0.5099999992, 20), section(0.5199999984, 30)];
    expect(loftMiddleRange(middles, 1)).toEqual({ min: 0.5099999992, max: 0.5099999992 });
    open(make("loft", {}, { width: 40, depth: 40, height: 40, loftBottomLip: 0, loftTopLip: 0, loftSections: middles }));
    choose("1", "Section");
    type("loftSectionHeight", "25");
    expect(latest.loftSections!.map((entry) => entry.width)).toEqual([10, 20, 30]);
    expect(latest.loftSections![1].at).toBeCloseTo(0.5099999992, 9);
  });

  it("does not invert loftSectionHeight on a 1 mm tall loft and moves section 0 down when a lower value is typed", () => {
    open(make("loft", {}, { width: 40, depth: 40, height: 1, loftBottomLip: 0, loftTopLip: 0, loftSections: [section(0.05, 12), section(0.08, 24)] }));
    const rangeSlider = slider("loftSectionHeight");
    expect(Number(rangeSlider.min)).toBeLessThanOrEqual(Number(field("loftSectionHeight").value));
    expect(Number(field("loftSectionHeight").value)).toBeCloseTo(0.05, 2);
    expect(Number(rangeSlider.min)).toBeLessThanOrEqual(Number(rangeSlider.max));
    type("loftSectionHeight", "0.02");
    expect(latest.loftSections![0].at).toBeCloseTo(0.02, 6);
    expect(latest.loftSections!.map((entry) => entry.width)).toEqual([12, 24]);
  });

  it("shows section 0's true height when 12 sections share a 1 mm tall loft", () => {
    const twelve = Array.from({ length: 12 }, (_, k) => section((k + 1) / 16, 10 + k));
    open(make("loft", {}, { width: 40, depth: 40, height: 1, loftBottomLip: 0, loftTopLip: 0, loftSections: twelve }));
    expect(Number(field("loftSectionHeight").value)).toBeCloseTo(0.06, 2);
    expect(Number(slider("loftSectionHeight").min)).toBeLessThanOrEqual(Number(field("loftSectionHeight").value));
  });
});
