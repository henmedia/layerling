// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
import { setLanguage } from "@/lib/i18n";
import { setLengthUnit } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * The measures drawn in the sketch wrote 12.50 in every language, while the fields and the notices beside it follow the
 * language (package 91 did the same in the view). Only what is drawn changes: a field that opens keeps the point.
 */
const SIZE = 800;
const rect = { left: 0, top: 0, right: SIZE, bottom: SIZE, width: SIZE, height: SIZE, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
const saved = { point: SVGSVGElement.prototype.createSVGPoint, ctm: SVGSVGElement.prototype.getScreenCTM, rect: SVGSVGElement.prototype.getBoundingClientRect };
beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  // jsdom lays nothing out: the sketch fills a square of 800 px, and its viewBox says what that square shows.
  SVGSVGElement.prototype.getBoundingClientRect = () => rect;
  SVGSVGElement.prototype.createSVGPoint = function () {
    return { x: 0, y: 0, matrixTransform(m: DOMMatrix) { return { x: m.a * this.x + m.e, y: m.d * this.y + m.f }; } } as unknown as DOMPoint;
  };
  SVGSVGElement.prototype.getScreenCTM = function () {
    const [x, y, width, height] = this.getAttribute("viewBox")!.split(" ").map(Number);
    const scale = Math.min(SIZE / width, SIZE / height);
    const e = SIZE / 2 - (x + width / 2) * scale;
    const f = SIZE / 2 - (y + height / 2) * scale;
    return { a: scale, b: 0, c: 0, d: scale, e, f, inverse: () => ({ a: 1 / scale, b: 0, c: 0, d: 1 / scale, e: -e / scale, f: -f / scale }) } as unknown as DOMMatrix;
  };
});
afterAll(() => {
  SVGSVGElement.prototype.createSVGPoint = saved.point;
  SVGSVGElement.prototype.getScreenCTM = saved.ctm;
  SVGSVGElement.prototype.getBoundingClientRect = saved.rect;
});

let root: Root | null = null;
let host: HTMLElement;
beforeEach(() => setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE));
afterEach(async () => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  await setLanguage("en", false);
});

const point = (id: string, x: number, z: number) => ({ id, x, z, mode: "corner" as const });
/** A triangle 12.5 long with a corner that is no whole number of degrees. */
const triangle: SketchProfile = {
  points: [point("a", 0, 0), point("b", 12.5, 0), point("c", 3.25, 7.75)],
  segments: [["a", "b"], ["b", "c"], ["c", "a"]].map(([startId, endId], index) => ({ id: `s${index}`, startId, endId, kind: "line" })),
} as unknown as SketchProfile;

function openSketch(more: Record<string, unknown> = {}) {
  const none = () => {};
  const props = {
    profile: triangle, referenceShapes: [], tool: "select", activePointId: null, selected: null, measurement: null, pendingMeasurementStart: null,
    onOperationChange: none, onPlanePoint: none, onAddArc: none, onAddPrimitive: none, onPointPress: none, onSelectSegment: none, onSelectMany: none, onToggleSelect: none,
    onSelectImage: none, onUpdateImage: none, onDeleteImage: none, onDeletePoint: none, onDeleteSegment: none, onMovePoint: none, onTransformPoints: none, onMoveHandle: none,
    onInsertPoint: none, onSetPointMode: none, onClearMeasurement: none, onMeasureTool: none, onFinishLine: none, ...more,
  } as unknown as Parameters<typeof SketchWorkspace>[0];
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(SketchWorkspace, props)));
}
/** Every text drawn on the sheet or read out for it. */
const written = () => [
  ...[...host.querySelectorAll("svg.sketch-plate text")].map((entry) => entry.textContent ?? ""),
  ...[...host.querySelectorAll("svg.sketch-plate [aria-label]")].map((entry) => entry.getAttribute("aria-label") ?? ""),
];
const move = (x: number, y: number) => act(() => {
  host.querySelector("svg.sketch-plate")!.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", isPrimary: true }));
});
const several = { kind: "multiple", pointIds: ["a", "b", "c"], segmentIds: ["s0", "s1", "s2"] };
const image = { id: "image", name: "Picture", src: "data:image/png;base64,AA==", x: 0, z: 0, width: 17.25, depth: 9.75, opacity: 1, rotation: 0 };

const CASES: Array<[string, Record<string, unknown>, string[]]> = [
  ["the length of a line", { selected: { kind: "segment", id: "s0" } }, ["12,50"]],
  ["the corner at a point", { selected: { kind: "point", id: "b" } }, ["12,50", "40°"]],
  ["the size of a selection", { selected: several }, ["12,50", "7,75"]],
  ["the tape measure", { measurement: { start: { x: 0, z: 0 }, end: { x: 4.25, z: 0 } } }, ["4,25"]],
  ["a picture", { profile: { ...triangle, images: [image] }, selected: { kind: "image", id: "image" } }, ["17,25", "9,75"]],
];

describe("Package 96: the measures drawn in the sketch follow the language", () => {
  it.each(CASES)("%s", async (_, props, expected) => {
    await setLanguage("de", false);
    openSketch(props);
    const texts = written();
    for (const text of expected) expect(texts.some((entry) => entry.includes(text)), `${text} in ${texts.join(" | ")}`).toBe(true);
    expect(texts.filter((entry) => /\d\.\d/.test(entry))).toEqual([]);
  });

  it.each(CASES)("%s: with a point in English", async (_, props, expected) => {
    openSketch(props);
    const texts = written();
    for (const text of expected) expect(texts.some((entry) => entry.includes(text.replace(",", "."))), text).toBe(true);
    expect(texts.filter((entry) => /\d,\d/.test(entry))).toEqual([]);
  });

  it("the line being drawn, its length and its angle", async () => {
    await setLanguage("de", false);
    openSketch({ tool: "line", activePointId: "c" });
    move(613, 377);
    const preview = [...host.querySelectorAll(".sketch-segment-dimensions.preview text")].map((entry) => entry.textContent ?? "");
    expect(preview.some((entry) => /^\d+,\d+ {2}-?\d+(,\d)?°$/.test(entry)), preview.join(" | ")).toBe(true);
    expect(written().filter((entry) => /\d\.\d/.test(entry))).toEqual([]);
  });

  it("a click on a measure opens its field with the point, and a comma typed there is read", async () => {
    await setLanguage("de", false);
    const onTransformPoints = vi.fn();
    openSketch({ onTransformPoints, selected: { kind: "segment", id: "s0" } });
    const pill = [...host.querySelectorAll(".sketch-dimension-pill.clickable")].find((entry) => entry.querySelector("text")!.textContent === "12,50")!;
    expect(pill.getAttribute("aria-label")).toContain("12,50");
    const press = (field: HTMLInputElement, key: string) => act(() => { field.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); });
    act(() => { pill.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    const field = document.activeElement as HTMLInputElement;
    expect([field.tagName, field.value]).toEqual(["INPUT", "12.50"]);
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, "14,25");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    press(field, "Enter");
    expect(onTransformPoints).toHaveBeenCalledTimes(1);
    const [points] = onTransformPoints.mock.calls[0] as [Array<{ id: string; x: number }>];
    expect(points.find((entry) => entry.id === "b")!.x).toBeCloseTo(14.25, 6);
  });
});
