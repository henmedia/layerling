// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement as h, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
import { sketchFarthestReach } from "@/lib/sketchBoard";
import { copySketchSelection, freeSketchPasteOffset, pasteSketchClipboard, type SketchClipboard } from "@/lib/sketchClipboard";
import { repeatSketchDuplicate, sketchDuplicateChainSelected, startSketchDuplicateChain, type SketchDuplicateChain } from "@/lib/sketchDuplicateRepeat";
import { sketchEditTurn, turnedSketchProfile } from "@/lib/sketchEditTurn";
import { changesLockedOutline } from "@/lib/sketchLock";
import { sketchSelectionMoveImages, withMovedSketchParts, type SketchImagePlace, type SketchSelection } from "@/lib/sketchSelection";
import { DEFAULT_WORKPLANE_WORKSPACE, keyboardNudgeStep, type GridSize, type WorkplaneWorkspaceSettings } from "@/lib/workplaneSettings";
import type { SketchImage, SketchPoint, SketchProfile } from "@/types/layerling";

/*
 * A picture selected together with lines went nowhere when the selection was dragged or nudged: the drawing left the
 * picture it was traced from. And Alt and a drag moved a picture where it copies lines.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.PointerEvent ??= class extends MouseEvent {
    pointerId: number;
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? "mouse";
    }
  };
  const matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return matrix; } };
  const element = Element.prototype as unknown as Record<string, unknown>;
  element.hasPointerCapture ??= () => false;
  element.setPointerCapture ??= () => undefined;
  element.releasePointerCapture ??= () => undefined;
  const proto = SVGElement.prototype as unknown as Record<string, unknown>;
  proto.getScreenCTM ??= () => matrix;
  proto.createSVGPoint ??= () => ({ x: 0, y: 0, matrixTransform(this: { x: number; y: number }) { return { x: this.x, y: this.y }; } });
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
});

let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
  vi.useRealTimers();
});

const picture = (id: string, x: number, z: number, more: Partial<SketchImage> = {}) =>
  ({ id, name: id, dataUrl: "data:,", x, z, width: 30, depth: 20, pixelWidth: 30, pixelHeight: 20, opacity: 0.5, ...more }) as SketchImage;

/** A square from 0 to 20 with a picture under it, a line of its own beside them. */
const drawing = (more: Partial<SketchImage> = {}, locked = false): SketchProfile => ({
  points: [
    ...[[0, 0], [20, 0], [20, 20], [0, 20]].map(([x, z], index) => ({ id: `p${index}`, x, z, ...(locked ? { locked: true } : {}) })),
    { id: "q0", x: -60, z: -50 }, { id: "q1", x: -40, z: -50 },
  ],
  segments: [
    ...[0, 1, 2, 3].map((index) => ({ id: `s${index}`, startId: `p${index}`, endId: `p${(index + 1) % 4}` })),
    { id: "t0", startId: "q0", endId: "q1" },
  ],
  images: [picture("i0", 7.5, 9.25, more)],
});
const mixed: SketchSelection = { kind: "multiple", pointIds: ["p0", "p1", "p2", "p3"], segmentIds: ["s0", "s1", "s2", "s3"], imageIds: ["i0"] };

function mount(profile0: SketchProfile, selection0: SketchSelection, opts: { snap?: GridSize; workspace?: Partial<WorkplaneWorkspaceSettings> } = {}) {
  const workspace: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, ...opts.workspace };
  const state = { profile: profile0, selected: selection0, steps: 0, runKeys: [] as Array<string | undefined>, duplicate: () => {}, setProfile: (_next: SketchProfile) => {} };
  let count = 0;
  const id = (prefix: string) => `${prefix}-${count++}`;

  // The sketch's part of the editor: one step of the history for each change that is taken, the chain of Duplicate.
  function Editor() {
    const [profile, setProfile] = useState(profile0);
    const [selected, setSelected] = useState<SketchSelection>(selection0);
    const chain = useRef<SketchDuplicateChain | null>(null);
    useEffect(() => {
      if (chain.current && !sketchDuplicateChainSelected(chain.current, selected)) chain.current = null;
    }, [selected]);
    const commit = (next: SketchProfile) => {
      if (changesLockedOutline(profile, next)) return false;
      state.steps += 1;
      setProfile(next);
      return true;
    };
    const insert = (source: SketchClipboard, at?: { x: number; z: number }) => {
      const offset = at ?? freeSketchPasteOffset(profile, source);
      const pasted = pasteSketchClipboard(profile, source, offset, id);
      if (!commit(pasted.profile)) return null;
      const next: SketchSelection = pasted.imageIds.length === 1 && !pasted.pointIds.length ? { kind: "image", id: pasted.imageIds[0] } : { kind: "multiple", pointIds: pasted.pointIds, segmentIds: pasted.segmentIds, imageIds: pasted.imageIds };
      setSelected(next);
      return { offset, profile: pasted.profile, selection: next };
    };
    Object.assign(state, {
      profile,
      selected,
      setProfile,
      duplicate: () => {
        const repeat = repeatSketchDuplicate(chain.current, profile, selected, sketchFarthestReach(workspace));
        const source = repeat?.source ?? copySketchSelection(profile, selected)!;
        const laid = insert(source, repeat?.total);
        if (laid) chain.current = startSketchDuplicateChain(laid.profile, laid.selection, source, repeat ? { total: repeat.total, step: repeat.step, repeats: true } : { total: laid.offset, step: laid.offset, repeats: false });
      },
    });
    return h(SketchWorkspace, {
      profile, selected, workspace,
      tool: "select", referenceShapes: [], activePointId: null, measurement: null, pendingMeasurementStart: null, initialSnap: opts.snap ?? 1,
      onPlanePoint: vi.fn(), onAddPrimitive: vi.fn(), onDeleteImage: vi.fn(), onDeletePoint: vi.fn(), onDeleteSegment: vi.fn(), onInsertPoint: vi.fn(),
      onSetPointMode: vi.fn(), onClearMeasurement: vi.fn(), onMeasureTool: vi.fn(), onSelectTool: vi.fn(), onMovePoint: vi.fn(), onMoveHandle: vi.fn(), onToggleSelect: vi.fn(),
      // With these the selection's bar shows, and its typed X and Y in it.
      onMirror: vi.fn(),
      onPointPress: (point: string) => setSelected({ kind: "point", id: point }),
      onSelectSegment: (segment: string) => setSelected({ kind: "segment", id: segment }),
      onSelectImage: (image: string) => setSelected({ kind: "image", id: image }),
      onSelectMany: (pointIds: string[], segmentIds: string[], imageIds: string[]) => setSelected(pointIds.length + segmentIds.length + imageIds.length ? { kind: "multiple", pointIds, segmentIds, imageIds } : null),
      onUpdateImage: (image: string, patch: Partial<SketchImage>) => commit({ ...profile, images: profile.images!.map((entry) => entry.id === image ? { ...entry, ...patch } : entry) }),
      onTransformPoints: (points: SketchPoint[], _message?: string, runKey?: string, images?: SketchImagePlace[]) => {
        state.runKeys.push(runKey);
        commit(withMovedSketchParts(profile, points, images));
      },
      onDropCopy: (source: SketchClipboard, offset: { x: number; z: number }) => {
        const laid = insert(source, offset);
        if (laid) chain.current = startSketchDuplicateChain(laid.profile, laid.selection, source, { total: offset, step: offset, repeats: true });
      },
    } as never);
  }

  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(h(Editor)));
  cleanup = () => {
    act(() => root.unmount());
    host.remove();
  };
  const plate = () => host.querySelector("svg.sketch-plate")!;
  const fire = (target: Element, type: string, x: number, z: number, init: PointerEventInit = {}) => act(() => {
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: type === "pointerup" ? 0 : 1, pointerId: 1, clientX: x, clientY: z, ...init }));
  });
  const key = (type: "keydown" | "keyup", name: string, init: KeyboardEventInit = {}) => act(() => {
    document.body.dispatchEvent(new KeyboardEvent(type, { key: name, code: name, bubbles: true, cancelable: true, ...init }));
  });
  return {
    host,
    state,
    key,
    fire,
    plate,
    part: (selector: string) => host.querySelector(selector)!,
    drag: (target: Element, from: [number, number], to: [number, number], init: PointerEventInit = {}) => {
      fire(target, "pointerdown", ...from, init);
      fire(plate(), "pointermove", ...to, init);
      fire(plate(), "pointerup", ...to, init);
    },
    duplicate: () => act(() => state.duplicate()),
    point: (index: number) => { const { x, z } = state.profile.points[index]; return [x, z]; },
    image: (index = 0) => { const { x, z } = state.profile.images![index]; return [x, z]; },
    /** The middles of the pictures as they are drawn. */
    drawnImages: () => [...host.querySelectorAll(".sketch-reference-images > g > svg")].map((entry) => {
      const value = (name: string) => Number(entry.getAttribute(name));
      return [value("x") + value("width") / 2, value("y") + value("height") / 2];
    }),
  };
}

const BOX = '[data-sketch-entity="selection-box"]';
const IMAGE = '.sketch-reference-images image';

describe("a picture selected with lines moves with them", () => {
  it("dragged by the frame: drawn on the way, one step, still selected together", () => {
    const ui = mount(drawing(), mixed);
    ui.fire(ui.part(BOX), "pointerdown", 10, 10);
    ui.fire(ui.plate(), "pointermove", 23, 4);
    expect(ui.drawnImages()).toEqual([[20.5, 3.25]]);
    ui.fire(ui.plate(), "pointerup", 23, 4);
    expect(ui.point(0)).toEqual([13, -6]);
    expect(ui.image()).toEqual([20.5, 3.25]);
    expect(ui.state.steps).toBe(1);
    expect(ui.state.selected).toEqual(mixed);
  });

  it("dragged by one of its lines, and on one axis with Shift", () => {
    const ui = mount(drawing(), mixed);
    ui.drag(ui.part('[data-segment-id="s0"]'), [10, 0], [22, 5], { shiftKey: false });
    expect([ui.point(0), ui.image()]).toEqual([[12, 5], [19.5, 14.25]]);
    ui.fire(ui.part(BOX), "pointerdown", 20, 10);
    ui.fire(ui.plate(), "pointermove", 40, 14, { shiftKey: true });
    ui.fire(ui.plate(), "pointerup", 40, 14, { shiftKey: true });
    expect([ui.point(0), ui.image()]).toEqual([[32, 5], [39.5, 14.25]]);
  });

  it("takes the way the lines snapped to, also where that is off the grid", () => {
    const profile = drawing();
    profile.points[4] = { ...profile.points[4], x: -60.4 };
    profile.points[5] = { ...profile.points[5], x: -40.4 };
    const ui = mount(profile, mixed);
    ui.drag(ui.part(BOX), [10, 10], [-50, -40]);
    // The corner at 0, 0 lands on the end of the line at -60.4, -50.
    expect(ui.point(0)).toEqual([-60.4, -50]);
    expect(ui.image()[0]).toBeCloseTo(7.5 - 60.4, 9);
    expect(ui.image()[1]).toBeCloseTo(9.25 - 50, 9);
  });

  it("stays where it is when a line outside the selection is dragged", () => {
    const ui = mount(drawing(), mixed);
    ui.drag(ui.part('[data-segment-id="t0"]'), [-50, -50], [-45, -48]);
    expect([ui.point(4), ui.image()]).toEqual([[-55, -48], [7.5, 9.25]]);
  });

  it("goes back with Escape, and nothing is kept", () => {
    const ui = mount(drawing(), mixed);
    ui.fire(ui.part(BOX), "pointerdown", 10, 10);
    ui.fire(ui.plate(), "pointermove", 30, 10);
    expect(ui.drawnImages()).toEqual([[27.5, 9.25]]);
    ui.key("keydown", "Escape");
    expect(ui.drawnImages()).toEqual([[7.5, 9.25]]);
    ui.fire(ui.plate(), "pointerup", 30, 10);
    expect([ui.image(), ui.state.steps]).toEqual([[7.5, 9.25], 0]);
  });

  it("nudged by a held arrow key: one step for the run, with a key of its own", () => {
    vi.useFakeTimers();
    const ui = mount(drawing(), mixed);
    for (let press = 0; press < 5; press += 1) ui.key("keydown", "ArrowRight", { repeat: press > 0 });
    expect(ui.drawnImages()).toEqual([[12.5, 9.25]]);
    expect(ui.state.steps).toBe(0);
    ui.key("keyup", "ArrowRight");
    act(() => { vi.advanceTimersByTime(400); });
    expect([ui.point(0), ui.image(), ui.state.steps]).toEqual([[5, 0], [12.5, 9.25], 1]);
    expect(ui.state.runKeys).toEqual(["points:p0,p1,p2,p3,i0"]);
  });

  it("is held at the edge together with the lines, so the two never drift apart", () => {
    vi.useFakeTimers();
    // Its middle lies as far out as the arrow keys reach: beyond ten workplanes the plate does not grow.
    const { width } = DEFAULT_WORKPLANE_WORKSPACE;
    const edge = 5.5 * width;
    const ui = mount(drawing({ x: edge - 2 }), mixed);
    for (let press = 0; press < 6; press += 1) ui.key("keydown", "ArrowRight");
    ui.key("keyup", "ArrowRight");
    act(() => { vi.advanceTimersByTime(400); });
    expect([ui.point(0), ui.image()]).toEqual([[2, 0], [edge, 9.25]]);
  });

  it("follows in inches too", () => {
    vi.useFakeTimers();
    const ui = mount(drawing(), mixed, { snap: "1/8 in", workspace: { units: "Imperial" } });
    ui.key("keydown", "ArrowDown");
    ui.key("keyup", "ArrowDown");
    act(() => { vi.advanceTimersByTime(400); });
    const step = keyboardNudgeStep("1/8 in", false, 5, false);
    expect(ui.point(0)[1]).toBeCloseTo(step, 9);
    expect(ui.image()[1]).toBeCloseTo(9.25 + step, 9);
  });

  it("moves by a typed position of the selection as well", () => {
    const ui = mount(drawing(), mixed);
    const field = ui.part(".sketch-selection-position input") as HTMLInputElement;
    act(() => {
      field.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, "30");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => { field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    act(() => field.blur());
    expect([ui.point(0), ui.image(), ui.state.steps]).toEqual([[20, 0], [27.5, 9.25], 1]);
  });

  it("moves by a typed position of the one point it is selected with", () => {
    const ui = mount(drawing(), { kind: "multiple", pointIds: ["p0"], segmentIds: [], imageIds: ["i0"] });
    const [pointX, pointZ] = ui.point(0);
    const field = ui.part(".sketch-point-position input") as HTMLInputElement;
    act(() => {
      field.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, String(pointX + 12));
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => { field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    act(() => field.blur());
    expect([ui.point(0), ui.image(), ui.state.steps]).toEqual([[pointX + 12, pointZ], [19.5, 9.25], 1]);
  });

  it("stays put while it is locked", () => {
    vi.useFakeTimers();
    const ui = mount(drawing({ locked: true }), mixed);
    ui.drag(ui.part(BOX), [10, 10], [20, 10]);
    ui.key("keydown", "ArrowRight");
    ui.key("keyup", "ArrowRight");
    act(() => { vi.advanceTimersByTime(400); });
    expect([ui.point(0), ui.image()]).toEqual([[11, 0], [7.5, 9.25]]);
  });

  it("does not leave a locked outline it is selected with, not even while it is dragged", () => {
    const ui = mount(drawing({}, true), mixed);
    ui.fire(ui.part(BOX), "pointerdown", 10, 10);
    ui.fire(ui.plate(), "pointermove", 30, 10);
    expect(ui.drawnImages()).toEqual([[7.5, 9.25]]);
    ui.fire(ui.plate(), "pointerup", 30, 10);
    expect([ui.point(0), ui.image(), ui.state.steps]).toEqual([[0, 0], [7.5, 9.25], 0]);
  });

  it("lets Duplicate repeat the way of the moved copy, dragged or nudged, in a turned sketch too", () => {
    vi.useFakeTimers();
    const turn = sketchEditTurn({ x: 10, z: -20 }, { x: 0, z: 1 }, { x: -1, z: 0 })!;
    for (const profile of [drawing(), turnedSketchProfile(drawing(), turn, "toPlate")]) {
      const ui = mount(profile, mixed);
      const [x, z] = ui.image();
      ui.duplicate();
      const made = ui.image(1);
      ui.drag(ui.part(BOX), [10, 10], [15, 14]);
      ui.key("keydown", "ArrowRight");
      ui.key("keyup", "ArrowRight");
      act(() => { vi.advanceTimersByTime(400); });
      const step = [made[0] + 6 - x, made[1] + 4 - z];
      expect(ui.image(1)[0] - x).toBeCloseTo(step[0], 6);
      ui.duplicate();
      ui.duplicate();
      expect(ui.state.profile.images).toHaveLength(4);
      expect(ui.image(3)[0] - x).toBeCloseTo(3 * step[0], 6);
      expect(ui.image(3)[1] - z).toBeCloseTo(3 * step[1], 6);
      expect(ui.point(6 + 2 * 4)[0] - ui.point(0)[0]).toBeCloseTo(3 * step[0], 6);
      cleanup?.();
      cleanup = null;
    }
  });
});

describe("Alt and a drag on a picture", () => {
  it("drags off a copy, shown on the way, and Duplicate goes on the same way", () => {
    const ui = mount(drawing(), { kind: "image", id: "i0" });
    ui.fire(ui.part(IMAGE), "pointerdown", 5, 5, { altKey: true });
    ui.fire(ui.plate(), "pointermove", 45, 15, { altKey: true });
    expect(ui.drawnImages()).toEqual([[7.5, 9.25], [47.5, 19.25]]);
    ui.fire(ui.plate(), "pointerup", 45, 15, { altKey: true });
    expect([ui.image(0), ui.image(1), ui.state.steps]).toEqual([[7.5, 9.25], [47.5, 19.25], 1]);
    expect(ui.state.selected).toEqual({ kind: "image", id: ui.state.profile.images![1].id });
    ui.duplicate();
    ui.duplicate();
    expect([ui.image(2), ui.image(3)]).toEqual([[87.5, 29.25], [127.5, 39.25]]);
  });

  it("takes the picture under the pointer, whatever was selected, and keeps to an axis with Shift", () => {
    const ui = mount(drawing(), mixed);
    ui.fire(ui.part(IMAGE), "pointerdown", -5, 5, { altKey: true });
    ui.fire(ui.plate(), "pointermove", 35, 12, { altKey: true, shiftKey: true });
    ui.fire(ui.plate(), "pointerup", 35, 12, { altKey: true, shiftKey: true });
    expect(ui.state.profile.points).toHaveLength(6);
    expect(ui.state.profile.images).toHaveLength(2);
    expect(ui.image(1)).toEqual([47.5, 9.25]);
  });

  it("copies nothing on a click, after Escape, or from a locked picture, which it only selects", () => {
    const ui = mount(drawing(), null);
    ui.drag(ui.part(IMAGE), [5, 5], [5, 5], { altKey: true });
    ui.fire(ui.part(IMAGE), "pointerdown", 5, 5, { altKey: true });
    ui.fire(ui.plate(), "pointermove", 45, 5, { altKey: true });
    ui.key("keydown", "Escape");
    expect(ui.drawnImages()).toHaveLength(1);
    ui.fire(ui.plate(), "pointerup", 45, 5, { altKey: true });
    expect([ui.state.profile.images!.length, ui.state.steps]).toEqual([1, 0]);
    act(() => ui.state.setProfile(drawing({ locked: true })));
    ui.drag(ui.part(IMAGE), [5, 5], [45, 5], { altKey: true });
    expect([ui.state.profile.images!.length, ui.image(), ui.state.steps]).toEqual([1, [7.5, 9.25], 0]);
    expect(ui.state.selected).toEqual({ kind: "image", id: "i0" });
  });

  it("still moves the picture without Alt, also where Alt is only pressed on the way", () => {
    const ui = mount(drawing(), { kind: "image", id: "i0" });
    ui.fire(ui.part(IMAGE), "pointerdown", 5, 5);
    ui.fire(ui.plate(), "pointermove", 25, 5, { altKey: true });
    ui.fire(ui.plate(), "pointerup", 25, 5, { altKey: true });
    expect(ui.state.profile.images).toHaveLength(1);
    expect(ui.image()).toEqual([27.5, 9.25]);
  });
});

describe("the parts of a sketch that move together", () => {
  it("takes the free pictures of a selection of several parts, and no picture otherwise", () => {
    const profile = { images: [picture("a", 0, 0), picture("b", 1, 1, { locked: true }), picture("c", 2, 2)] };
    const ids = (selected: SketchSelection) => sketchSelectionMoveImages(profile, selected).map((image) => image.id);
    expect(ids({ kind: "multiple", pointIds: ["p"], segmentIds: [], imageIds: ["c", "b", "a"] })).toEqual(["a", "c"]);
    expect(ids({ kind: "multiple", pointIds: ["p"], segmentIds: [] })).toEqual([]);
    expect(ids({ kind: "image", id: "a" })).toEqual([]);
    expect(ids(null)).toEqual([]);
  });

  it("takes over only the place of a picture, and leaves the pictures alone without one", () => {
    const profile = drawing();
    const moved = withMovedSketchParts(profile, [{ ...profile.points[0], x: 3 }], [{ id: "i0", x: 1, z: 2 }]);
    expect(moved.points[0].x).toBe(3);
    expect(moved.images).toEqual([{ ...profile.images![0], x: 1, z: 2 }]);
    expect(withMovedSketchParts(profile, []).images).toBe(profile.images);
    expect("images" in withMovedSketchParts({ points: [], segments: [] }, [])).toBe(false);
  });

  it("is what the editor commits, in one change", () => {
    const editor = readFileSync(join(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor).toContain("commitSketchProfile(withMovedSketchParts(sketchProfile, points, images), message, keyRunKey);");
  });
});
