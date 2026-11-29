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
 * a fill and the size of a circle, how many strokes the body carries, Clear all and Done.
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

function mount(props: { settings?: Partial<PaintToolSettings>; strokes?: number; wholeFaces?: boolean } = {}) {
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
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onChange: (patch) => calls.push(JSON.stringify(patch)),
      onClear: () => calls.push("clear"),
      onFillGaps: () => calls.push("fill-gaps"),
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
    expect(modes.map((entry) => entry.textContent)).toEqual(["Fill", "Circle", "Brush", "Height band", "Lasso", "Magnetic lasso"]);
    expect(modes.map((entry) => entry.getAttribute("aria-checked"))).toEqual(["true", "false", "false", "false", "false", "false"]);
    expect(panel.querySelector("[role=status] small")?.textContent).toBe("Click a face to fill it up to its sharp edges.");
    expect(panel.textContent).toContain("Stop at edges sharper than");
    expect(panel.textContent).not.toContain("Diameter");
    click(modes[1]);
    click(modes[4]);
    click(modes[2]);
    click(modes[5]);
    click(modes[3]);
    expect(calls).toEqual(["circle", "lasso", "brush", "magnet", "height"].map((mode) => JSON.stringify({ mode })));
  });

  it("gives the brush its width and the pen's pressure (Discussion #1778)", () => {
    const { panel, calls } = mount({ settings: { mode: "brush" } });
    expect(panel.textContent).toContain("Diameter");
    expect(panel.querySelector("[role=status] small")?.textContent).toBe("Hold the button down on the body and paint a line.");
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
    expect(band.panel.querySelector("[role=status] small")?.textContent).toBe("Click the body at the height the band should run round.");
    // Nothing painted yet, nothing to fill.
    expect(button(band.panel, "Fill gaps")?.disabled).toBe(true);
  });

  it("tells how the magnetic lasso is laid, closed and taken back, with no size to set", () => {
    const { panel } = mount({ settings: { mode: "magnet" } });
    expect(panel.querySelector("[role=status] small")?.textContent).toContain("Click roughly along an edge; the line finds it.");
    expect(panel.querySelector("[role=status] small")?.textContent).toContain("Backspace takes a point back");
    expect(panel.textContent).toContain("borders of paint already on it");
    expect(panel.textContent).not.toContain("Diameter");
    expect(panel.textContent).not.toContain("Pen pressure");
  });

  it("shows the circle's diameter in circle mode, and the eraser's own words", () => {
    const { panel } = mount({ settings: { mode: "circle", erase: true } });
    expect(panel.textContent).toContain("Diameter");
    expect(panel.textContent).not.toContain("Stop at edges sharper than");
    expect(panel.querySelector("[role=status] small")?.textContent).toBe("Eraser: click where a round patch of paint should come off.");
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

  it("counts the strokes, clears them all and closes", () => {
    const empty = mount();
    expect(empty.panel.textContent).toContain("No paint on this body yet.");
    expect(button(empty.panel, "Clear all")?.disabled).toBe(true);
    act(() => root?.unmount());
    const painted = mount({ strokes: 3, wholeFaces: true });
    // The docked panel folds a hint after its first sentence: unfold them to read them whole.
    act(() => painted.panel.querySelectorAll<HTMLButtonElement>("button.tool-hint-more[aria-expanded=false]").forEach((more) => more.click()));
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
    expect([...panel.querySelectorAll("[role=radio]")].map((entry) => entry.textContent).filter(Boolean)).toEqual(["Füllen", "Kreis", "Pinsel", "Höhenband", "Lasso", "Magnet-Lasso"]);
    expect(panel.querySelector("[role=status] small")?.textContent).toBe("Halte die Maustaste gedrückt und umfahre den Bereich.");
  });
});
