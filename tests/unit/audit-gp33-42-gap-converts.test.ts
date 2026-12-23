// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ArrayPanel } from "@/components/workplane/ArrayPanel";
import { arrayLayerLifts, arrayPatched, arrayWithGap, gridOffsets, rowOffset, type ArraySettings } from "@/lib/shapeArray";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SIZE = { x: 44.6, y: 20, z: 10 };
const size = () => SIZE;
const BASE: ArraySettings = {
  mode: "row", count: 4, rows: 3, layers: 2, spacingX: 49.5, spacingY: 0, spacingZ: 0, rowSpacing: 25, layerSpacing: 15,
  angle: 360, centerX: 0, centerY: 0, rotateCopies: true, rise: 0, radiusChange: 0,
};
/** Where the copies stand, as the editor places them. */
const places = (settings: ArraySettings) => {
  const steps = arrayWithGap(settings, SIZE);
  const spots = settings.mode === "row" ? [1, 2, 3].map((index) => rowOffset(steps, index)) : settings.mode === "grid" ? gridOffsets(steps) : [];
  return [...spots, ...(settings.mode === "row" ? [] : arrayLayerLifts(steps).map((lift) => ({ lift })))].map((spot) =>
    Object.fromEntries(Object.entries(spot).map(([key, value]) => [key, Math.round(value * 1e6) / 1e6 || 0])));
};
const NUMBERS = ["spacingX", "spacingY", "spacingZ", "rowSpacing", "layerSpacing"] as const;
const numbers = (settings: ArraySettings) => NUMBERS.map((key) => settings[key]);

describe("Audit gp33-42: ticking the gap box converts the numbers, the pieces stay", () => {
  it("turns a step of 49.5 with a piece of 44.6 into a gap of 4.9, and back, exactly", () => {
    const gaps = arrayPatched(BASE, { gap: true }, size);
    expect(gaps).toMatchObject({ gap: true, spacingX: 4.9, spacingY: 0, spacingZ: 0, rowSpacing: 5, layerSpacing: 5 });
    expect(arrayPatched(gaps, { gap: false }, size)).toEqual({ ...BASE, gap: false });
  });

  // Every way a step can go: with air, touching, overlapping, on the spot, to either side.
  const STEPS = [49.5, -49.5, 44.6, -44.6, 20, -20, 10, -10, 3, -3, 0, 312.25, 1 / 3];
  it.each(["row", "grid", "circle"] as const)("leaves every piece of a %s where it is, ticked and unticked again", (mode) => {
    for (const x of STEPS) for (const y of STEPS) for (const z of [0, 10, 3, -30]) {
      const before: ArraySettings = { ...BASE, mode, spacingX: x, spacingY: y, spacingZ: z, rowSpacing: y, layerSpacing: x };
      const gaps = arrayPatched(before, { gap: true }, size);
      const back = arrayPatched(gaps, { gap: false }, size);
      const name = `x ${x}, y ${y}, z ${z}`;
      expect(places(gaps), name).toEqual(places(before));
      expect(places(back), name).toEqual(places(before));
      numbers(back).forEach((value, index) => expect(value, `${name}, ${NUMBERS[index]}`).toBeCloseTo(numbers(before)[index]!, 8));
    }
  });

  it("converts the numbers of the modes not shown as well: one box for all of them", () => {
    const gaps = arrayPatched(BASE, { gap: true }, size);
    for (const mode of ["grid", "circle"] as const) {
      expect(places(arrayPatched(gaps, { mode }, size)), mode).toEqual(places({ ...BASE, mode }));
    }
  });

  it("keeps a row's 0 along X in the grid, and gives the old numbers back from there", () => {
    for (const row of [{ spacingX: 0, spacingY: 25, spacingZ: 0 }, { spacingX: 0, spacingY: 0, spacingZ: 12 }]) for (const mode of ["row", "circle"] as const) {
      const before: ArraySettings = { ...BASE, ...row, mode };
      const gaps = arrayPatched(before, { gap: true }, size);
      expect(gaps.spacingX).toBe(0);
      const grid = arrayPatched(gaps, { mode: "grid" }, size);
      expect(places(grid)).toEqual(places({ ...before, mode: "grid" }));
      expect(numbers(arrayPatched(grid, { gap: false }, size))).toEqual(numbers(before));
      expect(numbers(arrayPatched(gaps, { gap: false }, size))).toEqual(numbers(before));
      // A gap typed there counts as one, and a row whose last number goes to 0 has its pieces touching along X, as ever.
      expect(arrayWithGap(arrayPatched(grid, { spacingX: 2 }, size), SIZE).spacingX).toBe(46.6);
      expect(arrayWithGap(arrayPatched(gaps, { mode: "row", spacingY: 0, spacingZ: 0 }, size), SIZE)).toMatchObject({ spacingX: 44.6, spacingY: 0, spacingZ: 0 });
    }
  });

  it("shows an overlap with the opposite sign, and takes a number typed for it as any other", () => {
    expect(arrayPatched({ ...BASE, spacingX: 50, spacingZ: -3 }, { gap: true }, size).spacingZ).toBe(7);
    const stairs = arrayPatched({ ...BASE, spacingX: 50, spacingZ: 3 }, { gap: true }, size);
    expect(stairs.spacingZ).toBe(-7);
    expect(arrayWithGap(stairs, SIZE).spacingZ).toBe(3);
    // Another number changed: the overlap stays.
    const wider = arrayPatched(stairs, { spacingX: 8 }, size);
    expect(arrayWithGap(wider, SIZE)).toMatchObject({ spacingX: 52.6, spacingZ: 3 });
    // The number itself: its sign is its way again, as the guide says it.
    expect(arrayWithGap(arrayPatched(wider, { spacingZ: -2 }, size), SIZE).spacingZ).toBe(-12);
    expect(arrayWithGap(arrayPatched(wider, { spacingZ: 2 }, size), SIZE).spacingZ).toBe(12);
    expect(arrayWithGap(arrayPatched(wider, { spacingZ: 0 }, size), SIZE).spacingZ).toBe(0);
  });

  it("keeps the numbers a change brings along: Off after a spread over a body, whose rows and layers were gaps", () => {
    const spread = { ...arrayPatched(BASE, { gap: true }, size), fit: { axis: "x" as const, bodyId: "plate" } };
    const off = arrayPatched(spread, { fit: null, gap: false, spacingX: 60, spacingY: 0, spacingZ: 0 }, size);
    expect(off).toMatchObject({ gap: false, spacingX: 60, rowSpacing: 25, layerSpacing: 15 });
  });

  it("is what the editor does with every change of the window", () => {
    const editor = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor.includes("current ? arrayPatched(current, patch, () => arrayPieceSize(selectedShapes)) : current")).toBe(true);
    // The assistant's command says steps or gaps itself and converts nothing.
    const start = editor.indexOf('if (command.action === "array_objects") {');
    expect(start).toBeGreaterThan(0);
    expect(editor.slice(start, editor.indexOf("\n      if (command.action === ", start + 10)).includes("arrayPatched")).toBe(false);
  });

  describe("in the window", () => {
    let root: Root | null = null;
    let host: HTMLDivElement | null = null;
    let settings: ArraySettings;
    afterEach(() => {
      act(() => root?.unmount());
      host?.remove();
    });
    function open(start: ArraySettings, workspace: Partial<WorkplaneWorkspaceSettings> = {}) {
      host = document.body.appendChild(document.createElement("div"));
      root = createRoot(host);
      const nothing = () => undefined;
      const Window = () => {
        const [state, setState] = useState(start);
        settings = state;
        return createElement(ArrayPanel, {
          targetName: "Box", settings: state, workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, ...workspace }, plateCenter: { x: 0, y: 0 }, pivotSet: false,
          fitBody: null, fitGap: null, fitGapMax: 0, onFitGap: nothing, onApply: nothing, onCancel: nothing,
          onChange: (patch) => setState((current) => arrayPatched(current, patch, size)),
        });
      };
      act(() => root!.render(createElement(Window)));
    }
    const box = () => [...host!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')][1]!;
    const fields = () => [...host!.querySelectorAll<HTMLInputElement>('input:not([type="checkbox"]):not([type="range"])')];
    /** The fields of X, Y and Z, after the count. */
    const shown = () => fields().slice(1, 4).map((field) => field.value);
    const type = (field: HTMLInputElement, text: string) => {
      act(() => field.focus());
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, text);
        field.dispatchEvent(new Event("input", { bubbles: true }));
      });
    };

    it("shows the converted numbers, and never a minus before a 0", () => {
      open({ ...BASE, spacingY: -20 });
      const before = shown();
      act(() => box().click());
      expect(box().checked).toBe(true);
      expect(shown().map(Number)).toEqual([4.9, 0, 0]);
      expect(shown().some((text) => /^-0/.test(text))).toBe(false);
      expect(arrayWithGap(settings, SIZE).spacingY).toBe(-20);
      act(() => box().click());
      expect(shown()).toEqual(before);
    });

    it("counts in inches too, and a formula just typed is taken over before the tick", () => {
      open(BASE, { units: "Imperial", scale: "1:1 (inches)" });
      type(fields()[1]!, "1+1");
      act(() => fields()[1]!.blur());
      expect(settings.spacingX).toBeCloseTo(50.8, 6);
      act(() => box().click());
      expect(settings.spacingX).toBeCloseTo(6.2, 6);
      expect(Number(shown()[0])).toBeCloseTo(6.2 / 25.4, 2);
      type(fields()[1]!, "1/4");
      act(() => fields()[1]!.blur());
      expect(arrayWithGap(settings, SIZE).spacingX).toBeCloseTo(44.6 + 6.35, 6);
    });
  });
});
