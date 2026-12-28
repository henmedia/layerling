// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { profileEditor, sectionEditor, twistEditor } from "@/lib/vase/vase-editors.mjs";
import { drawnSectionPoints, normalizeProfilePoints, normalizeTwistPoints, profileSpline } from "@/lib/vase/vase-geometry.mjs";
import { normalizeVaseSettings } from "@/lib/vaseSettings";

// jsdom has no ResizeObserver, no pointer capture and no screen matrix: 1 px is 1 mm here, y upwards.
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
(Element.prototype as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {};
(SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({ inverse: () => ({}) });
(globalThis as { DOMPoint?: unknown }).DOMPoint = class {
  constructor(public x: number, public y: number) {}
  matrixTransform() { return { x: this.x, y: -this.y }; }
};

type Spot = [number, number];
type Options = { alt?: boolean; time?: number };

function pointer(type: string, target: Element, [x, y]: Spot, { alt = false, time }: Options = {}) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: -y, altKey: alt });
  Object.defineProperty(event, "pointerId", { value: 1 });
  if (time !== undefined) Object.defineProperty(event, "timeStamp", { value: time });
  target.dispatchEvent(event);
}

/** A drawing board on a vase, and what a hand does on it. */
function board(editor: typeof profileEditor, settings: Record<string, unknown>) {
  let value = normalizeVaseSettings({ height: 100, diameter: 100, ...settings });
  const drafts: boolean[] = [];
  const b = editor({
    get: () => value,
    set: (patch: Record<string, unknown>, options?: { draft?: boolean }) => {
      value = { ...value, ...patch };
      drafts.push(Boolean(options?.draft));
      b.render();
    },
    tr: (key: string) => key,
    locale: "en",
  });
  document.body.append(b.el);
  b.fit();
  const svg = b.el.querySelector("svg")!;
  const line = (): Spot[] => [...svg.querySelector(".vz-curve-hit")!.getAttribute("d")!.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  /** How near the line comes to a place. */
  const distance = ([x, y]: Spot) => {
    const pts = line();
    return Math.min(...pts.slice(1).map(([bx, by], i) => {
      const [ax, ay] = pts[i];
      const len = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
      const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len));
      return Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y);
    }));
  };
  const knobs = (): Spot[] => [...svg.querySelectorAll(".vz-knob")].map((k) => (k.tagName === "rect"
    ? [Number(k.getAttribute("x")) + Number(k.getAttribute("width")) / 2, Number(k.getAttribute("y")) + Number(k.getAttribute("height")) / 2]
    : [Number(k.getAttribute("cx")), Number(k.getAttribute("cy"))]));
  const drag = (target: Element, from: Spot, to: Spot, options: Options = {}) => {
    pointer("pointerdown", target, from, options);
    pointer("pointermove", svg, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], options);
    pointer("pointermove", svg, to, options);
    pointer("pointerup", svg, to, options);
  };
  const click = (target: Element, at: Spot, options: Options = {}) => {
    pointer("pointerdown", target, at, options);
    pointer("pointerup", svg, at, options);
  };
  const hits = () => [...svg.querySelectorAll(".vz-hit")];
  const button = (label: string) => [...b.el.querySelectorAll("button")].find((el) => el.textContent === label)!;
  return {
    b, svg, line, distance, knobs, drafts, click, button, hits,
    value: () => value,
    bend: (from: Spot, to: Spot) => drag(svg.querySelector(".vz-curve-hit")!, from, to, { alt: true }),
    dragLine: (from: Spot, to: Spot) => drag(svg.querySelector(".vz-curve-hit")!, from, to),
    dragHit: (index: number, to: Spot, options?: Options) => {
      const hit = hits()[index];
      drag(hit, [Number(hit.getAttribute("cx")), Number(hit.getAttribute("cy"))], to, options);
    },
    clickPoint: (index: number, options?: Options) => click(hits()[index], knobs()[index], options),
    clickLine: (at: Spot, options?: Options) => click(svg.querySelector(".vz-curve-hit")!, at, options),
  };
}

const near = (a: Spot[], b: Spot[], digits = 6) => {
  expect(a).toHaveLength(b.length);
  a.forEach((p, i) => p.forEach((v, k) => expect(v).toBeCloseTo(b[i][k], digits)));
};
const round = { profile: "gezeichnet", profilePoints: [[0, 0.8], [0.5, 1], [1, 0.8]] };
const cylinder = { profile: "gezeichnet", profilePoints: [[0, 1, 1], [0.3, 1, 1], [0.7, 1, 1], [1, 1, 1]] };

describe("Alt + drag bends the line of the vase, as in the sketch (Discussion #3091)", () => {
  it("bends the body form to the pointer, in one step of undo, and leaves the points where they are", () => {
    const { bend, distance, knobs, drafts, value } = board(profileEditor, cylinder);
    const before = knobs();
    bend([-50, 50], [-35, 52]);
    expect(distance([-35, 52])).toBeLessThan(0.05);
    near(knobs(), before);
    expect(drafts).toEqual([true, true, false]);
    expect([value().height, value().diameter]).toEqual([100, 100]);
  });

  it("does nothing on a click with Alt, and a drag without it does not bend", () => {
    const { bend, dragLine, drafts } = board(profileEditor, cylinder);
    bend([-50, 50], [-49, 51]);
    dragLine([-50, 50], [-30, 50]);
    expect(drafts).toEqual([]);
  });

  it("keeps the line beside a corner straight, also when that neighbour moves afterwards", () => {
    const { bend, distance, dragHit, value } = board(profileEditor, cylinder);
    bend([-50, 50], [-30, 50]);
    expect(distance([-50, 15])).toBeLessThan(1e-3);
    expect(value().profilePoints![1]).toEqual([0.3, 1, 2, expect.any(Number), null]);
    expect(value().profilePoints![2]).toEqual([0.7, 1, 2, null, expect.any(Number)]);
    dragHit(0, [-30, 0]);
    expect(distance([-40, 15])).toBeLessThan(0.02);
  });

  it("keeps a round point round: the line runs through it without a kink", () => {
    const { bend, value } = board(profileEditor, round);
    bend([-47, 25], [-40, 25]);
    const { mL, mR } = profileSpline(value().profilePoints!);
    expect(Math.abs(mR[1])).toBeGreaterThan(0.1);
    expect(mL[1]).toBeCloseTo(mR[1], 9);
  });

  it("bends a second time from where the line is", () => {
    const { bend, distance } = board(profileEditor, cylinder);
    bend([-50, 50], [-30, 50]);
    bend([-30, 50], [-40, 45]);
    expect(distance([-40, 45])).toBeLessThan(0.05);
  });

  it("never bends the body form over the axis or past the largest diameter", () => {
    for (const to of [[60, 50], [-9000, 50]] as Spot[]) {
      const { bend, line, value } = board(profileEditor, cylinder);
      bend([-50, 50], to);
      expect(line().every(([x, y]) => x < 0 && Number.isFinite(x) && Number.isFinite(y))).toBe(true);
      expect(normalizeProfilePoints(value().profilePoints)).toEqual(value().profilePoints);
    }
  });

  it("shows the whole of a line bent outwards when the view is fitted", () => {
    const { b, bend, svg } = board(profileEditor, cylinder);
    bend([-50, 50], [-110, 50]);
    b.fit();
    const [x0, , w] = svg.getAttribute("viewBox")!.split(" ").map(Number);
    expect(x0).toBeLessThan(-110);
    expect(x0 + w).toBeGreaterThan(110);
  });

  it("bends the twist curve", () => {
    const { bend, distance, value } = board(twistEditor, { twistMode: "kurve", twistPoints: [[0, 0], [1, 0]] });
    bend([0, 50], [20, 50]);
    expect(distance([20, 50])).toBeLessThan(0.05);
    expect(normalizeTwistPoints(value().twistPoints)).toEqual(value().twistPoints);
  });

  it("bends the cross-section, whose points stay put in mm while the diameter grows with the bulge", () => {
    const square = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, y]) => ({ x: x * Math.SQRT1_2, y: y * Math.SQRT1_2, corner: true }));
    const { bend, distance, knobs, line, value } = board(sectionEditor, { section: "gezeichnet", drawSymmetry: "frei", drawPoints: square });
    const before = knobs();
    const side = line()[8];
    expect(side[0]).toBeCloseTo(35.355, 2);
    bend(side, [70, side[1]]);
    expect(distance([70, side[1]])).toBeLessThan(0.1);
    near(knobs(), before, 3);
    expect(value().diameter).toBeGreaterThan(139);
    // The last side, from the last point round to the first.
    const top = line()[3 * 16 + 8];
    bend(top, [top[0], 20]);
    expect(distance([top[0], 20])).toBeLessThan(0.1);
    // The two sides nobody touched are still straight.
    expect(distance([0, -35.355])).toBeLessThan(0.05);
    expect(distance([-35.355, 0])).toBeLessThan(0.05);
  });

  it("keeps a tip on the mirror axis a tip, the same on both sides", () => {
    const tip = [{ x: 0, y: 1, corner: true }, { x: 0.8, y: 0, corner: false }, { x: 0, y: -1, corner: true }];
    const { bend, line, distance, value } = board(sectionEditor, { section: "gezeichnet", drawSymmetry: "halb", drawPoints: tip });
    const at = line()[8];
    bend(at, [at[0] - 8, at[1] - 8]);
    expect(distance([at[0] - 8, at[1] - 8])).toBeLessThan(0.1);
    const all = drawnSectionPoints(normalizeVaseSettings(value()));
    expect(all[0].ty).toBeLessThan(-0.05);
    expect([all[0].ix, all[0].iy]).toEqual([all[0].tx, -all[0].ty!]);
    // A tangent before the point that is no mirror image is passed over as before.
    const old = drawnSectionPoints(normalizeVaseSettings({ section: "gezeichnet", drawSymmetry: "halb", drawPoints: [{ ...tip[0], corner: false, tx: 0.5, ty: 0.2, ix: 0.1, iy: 0.7 }, ...tip.slice(1)] }));
    expect(old[0]).toMatchObject({ tx: 0.5, ty: 0 });
    expect(old[0].ix).toBeUndefined();
  });

  it("leaves a windmill's and a quarter's outline whole", () => {
    for (const drawSymmetry of ["viertel", "windmuehle"]) {
      const { bend, line, distance } = board(sectionEditor, { section: "gezeichnet", drawSymmetry });
      const at = line()[8];
      const to: Spot = [at[0] * 0.9, at[1] * 0.9];
      bend(at, to);
      expect(distance(to)).toBeLessThan(drawSymmetry === "viertel" ? 5 : 0.5);
      expect(line().every((p) => p.every(Number.isFinite))).toBe(true);
    }
  });
});

describe("Alt on a point and on a handle, as in the sketch (Discussion #3091)", () => {
  it("switches a point between corner and round with a click, and only with a click", () => {
    for (const [editor, settings] of [[profileEditor, round], [sectionEditor, { section: "gezeichnet" }], [twistEditor, { twistMode: "kurve", twistPoints: [[0, 0], [0.5, 20], [1, 0]] }]] as const) {
      const { clickPoint, dragHit, svg, knobs } = board(editor, settings);
      const square = () => svg.querySelectorAll(".vz-knob")[1].tagName === "rect";
      const first = square();
      clickPoint(1);
      expect(square()).toBe(first);
      clickPoint(1, { alt: true });
      expect(square()).toBe(!first);
      clickPoint(1, { alt: true });
      expect(square()).toBe(first);
      const [x, y] = knobs()[1];
      dragHit(1, [x - 10, y], { alt: true });
      expect(square()).toBe(first);
      expect(knobs()[1][0]).not.toBeCloseTo(x, 1);
    }
  });

  it("splits a handle with Alt; the side dragged moves alone from then on, until Handle joins the two", () => {
    const { b, dragHit, value, button, hits, knobs } = board(profileEditor, round);
    b.select(1);
    const [x, y] = knobs()[1];
    const slopes = () => { const { mL, mR } = profileSpline(value().profilePoints!); return [mL[1], mR[1]]; };
    dragHit(3, [x - 10, y + 10], { alt: true });
    expect(slopes()[0]).toBeCloseTo(0, 6);
    expect(slopes()[1]).toBeCloseTo(2, 6);
    dragHit(4, [x + 5, y - 10]);
    expect(slopes()[0]).toBeCloseTo(1, 6);
    expect(slopes()[1]).toBeCloseTo(2, 6);
    expect(hits()).toHaveLength(5);
    button("vaseDraw.handle").click();
    expect(slopes()[0]).toBeCloseTo(1.5, 6);
    expect(slopes()[1]).toBeCloseTo(1.5, 6);
  });

  it("splits a cross-section's handle, and the angle then turns both sides together", () => {
    const circle = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([x, y]) => ({ x, y, corner: false }));
    const { b, dragHit, value, knobs } = board(sectionEditor, { section: "gezeichnet", drawSymmetry: "frei", drawPoints: circle });
    b.select(1);
    const [x, y] = knobs()[1];
    dragHit(4, [x - 10, y - 10], { alt: true });
    const point = () => value().drawPoints![1];
    expect(Math.atan2(point().ty!, point().tx!)).toBeCloseTo((-3 * Math.PI) / 4, 6);
    expect(Math.atan2(point().iy!, point().ix!)).toBeCloseTo(-Math.PI / 2, 6);
    const angle = [...b.el.querySelectorAll<HTMLElement>(".range-property")].find((el) => el.querySelector(".range-property-name")!.textContent === "vaseDraw.angle")!.querySelector<HTMLInputElement>('input[type="text"]')!;
    expect(Number(angle.value)).toBeCloseTo(-135, 1);
    angle.value = "-115";
    angle.dispatchEvent(new Event("change"));
    expect((Math.atan2(point().ty!, point().tx!) * 180) / Math.PI).toBeCloseTo(-115, 4);
    expect((Math.atan2(point().iy!, point().ix!) * 180) / Math.PI).toBeCloseTo(-70, 4);
  });

  it("turns a split handle of the body form only as far as neither side falls over, and back again", () => {
    const { b, value } = board(profileEditor, { profile: "gezeichnet", profilePoints: [[0, 0.8], [0.5, 1, 2, 0, 4], [1, 0.8]] });
    b.select(1);
    const range = [...b.el.querySelectorAll<HTMLElement>(".range-property")].find((el) => el.querySelector(".range-property-name")!.textContent === "vaseDraw.angle")!.querySelector<HTMLInputElement>('input[type="range"]')!;
    const slide = (to: number) => { range.value = String(to); range.dispatchEvent(new Event("input", { bubbles: true })); };
    slide(88);
    const [, , , after, before] = value().profilePoints![1] as number[];
    expect(before).toBeGreaterThan(after);
    slide(0);
    expect(value().profilePoints![1][3]).toBeCloseTo(0, 6);
    expect(value().profilePoints![1][4]).toBeCloseTo(4, 6);
  });
});

describe("Add or Remove Points stays on, as in the sketch (Discussion #3091)", () => {
  it("adds and removes one point after another until Escape, which does not reach the window", () => {
    const { b, button, clickLine, clickPoint, knobs, line, svg } = board(profileEditor, round);
    const tool = button("sketch.refine");
    tool.click();
    expect(tool.getAttribute("aria-pressed")).toBe("true");
    const on = (y: number) => line().reduce((a, p) => (Math.abs(p[1] - y) < Math.abs(a[1] - y) ? p : a));
    clickLine(on(20), { time: 1000 });
    clickLine(on(75), { time: 1200 });
    expect(knobs().map(([, y]) => Math.round(y))).toEqual([0, 20, 50, 75, 100]);
    clickPoint(1, { time: 3000 });
    clickPoint(1, { time: 3100 });
    expect(knobs().map(([, y]) => Math.round(y))).toEqual([0, 75, 100]);
    // The lowest and the topmost point stay.
    clickPoint(0, { time: 4000 });
    clickPoint(2, { time: 4100 });
    expect(knobs()).toHaveLength(3);
    let heard = 0;
    const parent = b.el.parentElement!;
    parent.addEventListener("keydown", () => { heard += 1; });
    const escape = () => svg.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    escape();
    expect([tool.getAttribute("aria-pressed"), heard]).toEqual(["false", 0]);
    escape();
    expect(heard).toBe(1);
    clickPoint(1, { time: 6000 });
    expect(knobs()).toHaveLength(3);
  });

  it("does not take the point away again that a double click has just added", () => {
    const { button, clickLine, clickPoint, knobs, line } = board(profileEditor, round);
    button("sketch.refine").click();
    clickLine(line()[60], { time: 1000 });
    clickPoint(1, { time: 1200 });
    expect(knobs()).toHaveLength(4);
    clickPoint(1, { time: 2500 });
    expect(knobs()).toHaveLength(3);
  });

  it("still drags a point while it is on", () => {
    const { button, dragHit, knobs } = board(profileEditor, round);
    button("sketch.refine").click();
    dragHit(1, [-60, 40]);
    near([knobs()[1]], [[-60, 40]]);
  });
});

describe("a point added on a bent line leaves the line as it is", () => {
  it("on the body form and on the cross-section", () => {
    const free = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, y]) => ({ x: x * Math.SQRT1_2, y: y * Math.SQRT1_2, corner: true }));
    for (const [editor, settings, from, to, pick] of [
      [profileEditor, cylinder, [-50, 50], [-30, 50], 110],
      [sectionEditor, { section: "gezeichnet", drawSymmetry: "frei", drawPoints: free }, [35.355, 0], [20, 5], 5],
      [sectionEditor, { section: "gezeichnet", drawSymmetry: "halb" }, null, null, 5],
    ] as const) {
      const { bend, button, clickLine, line, distance, knobs } = board(editor, settings);
      if (from) bend(from as unknown as Spot, to as unknown as Spot);
      else bend(line()[8], [line()[8][0] - 6, line()[8][1] - 4]);
      const before = line();
      const count = knobs().length;
      button("sketch.refine").click();
      clickLine(before[pick]);
      expect(knobs()).toHaveLength(count + 1);
      for (const spot of before) expect(distance(spot)).toBeLessThan(0.12);
    }
  });
});

describe("handles with two slopes in a vase's settings", () => {
  it("keeps them, a straight side as null, through JSON too", () => {
    const points = [[0, 1], [0.3, 1, 2, -1.5, null], [0.6, 0.8, 2, null, 2], [0.8, 0.9, 2, 1, -1], [1, 1]];
    expect(normalizeProfilePoints(JSON.parse(JSON.stringify(points)))).toEqual(points);
    expect(normalizeTwistPoints(points)).toEqual(points);
    expect(normalizeProfilePoints([{ t: 0, r: 1 }, { t: 0.5, r: 1, kind: 2, slope: 1, slopeBefore: null }, { t: 1, r: 1 }])).toEqual([[0, 1], [0.5, 1, 2, 1, null], [1, 1]]);
  });

  it("holds each slope within its limit and passes over what is no number", () => {
    const one = (...handle: unknown[]) => normalizeProfilePoints([[0, 1], [0.5, 1, 2, ...handle], [1, 1]] as never)![1];
    expect(one(99, -99)).toEqual([0.5, 1, 2, 40, -40]);
    expect(one(40, -40)).toEqual([0.5, 1, 2, 40, -40]);
    expect(one(1, "x")).toEqual([0.5, 1, 2, 1]);
    expect(one("x", 1)).toEqual([0.5, 1]);
    expect(one(Infinity, null)).toEqual([0.5, 1]);
    expect(one("", 1)).toEqual([0.5, 1]);
    expect(one(1, -Infinity)).toEqual([0.5, 1, 2, 1]);
    expect(one(null, "x")).toEqual([0.5, 1]);
    // Straight on both sides is a corner.
    expect(one(null, null)).toEqual([0.5, 1, 1]);
    // As before there were two: one slope for both sides, none at all is a round point.
    expect(one(0.5)).toEqual([0.5, 1, 2, 0.5]);
    expect(one(null)).toEqual([0.5, 1, 2, 0]);
    expect(one()).toEqual([0.5, 1]);
  });
});
