// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PaintPanel } from "@/components/workplane/PaintPanel";
import { setLanguage } from "@/lib/i18n";
import { DEFAULT_PAINT_TOOL, normalizePaintTool, type PaintToolSettings } from "@/lib/paint";
import { SOLID_COLORS } from "@/lib/solidColors";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/**
 * The paint tool's window: fill, circle, brush, lasso and the magnetic lasso, the design's colours and one of one's own, the eraser, the angle of
 * a fill and the size of a circle, how many strokes the body carries, Clear all and Done; the tool that smooths the
 * borders between the colours, and the mirror.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(async () => {
  await setLanguage("en", false);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function mount(props: { settings?: Partial<PaintToolSettings>; strokes?: number; wholeFaces?: boolean; picking?: boolean; shownColors?: string[]; units?: string; bodyHeight?: number } = {}) {
  const calls: string[] = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(PaintPanel, {
      targetName: "Box",
      settings: normalizePaintTool({ ...DEFAULT_PAINT_TOOL, color: "#2f9e44", ...props.settings }),
      colors: ["#1c7ed6", "#2f9e44", "#ffffff"],
      strokes: props.strokes ?? 0,
      wholeFaces: props.wholeFaces ?? false,
      bodyHeight: props.bodyHeight ?? 50,
      workspace: props.units ? { ...DEFAULT_WORKPLANE_WORKSPACE, units: props.units } : DEFAULT_WORKPLANE_WORKSPACE,
      onChange: (patch) => calls.push(JSON.stringify(patch)),
      picking: props.picking,
      shownColors: props.shownColors,
      onPickColor: () => calls.push("pick"),
      onReplaceColor: (from, to) => calls.push(`replace ${from} ${to}`),
      onClear: () => calls.push("clear"),
      onFillGaps: () => calls.push("fill-gaps"),
      onSmoothAll: () => calls.push("smooth-all"),
      onPaintBand: () => calls.push("band"),
      onClose: () => calls.push("close"),
    }));
  });
  return { panel: container, calls };
}

const click = (element: Element | null | undefined) => act(() => (element as HTMLElement).click());
const button = (panel: HTMLElement, text: string) => [...panel.querySelectorAll<HTMLButtonElement>("button")].find((entry) => entry.textContent?.trim() === text);

describe("the paint tool's window", () => {
  it("offers fill, circle, brush, lasso and the magnetic lasso, with the fill's angle and what a click does", () => {
    const { panel, calls } = mount();
    const modes = [...panel.querySelectorAll<HTMLButtonElement>("[role=radiogroup] [role=radio]")].filter((entry) => entry.textContent);
    expect(modes.map((entry) => entry.textContent)).toEqual(["Fill", "Circle", "Brush", "Height band", "Lasso", "Magnetic lasso", "Smooth borders"]);
    expect(modes.map((entry) => entry.getAttribute("aria-checked"))).toEqual(["true", "false", "false", "false", "false", "false", "false"]);
    expect(panel.querySelector("[role=status]")?.textContent).toBe("Click a face to fill it up to its sharp edges. Held and dragged, it fills every face it comes over.");
    expect(panel.textContent).toContain("Stop at edges sharper than");
    expect(panel.textContent).not.toContain("Diameter");
    click(modes[1]);
    click(modes[4]);
    click(modes[2]);
    click(modes[5]);
    click(modes[3]);
    click(modes[6]);
    expect(calls).toEqual(["circle", "lasso", "brush", "magnet", "height", "smooth"].map((mode) => JSON.stringify({ mode })));
  });

  it("smooths the borders with a brush or all at once, with no colour to choose (Discussion #3232)", () => {
    const { panel, calls } = mount({ settings: { mode: "smooth" }, strokes: 2 });
    expect(panel.querySelector("[role=status]")?.textContent).toBe("Paint over a border to smooth it there. The lines show where the borders would run.");
    const slider = (label: string) => panel.querySelector<HTMLInputElement>(`input[type=range][aria-label='${label}']`)!;
    // Steps up to 2 mm go and corners from 45° stay, to begin with; the sliders reach to 10 mm and from 5° to 180°.
    expect([slider("Even out steps up to").value, slider("Even out steps up to").max]).toEqual(["2", "10"]);
    expect([slider("Keep corners and edges from").value, slider("Keep corners and edges from").min, slider("Keep corners and edges from").max]).toEqual(["45", "5", "180"]);
    expect(slider("Brush size")).toBeTruthy();
    expect(panel.textContent).toContain("A small spot or a thin line keeps its size.");
    expect(panel.textContent).toContain("180° rounds every corner.");
    // Nothing is painted, so there is no colour, no eraser and none of the brush's own settings.
    expect(panel.querySelector(".color-grid")).toBeNull();
    expect(button(panel, "Eraser")).toBeUndefined();
    expect(button(panel, "Pick up a colour")).toBeUndefined();
    expect(panel.textContent).not.toContain("Pen pressure");
    expect(panel.textContent).not.toContain("Diameter");
    click(button(panel, "Smooth all borders"));
    expect(calls).toEqual(["smooth-all"]);
    // The other tools do not show it.
    act(() => root?.unmount());
    container?.remove();
    expect(button(mount({ settings: { mode: "brush" }, strokes: 2 }).panel, "Smooth all borders")).toBeUndefined();
  });

  it("shows the lengths of the tool that smooths in inches when the design is in inches", () => {
    const { panel } = mount({ settings: { mode: "smooth", smoothStrength: 2.54, diameter: 12.7 }, strokes: 1, units: "Imperial" });
    const shown = (label: string) => {
      const field = panel.querySelector<HTMLInputElement>(`input[type=range][aria-label='${label}']`)!.closest("label")!;
      return [field.querySelector<HTMLInputElement>("input:not([type=range])")!.value, field.querySelector(".range-value-unit")!.textContent];
    };
    expect(shown("Even out steps up to")).toEqual(["0.10", "in"]);
    expect(shown("Brush size")).toEqual(["0.50", "in"]);
    // The angle is an angle in any design.
    expect(shown("Keep corners and edges from")).toEqual(["45", "°"]);
  });

  it("still takes a colour of one's own after the tool that smooths was used, or was the one the panel opened with", () => {
    const calls: string[] = [];
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    const show = (mode: PaintToolSettings["mode"]) => act(() => root!.render(createElement(PaintPanel, {
      targetName: "Box", settings: normalizePaintTool({ ...DEFAULT_PAINT_TOOL, color: "#2f9e44", mode }), colors: ["#1c7ed6"], strokes: 1, wholeFaces: false, bodyHeight: 50,
      workspace: DEFAULT_WORKPLANE_WORKSPACE, onChange: (patch) => calls.push(JSON.stringify(patch)), onPickColor: () => {}, onReplaceColor: () => {},
      onClear: () => {}, onFillGaps: () => {}, onSmoothAll: () => {}, onPaintBand: () => {}, onClose: () => {},
    })));
    const pick = (color: string) => {
      const input = container!.querySelector<HTMLInputElement>("input[type=color]")!;
      input.value = color;
      act(() => { input.dispatchEvent(new Event("change", { bubbles: true })); });
    };
    // Opened with the tool that smooths, as it was left the last time: no picker yet.
    show("smooth");
    expect(container.querySelector("input[type=color]")).toBeNull();
    show("brush");
    pick("#123456");
    show("smooth");
    show("circle");
    pick("#654321");
    expect(calls).toEqual([JSON.stringify({ color: "#123456", erase: false }), JSON.stringify({ color: "#654321", erase: false })]);
  });

  it("offers nothing to smooth all at once while the bodies carry no paint", () => {
    const { panel } = mount({ settings: { mode: "smooth" }, strokes: 0 });
    expect(button(panel, "Smooth all borders")?.disabled).toBe(true);
  });

  it("mirrors the strokes across the body's middle, one way or several (Discussion #3232)", () => {
    const { panel, calls } = mount();
    const mirror = panel.querySelector("[role=group][aria-label='Mirror']")!;
    const sides = [...mirror.querySelectorAll<HTMLButtonElement>("button")];
    expect(sides.map((entry) => [entry.textContent, entry.getAttribute("aria-pressed")])).toEqual([["Left–right", "false"], ["Top–bottom", "false"], ["Front–back", "false"]]);
    // What the mirror does is told once it is on.
    expect(panel.textContent).not.toContain("Every stroke is laid on the other side of the body too");
    sides.forEach((entry) => click(entry));
    expect(calls).toEqual([{ mirrorX: true }, { mirrorY: true }, { mirrorZ: true }].map((patch) => JSON.stringify(patch)));
    act(() => root?.unmount());
    container?.remove();
    const on = mount({ settings: { mirrorX: true, mirrorZ: true } });
    const pressed = [...on.panel.querySelectorAll<HTMLButtonElement>("[role=group][aria-label='Mirror'] button")];
    expect(pressed.map((entry) => entry.getAttribute("aria-pressed"))).toEqual(["true", "false", "true"]);
    expect(on.panel.textContent).toContain("Every stroke is laid on the other side of the body too");
    expect(on.panel.textContent).toContain("A lasso paints what is seen inside its mirrored outline, and a band runs at the mirrored height.");
    click(pressed[0]);
    expect(on.calls).toEqual([JSON.stringify({ mirrorX: false })]);
    // It is there for the tool that smooths as well: its brush is mirrored like any other.
    act(() => root?.unmount());
    container?.remove();
    expect(mount({ settings: { mode: "smooth" } }).panel.querySelector("[role=group][aria-label='Mirror']")).not.toBeNull();
  });

  it("gives the brush its width and the pen's pressure (Discussion #1778)", () => {
    const { panel, calls } = mount({ settings: { mode: "brush" } });
    expect(panel.textContent).toContain("Diameter");
    expect(panel.querySelector("[role=status]")?.textContent).toBe("Hold the button down on the body and paint a line.");
    const pressure = [...panel.querySelectorAll<HTMLInputElement>("input[type=checkbox]")].find((entry) => entry.parentElement?.textContent?.includes("Pen pressure sets the width"))!;
    expect(pressure.checked).toBe(true);
    click(pressure);
    expect(calls).toEqual([JSON.stringify({ pressure: false })]);
    expect(panel.textContent).toContain("a light touch paints thinner");
  });

  it("paints as a ball when asked, gives a band its height, and fills gaps (Discussion #1778)", () => {
    const circle = mount({ settings: { mode: "circle" }, strokes: 2 });
    const ball = [...circle.panel.querySelectorAll<HTMLInputElement>("input[type=checkbox]")].find((entry) => entry.parentElement?.textContent?.includes("As a ball"))!;
    expect(ball.checked).toBe(false);
    click(ball);
    expect(circle.panel.textContent).toContain("Ctrl and the mouse wheel");
    click(button(circle.panel, "Fill gaps"));
    expect(circle.calls).toEqual([JSON.stringify({ ball: true }), "fill-gaps"]);
    act(() => root?.unmount());
    container?.remove();
    const band = mount({ settings: { mode: "height" } });
    expect(band.panel.textContent).toContain("Band height");
    expect(band.panel.textContent).not.toContain("As a ball");
    expect(band.panel.querySelector("[role=status]")?.textContent).toBe("Click the body at the height the band should run round.");
    // Nothing painted yet, nothing to fill.
    expect(button(band.panel, "Fill gaps")?.disabled).toBe(true);
  });

  it("takes the height band's place as a number and lays it with a button (Discussion #3216)", () => {
    const at = (settings: Partial<PaintToolSettings>, bodyHeight = 50, units?: string) => {
      act(() => root?.unmount());
      container?.remove();
      return mount({ settings: { mode: "height", band: 5, ...settings }, bodyHeight, units });
    };
    const { panel, calls } = at({ bandFrom: 12.5 });
    const slider = panel.querySelector<HTMLInputElement>("input[type=range][aria-label='From the bottom']")!;
    expect([slider.value, slider.min, slider.max]).toEqual(["12.5", "-5", "50"]);
    const field = slider.closest("label")!.querySelector<HTMLInputElement>("input:not([type=range])")!;
    act(() => {
      field.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, "20.3");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => field.blur());
    click(button(panel, "Paint the band at this height"));
    expect(calls).toEqual([JSON.stringify({ bandFrom: 20.3 }), "band"]);
    // With the eraser on the button says so.
    expect(button(at({ erase: true }).panel, "Erase the band at this height")?.disabled).toBe(false);
    // A band that only touches the body from above or below paints nothing; one that reaches in by a little does.
    const off = (bandFrom: number) => button(at({ bandFrom }).panel, "Paint the band at this height")!.disabled;
    expect([-5, -4.9, 49.9, 50].map(off)).toEqual([true, false, false, true]);
    // The place is a length like any: shown in the design's unit.
    const inches = at({ bandFrom: 25.4 }, 50.8, "Imperial").panel.querySelector("input[type=range][aria-label='From the bottom']")!.closest("label")!;
    expect(inches.querySelector<HTMLInputElement>("input:not([type=range])")!.value).toBe("1.00");
    expect(button(at({ mode: "brush" }).panel, "Paint the band at this height")).toBeUndefined();
  });

  it("tells how the magnetic lasso is laid, closed and taken back, with no size to set", () => {
    const { panel } = mount({ settings: { mode: "magnet" } });
    expect(panel.querySelector("[role=status]")?.textContent).toContain("Click roughly along an edge; the line finds it.");
    expect(panel.querySelector("[role=status]")?.textContent).toContain("Backspace takes a point back");
    expect(panel.textContent).toContain("borders of paint already on it");
    expect(panel.textContent).not.toContain("Diameter");
    expect(panel.textContent).not.toContain("Pen pressure");
  });

  it("shows the circle's diameter in circle mode, and the eraser's own words", () => {
    const { panel } = mount({ settings: { mode: "circle", erase: true } });
    expect(panel.textContent).toContain("Diameter");
    expect(panel.textContent).not.toContain("Stop at edges sharper than");
    expect(panel.querySelector("[role=status]")?.textContent).toBe("Eraser: click where a round patch of paint should come off.");
    expect(button(panel, "Eraser")?.getAttribute("aria-pressed")).toBe("true");
    // With the eraser on, no colour is the one chosen.
    expect(panel.querySelectorAll(".color-grid .selected")).toHaveLength(0);
  });

  it("picks a colour of the design, its own colour, or the eraser", () => {
    const { panel, calls } = mount();
    const [design, basic] = [...panel.querySelectorAll<HTMLElement>(".color-grid")];
    const swatches = [...design.querySelectorAll<HTMLButtonElement>("button")];
    expect(swatches.map((entry) => entry.title)).toEqual(["#1C7ED6", "#2F9E44", "#FFFFFF"]);
    expect(swatches.map((entry) => entry.getAttribute("aria-checked"))).toEqual(["false", "true", "false"]);
    // The basic colours stand under them, whatever the design holds (Discussion #2210).
    expect(basic.getAttribute("aria-label")).toBe("Basic colours");
    expect([...basic.querySelectorAll("button")].map((entry) => entry.title)).toEqual(SOLID_COLORS.map((color) => color.toUpperCase()));
    click(swatches[2]);
    click(basic.querySelector("button[title='#D41721']"));
    const own = panel.querySelector<HTMLInputElement>("input[type=color]")!;
    expect(own.value).toBe("#2f9e44");
    act(() => {
      own.value = "#ae3ec9";
      own.dispatchEvent(new Event("change"));
    });
    click(button(panel, "Eraser"));
    expect(calls).toEqual([
      JSON.stringify({ color: "#ffffff", erase: false }),
      JSON.stringify({ color: "#d41721", erase: false }),
      JSON.stringify({ color: "#ae3ec9", erase: false }),
      JSON.stringify({ erase: true }),
    ]);
  });

  it("says that the fill shows its area before the click, and takes a colour off a body in the view (Discussion #3232)", () => {
    const { panel, calls } = mount();
    expect(panel.textContent).toContain("The area a click would fill lights up under the pointer.");
    const pick = button(panel, "Pick up a colour")!;
    expect(pick.getAttribute("aria-pressed")).toBe("false");
    click(pick);
    expect(calls).toEqual(["pick"]);
    act(() => root?.unmount());
    container?.remove();
    // Waiting for that click, the window says so, and the eraser is not what the click does.
    const waiting = mount({ picking: true, settings: { erase: true } });
    expect(waiting.panel.querySelector("[role=status]")?.textContent).toBe("Click a body where it shows the colour to paint with.");
    expect(button(waiting.panel, "Pick up a colour")!.getAttribute("aria-pressed")).toBe("true");
    expect(button(waiting.panel, "Eraser")!.getAttribute("aria-pressed")).toBe("false");
    act(() => root?.unmount());
    container?.remove();
    expect(mount({ settings: { mode: "circle" } }).panel.textContent).not.toContain("lights up");
  });

  it("replaces a colour the bodies show by the one chosen, once it is said which (Discussion #3232)", () => {
    const { panel, calls } = mount({ shownColors: ["#1c7ed6", "#2f9e44", "#e03131"] });
    const group = panel.querySelector<HTMLElement>("[role=radiogroup][aria-label='Replace a colour everywhere']")!;
    const swatches = [...group.querySelectorAll<HTMLButtonElement>("button")];
    // The green chosen to paint with is what the others become.
    expect(swatches.map((entry) => entry.title)).toEqual(["#1C7ED6", "#E03131"]);
    const replace = button(panel, "Replace with #2F9E44")!;
    expect(replace.disabled).toBe(true);
    click(swatches[1]);
    expect(swatches.map((entry) => entry.getAttribute("aria-checked"))).toEqual(["false", "true"]);
    expect(replace.disabled).toBe(false);
    click(replace);
    expect(calls).toEqual(["replace #e03131 #2f9e44"]);
    act(() => root?.unmount());
    container?.remove();
    // Nothing but the chosen colour to be seen: nothing to replace.
    expect(mount({ shownColors: ["#2f9e44"] }).panel.textContent).not.toContain("Replace a colour everywhere");
  });

  it("counts the strokes, clears them all and closes", () => {
    const empty = mount();
    expect(empty.panel.textContent).toContain("No paint on this body yet.");
    expect(button(empty.panel, "Clear all")?.disabled).toBe(true);
    act(() => root?.unmount());
    const painted = mount({ strokes: 3, wholeFaces: true });
    expect(painted.panel.textContent).toContain("Strokes on this body: 3. Undo takes the last one back.");
    expect(painted.panel.textContent).toContain("This mesh is not closed: circles and lassos follow its triangles.");
    click(button(painted.panel, "Clear all"));
    click(button(painted.panel, "Done"));
    click(painted.panel.querySelector("button[aria-label='Close the paint tool']"));
    expect(painted.calls).toEqual(["clear", "close", "close"]);
  });

  it("speaks German as the editor does", async () => {
    await setLanguage("de", false);
    const { panel } = mount({ settings: { mode: "lasso" } });
    expect(panel.textContent).toContain("Bemalen");
    expect([...panel.querySelectorAll("[role=radio]")].map((entry) => entry.textContent).filter(Boolean)).toEqual(["Füllen", "Kreis", "Pinsel", "Höhenband", "Lasso", "Magnet-Lasso", "Ränder glätten"]);
    expect(panel.querySelector("[role=status]")?.textContent).toBe("Halte die Maustaste gedrückt und umfahre den Bereich.");
    expect([...panel.querySelectorAll("[role=group][aria-label='Spiegeln'] button")].map((entry) => entry.textContent)).toEqual(["Links–rechts", "Oben–unten", "Vorn–hinten"]);
    act(() => root?.unmount());
    container?.remove();
    const smooth = mount({ settings: { mode: "smooth" }, strokes: 1 });
    expect(smooth.panel.querySelector("[role=status]")?.textContent).toBe("Fahre über einen Farbrand, um ihn dort zu glätten. Die Linien zeigen, wo die Ränder dann verlaufen.");
    expect(button(smooth.panel, "Alle Ränder glätten")).toBeTruthy();
  });
});
