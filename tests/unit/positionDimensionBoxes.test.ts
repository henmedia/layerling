import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MoveDimensionOverlay } from "@/components/workplane/MoveDimensionOverlay";
import { OriginDimensionOverlay } from "@/components/workplane/OriginDimensionOverlay";
import { PinnedSizeOverlay } from "@/components/workplane/PinnedSizeOverlay";
import { TransformOverlay } from "@/components/workplane/TransformOverlay";

const noop = () => {};
const at = { x1: 0, y1: 0, x2: 0, y2: 0, e1x1: 0, e1y1: 0, e1x2: 0, e1y2: 0, e2x1: 0, e2y1: 0, e2x2: 0, e2y2: 0, labelX: 300, labelY: 300 };
const mark = (axis: string, handleKey = axis) => ({ ...at, key: handleKey, handleKey, axis, label: "3.25" });
const lines = ["x", "z", "lift"].map((axis) => ({ ...at, axis, value: 3.25, label: "3.25" }));

/** Every value box as [is a position, what it reads]. */
const boxes = (component: unknown, props: object) =>
  [...renderToStaticMarkup(createElement(component as never, props as never)).matchAll(/<(button|span)[^>]*class="(dimension-label[^"]*)"[^>]*>(.*?)<\/\1>(?!\d)/g)]
    .map((match) => [match[2].split(" ").includes("position-dimension"), match[3].replace(/<[^>]*>/g, "")]);

describe("position boxes differ from size boxes (Discussion #3042)", () => {
  const positions = [[true, "X3.25"], [true, "Y3.25"], [true, "Z3.25"]];

  it("names the axis on the origin distances and on the way moved", () => {
    const origin = renderToStaticMarkup(createElement(OriginDimensionOverlay, { overlay: { width: 1, height: 1, lines } as never }));
    expect(origin.match(/position-dimension-axis" aria-hidden="true">[XYZ]</g)).toHaveLength(3);
    for (const axis of ["X", "Y", "Z"]) expect(origin).toContain(`>${axis}</span>3.25</span>`);
    expect(origin.match(/dimension-label position-dimension /g)).toHaveLength(3);
    // Settled, the way moved is a button one clicks to type.
    expect(boxes(MoveDimensionOverlay, { overlay: { width: 1, height: 1, lines, guides: [] }, active: false, onCommit: noop })).toEqual(positions);
    const moving = renderToStaticMarkup(createElement(MoveDimensionOverlay, { overlay: { width: 1, height: 1, lines, guides: [] } as never, active: true, onCommit: noop }));
    expect(moving.match(/dimension-label position-dimension /g)).toHaveLength(3);
  });

  it("marks the height above the plate, not the sizes, the bore or a pinned size", () => {
    const keys = ["width", "depth", "height", "elevation"];
    const box = {
      id: "a", width: 1600, height: 900, guides: [], rotateHandles: [], slideHandles: [], handles: [],
      dimensions: Object.fromEntries(keys.map((key) => [key, [mark(key)]])), alwaysVisibleDimensionKeys: keys, pinnedDimensionKeys: [], boreMark: mark("width", "inner-bore"),
      rotationWheel: null, rotationWheels: {}, rotationPlaneCenters: {}, rotationPlanes: {}, pivotMarker: null,
    };
    expect(boxes(TransformOverlay, { box, measureKey: null, editingDimension: null, editingCorner: null, editingRotation: null, rotationReadout: null }))
      .toEqual([[false, "3.25"], [false, "3.25"], [false, "3.25"], [true, "Z3.25"], [false, "3.25"]]);
    expect(boxes(PinnedSizeOverlay, { overlay: { width: 1, height: 1, marks: [{ ...mark("height"), shapeId: "a", pinAxis: "height" }] }, onSelect: noop, onUnpin: noop })).toEqual([[false, "3.25"]]);
  });

  it("keeps the dashed edge with the axis colours on: its rule stands after theirs", () => {
    const css = readFileSync(resolve("apps/web/src/app/globals.css"), "utf8");
    const dashed = css.indexOf(".workplane-wrap .dimension-label.dimension-label.position-dimension {");
    expect(dashed).toBeGreaterThan(css.indexOf(".workplane-wrap.dimension-axis-colors .dimension-label[data-axis],"));
    expect(css.slice(dashed, css.indexOf("}", dashed))).toContain("border-style: dashed");
  });
});
