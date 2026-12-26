// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as inspector from "@/components/workplane/ShapeInspector";
import type { ShapeInspectorUpdateOptions } from "@/components/workplane/ShapeInspector";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { loftMiddleRange } from "@/lib/loftGeometry";
import * as catalog from "@/lib/shapeCatalog";
import { shapeHasNarrow, shapeHasSlope } from "@/lib/slopeAlong";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { ShapeCustomization, WorkplaneShape } from "@/types/layerling";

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

const asset = (id: string) => (Object.values(catalog) as unknown[]).flatMap((entry) => (Array.isArray(entry) ? entry : [entry])).find((entry) => (entry as { id?: string; kind?: string } | null)?.id === id && (entry as { kind?: string }).kind) as Parameters<typeof catalog.makeShapeFromAsset>[0];
const make = (id: string, fields: ShapeCustomization = {}, patch: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...catalog.makeShapeFromAsset(asset(id), undefined, fields), id: "part", ...patch } as WorkplaneShape);

function open(start: WorkplaneShape, lock = false, saved: typeof DEFAULT_WORKPLANE_WORKSPACE.shapeCustomizations = {}, ws: Partial<typeof DEFAULT_WORKPLANE_WORKSPACE> = {}) {
  if (root) close();
  latest = start;
  function Panel() {
    const [shape, setShape] = useState(start);
    latest = shape;
    return createElement(inspector.ShapeInspector, {
      shape, snap: 1, snapOpen: false, workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, ...ws, shapeCustomizations: saved },
      onUpdate: (patch: Partial<WorkplaneShape>, options?: ShapeInspectorUpdateOptions) => setShape((now) => canonicalizeShape({ ...now, ...patchFromInspector(now, patch, options, lock, null) } as WorkplaneShape)),
      onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
    });
  }
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(Panel)));
  for (const header of host.querySelectorAll<HTMLElement>('.property-card-header[aria-expanded="false"], .property-section-header[aria-expanded="false"]')) act(() => header.click());
}

const setValue = (input: HTMLInputElement | HTMLSelectElement, value: string) => {
  const proto = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(input, value);
};
const field = (id: string) => host!.querySelector<HTMLInputElement>(`label.range-property[data-property="${id}"] input[type="text"]`)!;
const slider = (id: string) => host!.querySelector<HTMLInputElement>(`label.range-property[data-property="${id}"] input[type="range"]`)!;
function write(id: string, value: string) {
  const input = field(id);
  act(() => input.focus());
  act(() => {
    setValue(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return input;
}
function type(id: string, value: string) {
  const input = write(id, value);
  act(() => input.blur());
}
function choose(value: string, label?: string) {
  const select = [...host!.querySelectorAll<HTMLSelectElement>("label.select-property select")].find((entry) => [...entry.options].some((option) => option.value === value) && (!label || entry.closest("label")!.textContent!.startsWith(label)))!;
  act(() => {
    setValue(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
const size = () => [latest.width, latest.depth, latest.height].map((value) => Math.round(value * 1000) / 1000);
const arrows = () => [...host!.querySelectorAll<HTMLElement>(".property-reset")].map((entry) => entry.closest<HTMLElement>("[data-property]")?.dataset.property ?? entry.parentElement!.textContent!);
const pressReset = (id: string) => {
  const arrow = host!.querySelector<HTMLElement>(`[data-property="${id}"] .property-reset`);
  if (arrow) act(() => arrow.click());
  return Boolean(arrow);
};

describe("audit gp35-50 (1): loftMiddleRange keeps close neighbours and low bodies keep a valid height range", () => {
  const section = (at: number, width: number) => ({ at, outline: "round" as const, width, depth: width, corner: 0, sides: 6, offsetX: 0, offsetZ: 0 });

  it("keeps all three sections when editing a section squeezed within normalizeLoftMiddles tolerance", () => {
    const middles = [section(0.5, 10), section(0.5099999992, 20), section(0.5199999984, 30)];
    expect(loftMiddleRange(middles, 1)).toEqual({ min: 0.5099999992, max: 0.5099999992 });
    open(make("loft", {}, { width: 40, depth: 40, height: 40, loftBottomLip: 0, loftTopLip: 0, loftSections: middles }));
    choose("1", "Section");
    type("loftSectionHeight", "25");
    expect(latest.loftSections!.map((entry) => entry.width)).toEqual([10, 20, 30]);
    expect(latest.loftSections![1].at).toBeCloseTo(0.5099999992, 9);
  });

  it("does not invert loftSectionHeight on a 1 mm tall loft and moves section 0 down when a lower value is typed", () => {
    open(make("loft", {}, { width: 40, depth: 40, height: 1, loftBottomLip: 0, loftTopLip: 0, loftSections: [section(0.05, 12), section(0.08, 24)] }));
    const rangeSlider = slider("loftSectionHeight");
    expect(Number(rangeSlider.min)).toBeLessThanOrEqual(Number(field("loftSectionHeight").value));
    expect(Number(field("loftSectionHeight").value)).toBeCloseTo(0.05, 2);
    expect(Number(rangeSlider.min)).toBeLessThanOrEqual(Number(rangeSlider.max));
    type("loftSectionHeight", "0.02");
    expect(latest.loftSections![0].at).toBeCloseTo(0.02, 6);
    expect(latest.loftSections!.map((entry) => entry.width)).toEqual([12, 24]);
  });

  it("shows section 0's true height when 12 sections share a 1 mm tall loft", () => {
    const twelve = Array.from({ length: 12 }, (_, k) => section((k + 1) / 16, 10 + k));
    open(make("loft", {}, { width: 40, depth: 40, height: 1, loftBottomLip: 0, loftTopLip: 0, loftSections: twelve }));
    expect(Number(field("loftSectionHeight").value)).toBeCloseTo(0.06, 2);
    expect(Number(slider("loftSectionHeight").min)).toBeLessThanOrEqual(Number(field("loftSectionHeight").value));
  });
});

describe("audit gp35-50 (2): SKADIS board and plate thickness do not rescale other axes under Keep proportions", () => {
  it("keeps flush and standard T-clip type and width when board thickness changes with Keep proportions on", () => {
    open(make("skadisTClip"), true);
    choose("flush");
    const flushWidth = latest.width;
    type("skadisTClipBoard", "9");
    expect(latest.width).toBeCloseTo(flushWidth, 3);
    expect(Number(field("skadisTClipBoard").value)).toBeCloseTo(9, 2);

    open(make("skadisTClip"), false);
    type("skadisTClipBoard", "10");
    const stdWidth = latest.width;
    const stdAt10 = latest;
    open(stdAt10, true);
    type("skadisTClipBoard", "5");
    expect(latest.width).toBeCloseTo(stdWidth, 3);
    expect(Number(field("skadisTClipBoard").value)).toBeCloseTo(5, 2);
  });

  it.each([
    ["skadisRail", "skadisRailDepth", "10"],
    ["skadisEdgeJoiner", "skadisJoinerPlate", "6"],
    ["skadisJoiner", "skadisJoinerPlate", "6"],
  ] as const)("%s %s keeps width and height under Keep proportions", (id, prop, value) => {
    const start = make(id);
    open(start, false);
    type(prop, value);
    const free = size();
    open(start, true);
    type(prop, value);
    expect(size()).toEqual(free);
  });
});

describe("audit gp35-50 (3): slopeEndOf and narrowEndOf clear stale values above full and narrowSide clears rounded full", () => {
  it("clears slopeEnd stored above height when slopeSide changes so growing height does not create a slope", () => {
    open(make("box", {}, { width: 20, depth: 20, height: 15, slopeEnd: 20 }));
    choose("left", "Lower");
    expect(latest.slopeEnd).toBeUndefined();
    type("height", "40");
    expect(shapeHasSlope(latest)).toBe(false);
  });

  it("clears narrowEnd stored above full width when narrowStart changes so growing width does not create a narrowing", () => {
    open(make("box", {}, { width: 20, depth: 20, height: 20, narrowEnd: 25 }));
    type("narrowStart", "30");
    expect(latest.narrowEnd).toBeUndefined();
    type("width", "40");
    expect(shapeHasNarrow(latest)).toBe(false);
  });

  it("clears narrowEnd when switching narrowSide rounds the scaled value up to full width", () => {
    open(make("box", {}, { width: 1000, depth: 20, height: 20, narrowSide: "back", narrowEnd: 999.9 }));
    choose("left", "Narrow");
    expect(latest.narrowEnd).toBeUndefined();
    type("length", "40");
    expect(shapeHasNarrow(latest)).toBe(false);
  });
});

describe("audit gp35-50 (4): coil spring reset arrows do not point to saved flat or spiral spring defaults", () => {
  it.each([
    ["flat", { springForm: "flat" as const, width: 60, depth: 16, height: 4, springTurns: 4, springWire: 2 }],
    ["spiral", { springForm: "flat" as const, springPattern: "spiral" as const, width: 50, depth: 50, height: 4, springTurns: 4, springWire: 2 }],
  ])("a coil spring with a saved %s spring default only shows a reset arrow on Form", (_name, saved) => {
    open(make("spring", saved), false, { spring: saved });
    choose("coil");
    expect(latest.springForm).toBeUndefined();
    expect(arrows().filter((name) => !name.startsWith("Form"))).toEqual([]);
  });

  it("preserves a saved flat spring pattern as its own default", () => {
    const saved = { springForm: "flat" as const, springPattern: "zigzag" as const };
    open(make("spring", saved), false, { spring: saved });
    expect(arrows()).toEqual([]);
  });
});

describe("audit gp35-50 (5): no dead reset arrows on starInnerSize, eggCrackWidth, portPreset or threadSize", () => {
  it("hides the starInnerSize reset arrow when the default exceeds the star's outer size", () => {
    open(make("star", {}, { width: 10, depth: 10, starInnerSize: 9.9 }));
    expect(arrows()).not.toContain("starInnerSize");
  });

  it("hides the eggCrackWidth reset arrow when a saved default exceeds the crack width limit", () => {
    const saved = { eggCrackWidth: 8 };
    open(make("egg", { eggWidth: 25, eggHeight: 35, eggParts: "crack", ...saved }), false, { egg: saved });
    expect(arrows()).not.toContain("eggCrackWidth");
  });

  it("hides the portPreset reset arrow when saved port defaults resolve to Custom", () => {
    const saved = { width: 15 };
    open(make("port", saved), false, { port: saved });
    choose("usbC");
    const select = [...host!.querySelectorAll<HTMLSelectElement>("label.select-property select")].find((entry) => entry.value === "usbC")!;
    expect(select.closest("label")!.querySelector(".property-reset")).toBeNull();
  });

  it("hides the threadSize reset arrow when saved thread defaults resolve to Custom", () => {
    const saved = { threadDiameter: 7.5 };
    open(make("thread", saved), false, { thread: saved });
    choose("M8");
    const select = [...host!.querySelectorAll<HTMLSelectElement>("label.select-property select")].find((entry) => entry.value === "M8")!;
    expect(select.closest("label")!.querySelector(".property-reset")).toBeNull();
  });
});

describe("audit gp35-50 (6): a fresh rope pulley has no GT2 flange or hub reset arrows", () => {
  it("only shows a reset arrow on Groove for a new rope pulley", () => {
    open(make("ropePulley"));
    expect(arrows().filter((name) => !name.startsWith("Groove"))).toEqual([]);
  });

  it("resets a changed rope pulley flange back to 1.5 mm rather than GT2's 1 mm", () => {
    open(make("ropePulley"));
    type("pulleyFlange", "2.5");
    expect(pressReset("pulleyFlange")).toBe(true);
    expect(latest.pulleyFlange).toBeCloseTo(1.5, 6);
  });
});

describe("audit gp35-50 (7): RangeProperty drops its arrow-stepped draft when disabled", () => {
  const props = { id: "frenchCleatAngle", label: "Angle", min: 30, max: 60, step: 1, workspace: DEFAULT_WORKPLANE_WORKSPACE, onChange: vi.fn() };
  const show = (value: number, disabled: boolean) => act(() => root!.render(createElement(inspector.RangeProperty, { ...props, value, disabled })));
  const input = () => host!.querySelector<HTMLInputElement>('input[type="text"]')!;
  const start = () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    show(45, false);
    act(() => input().focus());
  };

  it("shows the undone value after ArrowUp triggers a disabled -> enabled cycle", () => {
    start();
    act(() => { input().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); });
    show(46, true);
    show(46, false);
    show(45, false);
    expect(Number(input().value)).toBe(45);
  });

  it("keeps half-typed text across a disabled -> enabled cycle", () => {
    start();
    act(() => {
      setValue(input(), "5");
      input().dispatchEvent(new Event("input", { bubbles: true }));
    });
    show(45, true);
    show(45, false);
    expect(input().value).toBe("5");
  });
});

describe("audit gp35-50 (8): skadisScrewSpacing steps cleanly across its 0..60 mm gap without jumping on blur", () => {
  it.each([
    ["mm", { units: "Metric (Default)" as const, scale: "1:1 (millimeters)" }, "60"],
    ["cm", { units: "Metric (Default)" as const, scale: "1:10 (centimeters)" }, "6"],
    ["in-dec", { units: "Imperial" as const, scale: "1:1 (inches)", inchFormat: "decimal" as const }, "2.36"],
    ["in-frac", { units: "Imperial" as const, scale: "1:1 (inches)", inchFormat: "fraction" as const }, "2 23/64"],
  ])("ArrowUp from 0 in %s shows %s immediately and stays the same on blur", (_label, ws, expected) => {
    open(make("skadisBoard"), false, {}, ws);
    const input = field("skadisScrewSpacing");
    act(() => input.focus());
    act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); });
    expect(input.value).toBe(expected);
    act(() => input.blur());
    expect(field("skadisScrewSpacing").value).toBe(expected);
    expect(latest.skadisScrewSpacing).toBe(60);
  });

  it("ArrowDown from 60 mm shows 0 immediately", () => {
    open(make("skadisBoard", { skadisScrewSpacing: 60 }));
    const input = field("skadisScrewSpacing");
    act(() => input.focus());
    act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })); });
    expect(input.value).toBe("0");
    act(() => input.blur());
    expect(latest.skadisScrewSpacing).toBeUndefined();
  });
});

describe("audit gp35-50 (9): clamped *Width and *Length rows do not step past max or keep dead reset arrows", () => {
  it("keeps skadisLabelWidth at its max on ArrowUp (mm and fractional inch) and hides dead reset arrows", () => {
    const saved = { skadisLabelWidth: 100 };
    open(make("skadisBin", saved, { skadisLabel: true }), false, { skadis: saved });
    expect(arrows()).not.toContain("skadisLabelWidth");
    const input = field("skadisLabelWidth");
    const maxShown = input.value;
    act(() => input.focus());
    act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); });
    expect(input.value).toBe(maxShown);
    act(() => input.blur());
    expect(field("skadisLabelWidth").value).toBe(maxShown);

    open(make("skadisBin", {}, { skadisLabel: true }), false, {}, { units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction" });
    const fracInput = field("skadisLabelWidth");
    const fracMax = fracInput.value;
    act(() => fracInput.focus());
    act(() => { fracInput.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); });
    expect(fracInput.value).toBe(fracMax);
  });

  it("keeps pipeClampSlotWidth and skadisNotchWidth at their clamped max on ArrowUp", () => {
    open(make("pipeClamp", { pipeClampSlots: true, pipeClampSlotWidth: 6 }));
    const slotInput = field("pipeClampSlotWidth");
    act(() => slotInput.focus());
    act(() => { slotInput.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); });
    expect(Number(slotInput.value)).toBe(6);

    open(make("skadisBin", {}, { skadisNotchLeft: true, skadisNotchWidth: 400 }));
    const notchInput = field("skadisNotchWidth");
    act(() => notchInput.focus());
    act(() => { notchInput.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); });
    expect(Number(notchInput.value)).toBe(400);
  });

  it("keeps gridfinityCompartmentLabelLength at 100 on ArrowUp", () => {
    open(make("gridfinity", {}, { gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back", text: "A" }] }));
    const lenInput = field("gridfinityCompartmentLabelLength");
    act(() => lenInput.focus());
    act(() => { lenInput.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); });
    expect(Number(lenInput.value)).toBe(100);
  });
});

describe("audit gp35-50 (10): skadisHook arm length does not rescale backplate width and height under Keep proportions", () => {
  it.each(["j", "fork"] as const)("skadis %s hook keeps plate width and height when skadisArm changes with Keep proportions on", (style) => {
    const start = make("skadis", { skadisHookStyle: style });
    open(start, false);
    type("skadisArm", "69");
    const free = size();
    open(start, true);
    type("skadisArm", "69");
    expect(size()).toEqual(free);
  });
});

describe("audit gp35-50 (11): fresh planter and lampshade do not show plain-vase reset arrows on diameter and height", () => {
  it.each(["planter", "lampshade"] as const)("%s has no reset arrows on diameter or height on creation", (id) => {
    open(make(id));
    expect(arrows()).not.toContain("diameter");
    expect(arrows()).not.toContain("height");
  });

  it("resets a resized planter's diameter back to the planter default rather than the plain vase default", () => {
    const fresh = make("planter");
    open(fresh);
    type("diameter", "160");
    expect(pressReset("diameter")).toBe(true);
    expect(latest.width).toBeCloseTo(fresh.width, 3);
  });
});
