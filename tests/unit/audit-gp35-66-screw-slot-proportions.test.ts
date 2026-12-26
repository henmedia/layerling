// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector, type ShapeInspectorUpdateOptions } from "@/components/workplane/ShapeInspector";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { screwHoleSlotMeasures } from "@/lib/screwHoleGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

let root: Root | null = null;
let host: HTMLElement | null = null;
let latest: WorkplaneShape;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function makeHole(kind: "counterbore" | "countersink" | "doubleCountersink", overrides: Partial<WorkplaneShape> = {}) {
  const assetId = kind === "doubleCountersink" ? "countersink" : kind;
  const asset = toolbarShapeAssets.find((entry) => entry.id === assetId)!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: kind,
    kind,
    ...overrides,
  } as WorkplaneShape);
}

function open(start: WorkplaneShape, keepProportions: boolean) {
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
        setShape((now) => canonicalizeShape({ ...now, ...patchFromInspector(now, patch, options, keepProportions, null) } as WorkplaneShape)),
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
  expect(input, `missing field ${id}`).not.toBeNull();
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

describe("Audit gp35-66: slotted screw hole fields under Keep proportions", () => {
  it.each(["counterbore", "countersink", "doubleCountersink"] as const)(
    "%s: changing screwHoleSlotLength with Keep proportions on keeps screw head and length unchanged",
    (kind) => {
      // Zero-length slot turned on: typing slot length 5 must grow only the slot axis, not turn it round or rescale length.
      const zeroSlot = makeHole(kind, { screwHoleSlot: true, width: 6.4, depth: 6.4, height: 12 });
      open(zeroSlot, true);
      typeField("screwHoleSlotLength", "5");
      expect(shapeWidth(latest)).toBeCloseTo(11.4, 4);
      expect(shapeDepth(latest)).toBeCloseTo(6.4, 4);
      expect(latest.height).toBeCloseTo(12, 4);
      expect(screwHoleSlotMeasures(shapeWidth(latest), shapeDepth(latest))).toMatchObject({ head: 6.4, length: 5, alongX: true });

      // Existing slot along Z: changing slot length keeps head (width) and height unchanged.
      act(() => root?.unmount());
      host?.remove();
      const alongZ = makeHole(kind, { screwHoleSlot: true, width: 6.4, depth: 12.8, height: 12 });
      open(alongZ, true);
      typeField("screwHoleSlotLength", "10");
      expect(shapeWidth(latest)).toBeCloseTo(6.4, 4);
      expect(shapeDepth(latest)).toBeCloseTo(16.4, 4);
      expect(latest.height).toBeCloseTo(12, 4);
    },
  );

  it("scales slotted screw hole proportionally from its head axis (depth when slot runs along X, width when along Z)", () => {
    const alongX = makeHole("counterbore", { screwHoleSlot: true, width: 12.8, depth: 6.4, height: 12 });
    open(alongX, true);
    typeField("width", "12.8");
    // Head doubled 6.4 -> 12.8: width 12.8 -> 25.6, depth 6.4 -> 12.8, height 12 -> 24.
    expect(shapeWidth(latest)).toBeCloseTo(25.6, 4);
    expect(shapeDepth(latest)).toBeCloseTo(12.8, 4);
    expect(latest.height).toBeCloseTo(24, 4);

    act(() => root?.unmount());
    host?.remove();
    const alongZ = makeHole("counterbore", { screwHoleSlot: true, width: 6.4, depth: 12.8, height: 12 });
    open(alongZ, true);
    typeField("width", "12.8");
    expect(shapeWidth(latest)).toBeCloseTo(12.8, 4);
    expect(shapeDepth(latest)).toBeCloseTo(25.6, 4);
    expect(latest.height).toBeCloseTo(24, 4);
  });

  it("leaves slotted screw hole edits unchanged with Keep proportions off (control)", () => {
    const alongX = makeHole("counterbore", { screwHoleSlot: true, width: 12.8, depth: 6.4, height: 12 });
    open(alongX, false);
    typeField("width", "10");
    expect(shapeWidth(latest)).toBeCloseTo(16.4, 4);
    expect(shapeDepth(latest)).toBeCloseTo(10, 4);
    expect(latest.height).toBeCloseTo(12, 4);
  });
});
