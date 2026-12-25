// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MoveDimensionOverlay } from "@/components/workplane/MoveDimensionOverlay";
import { OriginDimensionOverlay } from "@/components/workplane/OriginDimensionOverlay";
import { PinnedSizeOverlay } from "@/components/workplane/PinnedSizeOverlay";
import { TransformOverlay } from "@/components/workplane/TransformOverlay";
import { CornerRulerToolOverlay, RulerDimensionOverlay } from "@/components/workplane/ViewportOverlays";
import { setLanguage } from "@/lib/i18n";
import { parseLengthMm } from "@/lib/measurementUnits";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = () => {};
const line = { x1: 0, y1: 0, x2: 0, y2: 0, e1x1: 0, e1y1: 0, e1x2: 0, e1y2: 0, e2x1: 0, e2y1: 0, e2x2: 0, e2y2: 0 };
const mark = (key: string, axis: string, label: string) => ({ key, handleKey: key, axis, label, labelX: 300, labelY: 300, ...line });

/** The corner ruler and the marks on a body wrote 12.50 in every language, beside the tape measure's 12,50. */
describe("Package 91: every figure in the view in the language's number format", () => {
  let root: Root;
  let host: HTMLElement;
  beforeEach(() => {
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
  });
  afterEach(async () => {
    act(() => root.unmount());
    host.remove();
    await setLanguage("en", false);
  });
  const draw = (component: unknown, props: object) => act(() => root.render(createElement(component as never, props as never)));
  const texts = (selector: string) => [...host.querySelectorAll(selector)].map((label) => label.textContent);

  const transform = (more: object = {}) => ({
    box: {
      id: "a", width: 1600, height: 900, guides: [], rotateHandles: [], slideHandles: [],
      handles: [{ key: "right-mid", kind: "scale", className: "side", x: 500, y: 500 }],
      dimensions: { front: [mark("front", "width", "12.50"), mark("lift", "elevation", "-0.25")] },
      alwaysVisibleDimensionKeys: ["front"], pinnedDimensionKeys: [], boreMark: null,
      rotationWheel: null, rotationWheels: {}, rotationPlaneCenters: {}, rotationPlanes: {}, pivotMarker: null,
    },
    measureKey: null, editingDimension: null, editingCorner: null, editingRotation: null, rotationReadout: null, showRotationWheel: false,
    hideSelectionChrome: false, hideDimensionMarks: false, rotationWheelAxis: "y", pinnedRotationWheelView: null,
    onBeginCameraDrag: noop, onCameraWheel: noop, onBeginTransform: noop, onMoveTransform: noop, onFinishTransform: noop, onHoverMeasure: noop, onPinMeasure: noop,
    onBeginDimensionEdit: noop, onBeginLiftEdit: noop, onBeginCornerEdit: noop, onEditingCornerChange: noop, onCommitCornerEdit: noop, onCancelCornerEdit: noop,
    onEditingDimensionChange: noop, onCommitDimensionEdit: noop, onTabDimensionEdit: noop, onCancelDimensionEdit: noop, onBeginRotationEdit: noop,
    onEditingRotationChange: noop, onCommitRotationEdit: noop, onCancelRotationEdit: noop,
    ...more,
  });

  it("the size marks on a selected body, its height above the plate and its angles", async () => {
    await setLanguage("de", false);
    const onBeginDimensionEdit = vi.fn();
    draw(TransformOverlay, transform({ angleBadge: "X 12.5° · Y -0.3° · Z 0°", onBeginDimensionEdit }));
    expect(texts(".dimension-label")).toEqual(["12,50", "Z -0,25"]);
    expect(texts(".rotation-angle-badge")).toEqual(["X 12,5° · Y -0,3° · Z 0°"]);
    // What the view reads from the mark, and puts into the field that opens, is the plain number as before.
    act(() => (host.querySelector(".dimension-label") as HTMLElement).click());
    expect(onBeginDimensionEdit.mock.calls[0][0].label).toBe("12.50");
  });

  it("the readout while turning, lifting or moving with an arrow", async () => {
    await setLanguage("de", false);
    for (const [text, shown] of [["11.25°", "11,25°"], ["-3.50", "-3,50"], ["45°", "45°"]]) {
      draw(TransformOverlay, transform({ rotationReadout: { x: 0, y: 0, text } }));
      expect(texts(".rotation-readout")).toEqual([shown]);
    }
  });

  it("the way a body was moved, while it moves and after; the field it opens keeps the point", async () => {
    await setLanguage("de", false);
    const overlay = { width: 800, height: 600, guides: [], lines: [{ axis: "x", label: "17.25", labelX: 5, labelY: 5 }, { axis: "z", label: "-0.50", labelX: 9, labelY: 9 }] };
    const onCommit = vi.fn();
    draw(MoveDimensionOverlay, { overlay, active: true, onCommit });
    expect(texts(".move-dimension-value")).toEqual(["X 17,25", "Y -0,50"]);
    draw(MoveDimensionOverlay, { overlay, active: false, onCommit });
    expect(texts(".move-dimension-value")).toEqual(["X 17,25", "Y -0,50"]);
    act(() => (host.querySelector(".move-dimension-value") as HTMLElement).click());
    const field = host.querySelector("input")!;
    expect(field.value).toBe("17.25");
    // Left untouched it changes nothing.
    act(() => field.blur());
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("the distances from the middle of the plate and the pinned sizes", async () => {
    await setLanguage("de", false);
    draw(OriginDimensionOverlay, { overlay: { width: 1, height: 1, lines: [{ axis: "x", label: "40.05", labelX: 1, labelY: 1 }] } });
    expect(texts(".origin-dimension-value")).toEqual(["X 40,05"]);
    const onSelect = vi.fn();
    const pinned = { ...mark("p", "width", "33.30"), shapeId: "a", pinAxis: "width" };
    draw(PinnedSizeOverlay, { overlay: { width: 1, height: 1, marks: [pinned] }, onSelect, onUnpin: noop });
    expect(texts(".pinned-size-value")).toEqual(["33,30"]);
  });

  it("the sizes beside a ruler", async () => {
    await setLanguage("de", false);
    const item = { rulerId: "r", shapeId: "a", value: 20.5, label: "20.50", labelX: 1, labelY: 1, handleX: 1, handleY: 1, hasHandle: false };
    const onLabelClick = vi.fn();
    draw(RulerDimensionOverlay, { overlay: { items: [{ ...item, key: "1", field: "width" }, { ...item, key: "2", field: null }] }, onLabelClick, onHandlePointerDown: noop, onHandlePointerMove: noop, onHandlePointerUp: noop });
    expect(texts(".ruler-dimension-label")).toEqual(["20,50", "20,50"]);
    act(() => (host.querySelector("button") as HTMLElement).click());
    expect(onLabelClick.mock.calls[0][0]).toMatchObject({ value: 20.5, label: "20.50" });
  });

  const cornerRuler = () => {
    const spot = { x: 1, y: 1 };
    const three = <T,>(x: T, z: T, elevation: T) => ({ x, z, elevation });
    return {
      id: "c", mode: "endpoint", modes: three("endpoint", "endpoint", "endpoint"), handleX: 0, handleY: 0, handleBehind: true, occlude: true, selectedOnly: false,
      ends: three({ ...spot, text: "100.00 mm", grip: true }, { ...spot, text: "50.50 mm", grip: true }, { ...spot, text: "", grip: false }),
      arms: three(true, true, false), axisNames: three("X", "Y", "Z"),
      labels: [{ ...spot, text: "10" }, { ...spot, text: "0.5" }],
      neighborLabels: [{ ...spot, key: "n", text: "7.25" }],
      selectedCoordinate: { shapeIds: ["a"], xValue: 12.5, zValue: -3, elevationValue: 0, xLabel: { ...spot, text: "12.50" }, zLabel: { ...spot, text: "-3.00" }, elevationLabel: { ...spot, text: "0.00" } },
    };
  };
  const drawCornerRuler = (onCoordinateClick = vi.fn()) => {
    draw(CornerRulerToolOverlay, {
      overlay: { items: [cornerRuler()] }, onHandlePointerDown: noop, onHandlePointerMove: noop, onHandlePointerUp: noop, onDelete: noop, onToggleMode: noop, onToggleAxisMode: noop,
      onToggleOcclude: noop, onToggleSelectedOnly: noop, onArmEndPointerDown: noop, onArmEndPointerMove: noop, onArmEndPointerUp: noop, onArmsToPlate: noop, onToggleArm: noop, onCoordinateClick,
    });
    return onCoordinateClick;
  };

  it("the corner ruler: its own numbers, the bodies at its arms and the three green ones", async () => {
    await setLanguage("de", false);
    const onCoordinateClick = drawCornerRuler();
    expect(texts(".corner-ruler-tick-label")).toEqual(["10", "0,5"]);
    expect(texts(".ruler-dimension-label")).toEqual(["7,25"]);
    expect(texts(".ruler-coordinate-badge")).toEqual(["x12,50", "y-3,00", "z0,00"]);
    expect(host.textContent).not.toMatch(/\d\.\d/);
    act(() => (host.querySelector(".ruler-coordinate-badge") as HTMLElement).click());
    expect(onCoordinateClick.mock.calls[0].slice(2, 4)).toEqual(["x", 12.5]);
  });

  it("with a point in English, also right after the language was changed", async () => {
    await setLanguage("de", false);
    drawCornerRuler();
    await act(async () => { await setLanguage("en", false); });
    drawCornerRuler();
    expect(texts(".ruler-coordinate-badge")).toEqual(["x12.50", "y-3.00", "z0.00"]);
  });

  it("the size shown while a copy is pulled along a ruler", () => {
    const source = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const at = source.indexOf('className="ruler-duplicate-preview"');
    expect(source.slice(at, at + 180)).toContain("shownNumber(rulerDuplicatePreview.label)");
  });

  it("typed as a label reads or with a point, a length is the same", () => {
    for (const [comma, point] of [["12,50", "12.50"], ["-0,25", "-0.25"], ["1234,567", "1234.567"]]) expect(parseLengthMm(comma)).toBe(parseLengthMm(point));
  });
});
