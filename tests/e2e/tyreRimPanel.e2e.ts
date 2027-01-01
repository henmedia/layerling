// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector, getShapeProperties } from "@/components/workplane/ShapeInspector";
import { setLanguage } from "@/lib/i18n";
import { wheelPresetFields, type WheelFields, type WheelKind } from "@/lib/modelWheel";
import { wheelNaturalSize } from "@/lib/modelWheelPlan";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The panel of a tyre and a rim (Discussion #2875): which rows it shows for which settings, what a preset, a tyre size
 * and a scale set, what it says where something cannot be built, the button for the other part of the wheel, the print
 * tip, and the same in German and in inches.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeAll(async () => {
  Element.prototype.scrollTo ??= () => {};
  await loadTextFonts();
});

beforeEach(async () => {
  await setLanguage("en", false);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function made(kind: WheelKind, fields: WheelFields = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, fields) as WorkplaneShape;
}

function mount(shape: WorkplaneShape, extra: Record<string, unknown> = {}) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const onUpdate = vi.fn();
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate,
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
      ...extra,
    }));
  });
  return { el: container, onUpdate };
}

/** The rows of the panel as it builds them, with a spy that takes what a row sets. */
function rows(shape: WorkplaneShape, workspace = DEFAULT_WORKPLANE_WORKSPACE) {
  const onUpdate = vi.fn();
  const list = getShapeProperties(shape, onUpdate, workspace);
  const row = (id: string) => list.find((entry) => entry.id === id);
  const set = (id: string, value: unknown) => {
    onUpdate.mockClear();
    (row(id) as { onChange: (value: unknown) => void }).onChange(value);
    return onUpdate.mock.calls[0]?.[0] as Partial<WorkplaneShape> | undefined;
  };
  return { ids: list.map((entry) => entry.id), row, set };
}

describe("the panel of a tyre and a rim (Discussion #2875)", () => {
  it("shows a tyre's rows, and only those its tread pattern uses", () => {
    const road = rows(made("tyre"));
    expect(road.ids.slice(0, 6)).toEqual(["wheelPreset", "wheelDesignation", "wheelScaleChoice", "wheelScale", "wheelDiameter", "wheelWidth"]);
    expect(road.ids).toEqual(expect.arrayContaining(["wheelRim", "wheelRimWidth", "wheelFlange", "wheelPlay", "tyreCrown", "tyreTread", "tyreTreadCount", "tyreTreadRows", "tyreTreadAngle", "tyreTreadFlip", "tyreTreadChamfer", "tyreText", "tyreTextSize", "tyreRings", "tyreInnerSide"]));
    // No setting of a rim, and no wall while the tyre is solid.
    expect(road.ids.some((id) => id.startsWith("rim"))).toBe(false);
    expect(road.ids).not.toContain("tyreWall");
    expect(rows(made("tyre", { tyreHollow: true })).ids).toContain("tyreWall");
    const slick = rows(made("tyre", { tyreTread: "slick" })).ids;
    for (const id of ["tyreTreadCount", "tyreGroove", "tyreTreadRows", "tyreTreadAngle", "tyreTreadFlip", "tyreTreadChamfer"]) expect(slick, id).not.toContain(id);
    expect(slick).toContain("tyreTreadDepth");
    const ribs = rows(made("tyre", { tyreTread: "rib" })).ids;
    expect(ribs).toEqual(expect.arrayContaining(["tyreGroove", "tyreTreadRows", "tyreTreadChamfer"]));
    expect(ribs).not.toContain("tyreTreadCount");
    expect(rows(made("tyre", { tyreTread: "tractor" })).ids).not.toContain("tyreTreadRows");
    expect(rows(made("tyre", { tyreTread: "knobs" })).ids).not.toContain("tyreTreadAngle");
    expect(rows(made("tyre", { tyreText: "" })).ids).not.toContain("tyreTextSize");
  });

  it("shows a rim's rows for spokes or a disc, an axle and bolts", () => {
    const spokes = rows(made("rim"));
    expect(spokes.ids.slice(0, 7)).toEqual(["wheelPreset", "wheelDesignation", "wheelScaleChoice", "wheelScale", "wheelRim", "wheelRimWidth", "wheelFlange"]);
    expect(spokes.ids).toEqual(expect.arrayContaining(["rimStyle", "rimSpokes", "rimSpokeWidth", "rimSpokeTaper", "rimSpokeTwist", "rimSpokeSplit", "rimHub", "rimAxle", "rimAxleSize", "rimBolts", "rimBoltCircle", "rimCap", "rimRing"]));
    expect(spokes.ids.some((id) => id.startsWith("tyre"))).toBe(false);
    expect(spokes.ids).not.toContain("rimHoles");
    expect(spokes.ids).not.toContain("rimRingBolts");
    const disc = rows(made("rim", { rimStyle: "disc" })).ids;
    expect(disc).toEqual(expect.arrayContaining(["rimHoles", "rimHoleSize", "rimHoleShape"]));
    expect(disc).not.toContain("rimSpokes");
    expect(rows(made("rim", { rimStyle: "disc", rimHoles: 0 })).ids).not.toContain("rimHoleSize");
    expect(rows(made("rim", { rimAxle: "none" })).ids).not.toContain("rimAxleSize");
    expect(rows(made("rim", { rimBolts: 0 })).ids).not.toContain("rimBoltCircle");
    expect(rows(made("rim", { rimRing: true })).ids).toContain("rimRingBolts");
  });

  it("sets a whole preset, shows own settings once one is changed, and brings the preset back", () => {
    const tyre = made("tyre");
    const fresh = rows(tyre);
    expect(fresh.row("wheelPreset")).toMatchObject({ type: "select", value: "car" });
    expect((fresh.row("wheelPreset") as { options: { value: string }[] }).options.map((option) => option.value)).toEqual(["car", "offRoad", "tractor", "truck", "balloon", "buggy", "slick"]);
    const truck = fresh.set("wheelPreset", "truck")!;
    expect(truck).toMatchObject(wheelPresetFields("truck", "tyre"));
    expect(truck.width).toBeCloseTo(wheelNaturalSize("tyre", wheelPresetFields("truck", "tyre")).width, 6);
    // Changed by hand, the list says so, and choosing the preset again sets every setting anew.
    const changed = rows({ ...tyre, tyreCrown: 40 } as WorkplaneShape);
    expect(changed.row("wheelPreset")).toMatchObject({ value: "own" });
    expect((changed.row("wheelPreset") as { options: { value: string }[] }).options.at(-1)?.value).toBe("own");
    expect(changed.set("wheelPreset", "car")).toMatchObject({ tyreCrown: 8 });
    expect(changed.set("wheelPreset", "own")).toBeUndefined();
    // At another scale or tyre size the wheel still is its preset's: the list said "Own settings" after the scale alone.
    const scaled = { ...tyre, ...fresh.set("wheelScale", 24) } as WorkplaneShape;
    expect(rows(scaled).row("wheelPreset")).toMatchObject({ value: "car" });
    expect(rows({ ...scaled, ...rows(scaled).set("wheelDesignation", "195/65 R15") } as WorkplaneShape).row("wheelPreset")).toMatchObject({ value: "car" });
    expect(rows({ ...scaled, tyreCrown: 40 } as WorkplaneShape).row("wheelPreset")).toMatchObject({ value: "own" });
  });

  it("works the sizes out from a tyre size and a scale, and says when it cannot read the size", () => {
    const rim = rows(made("rim"));
    expect(rim.set("wheelDesignation", "335/80 R20")).toMatchObject({ wheelDesignation: "335/80 R20", wheelDiameter: 104.4, wheelRim: 50.8 });
    expect(rim.set("wheelScaleChoice", "35")).toMatchObject({ wheelScale: 35, wheelRim: 11.61 });
    expect(rim.set("wheelScale", 22.5)).toMatchObject({ wheelScale: 22.5, wheelRim: 18.06 });
    expect(rim.row("wheelScaleChoice")).toMatchObject({ value: "10" });
    expect(rim.row("wheelDesignation")).toMatchObject({ type: "text", maxLength: 24 });
    expect((rim.row("wheelDesignation") as { warning?: string }).warning).toBeUndefined();
    // A scale of one's own stands in the list as it is; a size that cannot be read is kept as typed, with a warning.
    expect(rows(made("rim", { wheelScale: 22.5 })).row("wheelScaleChoice")).toMatchObject({ value: "22.5" });
    const own = rows(made("rim", { wheelScale: 33 }));
    expect(own.row("wheelScaleChoice")).toMatchObject({ value: "own" });
    expect((own.row("wheelScaleChoice") as { options: { label: string }[] }).options.at(-1)?.label).toBe("1:33");
    const unread = rows({ ...made("rim"), wheelDesignation: "20 inch" } as WorkplaneShape);
    expect((unread.row("wheelDesignation") as { warning?: string }).warning).toBe("This tyre size could not be read. The sizes stay as they are.");
    const assumed = rows(made("tyre", { wheelDesignation: "7.50-16" }));
    expect(assumed.row("wheelDesignation")).toMatchObject({ showHint: true });
    expect((assumed.row("wheelDesignation") as { hint?: string }).hint).toContain("does not say how high the tyre is");
  });

  it("offers only the scales a wheel can be built at", () => {
    const scales = (shape: WorkplaneShape) => (rows(shape).row("wheelScaleChoice") as { options: { value: string }[] }).options.map((option) => option.value);
    // A car's tyre at 1:160 would be under the smallest size that is built, and so not at that scale: it is not offered.
    expect(scales(made("tyre"))).toContain("87");
    expect(scales(made("tyre"))).not.toContain("160");
    expect(scales(made("rim"))).not.toContain("160");
    expect(scales(made("tyre", { wheelPreset: "truck" }))).toContain("160");
    // The field for a scale of one's own ends there too, on the slider and typed.
    const own = rows(made("tyre"));
    expect(own.row("wheelScale")).toMatchObject({ max: 100, typedMax: 102.5 });
    expect(own.set("wheelScale", 160)).toMatchObject({ wheelScale: 102.5, wheelWidth: 2 });
    expect(rows(made("tyre", { wheelWidth: 10 })).row("wheelScale")).toMatchObject({ max: 50, typedMax: 50 });
  });

  it("keeps typed numbers within their limits and says what it had to change", () => {
    const tyre = rows(made("tyre"));
    expect(tyre.set("tyreTreadCount", 9999)).toMatchObject({ tyreTreadCount: 240 });
    expect(tyre.set("wheelPlay", -5)).toMatchObject({ wheelPlay: -1 });
    expect(tyre.set("tyreTreadAngle", -45)).toMatchObject({ tyreTreadAngle: -45 });
    expect(tyre.row("wheelPlay")).toMatchObject({ min: -0.5, typedMin: -1, typedMax: 2 });
    const warned = (shape: WorkplaneShape, id: string) => rows(shape).row(id) as { hint?: string; showHint?: boolean };
    expect(warned(made("tyre", { wheelDesignation: "", wheelDiameter: 40, wheelRim: 39 }), "wheelRim")).toMatchObject({ showHint: true, hint: "The rim is too large for this outer diameter. The tyre is built on a smaller rim." });
    expect(warned(made("tyre", { tyreHollow: true, tyreWall: 30 }), "tyreHollow")).toMatchObject({ showHint: true, hint: "The wall is too thick to leave a hollow. The tyre stays solid." });
    expect(warned(made("tyre", { tyreTread: "knobs", tyreTreadCount: 240, tyreTreadRows: 12 }), "tyreTreadCount").hint).toContain("too many blocks");
    expect(warned(made("tyre", { tyreTread: "knobs", tyreTreadCount: 120, tyreTreadRows: 8 }), "tyreTread")).toMatchObject({ showHint: true });
    expect(warned(made("tyre", { tyreTread: "knobs", tyreTreadCount: 120, tyreTreadRows: 8 }), "tyreTread").hint).toContain("fine mesh");
    // What finds no room on the sidewall is said at the height of the rings and the writing.
    expect(warned(made("tyre", { tyreRelief: 5 }), "tyreRelief")).toMatchObject({ showHint: true, hint: "The sidewall has too little room. Some of the rings, ribs or writing are left out." });
    expect(warned(made("tyre", { wheelScale: 87 }), "tyreRelief")).toMatchObject({ showHint: true });
    expect(warned(made("tyre"), "tyreRelief").showHint).toBeFalsy();
    // A centre hole as wide as the hub is left out, and said at its row.
    expect(warned(made("rim", { rimBore: 16 }), "rimBore")).toMatchObject({ showHint: true, hint: "The centre hole is too large for this hub. Make the hub wider or the hole smaller." });
    expect(warned(made("rim"), "rimBore").showHint).toBeFalsy();
    // Bolts that would stand between the spokes are left out, and said so.
    expect(warned(made("rim", { rimBoltCircle: 20 }), "rimBoltCircle")).toMatchObject({ showHint: true });
    expect(warned(made("rim", { rimSpokes: 36, rimSpokeWidth: 60 }), "rimSpokeWidth")).toMatchObject({ showHint: true });
    expect(warned(made("rim", { rimBoltCircle: 200 }), "rimBoltCircle").hint).toContain("left out");
    expect(warned(made("rim", { rimAxle: "hex", rimAxleSize: 30 }), "rimAxleSize").hint).toContain("too large for this hub");
    // Nothing wrong: the hint only explains, and stays behind its i.
    expect(warned(made("rim"), "rimSpokeWidth").showHint).toBeFalsy();
  });

  it("offers the other part of the wheel and says how the part prints", () => {
    const onWheelCompanion = vi.fn();
    const { el } = mount(made("tyre"), { onWheelCompanion });
    const button = el.querySelector<HTMLButtonElement>('[data-testid="wheel-add-companion"]')!;
    expect(button.textContent).toBe("Add matching rim");
    act(() => button.click());
    expect(onWheelCompanion).toHaveBeenCalledTimes(1);
    expect(el.querySelector('[data-testid="wheel-print-tip"]')!.textContent).toContain("lower sidewall hangs over");
    expect(el.textContent).toContain("Preset");
    expect(el.textContent).toContain("Tyre size");
    expect(el.textContent).toContain("Outer diameter");
    // The folded groups are there by name.
    for (const title of ["Fit of tyre and rim", "Cross-section", "Tread", "Sidewall"]) expect(el.textContent, title).toContain(title);
    act(() => root?.unmount());
    container?.remove();
    const rim = mount(made("rim"), { onWheelCompanion });
    expect(rim.el.querySelector('[data-testid="wheel-add-companion"]')!.textContent).toBe("Add matching tyre");
    expect(rim.el.querySelector('[data-testid="wheel-print-tip"]')!.textContent).toContain("needs supports under its face");
    for (const title of ["Face and spokes", "Hub and axle", "Bolts and ring"]) expect(rim.el.textContent, title).toContain(title);
    act(() => root?.unmount());
    container?.remove();
    // Without the editor's way to add a part (a locked body, the history view) the tip stays and the button goes.
    const flat = mount(made("rim", { rimDish: 0, rimCone: 0, rimBolts: 0, rimCap: 0 }));
    expect(flat.el.querySelector('[data-testid="wheel-add-companion"]')).toBeNull();
    expect(flat.el.querySelector('[data-testid="wheel-print-tip"]')!.textContent).toContain("prints without supports");
  });

  it("opens the folded group a warning stands in, and offers no saved default", () => {
    const groups = (panel: HTMLElement) => Object.fromEntries([...panel.querySelectorAll<HTMLElement>(".property-section")].map((group) => [group.querySelector(".property-section-header")!.textContent, !group.classList.contains("collapsed")]));
    // Nothing wrong: every group is folded.
    expect(groups(mount(made("tyre")).el)).toEqual({ "Fit of tyre and rim": false, "Cross-section": false, Tread: false, Sidewall: false });
    act(() => root?.unmount());
    container?.remove();
    // A warning in a folded group was not seen: its group is open, the others stay folded.
    expect(groups(mount(made("tyre", { tyreRelief: 5 })).el)).toEqual({ "Fit of tyre and rim": false, "Cross-section": false, Tread: false, Sidewall: true });
    act(() => root?.unmount());
    container?.remove();
    expect(groups(mount(made("rim", { rimBoltCircle: 20 })).el)).toMatchObject({ "Bolts and ring": true, "Hub and axle": false });
    act(() => root?.unmount());
    container?.remove();
    // A tyre and a rim start from their preset and have no saved default: the two buttons for one stood there dead.
    const onShapeDefaultsChange = vi.fn();
    expect(mount(made("tyre", { tyreTreadDepth: 1.5 }), { onShapeDefaultsChange }).el.querySelector(".property-defaults-actions")).toBeNull();
    act(() => root?.unmount());
    container?.remove();
    expect(mount(made("rim"), { onShapeDefaultsChange }).el.querySelector(".property-defaults-actions")).toBeNull();
    act(() => root?.unmount());
    container?.remove();
    // Another shape keeps them.
    const box = makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!, { x: 0, z: 0, elevation: 0 }) as WorkplaneShape;
    expect(mount(box, { onShapeDefaultsChange }).el.querySelector(".property-defaults-actions")).not.toBeNull();
  });

  it("has reset arrows that bring a setting back to its preset's value at the wheel's own size and scale", () => {
    const arrows = (shape: WorkplaneShape) => {
      act(() => root?.unmount());
      container?.remove();
      const { el, onUpdate } = mount(shape);
      const buttons = [...el.querySelectorAll<HTMLButtonElement>("button.property-reset")];
      const click = (index: number) => {
        onUpdate.mockClear();
        act(() => buttons[index].click());
        return onUpdate.mock.calls.at(-1)?.[0] as Partial<WorkplaneShape>;
      };
      return { labels: buttons.map((button) => button.parentElement!.textContent), click };
    };
    // A wheel as its preset gives it has nothing to go back to, at any scale.
    for (const kind of ["tyre", "rim"] as const) for (const wheelScale of [8, 20, 87]) expect(arrows(made(kind, { wheelScale })).labels, `${kind} 1:${wheelScale}`).toEqual([]);
    // A detail set by hand goes back to the preset's value at this scale, not to that of 1:10.
    // The preset's own row has no arrow: it is chosen from its list, and an arrow there would bring the scale back too.
    const deep = arrows(made("tyre", { wheelScale: 20, tyreTreadDepth: 1.5 }));
    expect(deep.labels).toEqual(["Tread depth"]);
    expect(deep.click(0)).toMatchObject({ tyreTreadDepth: 0.4 });
    expect(arrows(made("tyre", { tyreTreadDepth: 1.5 })).labels).toEqual(["Tread depth"]);
    const hub = arrows(made("rim", { wheelScale: 20, rimHub: 9, rimSpokes: 7 }));
    expect(hub.labels).toEqual(["Spokes", "Hub diameter"]);
    expect(hub.click(0)).toMatchObject({ rimSpokes: 5 });
    expect(hub.click(1)).toMatchObject({ rimHub: 7.5 });
    // A size typed in millimetres goes back to what the tyre size and the scale give; the details it left alone have no arrow.
    const start = made("tyre", { wheelScale: 20 });
    const wide = arrows({ ...start, ...rows(start).set("wheelDiameter", 40) } as WorkplaneShape);
    expect(wide.labels).toEqual(["Outer diameter"]);
    expect(wide.click(0)).toMatchObject({ wheelDiameter: 31.6 });
    // A wheel sized in millimetres alone has no size to go back to: its details are held to its preset at the size it has.
    const own = { wheelDesignation: "", wheelDiameter: 30, wheelWidth: 10, wheelRim: 20.32, wheelRimWidth: 8, wheelFlange: 0.9 };
    expect(arrows(made("rim", own)).labels).toEqual([]);
    const ownHub = arrows(made("rim", { ...own, rimHub: 9 }));
    expect(ownHub.labels).toEqual(["Hub diameter"]);
    expect(ownHub.click(0)).toMatchObject({ rimHub: 7.5 });
  });

  it("reads the same in German and shows lengths in inches where the workspace does", async () => {
    await setLanguage("de", false);
    const { el } = mount(made("tyre"), { onWheelCompanion: () => {} });
    for (const text of ["Vorlage", "Reifengröße", "Maßstab", "Außendurchmesser", "Reifenbreite", "Passende Felge hinzufügen", "Querschnitt", "Profil", "Seitenwand"]) expect(el.textContent, text).toContain(text);
    expect(el.textContent).not.toContain("Preset");
    const german = rows(made("tyre"));
    expect((german.row("wheelPreset") as { options: { label: string }[] }).options.map((option) => option.label)).toEqual(["Auto", "Geländewagen", "Traktor", "Militär-Lkw", "Ballonreifen", "RC-Buggy", "Rennreifen (Slick)"]);
    act(() => root?.unmount());
    container?.remove();
    await setLanguage("en", false);
    const inches = mount(made("tyre"), { workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", inchFormat: "decimal" } });
    const diameter = inches.el.querySelector<HTMLInputElement>('input[aria-label="Outer diameter"]');
    expect(diameter).not.toBeNull();
    // 63.19 mm are 2.488 in; the field never shows the millimetres as if they were inches.
    expect(Number(diameter!.value)).toBeGreaterThan(2.4);
    expect(Number(diameter!.value)).toBeLessThan(2.6);
    // What is no length keeps its number: the scale, a count, a share in per cent.
    expect(Number(inches.el.querySelector<HTMLInputElement>('input[aria-label="Own scale 1 to"]')!.value)).toBe(10);
  });
});
