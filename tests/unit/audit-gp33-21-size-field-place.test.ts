import { createElement } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TransformOverlay } from "@/components/workplane/TransformOverlay";
import type { EditingCorner, EditingDimension, TransformOverlayState } from "@/components/workplane/transformOverlayTypes";

/* A size number that slid aside for an arrow opened its field at the place it had left, over the arrow (gp33-19, open). */

const noop = () => {};
const mark = { key: "width-front", handleKey: "front", axis: "width", label: "123.45", labelX: 1900, labelY: 500, x1: 0, y1: 0, x2: 0, y2: 0, e1x1: 0, e1y1: 0, e1x2: 0, e1y2: 0, e2x1: 0, e2y1: 0, e2x2: 0, e2y2: 0 };
const box = {
  id: "a", width: 1600, height: 900, guides: [], rotateHandles: [],
  handles: [{ key: "lift-shape", kind: "lift", x: 1550, y: 495 }], slideHandles: [],
  arrowPlace: { shift: { x: 5, y: 0, z: 0 } },
  dimensions: { front: [mark] }, alwaysVisibleDimensionKeys: ["front"], pinnedDimensionKeys: [], boreMark: null,
  rotationWheel: null, rotationWheels: {}, rotationPlaneCenters: {}, rotationPlanes: {}, pivotMarker: null,
} as unknown as TransformOverlayState;

function render(editingDimension: EditingDimension, editingCorner: EditingCorner = null, shown = box) {
  return renderToStaticMarkup(createElement(TransformOverlay, {
    box: shown, measureKey: null, editingDimension, editingCorner, editingRotation: null, rotationReadout: null, showRotationWheel: false, hideSelectionChrome: false,
    hideDimensionMarks: false, rotationWheelAxis: "y", pinnedRotationWheelView: null, showSlideArrows: true,
    onBeginCameraDrag: noop, onCameraWheel: noop, onBeginPivotDrag: noop, onBeginTransform: noop, onMoveTransform: noop, onFinishTransform: noop, onHoverMeasure: noop,
    onPinMeasure: noop, onBeginDimensionEdit: noop, onTogglePin: noop, onBeginLiftEdit: noop, onBeginCornerEdit: noop, onEditingCornerChange: noop, onCommitCornerEdit: noop,
    onCancelCornerEdit: noop, onEditingDimensionChange: noop, onCommitDimensionEdit: noop, onTabDimensionEdit: noop, onCancelDimensionEdit: noop, onBeginRotationEdit: noop,
    onEditingRotationChange: noop, onCommitRotationEdit: noop, onCancelRotationEdit: noop,
  } as never));
}
const placeOf = (markup: string, className: string) => {
  const tag = markup.match(new RegExp(`<(?:button|input)[^>]*class="${className}"[^>]*>`))?.[0] ?? "";
  return [Number(tag.match(/--overlay-x:([-\d.]+)px/)?.[1]), Number(tag.match(/--overlay-y:([-\d.]+)px/)?.[1])];
};
const open = { key: mark.key, axis: "width" as const, x: mark.labelX, y: mark.labelY, value: "123.45", original: "123.45" };

describe("The field of a size number", () => {
  it("opens where the number stands after it slid aside for an arrow, and stays there while one types", () => {
    const number = placeOf(render(null), "dimension-label");
    expect(number[0]).toBe(1560);
    expect(Math.abs(number[1] - 500)).toBeGreaterThan(20);
    expect(placeOf(render({ ...open, label: mark.label }), "dimension-input")).toEqual(number);
    expect(placeOf(render({ ...open, label: mark.label, value: "1" }), "dimension-input")).toEqual(number);
    expect(placeOf(render(null, { entries: [{ ...open, label: mark.label }] }), "dimension-input")).toEqual(number);
  });

  it("keeps the wider box of the height above the plate, with its Z, as far from the arrow, and opens its field there (Discussion #3042)", () => {
    // Held at the lower edge just right of the arrow, a number slides right until its box is clear of it.
    const held = (axis: string) => ({
      ...box, handles: [{ key: "lift-shape", kind: "lift", x: 680, y: 880 }],
      dimensions: { front: [{ ...mark, axis, labelX: 700, labelY: 1200 }] },
    }) as unknown as TransformOverlayState;
    const size = placeOf(render(null, null, held("width")), "dimension-label");
    const height = placeOf(render(null, null, held("elevation")), "dimension-label position-dimension");
    expect(size).toEqual([727, 884]);
    // The Z and its space are two more characters, half of them on the side of the arrow.
    expect(height).toEqual([734, 884]);
    expect(placeOf(render({ ...open, axis: "elevation", x: 700, y: 1200, label: mark.label }, null, held("elevation")), "dimension-input")).toEqual(height);
  });

  it("opens in its own place where no arrow is, and at the lift arrow for the height typed there", () => {
    const still = { ...box, arrowPlace: undefined } as unknown as TransformOverlayState;
    expect(placeOf(render({ ...open, label: mark.label }, null, still), "dimension-input")).toEqual([1560, 500]);
    expect(placeOf(render({ ...open, key: "elevation", axis: "elevation", x: 1550, y: 495 }), "dimension-input")).toEqual([1550, 495]);
  });

  it("is told the number's label by the view", () => {
    const source = readFileSync(resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    expect(source).toContain("setEditingDimension({ key: mark.key, axis: mark.axis, x: mark.labelX, y: mark.labelY, label: mark.label, value, original: value });");
    const corner = source.indexOf("entries: marks.slice(0, 2).map((mark) => ({");
    expect(source.slice(corner, source.indexOf("})),", corner))).toContain("label: mark.label,");
  });
});
