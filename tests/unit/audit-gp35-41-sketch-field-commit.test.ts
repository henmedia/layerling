// @vitest-environment jsdom
import { act, createElement as h, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SketchWorkspace, type SketchSelection, type SketchTool } from "@/components/SketchWorkspace";
import { setLengthUnit } from "@/lib/measurementUnits";
import { sketchCornerAt } from "@/lib/sketchAngles";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { SketchImage, SketchNote, SketchPoint, SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SIZE = 800;
const svgRect = { left: 0, top: 0, right: SIZE, bottom: SIZE, width: SIZE, height: SIZE, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
const savedSvg = {
  point: SVGElement.prototype.createSVGPoint,
  ctm: SVGElement.prototype.getScreenCTM,
  rect: SVGSVGElement.prototype.getBoundingClientRect,
  wrapRect: HTMLElement.prototype.getBoundingClientRect,
};

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.PointerEvent ??= class extends MouseEvent {
    pointerId: number;
    pointerType: string;
    isPrimary: boolean;
    pressure: number;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? "mouse";
      this.isPrimary = init.isPrimary ?? true;
      this.pressure = init.pressure ?? 0.5;
    }
  };
  const element = Element.prototype as unknown as Record<string, unknown>;
  element.hasPointerCapture ??= () => false;
  element.setPointerCapture ??= () => undefined;
  element.releasePointerCapture ??= () => undefined;
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;

  // Identity screen-to-sketch transform so clientX/clientY match sketch coordinates directly.
  const matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return matrix; } } as unknown as DOMMatrix;
  SVGElement.prototype.getScreenCTM = () => matrix;
  SVGElement.prototype.createSVGPoint = () => ({
    x: 0,
    y: 0,
    matrixTransform(this: { x: number; y: number }) { return { x: this.x, y: this.y }; },
  }) as unknown as DOMPoint;
  SVGSVGElement.prototype.getBoundingClientRect = () => svgRect;
});

afterAll(() => {
  SVGElement.prototype.createSVGPoint = savedSvg.point;
  SVGElement.prototype.getScreenCTM = savedSvg.ctm;
  SVGSVGElement.prototype.getBoundingClientRect = savedSvg.rect;
});

let cleanup: (() => void) | null = null;
beforeEach(() => setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE));
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

function makeRectProfile(extra: Partial<SketchProfile> = {}): SketchProfile {
  return {
    points: [
      { id: "a", x: 0, z: 0, mode: "corner" },
      { id: "b", x: 10, z: 0, mode: "corner" },
      { id: "c", x: 10, z: 17.123456, mode: "corner" },
      { id: "d", x: 0.123456, z: 17.123456, mode: "corner" },
    ],
    segments: [
      { id: "s1", startId: "a", endId: "b", kind: "line" },
      { id: "s2", startId: "b", endId: "c", kind: "line" },
      { id: "s3", startId: "c", endId: "d", kind: "line" },
      { id: "s4", startId: "d", endId: "a", kind: "line" },
    ],
    ...extra,
  };
}

function makeImages(): SketchImage[] {
  return [
    { id: "img1", name: "first.png", dataUrl: "data:image/png;base64,AA==", x: 10, z: 0, width: 100, depth: 50, pixelWidth: 200, pixelHeight: 100, rotation: 0, opacity: 0.5, lockAspect: true },
    { id: "img2", name: "second.png", dataUrl: "data:image/png;base64,AA==", x: 10, z: 80, width: 100, depth: 60, pixelWidth: 200, pixelHeight: 120, rotation: 0, opacity: 0.5, lockAspect: true },
  ];
}

function mountStateful(options: {
  profile?: SketchProfile;
  selected?: SketchSelection;
  tool?: SketchTool;
  activePointId?: string | null;
  notes?: SketchNote[];
} = {}) {
  const initial = options.profile ?? makeRectProfile();
  const state = {
    profile: initial,
    selected: options.selected ?? null as SketchSelection,
    history: [structuredClone(initial)] as SketchProfile[],
    events: [] as string[],
    notes: (options.notes ?? []) as SketchNote[],
    noteCommits: [] as Array<{ id: string; patch: Partial<SketchNote> }>,
    planePoints: [] as Array<{ x: number; z: number }>,
  };

  function Host() {
    const [profile, setProfile] = useState<SketchProfile>(initial);
    const [selected, setSelected] = useState<SketchSelection>(options.selected ?? null);
    const [activePointId, setActivePointId] = useState<string | null>(options.activePointId ?? null);
    const [notes, setNotes] = useState<SketchNote[]>(options.notes ?? []);

    const commit = (next: SketchProfile, label: string) => {
      state.profile = next;
      setProfile(next);
      if (JSON.stringify(state.history.at(-1)) !== JSON.stringify(next)) {
        state.history.push(structuredClone(next));
      }
      state.events.push(label);
    };

    return h(SketchWorkspace, {
      profile,
      referenceShapes: [],
      tool: options.tool ?? "select",
      activePointId,
      selected,
      measurement: null,
      pendingMeasurementStart: null,
      initialSnap: 1,
      initialWorkspace: DEFAULT_WORKPLANE_WORKSPACE,
      notes,
      notesVisible: notes.length > 0,
      noteNumbers: new Map(notes.map((n, i) => [n.id, i + 1])),
      onUpdateNote: (id: string, patch: Partial<SketchNote>) => {
        state.noteCommits.push({ id, patch });
        state.events.push(`note:${id}:${patch.text ?? ""}`);
        setNotes((prev) => {
          const next = prev.map((n) => (n.id === id ? { ...n, ...patch } : n));
          state.notes = next;
          return next;
        });
      },
      onRemoveNote: () => {},
      onPlanePoint: (pt: { x: number; z: number }) => {
        state.planePoints.push(pt);
        state.events.push(`plane:${pt.x},${pt.z}`);
        const newId = `p${profile.points.length + 1}`;
        const next: SketchProfile = { ...profile, points: [...profile.points, { id: newId, x: pt.x, z: pt.z, mode: "corner" }] };
        commit(next, `add:${newId}`);
        setActivePointId(newId);
      },
      onAddPrimitive: () => {},
      onPointPress: (id: string) => {
        state.events.push(`select-point:${id}`);
        state.selected = { kind: "point", id };
        setSelected({ kind: "point", id });
      },
      onSelectSegment: (id: string) => {
        state.events.push(`select-segment:${id}`);
        state.selected = { kind: "segment", id };
        setSelected({ kind: "segment", id });
      },
      onSelectMany: (pointIds: string[], segmentIds: string[], imageIds: string[] = []) => {
        const nextSel: SketchSelection = pointIds.length || segmentIds.length || imageIds.length
          ? { kind: "multiple", pointIds, segmentIds, imageIds }
          : null;
        state.events.push(`select-many:${pointIds.join(",")}|${segmentIds.join(",")}`);
        state.selected = nextSel;
        setSelected(nextSel);
      },
      onToggleSelect: () => {},
      onSelectImage: (id: string) => {
        state.events.push(`select-image:${id}`);
        state.selected = { kind: "image", id };
        setSelected({ kind: "image", id });
      },
      onUpdateImage: (id: string, patch: Partial<SketchImage>) => {
        const next: SketchProfile = {
          ...profile,
          images: (profile.images ?? []).map((img) => (img.id === id ? { ...img, ...patch } : img)),
        };
        commit(next, `image:${id}:${JSON.stringify(patch)}`);
        state.selected = { kind: "image", id };
        setSelected({ kind: "image", id });
      },
      onDeleteImage: () => {},
      onDeletePoint: () => {},
      onDeleteSegment: () => {},
      onMovePoint: (id: string, pos: { x: number; z: number }) => {
        const next: SketchProfile = {
          ...profile,
          points: profile.points.map((pt) => (pt.id === id ? { ...pt, x: pos.x, z: pos.z } : pt)),
        };
        commit(next, `move-point:${id}:${pos.x},${pos.z}`);
      },
      onTransformPoints: (points: SketchPoint[], message?: string) => {
        const byId = new Map(points.map((pt) => [pt.id, pt]));
        const next: SketchProfile = {
          ...profile,
          points: profile.points.map((pt) => byId.get(pt.id) ?? pt),
        };
        commit(next, `transform:${message ?? ""}`);
      },
      onMoveHandle: () => {},
      onInsertPoint: () => {},
      onSetPointMode: () => {},
      onClearMeasurement: () => {},
      onMeasureTool: () => {},
      onCurveSegment: () => {},
      onStraightenSegment: () => {},
    } as never);
  }

  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(h(Host)));
  cleanup = () => {
    act(() => root.unmount());
    host.remove();
  };

  const svg = () => host.querySelector<SVGSVGElement>("svg.sketch-plate")!;
  const pointEl = (id: string) => host.querySelector<SVGElement>(`[data-sketch-entity="point"][data-point-id="${id}"]`)!;
  const segmentEl = (id: string) => host.querySelector<SVGElement>(`[data-sketch-entity="segment"][data-segment-id="${id}"]`)!;
  const imageEl = (name: string) => host.querySelector<SVGElement>(`image[aria-label="${name}"]`)!;
  const pointPosInput = (index: 0 | 1) => host.querySelectorAll<HTMLInputElement>(".sketch-point-position input")[index]!;
  const point = (id: string) => state.profile.points.find((p) => p.id === id)!;
  const image = (id: string) => (state.profile.images ?? []).find((img) => img.id === id)!;
  const undoSteps = () => state.history.length - 1;

  return { host, state, svg, pointEl, segmentEl, imageEl, pointPosInput, point, image, undoSteps };
}

function typeInto(input: HTMLInputElement | HTMLTextAreaElement, text: string) {
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")!.set!;
  act(() => {
    input.focus();
    setter.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function firePointer(target: EventTarget, type: string, x: number, y: number, init: PointerEventInit = {}) {
  act(() => {
    target.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      button: 0,
      buttons: type === "pointerup" ? 0 : 1,
      pointerId: 1,
      pointerType: "mouse",
      isPrimary: true,
      clientX: x,
      clientY: y,
      ...init,
    }));
  });
}

function clickInPlate(target: EventTarget, svg: Element, x: number, y: number, pointerType: "mouse" | "touch" | "pen" = "mouse") {
  firePointer(target, "pointerdown", x, y, { pointerType });
  firePointer(svg, "pointerup", x, y, { pointerType });
}

describe("Audit gp35-41 (S8-1): a value typed in the sketch commits to its own entity before a press in the drawing", () => {
  it.each(["mouse", "touch", "pen"] as const)(
    "Trigger A (%s): typing X on point b then pressing point c (same X) moves b once before selecting c, and never moves c",
    (pointerType) => {
      const { host, state, svg, pointEl, pointPosInput, point, undoSteps } = mountStateful({ selected: { kind: "point", id: "b" } });
      const bX = pointPosInput(0);
      expect(bX.value).toBe("10.00");
      typeInto(bX, "25");

      clickInPlate(pointEl("c"), svg(), 10, 17, pointerType);

      expect(point("b").x).toBe(25);
      expect(point("c").x).toBe(10);
      expect(point("c").z).toBeCloseTo(17.123456, 6);
      expect(state.selected).toEqual({ kind: "point", id: "c" });
      expect(undoSteps()).toBe(1);
      expect(state.events).toEqual(["move-point:b:25,0", "select-point:c"]);

      // Point c's field shows c's own coordinate (10.00, not 25) and is unfocused; focusing & leaving it never changes c.
      const cX = pointPosInput(0);
      expect(cX.value).toBe("10.00");
      expect(document.activeElement).not.toBe(cX);
      act(() => cX.focus());
      act(() => cX.blur());
      expect(point("c").x).toBe(10);
      expect(undoSteps()).toBe(1);
      expect(host.querySelectorAll(".sketch-point-position input")).toHaveLength(2);
    },
  );

  it("Trigger B & C: pressing a point with another unrounded X or pressing empty plate commits b once and never rounds the new point", () => {
    const { state, svg, pointEl, pointPosInput, point, undoSteps } = mountStateful({ selected: { kind: "point", id: "b" } });
    typeInto(pointPosInput(0), "10+15");

    clickInPlate(pointEl("d"), svg(), 0, 17);

    expect(point("b").x).toBe(25);
    expect(point("d").x).toBeCloseTo(0.123456, 6);
    expect(state.selected).toEqual({ kind: "point", id: "d" });
    expect(undoSteps()).toBe(1);
    const dX = pointPosInput(0);
    expect(dX.value).toBe("0.12");
    expect(document.activeElement).not.toBe(dX);
    act(() => dX.focus());
    act(() => dX.blur());
    expect(point("d").x).toBeCloseTo(0.123456, 6);
    expect(undoSteps()).toBe(1);

    // Trigger C: type on d, then click empty plate -> d moves once, selection clears.
    typeInto(pointPosInput(0), "5");
    clickInPlate(svg(), svg(), 90, 90);
    expect(point("d").x).toBe(5);
    expect(state.selected).toBeNull();
    expect(undoSteps()).toBe(2);
  });

  it("pressing the same point after typing its X keeps the typed value on click and drags from the new position", () => {
    const { svg, pointEl, pointPosInput, point, undoSteps } = mountStateful({ selected: { kind: "point", id: "b" } });
    typeInto(pointPosInput(0), "25");

    // Click without dragging must NOT revert b back to 10.
    clickInPlate(pointEl("b"), svg(), 10, 0);
    expect(point("b").x).toBe(25);
    expect(undoSteps()).toBe(1);
  });

  it.each(["mouse", "touch", "pen"] as const)(
    "Trigger D (%s): typing a line length (formula) then pressing another line commits the length once and selects the pressed line",
    (pointerType) => {
      // Place the rectangle away from (0, 0), where jsdom puts zero-sized getBoundingClientRect() boxes for points.
      const shifted: SketchProfile = {
        points: [
          { id: "a", x: 40, z: 40, mode: "corner" },
          { id: "b", x: 50, z: 40, mode: "corner" },
          { id: "c", x: 50, z: 60, mode: "corner" },
          { id: "d", x: 40, z: 60, mode: "corner" },
        ],
        segments: [
          { id: "s1", startId: "a", endId: "b", kind: "line" },
          { id: "s2", startId: "b", endId: "c", kind: "line" },
          { id: "s3", startId: "c", endId: "d", kind: "line" },
          { id: "s4", startId: "d", endId: "a", kind: "line" },
        ],
      };
      const { host, state, svg, segmentEl, point, undoSteps } = mountStateful({ profile: shifted, selected: { kind: "segment", id: "s1" } });
      const pill = host.querySelector<SVGGElement>(".sketch-dimension-pill.clickable")!;
      act(() => { pill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
      const input = host.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
      typeInto(input, "10+15");

      // Press s3 (away from moving point b) and release (click).
      clickInPlate(segmentEl("s3"), svg(), 45, 60, pointerType);

      expect(point("b").x).toBeCloseTo(65, 6);
      expect(state.selected).toEqual({ kind: "segment", id: "s3" });
      expect(undoSteps()).toBe(1);
      expect(host.querySelector("input.sketch-dimension-input")).toBeNull();
      expect(state.events[0]).toMatch(/^transform:/);
      expect(state.events[1]).toBe("select-segment:s3");
    },
  );

  it("typing a line length then dragging another line starts the drag from the newly committed point position", () => {
    const { host, svg, segmentEl, point, undoSteps } = mountStateful({ selected: { kind: "segment", id: "s1" } });
    const pill = host.querySelector<SVGGElement>(".sketch-dimension-pill.clickable")!;
    act(() => { pill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const input = host.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    typeInto(input, "25");

    // Immediately press and drag segment s2 by (+5, 0): b was moved to x=25 by the commit, so dragging s2 by +5 must move b to 30 (NOT 15!).
    firePointer(segmentEl("s2"), "pointerdown", 10, 8);
    firePointer(svg(), "pointermove", 15, 8);
    firePointer(svg(), "pointerup", 15, 8);

    expect(point("b").x).toBeCloseTo(30, 6);
    expect(point("c").x).toBeCloseTo(15, 6);
    expect(undoSteps()).toBe(2);
  });

  it("typing a corner angle (formula) then pressing another point commits the angle once before selecting", () => {
    const { host, state, svg, pointEl, undoSteps } = mountStateful({ selected: { kind: "point", id: "b" } });
    const pill = host.querySelector<SVGGElement>(".sketch-corner-angle .sketch-dimension-pill.clickable")!;
    act(() => { pill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const input = host.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    typeInto(input, "30*2");

    clickInPlate(pointEl("d"), svg(), 0, 17);

    expect(sketchCornerAt(state.profile, "b")!.degrees).toBeCloseTo(60, 4);
    expect(state.selected).toEqual({ kind: "point", id: "d" });
    expect(undoSteps()).toBe(1);
    expect(host.querySelector("input.sketch-dimension-input")).toBeNull();
  });

  it("typing a box width (formula) then dragging the selection box starts from the resized box, and empty plate commits once", () => {
    const multi: SketchSelection = { kind: "multiple", pointIds: ["a", "b", "c", "d"], segmentIds: ["s1", "s2", "s3", "s4"] };
    const { host, svg, point, undoSteps } = mountStateful({ selected: multi });
    const widthPill = host.querySelector<SVGGElement>(".sketch-geometry-dimension.clickable")!;
    act(() => { widthPill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const input = host.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    typeInto(input, "20*2");

    // Drag the selection box by (+5, 0): width must stay 40 (not revert to 10!).
    const box = host.querySelector<SVGElement>('[data-sketch-entity="selection-box"]')!;
    firePointer(box, "pointerdown", 5, 8);
    firePointer(svg(), "pointermove", 10, 8);
    firePointer(svg(), "pointerup", 10, 8);

    expect(point("b").x - point("a").x).toBeCloseTo(40, 5);
    expect(point("a").x).toBeCloseTo(5, 5);
    expect(undoSteps()).toBe(2);

    // Type box width = 50% (20 mm), then immediately drag the East resize handle by +10: final width must be 30, not based on 40!
    const widthPill2 = host.querySelector<SVGGElement>(".sketch-geometry-dimension.clickable")!;
    act(() => { widthPill2.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const input2 = host.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    typeInto(input2, "50%");
    const eastHandle = host.querySelector<SVGElement>('[data-sketch-entity="selection-handle"].handle-e')!;
    const handleX = Number(eastHandle.getAttribute("x")) + Number(eastHandle.getAttribute("width")) / 2;
    const handleY = Number(eastHandle.getAttribute("y")) + Number(eastHandle.getAttribute("height")) / 2;
    firePointer(eastHandle, "pointerdown", handleX, handleY);
    // After commit width is 20 (minX=5, maxX=25); handle's new x is maxX + grab. Dragging to new handleX + 10 makes width 30.
    const updatedEast = host.querySelector<SVGElement>('[data-sketch-entity="selection-handle"].handle-e')!;
    const newHandleX = Number(updatedEast.getAttribute("x")) + Number(updatedEast.getAttribute("width")) / 2;
    firePointer(svg(), "pointermove", newHandleX + 10, handleY);
    firePointer(svg(), "pointerup", newHandleX + 10, handleY);
    expect(point("b").x - point("a").x).toBeCloseTo(30, 4);
    expect(undoSteps()).toBe(4);
  });

  it("typing picture X or width then pressing another picture or dragging a handle commits to the first picture once without bleeding to the second", () => {
    const profileWithImages = makeRectProfile({ images: makeImages() });
    const { host, state, svg, imageEl, image, undoSteps } = mountStateful({ profile: profileWithImages, selected: { kind: "image", id: "img1" } });

    // Type formula into image 1's width (first SketchImageRange input).
    const widthInput = host.querySelectorAll<HTMLInputElement>(".sketch-image-inspector .sketch-image-number-input")[0]!;
    expect(widthInput.value).toBe("100.00");
    typeInto(widthInput, "100+100");

    // Click image 2 (which also has width 100!).
    clickInPlate(imageEl("second.png"), svg(), 10, 80);

    expect(image("img1").width).toBeCloseTo(200, 6);
    expect(image("img2").width).toBeCloseTo(100, 6);
    expect(state.selected).toEqual({ kind: "image", id: "img2" });
    expect(undoSteps()).toBe(1);
    const img2WidthInput = host.querySelectorAll<HTMLInputElement>(".sketch-image-inspector .sketch-image-number-input")[0]!;
    expect(img2WidthInput.value).toBe("100.00");
    expect(document.activeElement).not.toBe(img2WidthInput);

    // Type X = 50 on image 2, then press image 2 without dragging: must NOT overwrite X back to 10!
    const posInputs = host.querySelectorAll<HTMLInputElement>(".sketch-image-inspector .sketch-image-position-field input");
    const img2X = posInputs[0]!;
    expect(img2X.value).toBe("10.00");
    typeInto(img2X, "50");
    clickInPlate(imageEl("second.png"), svg(), 10, 80);
    expect(image("img2").x).toBeCloseTo(50, 6);
    expect(undoSteps()).toBe(2);

    // Type rotation = 30+15 on image 2, then click point b: rotation commits to image 2 before b is selected.
    const rotInput = host.querySelectorAll<HTMLInputElement>(".sketch-image-inspector .sketch-image-number-input")[5]!;
    typeInto(rotInput, "30+15");
    clickInPlate(host.querySelector<SVGElement>('[data-point-id="b"]')!, svg(), 10, 0);
    expect(image("img2").rotation).toBeCloseTo(45, 6);
    expect(state.selected).toEqual({ kind: "point", id: "b" });
    expect(undoSteps()).toBe(3);
  });

  it("empty entry, invalid entry, same-value formula, and Escape create zero undo steps and never leak onto the pressed point", () => {
    const { host, state, svg, pointEl, pointPosInput, point, undoSteps } = mountStateful({ selected: { kind: "point", id: "b" } });

    // Empty entry -> press point c
    typeInto(pointPosInput(0), "");
    clickInPlate(pointEl("c"), svg(), 10, 17);
    expect(point("b").x).toBe(10);
    expect(point("c").x).toBe(10);
    expect(undoSteps()).toBe(0);
    expect(state.selected).toEqual({ kind: "point", id: "c" });

    // Invalid entry -> press point b
    typeInto(pointPosInput(0), "abc");
    clickInPlate(pointEl("b"), svg(), 10, 0);
    expect(point("c").x).toBe(10);
    expect(point("b").x).toBe(10);
    expect(undoSteps()).toBe(0);
    expect(state.selected).toEqual({ kind: "point", id: "b" });

    // Formula equal to current value (5+5 == 10) -> press point c
    typeInto(pointPosInput(0), "5+5");
    clickInPlate(pointEl("c"), svg(), 10, 17);
    expect(point("b").x).toBe(10);
    expect(undoSteps()).toBe(0);

    // Escape -> press point b
    const cX = pointPosInput(0);
    typeInto(cX, "99");
    act(() => { cX.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    expect(point("c").x).toBe(10);
    expect(cX.value).toBe("10.00");
    clickInPlate(pointEl("b"), svg(), 10, 0);
    expect(point("c").x).toBe(10);
    expect(point("b").x).toBe(10);
    expect(undoSteps()).toBe(0);

    // Empty / invalid / Escape in line length and angle fields -> press another point: zero undo steps!
    const dimPill = host.querySelector<SVGGElement>(".sketch-dimension-pill.clickable")!;
    act(() => { dimPill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    typeInto(host.querySelector<HTMLInputElement>("input.sketch-dimension-input")!, "abc");
    clickInPlate(pointEl("c"), svg(), 10, 17);
    expect(undoSteps()).toBe(0);
    const anglePill = host.querySelector<SVGGElement>(".sketch-corner-angle .sketch-dimension-pill.clickable")!;
    act(() => { anglePill.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    const angleInput = host.querySelector<HTMLInputElement>("input.sketch-dimension-input")!;
    typeInto(angleInput, "45");
    act(() => { angleInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
    clickInPlate(pointEl("b"), svg(), 10, 0);
    expect(undoSteps()).toBe(0);

    // Invalid and empty entry in picture width and X -> press empty plate: zero onUpdateImage calls and zero undo steps!
    const profileWithImages = makeRectProfile({ images: makeImages() });
    cleanup?.();
    const imgCtx = mountStateful({ profile: profileWithImages, selected: { kind: "image", id: "img1" } });
    const imgWidth = imgCtx.host.querySelectorAll<HTMLInputElement>(".sketch-image-inspector .sketch-image-number-input")[0]!;
    typeInto(imgWidth, "not-a-number");
    clickInPlate(imgCtx.svg(), imgCtx.svg(), 200, 200);
    expect(imgCtx.image("img1").width).toBe(100);
    expect(imgCtx.undoSteps()).toBe(0);
    expect(imgCtx.state.events.filter((e) => e.startsWith("image:"))).toEqual([]);
    expect(imgCtx.state.selected).toBeNull();
  });

  it("puts typed-line fields away on press in the drawing, and commits an edited note card before the press", () => {
    // 1. Typed-line fields are discarded on press in the drawing (on purpose) and the click places a point where clicked.
    const lineCtx = mountStateful({ tool: "line", activePointId: "b" });
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "5", bubbles: true, cancelable: true })); });
    expect(lineCtx.host.querySelector(".sketch-typed-line input")).not.toBeNull();
    clickInPlate(lineCtx.svg(), lineCtx.svg(), 40, 30);
    expect(lineCtx.host.querySelector(".sketch-typed-line")).toBeNull();
    expect(lineCtx.state.planePoints).toEqual([{ x: 40, z: 30 }]);
    cleanup?.();

    // 2. Note card: typing in a note textarea then pressing in the drawing commits the note text once.
    const noteCtx = mountStateful({
      selected: { kind: "point", id: "b" },
      notes: [{ id: "n1", x: 50, z: 50, text: "old" }],
    });
    const textarea = noteCtx.host.querySelector<HTMLTextAreaElement>(".note-card textarea")!;
    typeInto(textarea, "updated note");
    // Pressing inside the note card keeps focus.
    firePointer(noteCtx.host.querySelector(".note-card")!, "pointerdown", 50, 50);
    expect(document.activeElement).toBe(textarea);
    expect(noteCtx.state.noteCommits).toHaveLength(0);
    // Pressing in the drawing commits the note once and selects point c.
    clickInPlate(noteCtx.pointEl("c"), noteCtx.svg(), 10, 17);
    expect(noteCtx.state.noteCommits).toEqual([{ id: "n1", patch: { text: "updated note" } }]);
    expect(document.activeElement).not.toBe(textarea);
    expect(noteCtx.state.selected).toEqual({ kind: "point", id: "c" });
  });
});
