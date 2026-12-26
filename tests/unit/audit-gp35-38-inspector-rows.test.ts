// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as inspector from "@/components/workplane/ShapeInspector";
import type { ShapeInspectorUpdateOptions } from "@/components/workplane/ShapeInspector";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import * as catalog from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { shapeHasNarrow, shapeHasSlope } from "@/lib/slopeAlong";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { ShapeCustomization, WorkplaneShape } from "@/types/layerling";

/* The rows of the properties panel: what they set, what they take along and where their reset arrows lead. */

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

/** The panel of a body that takes each change as the editor does, "Keep proportions" on or off. */
function open(start: WorkplaneShape, lock = false, saved: typeof DEFAULT_WORKPLANE_WORKSPACE.shapeCustomizations = {}) {
  if (root) close();
  latest = start;
  function Panel() {
    const [shape, setShape] = useState(start);
    latest = shape;
    return createElement(inspector.ShapeInspector, {
      shape, snap: 1, snapOpen: false, workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, shapeCustomizations: saved },
      onUpdate: (patch: Partial<WorkplaneShape>, options?: ShapeInspectorUpdateOptions) => setShape((now) => canonicalizeShape({ ...now, ...patchFromInspector(now, patch, options, lock, null) } as WorkplaneShape)),
      onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
    });
  }
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(Panel)));
  for (const header of host.querySelectorAll<HTMLElement>('.property-card-header[aria-expanded="false"]')) act(() => header.click());
}

const setValue = (input: HTMLInputElement | HTMLSelectElement, value: string) => {
  const proto = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(input, value);
};
const field = (id: string) => host!.querySelector<HTMLInputElement>(`label.range-property[data-property="${id}"] input[type="text"]`)!;
/** Text put into a row's field, the focus still in it. */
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
/** The list that has an entry of this value, set to it. */
function choose(value: string, label?: string) {
  const select = [...host!.querySelectorAll<HTMLSelectElement>("label.select-property select")].find((entry) => [...entry.options].some((option) => option.value === value) && (!label || entry.closest("label")!.textContent!.startsWith(label)))!;
  act(() => {
    setValue(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
const size = () => [latest.width, latest.depth, latest.height].map((value) => Math.round(value * 1000) / 1000);
/** The names of the rows with a reset arrow. */
const arrows = () => [...host!.querySelectorAll<HTMLElement>(".property-reset")].map((entry) => entry.closest<HTMLElement>("[data-property]")?.dataset.property ?? entry.parentElement!.textContent!);

describe("audit gp35-38: a section of a transition keeps to its place between its neighbours", () => {
  const section = (at: number, width: number) => ({ at, outline: "round" as const, width, depth: width, corner: 0, sides: 6, offsetX: 0, offsetZ: 0 });
  const two = () => make("loft", {}, { width: 40, depth: 40, height: 40, loftBottomLip: 0, loftTopLip: 0, loftSections: [section(0.25, 12), section(0.5, 30)] });
  const widths = () => latest.loftSections!.map((entry) => entry.width);

  it("keeps both sections when one is set to the height of the other", () => {
    open(two());
    for (const height of ["20", "19.9", "20.2"]) {
      type("loftSectionHeight", height);
      expect(widths()).toEqual([12, 30]);
      expect(latest.loftSections![1].at).toBe(0.5);
      expect(latest.loftSections![0].at).toBeCloseTo(0.49, 6);
    }
  });

  it("keeps the chosen section chosen when it is set above the other one", () => {
    open(two());
    type("loftSectionHeight", "30");
    type("loftSectionWidth", "14");
    expect(widths()).toEqual([14, 30]);
  });

  it("still moves a section freely between the end and its neighbour", () => {
    open(two());
    type("loftSectionHeight", "15");
    expect(latest.loftSections![0].at).toBeCloseTo(0.375, 6);
    type("loftSectionHeight", "0.4");
    expect(latest.loftSections![0].at).toBeCloseTo(0.01, 6);
    expect(widths()).toEqual([12, 30]);
  });
});

describe("audit gp35-38: a size chosen from a table takes no other measure along with Keep proportions", () => {
  const cases: Array<[string, () => WorkplaneShape, () => void]> = [
    ["a nut pocket", () => make("polygon", { sides: 6 }), () => choose("M3")],
    ["a screw hole's size", () => make("countersink", {}, { height: 20 }), () => choose("M8")],
    ["a finishing washer's size", () => make("finishingWasher"), () => choose("M6")],
    ["a T-clip's type", () => make("skadisTClip"), () => choose("flush")],
    ["an openGrid board's type", () => make("skadisOpenGrid"), () => choose("lite")],
    ["a joiner's board", () => make("skadisJoiner"), () => type("skadisBoard", "4")],
    ["a gear's teeth", () => make("gear", { gearType: "involute" }), () => type("teeth", "30")],
  ];
  it.each(cases)("%s", (_name, start, change) => {
    const before = start();
    open(before);
    change();
    const free = size();
    expect(free).not.toEqual([before.width, before.depth, before.height].map((value) => Math.round(value * 1000) / 1000));
    open(before, true);
    change();
    expect(size()).toEqual(free);
  });

  it("a hole made a slot keeps its height", () => {
    const before = make("counterbore");
    open(before, true);
    const toggle = [...host!.querySelectorAll<HTMLElement>("label.check-property")].find((entry) => /slot/i.test(entry.textContent!))!.querySelector("input")!;
    act(() => toggle.click());
    expect(size()).toEqual([before.width * 2, before.width, before.height]);
  });

  it("a width typed still scales the rest", () => {
    const before = make("polygon", { sides: 6 });
    open(before, true);
    type("width", String(before.width * 2));
    expect(latest.height).toBeCloseTo(before.height * 2, 3);
  });
});

describe("audit gp35-38: a slope or a narrowing with nothing lowered is none after a change of size either", () => {
  const box = () => make("box", {}, { width: 20, depth: 20, height: 20 });

  it("a side, a curve or a start chosen for the slope alone", () => {
    for (const set of [() => choose("left"), () => type("slopeCurve", "20"), () => choose("arch"), () => { type("slopeEnd", "10"); type("slopeEnd", "20"); }, () => { type("slopeAngle", "20"); type("slopeAngle", "0"); }]) {
      open(box());
      set();
      expect(latest.slopeSide).toBeDefined();
      type("height", "40");
      expect(latest.height).toBe(40);
      expect(shapeHasSlope(latest)).toBe(false);
    }
  });

  it("a side, a start or a curve chosen for the narrowing alone", () => {
    for (const set of [() => choose("backFront"), () => type("narrowStart", "30"), () => type("narrowCurve", "20"), () => { type("narrowEnd", "10"); type("narrowEnd", "20"); }]) {
      open(box());
      set();
      expect(latest.narrowSide).toBeDefined();
      type("width", "40");
      type("length", "40");
      expect(size()).toEqual([40, 40, 20]);
      expect(shapeHasNarrow(latest)).toBe(false);
    }
  });

  it("a set slope and narrowing keep their numbers when the side changes", () => {
    open(box());
    type("slopeEnd", "8");
    choose("left");
    expect(latest.slopeEnd).toBe(8);
    type("narrowEnd", "5");
    choose("leftRight");
    expect(latest.narrowEnd).toBe(5);
    expect(shapeHasSlope(latest) && shapeHasNarrow(latest)).toBe(true);
  });
});

describe("audit gp35-38: a new shape from saved defaults is the one they were saved from", () => {
  const cases: Array<[string, () => void]> = [
    ["torus", () => type("height", "12.63")],
    ["dovetail", () => type("width", "40.55")],
    ["cone", () => { latest = canonicalizeShape({ ...latest, width: 7.95, baseRadius: 3.975 }); }],
    ["pyramid", () => { latest = canonicalizeShape({ ...latest, sides: 11, width: 12.04 }); }],
  ];
  it.each(cases)("%s", (id, change) => {
    open(make(id));
    change();
    const saved = shapeDefaultsFromShape(latest)!;
    const made = make(id, saved);
    const fields = (shape: WorkplaneShape) => Object.fromEntries([...new Set(["width", "depth", "height", "torusTubeRatio", "dovetailNeckWidth", "sides", ...Object.keys(saved)])].filter((key) => key !== "color").map((key) => {
      const value = (shape as unknown as Record<string, unknown>)[key];
      return [key, typeof value === "number" ? Math.round(value * 1e4) / 1e4 : value];
    }));
    expect(fields(made)).toEqual(fields(latest));
  });

  it("saves nothing more for a shape whose other values follow what is saved", () => {
    expect(shapeDefaultsFromShape(make("box", {}, { width: 33 }))).toEqual({ width: 33 });
    expect(shapeDefaultsFromShape(make("torus"))).toBeNull();
  });
});

describe("audit gp35-38: a part just made has no reset arrow to another part's values", () => {
  it.each(["skadisBin", "skadisCup", "skadisBoard", "skadisRail", "skadisRailPeg", "skadisOpenGrid", "skadisOpenGridSnap", "skadisOpenGridConnector", "skadisTClip", "skadisTClipSeat", "skadisJoiner", "skadisEdgeJoiner", "skadisSnapPeg"])("%s", (id) => {
    open(make(id));
    // The choice of the part itself still goes back to the hook.
    expect(arrows().filter((name) => !name.startsWith("Part"))).toEqual([]);
  });

  it("a board from the library with a hook saved as the default", () => {
    // It starts with what is saved, as every new one does: the arrows lead there and nowhere else.
    const saved = { width: 45, height: 60 };
    open(make("skadisBoard", saved), false, { skadis: saved });
    expect(arrows().filter((name) => !name.startsWith("Part"))).toEqual([]);
  });

  it("a spring just made flat or a spiral", () => {
    for (const form of ["flat", "spiral"]) {
      open(make("spring"));
      choose(form);
      expect(latest.springForm).toBe("flat");
      expect(arrows().filter((name) => !name.startsWith("Form"))).toEqual([]);
    }
  });
});

describe("audit gp35-38: a star's inner size", () => {
  it("is what the star can take, typed or stored", () => {
    open(make("star", {}, { width: 40, depth: 40 }));
    type("starInnerSize", "90");
    expect(latest.starInnerSize).toBeCloseTo(39.9, 6);
    open(make("star", {}, { width: 40, depth: 40, starInnerSize: 90 }));
    expect(Number(field("starInnerSize").value)).toBe(39.9);
    type("starOuterSize", "60");
    expect(latest.width).toBe(60);
  });
});

describe("audit gp35-38: a name tag's cable", () => {
  it("is measured in the workspace's unit", () => {
    expect(["nameTagCableDiameter", "nameTagCableGrip"].map(inspector.propertyUsesLengthUnit)).toEqual([true, true]);
  });
});

describe("audit gp35-38: a reset arrow changes the value or is not there", () => {
  const press = (id: string) => {
    const arrow = host!.querySelector<HTMLElement>(`[data-property="${id}"] .property-reset`);
    if (arrow) act(() => arrow.click());
    return Boolean(arrow);
  };

  it("where the default has no room in this part", () => {
    for (const [start, id] of [
      [() => make("arrow", {}, { width: 12, depth: 8, arrowHead: 3 }), "arrowHead"],
      [() => make("dovetail", {}, { width: 12 }), "dovetailNeckWidth"],
      [() => make("crescent", {}, { width: 6, depth: 6 }), "crescentThickness"],
      [() => make("torus", {}, { width: 6, depth: 6 }), "torusTube"],
    ] as Array<[() => WorkplaneShape, string]>) {
      open(start());
      press(id);
      expect([id, arrows().includes(id)]).toEqual([id, false]);
    }
  });

  it("where the size list only says custom", () => {
    for (const [start, size] of [[() => make("polygon", { sides: 6 }), "M4"], [() => make("counterbore"), "M8"]] as Array<[() => WorkplaneShape, string]>) {
      open(start());
      choose(size);
      const list = [...host!.querySelectorAll<HTMLSelectElement>("label.select-property select")].find((entry) => entry.value === size)!;
      expect(list.closest("label")!.querySelector(".property-reset")).toBeNull();
    }
  });

  it("a changed value with room for the default still goes back to it", () => {
    const fresh = make("dovetail");
    open(fresh);
    type("dovetailNeckWidth", "17");
    expect(press("dovetailNeckWidth")).toBe(true);
    expect(latest.dovetailNeckWidth).toBe(fresh.dovetailNeckWidth);
  });
});

describe("audit gp35-38: an egg's crack", () => {
  it("has sliders that end where the crack does", () => {
    open(make("egg", { eggWidth: 120, eggHeight: 160, eggParts: "crack" }));
    for (const id of ["eggCrackWidth", "eggCrackDepth"]) {
      const slider = field(id).closest("label")!.querySelector<HTMLInputElement>('input[type="range"]')!;
      expect(Number(slider.max)).toBeLessThanOrEqual(10);
    }
  });
});

describe("audit gp35-38: a small measure field switched off while the focus is in it", () => {
  const props = { label: "Depth", min: 0, max: 100, workspace: DEFAULT_WORKPLANE_WORKSPACE, onChange: vi.fn() };
  const show = (value: number, disabled: boolean) => act(() => root!.render(createElement(inspector.CompactMeasureField, { ...props, value, disabled })));
  const input = () => host!.querySelector("input")!;
  const start = () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    show(5, false);
    act(() => input().focus());
  };

  it("shows the value again and not what the arrow key had set", () => {
    start();
    act(() => { input().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); });
    show(5.1, true);
    show(5.1, false);
    // Undone.
    show(5, false);
    expect(Number(input().value)).toBe(5);
  });

  it("keeps a text half typed", () => {
    start();
    act(() => {
      setValue(input(), "12");
      input().dispatchEvent(new Event("input", { bubbles: true }));
    });
    show(5, true);
    show(5, false);
    expect(input().value).toBe("12");
  });
});

describe("audit gp35-38: a number still in its field belongs to the part it was typed for", () => {
  // Safari gives a list or a button no focus, so the field is not left when the next part is chosen.
  it("of a bent tube's segments", () => {
    open(make("bentTube"));
    expect(latest.bentTubeSegments!.length).toBeGreaterThan(1);
    const second = latest.bentTubeSegments![1].length;
    write("bentTubeSegmentLength", "33");
    choose("1", "Segment");
    act(() => (document.activeElement as HTMLElement | null)?.blur?.());
    expect(latest.bentTubeSegments!.slice(0, 2).map((entry) => entry.length)).toEqual([33, second]);
  });

  it("of a bent tube when a segment is added", () => {
    open(make("bentTube"));
    const count = latest.bentTubeSegments!.length;
    write("bentTubeSegmentLength", "33");
    const add = host!.querySelector<HTMLButtonElement>(".bent-tube-segment-actions button")!;
    act(() => { add.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true })); });
    act(() => add.click());
    act(() => (document.activeElement as HTMLElement | null)?.blur?.());
    expect(latest.bentTubeSegments!.length).toBe(count + 1);
    expect(latest.bentTubeSegments!.slice(0, 2).map((entry) => entry.length)).toEqual([33, 20]);
  });

  it("of a transition's sections", () => {
    const section = (at: number, width: number) => ({ at, outline: "round" as const, width, depth: width, corner: 0, sides: 6, offsetX: 0, offsetZ: 0 });
    open(make("loft", {}, { loftSections: [section(0.25, 12), section(0.5, 30)] }));
    write("loftSectionWidth", "14");
    choose("1", "Section");
    act(() => (document.activeElement as HTMLElement | null)?.blur?.());
    expect(latest.loftSections!.map((entry) => entry.width)).toEqual([14, 30]);
  });
});
