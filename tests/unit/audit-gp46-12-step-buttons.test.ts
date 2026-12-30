// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RangeProperty, ShapeInspector, SelectionInspector } from "@/components/workplane/ShapeInspector";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { OPEN_GRID_PITCH } from "@/lib/skadisGeometry";
import { stepButtonBaseStep } from "@/lib/wheelValueStep";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  vi.useRealTimers();
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function mount(el: ReturnType<typeof createElement>) {
  if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(el));
  return host;
}

function rerender(el: ReturnType<typeof createElement>) {
  act(() => root!.render(el));
}

function ptr(type: string, init: Record<string, unknown> = {}) {
  const Ctor = typeof PointerEvent !== "undefined" ? PointerEvent : MouseEvent;
  const ev = new Ctor(type, { bubbles: true, cancelable: true, button: 0, ...init });
  if (typeof (ev as { pointerId?: number }).pointerId !== "number") Object.defineProperty(ev, "pointerId", { value: init.pointerId ?? 1 });
  if (typeof (ev as { pointerType?: string }).pointerType !== "string") Object.defineProperty(ev, "pointerType", { value: init.pointerType ?? "mouse" });
  return ev;
}

function typeIn(input: HTMLInputElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const WS_MM: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, showFieldStepButtons: true };
const WS_CM: WorkplaneWorkspaceSettings = { ...WS_MM, units: "Metric (Default)", scale: "1:10 (centimeters)" };
const WS_IN_DEC: WorkplaneWorkspaceSettings = { ...WS_MM, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" };

function renderInspector(shape: WorkplaneShape, ws: WorkplaneWorkspaceSettings, onShape: (next: WorkplaneShape) => void) {
  return createElement(ShapeInspector, {
    shape,
    snap: 1,
    snapOpen: false,
    workspace: ws,
    onUpdate: (patch, opts) => {
      onShape(canonicalizeShape({ ...shape, ...patchFromInspector(shape, patch, opts, false, null, undefined, false) }));
    },
    onSnapChange: vi.fn(),
    onSnapOpenChange: vi.fn(),
  });
}

describe("Audit gp46-12: step buttons at number fields (#3209)", () => {
  it("disables dead limit buttons on brickArm (2x2 corner), brick-gear brickLength (2), and default 1-slot skadisHookCount", () => {
    const brickCorner = libraryShapeAssets.find((a) => a.id === "brick-corner")!;
    const cornerShape = canonicalizeShape({ ...makeShapeFromAsset(brickCorner), id: "c1" });
    const c = mount(renderInspector(cornerShape, WS_MM, () => {}));
    const armInc = c.querySelector<HTMLButtonElement>('label.range-property[data-property="brickArm"] .range-step-increase')!;
    expect(armInc.disabled).toBe(true);

    const brickGear = libraryShapeAssets.find((a) => a.id === "brick-gear")!;
    const gearShape = canonicalizeShape({ ...makeShapeFromAsset(brickGear), id: "g1" });
    rerender(renderInspector(gearShape, WS_MM, () => {}));
    const gearDec = c.querySelector<HTMLButtonElement>('label.range-property[data-property="brickLength"] .range-step-decrease')!;
    expect(gearDec.disabled).toBe(true);

    const skadisAsset = toolbarShapeAssets.find((a) => a.kind === "skadis")!;
    const skadisHook = canonicalizeShape({ ...makeShapeFromAsset(skadisAsset), id: "s1" });
    rerender(renderInspector(skadisHook, WS_MM, () => {}));
    const hookDec = c.querySelector<HTMLButtonElement>('label.range-property[data-property="skadisHookCount"] .range-step-decrease')!;
    expect(hookDec.disabled).toBe(true);
  });

  it("round-trips + then - back to 0 across gaps on eggHole, hingeKnuckleWidth, and gridfinityLabelFrontLength", () => {
    const cases: Array<{ assetId: string; prop: string; patch?: Partial<WorkplaneShape>; jumpedTo: string }> = [
      { assetId: "egg", prop: "eggHole", jumpedTo: "0.50" },
      { assetId: "hinge", prop: "hingeKnuckleWidth", jumpedTo: "1.00" },
      { assetId: "gridfinity", prop: "gridfinityLabelFrontLength", patch: { gridfinityType: "bin", gridfinityLabelFront: true }, jumpedTo: "10" },
    ];
    for (const entry of cases) {
      const asset = toolbarShapeAssets.find((a) => a.id === entry.assetId)!;
      let current = canonicalizeShape({ ...makeShapeFromAsset(asset), id: `gap-${entry.assetId}`, ...entry.patch });
      const c = mount(renderInspector(current, WS_MM, (next) => { current = next; }));
      const rowSel = `label.range-property[data-property="${entry.prop}"]`;
      const before = c.querySelector<HTMLInputElement>(`${rowSel} input[type="text"]`)!.value;
      expect(Number.parseFloat(before)).toBe(0);

      act(() => { c.querySelector<HTMLButtonElement>(`${rowSel} .range-step-increase`)!.click(); });
      rerender(renderInspector(current, WS_MM, (next) => { current = next; }));
      expect(c.querySelector<HTMLInputElement>(`${rowSel} input[type="text"]`)!.value).toBe(entry.jumpedTo);

      act(() => { c.querySelector<HTMLButtonElement>(`${rowSel} .range-step-decrease`)!.click(); });
      rerender(renderInspector(current, WS_MM, (next) => { current = next; }));
      expect(c.querySelector<HTMLInputElement>(`${rowSel} input[type="text"]`)!.value).toBe(before);

      act(() => root?.unmount()); host?.remove(); root = null; host = null;
    }
  });

  it("propagates stepFixed in SelectionInspector so multi-selected OpenGrid boards step by pitch", () => {
    const skadisAsset = toolbarShapeAssets.find((a) => a.kind === "skadis")!;
    const og1 = canonicalizeShape({ ...makeShapeFromAsset(skadisAsset), id: "og-1", skadisPart: "openGrid", width: OPEN_GRID_PITCH * 4, height: OPEN_GRID_PITCH * 4 });
    let pair: WorkplaneShape[] = [og1, { ...og1, id: "og-2" }];
    const renderSel = () => createElement(SelectionInspector, {
      shapes: pair,
      workspace: WS_MM,
      snap: 1,
      snapOpen: false,
      onSnapChange: vi.fn(),
      onSnapOpenChange: vi.fn(),
      onSetHole: vi.fn(),
      onSetColor: vi.fn(),
      onToggleLocked: vi.fn(),
      onResizeParts: (changes) => {
        pair = pair.map((s) => {
          const ch = changes.find((x) => x.id === s.id);
          return ch ? canonicalizeShape({ ...s, ...patchFromInspector(s, ch.patch, ch.options, false, null, undefined, false) }) : s;
        });
      },
    });
    const c = mount(renderSel());
    act(() => { c.querySelector<HTMLButtonElement>('label.range-property[data-property="width"] .range-step-increase')!.click(); });
    rerender(renderSel());
    expect(pair[0].width).toBe(OPEN_GRID_PITCH * 5);
    expect(pair[1].width).toBe(OPEN_GRID_PITCH * 5);
  });

  it("keeps stepButtonBaseStep visible in cm and decimal inches without shrinking below display precision", () => {
    // 0.1 mm explicit step on a 100 mm thread diameter in decimal inches (2 decimals) must step by 0.01 in, not 0.003937 in.
    expect(stepButtonBaseStep({ isLength: true, min: 0.08, max: 3.94, controlStep: 0.1 / 25.4, explicitStep: 0.1, unit: "in", inchFractions: false, accuracy: 2 })).toBe(0.01);
    // 0.05 mm explicit step in cm (2 decimals) must step by 0.01 cm (0.1 mm), not 0.005 cm.
    expect(stepButtonBaseStep({ isLength: true, min: 0.04, max: 0.4, controlStep: 0.005, explicitStep: 0.05, unit: "cm", accuracy: 2 })).toBe(0.01);
    // At 3 decimals on a short range, finer steps still work.
    expect(stepButtonBaseStep({ isLength: true, min: 0.01, max: 0.15, controlStep: 0.005, explicitStep: 0.05, unit: "cm", accuracy: 3 })).toBe(0.005);

    const threadAsset = toolbarShapeAssets.find((a) => a.kind === "thread")!;
    let thread = canonicalizeShape({ ...makeShapeFromAsset(threadAsset), id: "th-1" });
    const c = mount(renderInspector(thread, WS_IN_DEC, (next) => { thread = next; }));
    const beforeIn = c.querySelector<HTMLInputElement>('label.range-property[data-property="diameter"] input[type="text"]')!.value;
    act(() => { c.querySelector<HTMLButtonElement>('label.range-property[data-property="diameter"] .range-step-increase')!.click(); });
    rerender(renderInspector(thread, WS_IN_DEC, (next) => { thread = next; }));
    const afterIn = c.querySelector<HTMLInputElement>('label.range-property[data-property="diameter"] input[type="text"]')!.value;
    expect(afterIn).not.toBe(beforeIn);
    act(() => { c.querySelector<HTMLButtonElement>('label.range-property[data-property="diameter"] .range-step-decrease')!.click(); });
    rerender(renderInspector(thread, WS_IN_DEC, (next) => { thread = next; }));
    expect(c.querySelector<HTMLInputElement>('label.range-property[data-property="diameter"] input[type="text"]')!.value).toBe(beforeIn);

    const gfAsset = toolbarShapeAssets.find((a) => a.kind === "gridfinity")!;
    let gf = canonicalizeShape({ ...makeShapeFromAsset(gfAsset), id: "gf-1" });
    rerender(renderInspector(gf, WS_CM, (next) => { gf = next; }));
    const beforeCm = c.querySelector<HTMLInputElement>('label.range-property[data-property="gridfinityWallThickness"] input[type="text"]')!.value;
    act(() => { c.querySelector<HTMLButtonElement>('label.range-property[data-property="gridfinityWallThickness"] .range-step-increase')!.click(); });
    rerender(renderInspector(gf, WS_CM, (next) => { gf = next; }));
    expect(c.querySelector<HTMLInputElement>('label.range-property[data-property="gridfinityWallThickness"] input[type="text"]')!.value).not.toBe(beforeCm);
  });

  it("blocks concurrent second-row holds, stops on off-button touch move / ancestor scroll / Escape / external Undo, fixes Shift on stepFixed, and resolves % drafts", () => {
    // 1. Second finger on another row cannot start a competing hold or split undo
    vi.useFakeTimers();
    let active = false;
    const outsideInteraction: number[] = [];
    function TwoRows() {
      const [w, setW] = useState(20);
      const [h, setH] = useState(30);
      return createElement("div", null,
        createElement(RangeProperty, { id: "width", label: "Width", value: w, min: 1, max: 200, workspace: WS_MM, onChange: (n: number) => { if (!active) outsideInteraction.push(n); setW(n); }, onInteractionActiveChange: (a: boolean) => { active = a; } }),
        createElement(RangeProperty, { id: "height", label: "Height", value: h, min: 1, max: 200, workspace: WS_MM, onChange: (n: number) => { if (!active) outsideInteraction.push(n); setH(n); }, onInteractionActiveChange: (a: boolean) => { active = a; } }),
      );
    }
    const c1 = mount(createElement(TwoRows));
    const incs = c1.querySelectorAll<HTMLButtonElement>(".range-step-increase");
    act(() => { incs[0].dispatchEvent(ptr("pointerdown", { pointerId: 1, pointerType: "touch" })); });
    act(() => { incs[1].dispatchEvent(ptr("pointerdown", { pointerId: 2, pointerType: "touch" })); });
    act(() => { vi.advanceTimersByTime(600); });
    act(() => { window.dispatchEvent(ptr("pointerup", { pointerId: 1, pointerType: "touch" })); });
    act(() => { vi.advanceTimersByTime(600); });
    act(() => { window.dispatchEvent(ptr("pointerup", { pointerId: 2, pointerType: "touch" })); });
    expect(outsideInteraction).toEqual([]);
    act(() => root?.unmount()); host?.remove(); root = null; host = null;

    // 2. Touch move off button (window), ancestor scroll, Escape, and external Undo all stop repeat
    const vals: number[] = [];
    let setVal!: (n: number) => void;
    function Undoable() {
      const [v, setV] = useState(20);
      setVal = setV;
      return createElement("div", { className: "scroll-box" },
        createElement(RangeProperty, { id: "width", label: "Width", value: v, min: 1, max: 200, workspace: WS_MM, onChange: (n: number) => { vals.push(n); setV(n); } }),
      );
    }
    const c2 = mount(createElement(Undoable));
    const inc = c2.querySelector<HTMLButtonElement>(".range-step-increase")!;

    // Touch move on window > 10px
    act(() => { inc.dispatchEvent(ptr("pointerdown", { pointerId: 5, pointerType: "touch", clientX: 10, clientY: 10 })); });
    act(() => { window.dispatchEvent(ptr("pointermove", { pointerId: 5, pointerType: "touch", clientX: 10, clientY: 30 })); });
    act(() => { vi.advanceTimersByTime(700); });
    expect(vals.length).toBe(1);
    act(() => { window.dispatchEvent(ptr("pointerup", { pointerId: 5, pointerType: "touch" })); });

    // Ancestor scroll
    vals.length = 0;
    act(() => { inc.dispatchEvent(ptr("pointerdown", { pointerId: 6, pointerType: "touch", clientX: 10, clientY: 10 })); });
    act(() => { c2.firstElementChild!.dispatchEvent(new Event("scroll", { bubbles: false })); });
    act(() => { vi.advanceTimersByTime(700); });
    expect(vals.length).toBe(1);
    act(() => { window.dispatchEvent(ptr("pointerup", { pointerId: 6, pointerType: "touch" })); });

    // Escape
    vals.length = 0;
    act(() => { inc.dispatchEvent(ptr("pointerdown", { pointerId: 7 })); });
    act(() => { vi.advanceTimersByTime(500); });
    const countBeforeEsc = vals.length;
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    act(() => { vi.advanceTimersByTime(600); });
    expect(vals.length).toBe(countBeforeEsc);
    act(() => { window.dispatchEvent(ptr("pointerup", { pointerId: 7 })); });

    // External Undo while held
    vals.length = 0;
    act(() => { inc.dispatchEvent(ptr("pointerdown", { pointerId: 8 })); });
    act(() => { vi.advanceTimersByTime(600); });
    const countBeforeUndo = vals.length;
    act(() => { setVal(15); });
    act(() => { vi.advanceTimersByTime(600); });
    expect(vals.length).toBe(countBeforeUndo);
    act(() => { window.dispatchEvent(ptr("pointerup", { pointerId: 8 })); });
    vi.useRealTimers();
    act(() => root?.unmount()); host?.remove(); root = null; host = null;

    // 3. Shift+click on stepFixed OpenGrid width steps by 10 pitches, not dead 1 mm snap grid
    const skadisAsset = toolbarShapeAssets.find((a) => a.kind === "skadis")!;
    let og = canonicalizeShape({ ...makeShapeFromAsset(skadisAsset), id: "og-shift", skadisPart: "openGrid", width: OPEN_GRID_PITCH * 4, height: OPEN_GRID_PITCH * 4 });
    const c3 = mount(renderInspector(og, WS_MM, (next) => { og = next; }));
    const ogInc = c3.querySelector<HTMLButtonElement>('label.range-property[data-property="width"] .range-step-increase')!;
    act(() => { ogInc.dispatchEvent(ptr("pointerdown", { shiftKey: true, pointerId: 9 })); });
    act(() => { window.dispatchEvent(ptr("pointerup", { pointerId: 9 })); });
    expect(og.width).toBe(OPEN_GRID_PITCH * 14);
    act(() => root?.unmount()); host?.remove(); root = null; host = null;

    // 4. Relative percent draft "50%" in focused width=40 steps from 20 -> 20.1
    const pctVals: number[] = [];
    const c4 = mount(createElement(RangeProperty, { id: "width", label: "Width", value: 40, min: 1, max: 200, workspace: WS_MM, onChange: (n: number) => pctVals.push(n) }));
    const input = c4.querySelector<HTMLInputElement>('input[type="text"]')!;
    const pctInc = c4.querySelector<HTMLButtonElement>(".range-step-increase")!;
    act(() => input.focus());
    typeIn(input, "50%");
    act(() => { pctInc.dispatchEvent(ptr("pointerdown", { pointerId: 10 })); });
    act(() => { window.dispatchEvent(ptr("pointerup", { pointerId: 10 })); });
    expect(pctVals).toEqual([20.1]);
  });

  it("uses flex-basis: min-content with min-width: 0 on step-button labels so ultra-long words do not overflow narrow panels", () => {
    const css = fs.readFileSync(path.resolve(__dirname, "../../apps/web/src/app/globals.css"), "utf8");
    const anchor = css.indexOf(".range-property-header.has-step-buttons .range-property-name");
    expect(anchor).toBeGreaterThan(-1);
    const block = css.slice(anchor, css.indexOf("}", anchor) + 1);
    expect(block).toContain("flex: 1 1 min-content;");
    expect(block).toContain("min-width: 0;");
    expect(block).toContain("overflow-wrap: break-word;");
  });
});
