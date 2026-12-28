// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as inspector from "@/components/workplane/ShapeInspector";
import type { ShapeInspectorUpdateOptions } from "@/components/workplane/ShapeInspector";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import * as catalog from "@/lib/shapeCatalog";
import { roundSideCount } from "@/lib/roundSideCount";
import { tubeProfileFootprint, tubeProfileInnerSize, tubeProfileSize, tubeProfilesOf } from "@/lib/tubeProfile";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/* An inner diameter wider than the tube, typed in its field, makes the tube grow (Discussion #3169). */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

let root: Root | null = null;
let host: HTMLElement | null = null;
let latest: WorkplaneShape;
let made = 0;

function close() {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
}
afterEach(close);

const asset = (id: string) => (Object.values(catalog) as unknown[]).flatMap((entry) => (Array.isArray(entry) ? entry : [entry])).find((entry) => (entry as { id?: string; kind?: string } | null)?.id === id && (entry as { kind?: string }).kind) as Parameters<typeof catalog.makeShapeFromAsset>[0];
// A new id each time: what was typed is remembered per shape.
const make = (id: string, patch: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...catalog.makeShapeFromAsset(asset(id)), id: `tube-${(made += 1)}`, width: 20, depth: 20, bevel: 4, ...patch } as WorkplaneShape);

function open(start: WorkplaneShape) {
  if (root) close();
  latest = start;
  function Panel() {
    const [shape, setShape] = useState(start);
    latest = shape;
    return createElement(inspector.ShapeInspector, {
      shape, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: (patch: Partial<WorkplaneShape>, options?: ShapeInspectorUpdateOptions) => setShape((now) => canonicalizeShape({ ...now, ...patchFromInspector(now, patch, options, false, null) } as WorkplaneShape)),
      onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
    });
  }
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(Panel)));
  for (const header of host.querySelectorAll<HTMLElement>('.property-card-header[aria-expanded="false"]')) act(() => header.click());
}

const row = (id: string) => host!.querySelector<HTMLElement>(`label.range-property[data-property="${id}"]`)!;
const shown = (id: string) => Number(row(id).querySelector<HTMLInputElement>('input[type="text"]')!.value);
function type(id: string, value: string) {
  const input = row(id).querySelector<HTMLInputElement>('input[type="text"]')!;
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

describe("a tube grows when a wider inner diameter is typed (Discussion #3169)", () => {
  it.each(["tube", "ring"])("%s, nothing typed before", (id) => {
    open(make("tube", { kind: id as WorkplaneShape["kind"] }));
    type("innerDiameter", "30");
    expect([latest.width, latest.depth, latest.bevel]).toEqual([38, 38, 4]);
    expect(shown("innerDiameter")).toBe(30);
  });

  it("also after the outer diameter was typed", () => {
    open(make("tube"));
    type("outerDiameter", "25");
    const wall = latest.bevel!;
    type("innerDiameter", "40");
    expect(latest.width).toBeCloseTo(40 + 2 * wall, 6);
    expect(latest.bevel).toBeCloseTo(wall, 6);
  });

  it("keeps the outer diameter for a bore that fits", () => {
    open(make("tube"));
    type("innerDiameter", "16");
    expect([latest.width, latest.bevel]).toEqual([20, 2]);
  });

  const profiles = [["square", "square"], ["hexagon", "hexagon"], ["octagon", "octagon"], ["square", "round"], ["hexagon", "round"]] as const;
  it.each(profiles)("a %s tube with a %s bore", (outer, inner) => {
    open(make("tube", { bentTubeProfile: outer, bentTubeInnerProfile: inner, ...tubeProfileFootprint(outer, 20) }));
    const height = latest.height;
    type("innerDiameter", "30");
    const { profile, innerProfile } = tubeProfilesOf(latest);
    const size = tubeProfileSize(profile, latest.width, latest.depth);
    expect(size).toBeGreaterThan(30);
    expect(latest.bevel).toBe(4);
    expect(latest.height).toBe(height);
    expect(tubeProfileInnerSize(profile, innerProfile, size, latest.bevel!, roundSideCount(latest.sides, latest.width, latest.depth))).toBeCloseTo(30, 3);
    expect(shown("innerDiameter")).toBeCloseTo(30, 2);
    // One that fits again only changes the wall.
    const width = latest.width;
    type("innerDiameter", "20");
    expect(latest.width).toBe(width);
  });

  it("the reset arrow stays within the tube and does not make it grow", () => {
    for (const fields of [{}, { bentTubeProfile: "square", bentTubeInnerProfile: "square" }] as Partial<WorkplaneShape>[]) {
      open(make("tube", { width: 6, depth: 6, bevel: 2, ...fields }));
      const width = latest.width;
      const arrow = row("innerDiameter").querySelector<HTMLElement>(".property-reset");
      if (arrow) act(() => arrow.click());
      expect(latest.width).toBe(width);
      expect(row("innerDiameter").querySelector(".property-reset")).toBeNull();
    }
  });
});
