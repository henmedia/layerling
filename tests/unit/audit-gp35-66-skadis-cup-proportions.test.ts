// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector, type ShapeInspectorUpdateOptions } from "@/components/workplane/ShapeInspector";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { skadisDepthForHolder, skadisHolderDepth, skadisHookDepth } from "@/lib/skadisGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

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

function make(id: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.id === id)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "part", ...patch } as WorkplaneShape);
}

function open(start: WorkplaneShape, lock: boolean) {
  if (root) close();
  latest = start;
  function Panel() {
    const [shape, setShape] = useState(start);
    latest = shape;
    return createElement(ShapeInspector, {
      shape,
      snap: 1,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: (patch: Partial<WorkplaneShape>, options?: ShapeInspectorUpdateOptions) =>
        setShape((now) => canonicalizeShape({ ...now, ...patchFromInspector(now, patch, options, lock, null) } as WorkplaneShape)),
      onSnapChange: vi.fn(),
      onSnapOpenChange: vi.fn(),
    });
  }
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(Panel)));
}

function typeField(id: string, value: string) {
  const input = host!.querySelector<HTMLInputElement>(`label.range-property[data-property="${id}"] input[type="text"]`)!;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => input.focus());
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

describe("Audit gp35-66 (1): SKADIS cup keeps roundness and fixed hook depth under Keep proportions", () => {
  it("keeps the cup round and hooks at 8.4 mm when growing or shrinking diameter with Keep proportions on", () => {
    const hooks = skadisHookDepth(0.2);
    expect(hooks).toBeCloseTo(8.4, 6);

    open(make("skadisCup"), true);
    typeField("skadisDiameter", "139");
    expect(shapeWidth(latest)).toBeCloseTo(139, 5);
    expect(skadisHolderDepth(shapeDepth(latest), latest.skadisClearance)).toBeCloseTo(139, 5);
    expect(shapeDepth(latest)).toBeCloseTo(139 + hooks, 5);
    expect(latest.height).toBeCloseTo(90 * (139 / 60), 5);

    open(make("skadisCup"), true);
    typeField("skadisDiameter", "30");
    expect(shapeWidth(latest)).toBeCloseTo(30, 5);
    expect(skadisHolderDepth(shapeDepth(latest), latest.skadisClearance)).toBeCloseTo(30, 5);
    expect(shapeDepth(latest)).toBeCloseTo(30 + hooks, 5);
    expect(latest.height).toBeCloseTo(45, 5);
  });

  it("keeps a round cup round and hooks fixed when height or cup depth changes with Keep proportions on", () => {
    const hooks = skadisHookDepth(0.2);

    open(make("skadisCup"), true);
    typeField("height", "180");
    expect(shapeWidth(latest)).toBeCloseTo(120, 5);
    expect(skadisHolderDepth(shapeDepth(latest), latest.skadisClearance)).toBeCloseTo(120, 5);
    expect(shapeDepth(latest)).toBeCloseTo(120 + hooks, 5);
    expect(latest.height).toBeCloseTo(180, 5);

    open(make("skadisCup"), true);
    typeField("skadisHolder", "120");
    expect(shapeWidth(latest)).toBeCloseTo(120, 5);
    expect(skadisHolderDepth(shapeDepth(latest), latest.skadisClearance)).toBeCloseTo(120, 5);
    expect(shapeDepth(latest)).toBeCloseTo(120 + hooks, 5);
    expect(latest.height).toBeCloseTo(180, 5);
  });

  it("respects custom hook clearance and oval cup ratio without stretching hooks", () => {
    const clearance = 0.5;
    const hooks = skadisHookDepth(clearance);
    expect(hooks).toBeCloseTo(9.0, 6);

    open(make("skadisCup", { skadisClearance: clearance, depth: skadisDepthForHolder(60, clearance) }), true);
    typeField("skadisDiameter", "120");
    expect(shapeWidth(latest)).toBeCloseTo(120, 5);
    expect(shapeDepth(latest)).toBeCloseTo(120 + hooks, 5);
    expect(latest.height).toBeCloseTo(180, 5);

    open(make("skadisCup", { width: 60, depth: skadisDepthForHolder(40, 0.2), height: 90 }), true);
    typeField("height", "180");
    expect(shapeWidth(latest)).toBeCloseTo(120, 5);
    expect(skadisHolderDepth(shapeDepth(latest), latest.skadisClearance)).toBeCloseTo(80, 5);
    expect(shapeDepth(latest)).toBeCloseTo(80 + skadisHookDepth(0.2), 5);
  });

  it("leaves Keep proportions off and plain boxes unchanged", () => {
    open(make("skadisCup"), false);
    typeField("skadisDiameter", "139");
    expect(shapeWidth(latest)).toBeCloseTo(139, 5);
    expect(shapeDepth(latest)).toBeCloseTo(139 + skadisHookDepth(0.2), 5);
    expect(latest.height).toBeCloseTo(90, 5);

    open(make("box"), true);
    typeField("width", "40");
    expect(shapeWidth(latest)).toBeCloseTo(40, 5);
    expect(shapeDepth(latest)).toBeCloseTo(40, 5);
    expect(latest.height).toBeCloseTo(40, 5);
  });
});
