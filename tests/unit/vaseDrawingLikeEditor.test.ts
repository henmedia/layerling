// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { profileEditor, sectionEditor, twistEditor } from "@/lib/vase/vase-editors.mjs";
import { DRAW_PROFILE } from "@/lib/vase/vase-geometry.mjs";
import { normalizeVaseSettings } from "@/lib/vaseSettings";

// jsdom has no ResizeObserver, no pointer capture and no screen matrix: the board's points are dragged in mm here.
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
(Element.prototype as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {};
(SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({ inverse: () => ({}) });
(globalThis as { DOMPoint?: unknown }).DOMPoint = class {
  constructor(public x: number, public y: number) {}
  matrixTransform() { return { x: this.x, y: -this.y }; }
};

function pointer(type: string, target: Element, x = 0, y = 0) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: -y });
  Object.defineProperty(event, "pointerId", { value: 1 });
  target.dispatchEvent(event);
}

/** A drawing board on a vase, and every change it hands on. */
function board(editor: typeof profileEditor, settings: Record<string, unknown> = {}) {
  let value = normalizeVaseSettings(settings);
  const changes: { patch: Record<string, unknown>; draft: boolean }[] = [];
  const b = editor({
    get: () => value,
    set: (patch: Record<string, unknown>, options?: { draft?: boolean }) => {
      value = { ...value, ...patch };
      changes.push({ patch, draft: Boolean(options?.draft) });
      b.render();
    },
    tr: (key: string) => key,
    locale: "en",
  });
  document.body.append(b.el);
  b.fit();
  const row = (label: string) => [...b.el.querySelectorAll<HTMLElement>(".range-property")].find((el) => el.querySelector(".range-property-name")!.textContent === label)!;
  const slide = (label: string, to: number) => {
    const range = row(label).querySelector<HTMLInputElement>('input[type="range"]')!;
    range.value = String(to);
    range.dispatchEvent(new Event("input", { bubbles: true }));
    return range;
  };
  const number = (label: string) => row(label).querySelector<HTMLInputElement>('input[type="text"]')!;
  return { b, changes, row, slide, number, value: () => value };
}

const knobX = (el: Element) => [...el.querySelectorAll(".vz-knob")].map((k) => (k.tagName === "rect" ? Number(k.getAttribute("x")) + Number(k.getAttribute("width")) / 2 : Number(k.getAttribute("cx"))));
const drawnProfile = { profile: "gezeichnet", profilePoints: DRAW_PROFILE.map((pt) => [...pt]) };

describe("the vase's body form is drawn left of the axis, as the sketch's revolve (Discussion #3091)", () => {
  it("shows every point and the drawn line on the left", () => {
    const { b } = board(profileEditor);
    expect(knobX(b.el).length).toBeGreaterThan(2);
    expect(knobX(b.el).every((x) => x < 0)).toBe(true);
    const line = [...b.el.querySelector(".vz-edit")!.getAttribute("d")!.matchAll(/[ML](-?[\d.]+) /g)].map((m) => Number(m[1]));
    expect(line.every((x) => x < 0)).toBe(true);
  });

  it("changes nothing on a vase drawn before, neither when it is shown nor when a point is let go where it was", () => {
    const { b, changes, value } = board(profileEditor, drawnProfile);
    const before = value();
    expect(changes).toEqual([]);
    const svg = b.el.querySelector("svg")!;
    const hit = b.el.querySelectorAll(".vz-hit")[1];
    const [x, y] = [Number(hit.getAttribute("cx")), Number(hit.getAttribute("cy"))];
    pointer("pointerdown", hit, x, y);
    pointer("pointermove", svg, x, y);
    pointer("pointerup", svg, x, y);
    expect(value().height).toBeCloseTo(before.height, 6);
    expect(value().diameter).toBeCloseTo(before.diameter, 6);
    value().profilePoints!.forEach((pt, i) => {
      const was = before.profilePoints![i] as number[];
      (pt as number[]).forEach((v, k) => expect(v).toBeCloseTo(was[k], 6));
    });
  });

  it("widens the vase when a point is dragged to the left, and keeps the radius a positive number", () => {
    const { b, value, number } = board(profileEditor, drawnProfile);
    const svg = b.el.querySelector("svg")!;
    const hit = b.el.querySelectorAll(".vz-hit")[1];
    pointer("pointerdown", hit, Number(hit.getAttribute("cx")), Number(hit.getAttribute("cy")));
    pointer("pointermove", svg, -100, Number(hit.getAttribute("cy")));
    pointer("pointerup", svg, -100, Number(hit.getAttribute("cy")));
    expect(value().diameter).toBeCloseTo(200, 6);
    expect(Number(number("vaseDraw.radius").value)).toBe(100);
  });

  it("leans the curve the way its line is dragged: the upper end to the left widens upwards", () => {
    const { b, number } = board(profileEditor, drawnProfile);
    b.select(1);
    const svg = b.el.querySelector("svg")!;
    const point = b.el.querySelectorAll(".vz-hit")[1];
    const [x, y] = [Number(point.getAttribute("cx")), Number(point.getAttribute("cy"))];
    // The line's two ends come after the points; the first is its upper one.
    const ends = [...b.el.querySelectorAll(".vz-hit")].slice(-2);
    expect(Number(ends[0].getAttribute("cy"))).toBeGreaterThan(y);
    pointer("pointerdown", ends[0], Number(ends[0].getAttribute("cx")), Number(ends[0].getAttribute("cy")));
    pointer("pointermove", svg, x - 10, y + 10);
    pointer("pointerup", svg, x - 10, y + 10);
    expect(Number(number("vaseDraw.angle").value)).toBeCloseTo(45, 1);
    const line = b.el.querySelector("line.vz-tangent")!;
    const [x2, y2] = [Number(line.getAttribute("x2")), Number(line.getAttribute("y2"))];
    expect(x2 - x).toBeLessThan(0);
    expect(x2 - x).toBeCloseTo(-(y2 - y), 3);
  });
});

describe("the vase drawing's rows are the editor's (Discussion #3091)", () => {
  it("has the name, the number and a slider for each measure of the point, on all three boards", () => {
    for (const [editor, settings] of [[profileEditor, {}], [sectionEditor, { section: "gezeichnet" }], [twistEditor, { twistMode: "kurve" }]] as const) {
      const { b, changes } = board(editor, settings);
      b.select(1);
      const group = [...b.el.querySelectorAll(".vz-group")].find((el) => el.querySelector(".property-section-header")!.textContent === "vaseDraw.groupPoint")!;
      const rows = [...group.querySelectorAll<HTMLElement>(".range-property:not([hidden])")];
      expect(rows.length).toBe(editor === twistEditor ? 2 : 3);
      for (const row of rows) {
        const range = row.querySelector<HTMLInputElement>('.range-control input[type="range"]')!;
        const text = row.querySelector<HTMLInputElement>(".range-property-header .range-value-control input")!;
        expect(Number(range.min)).toBeLessThan(Number(range.max));
        // The slider stands on the number the field shows.
        if (!range.disabled) expect(Number(range.value)).toBeCloseTo(Number(text.value), 0);
      }
      expect(changes).toEqual([]);
    }
  });

  it("changes the vase roughly while a slider moves, and once in full when it is let go", () => {
    const { b, slide, changes, value } = board(profileEditor, drawnProfile);
    b.select(1);
    const range = slide("vaseDraw.radius", 55);
    const end = range.max;
    slide("vaseDraw.radius", 70);
    expect(changes.map((change) => change.draft)).toEqual([true, true]);
    // The vase grew, the slider's ends stay under the hand until it is let go.
    expect(value().diameter).toBeCloseTo(140, 6);
    expect(range.max).toBe(end);
    range.dispatchEvent(new Event("pointerup"));
    range.dispatchEvent(new Event("change", { bubbles: true }));
    expect(changes.map((change) => change.draft)).toEqual([true, true, false]);
    expect(Number(range.max)).toBeGreaterThan(Number(end) - 1);
    expect(Number(range.value)).toBeCloseTo(70, 1);
  });

  it("ends the drag also when the slider is let go where it was taken, which sends no change", () => {
    const { b, slide, changes } = board(twistEditor, { twistMode: "kurve" });
    b.select(1);
    const range = slide("vaseDraw.angle", 40);
    slide("vaseDraw.angle", 0);
    range.dispatchEvent(new Event("pointerup"));
    expect(changes.at(-1)!.draft).toBe(false);
  });

  it("sets the angle and the cross-section's points with their sliders", () => {
    const profile = board(profileEditor, drawnProfile);
    profile.b.select(1);
    profile.slide("vaseDraw.angle", 30).dispatchEvent(new Event("change"));
    expect(Number(profile.number("vaseDraw.angle").value)).toBeCloseTo(30, 1);
    const section = board(sectionEditor, { section: "gezeichnet", drawSymmetry: "frei" });
    section.b.select(1);
    section.slide("X", 12).dispatchEvent(new Event("change"));
    expect(Number(section.number("X").value)).toBeCloseTo(12, 0);
    expect(section.changes.map((change) => change.draft)).toEqual([true, false]);
  });

  it("shows an upright curve's angle as 0, not as -0", () => {
    const { b, number } = board(profileEditor, { profile: "gezeichnet", profilePoints: [[0, 0.8], [0.5, 1, 2, -1e-6], [1, 0.8]] });
    b.select(1);
    expect(number("vaseDraw.angle").value).toBe("0");
  });

  it("keeps the lowest point on the bed and shows no number without a point", () => {
    const { b, row, number } = board(profileEditor);
    expect(number("vaseDraw.radius").value).toBe("");
    expect(row("vaseDraw.radius").querySelector<HTMLInputElement>('input[type="range"]')!.disabled).toBe(true);
    b.select(0);
    expect(row("vaseDraw.height").querySelector<HTMLInputElement>('input[type="range"]')!.disabled).toBe(true);
    expect(row("vaseDraw.radius").querySelector<HTMLInputElement>('input[type="range"]')!.disabled).toBe(false);
  });

  it("folds a group by its header", () => {
    const { b } = board(profileEditor);
    const header = b.el.querySelector<HTMLButtonElement>(".vz-group .property-section-header")!;
    expect(header.getAttribute("aria-expanded")).toBe("true");
    header.click();
    expect(header.getAttribute("aria-expanded")).toBe("false");
    expect(header.parentElement!.classList.contains("collapsed")).toBe(true);
    header.click();
    expect(header.parentElement!.classList.contains("collapsed")).toBe(false);
  });
});
