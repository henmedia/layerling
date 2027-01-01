// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/languages";
import { sectionEditor } from "@/lib/vase/vase-editors.mjs";
import { buildVase, sectionTable } from "@/lib/vase/vase-geometry.mjs";
import { SECTION_SHAPES, sectionAsDrawn } from "@/lib/vase/vase-section-shapes.mjs";
import { normalizeVaseSettings } from "@/lib/vaseSettings";

// jsdom has no ResizeObserver, no pointer capture and no screen matrix: 1 px is 1 mm here, y upwards.
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
(Element.prototype as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {};
(SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({ inverse: () => ({}) });
(globalThis as { DOMPoint?: unknown }).DOMPoint = class {
  constructor(public x: number, public y: number) {}
  matrixTransform() { return { x: this.x, y: -this.y }; }
};

type Settings = ReturnType<typeof normalizeVaseSettings>;

function pointer(type: string, target: Element, x: number, y: number) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: -y });
  Object.defineProperty(event, "pointerId", { value: 1 });
  target.dispatchEvent(event);
}

/** The cross-section's board on a vase of 100 mm, and every change it hands on. */
function board(settings: Record<string, unknown> = {}) {
  let value: Settings = normalizeVaseSettings({ height: 100, diameter: 100, ...settings });
  const changes: { patch: Partial<Settings>; draft: boolean }[] = [];
  const b = sectionEditor({
    get: () => value,
    set: (patch, options) => {
      value = { ...value, ...patch };
      changes.push({ patch, draft: Boolean(options?.draft) });
      b.render();
    },
    tr: (key) => key,
    locale: "en",
  });
  document.body.append(b.el);
  b.fit();
  const svg = b.el.querySelector(".vz-board > svg")!;
  const hits = () => [...svg.querySelectorAll(".vz-hit")];
  const at = (hit: Element): [number, number] => [Number(hit.getAttribute("cx")), Number(hit.getAttribute("cy"))];
  const button = (label: string) => [...b.el.querySelectorAll("button")].find((el) => el.textContent === label)!;
  return {
    b, svg, changes, button, value: () => value,
    points: () => hits().map(at),
    /** Presses a point, drags it there and lets go; without a place only a click. */
    drag: (index: number, to?: [number, number]) => {
      const hit = hits()[index];
      const from = at(hit);
      pointer("pointerdown", hit, ...from);
      if (to) pointer("pointermove", svg, ...to);
      pointer("pointerup", svg, ...(to ?? from));
    },
    pressed: () => [...b.el.querySelectorAll('.vz-shapes button[aria-pressed="true"]')].map((el) => el.textContent),
  };
}

/** The largest difference of two cross-sections all round, as a share of the radius. */
function difference(a: Record<string, unknown>, b: Record<string, unknown>) {
  const one = sectionTable(normalizeVaseSettings(a)).table, other = sectionTable(normalizeVaseSettings(b)).table;
  return one.reduce((most, v, k) => Math.max(most, Math.abs(v - other[k])), 0);
}

afterEach(() => document.body.replaceChildren());

describe("the cross-section of the settings has points to drag at once (Discussion #3274)", () => {
  it("shows a circle with its points, and changes nothing while it is only looked at", () => {
    const { b, points, changes, value, drag } = board();
    expect(b.el.querySelector<HTMLElement>(".vz-readonly")!.hidden).toBe(true);
    const at = points();
    expect(at).toHaveLength(2);
    [[0, 50], [50, 0]].forEach((spot, i) => spot.forEach((v, k) => expect(at[i][k]).toBeCloseTo(v, 6)));
    expect(changes).toEqual([]);
    drag(0);
    expect(value().section).toBe("kreis");
    expect(value().drawPoints).toBeNull();
  });

  it("draws from the first drag on, and goes on from the circle", () => {
    const { points, value, changes, drag } = board({ drawSymmetry: "frei" });
    drag(0, [0, 30]);
    expect(value().section).toBe("gezeichnet");
    expect(value().drawSymmetry).toBe("viertel");
    expect(value().diameter).toBeCloseTo(100, 1);
    expect(points()[0][1]).toBeCloseTo(30, 1);
    expect(points()[1][0]).toBeCloseTo(50, 1);
    expect(changes.map(({ draft }) => draft)).toEqual([true, false]);
  });

  it("follows the settings of the circle or the polygon closely, sharp and rounded", () => {
    expect(difference({}, { section: "gezeichnet", ...sectionAsDrawn(normalizeVaseSettings({})) })).toBeLessThan(5e-4);
    for (const polySides of [3, 6, 12, 13, 24]) {
      for (const polyRound of [0, 0.2, 1]) {
        const settings = normalizeVaseSettings({ section: "vieleck", polySides, polyRound });
        const drawn = { ...settings, section: "gezeichnet", ...sectionAsDrawn(settings) };
        expect(difference(settings, drawn), `${polySides} sides, ${polyRound}`).toBeLessThan(2e-3);
      }
    }
  });

  it("has a polygon's corner turned on by the windmill, so all of them follow the one dragged", () => {
    const { points, value, drag } = board({ section: "vieleck", polySides: 6, polyRound: 0 });
    expect(points()).toHaveLength(2);
    drag(1, [30, -17]);
    expect(value()).toMatchObject({ section: "gezeichnet", drawSymmetry: "windmuehle", drawRepeat: 6 });
  });

  it("keeps asking first for a wave, whose bends are too many to drag", () => {
    const { b, points, button, value } = board({ section: "welle" });
    expect(b.el.querySelector<HTMLElement>(".vz-readonly")!.hidden).toBe(false);
    expect(points()).toEqual([]);
    button("vaseDraw.drawYourself").click();
    expect(value().section).toBe("gezeichnet");
  });

  it("leaves a drawing kept from before alone when Reset has nothing to reset", () => {
    const kept = [{ x: 0, y: 1, corner: true }, { x: 0.5, y: 0, corner: true }];
    const { button, value, points } = board({ drawPoints: kept });
    expect(points()[1][0]).toBeCloseTo(50, 6);
    expect(button("vaseDraw.reset").disabled).toBe(true);
    expect(value().drawPoints).toEqual(kept);
  });
});

describe("ready-made cross-sections to start from (Discussion #3274)", () => {
  it("loads a shape in one step, keeps the diameter and lets its points be dragged", () => {
    const { b, button, changes, value, pressed, points, drag } = board();
    expect(b.el.querySelectorAll(".vz-shapes button")).toHaveLength(SECTION_SHAPES.length);
    expect(pressed()).toEqual(["vase.sectionCircle"]);
    button("shape.star").click();
    expect(changes).toHaveLength(1);
    expect(changes[0].draft).toBe(false);
    expect(value()).toMatchObject({ section: "gezeichnet", drawSymmetry: "windmuehle", drawRepeat: 8, diameter: 100 });
    expect(pressed()).toEqual(["shape.star"]);
    const [x, y] = points()[1];
    drag(1, [x * 0.8, y * 0.8]);
    expect(value().diameter).toBeCloseTo(100, 6);
    expect(pressed()).toEqual([]);
    button("shape.heart").click();
    expect(value().drawSymmetry).toBe("halb");
    expect(pressed()).toEqual(["shape.heart"]);
  });

  it("goes back to the exact circle, and a click on the shape shown changes nothing", () => {
    const { button, changes, value } = board();
    button("vase.sectionCircle").click();
    expect(changes).toEqual([]);
    button("shape.gear").click();
    button("vase.sectionCircle").click();
    expect(value().section).toBe("kreis");
  });

  it("gives the shape to the upper cross-section where that is the drawn one", () => {
    const { button, value } = board({ section: "vieleck", section2: "gezeichnet" });
    button("vaseDraw.shapeDiamond").click();
    expect(value()).toMatchObject({ section: "vieleck", section2: "gezeichnet", drawSymmetry: "viertel" });
    button("vase.sectionCircle").click();
    expect(value()).toMatchObject({ section: "vieleck", section2: "gezeichnet" });
    expect(value().drawPoints).toHaveLength(2);
  });

  it("replaces a wave too", () => {
    const { button, value, points } = board({ section: "welle" });
    button("vaseDraw.shapeSquare").click();
    expect(value().section).toBe("gezeichnet");
    expect(points()).toHaveLength(4);
  });

  it.each(SECTION_SHAPES.map(([name, drawing]) => [name, drawing] as const))("%s is a sound cross-section, and a hollow vase can be built with it", (_name, drawing) => {
    const settings = normalizeVaseSettings({ section: "gezeichnet", quality: "entwurf", body: "hohl", ...drawing });
    expect(settings.drawPoints).toEqual(drawing.drawPoints);
    const { starShaped, valid, table } = sectionTable(settings);
    expect([starShaped, valid]).toEqual([true, true]);
    expect(Math.max(...table)).toBeCloseTo(1, 3);
    expect(buildVase(settings).positions.length).toBeGreaterThan(0);
  });

  it("names every shape in every language", async () => {
    const { b } = board();
    const keys = [...b.el.querySelectorAll(".vz-shapes button")].map((el) => el.textContent!);
    for (const language of LANGUAGES) {
      const messages = Object.values(await import(`../../apps/web/src/lib/messages.${language}.ts`))[0] as Record<string, string>;
      const names = keys.map((key) => messages[key]);
      expect(names.every(Boolean), language).toBe(true);
      expect(new Set(names).size, language).toBe(keys.length);
    }
  });
});

describe("a point moves by the way the pointer has gone (Discussion #3274)", () => {
  it("stays where it is when the press lands beside it and barely moves", () => {
    const { points, svg, changes } = board();
    const hit = svg.querySelectorAll(".vz-hit")[0];
    const before = points()[0];
    pointer("pointerdown", hit, before[0] + 10, before[1] - 6);
    pointer("pointermove", svg, before[0] + 11, before[1] - 6);
    pointer("pointerup", svg, before[0] + 11, before[1] - 6);
    expect(changes).toEqual([]);
    expect(points()[0]).toEqual(before);
  });

  it("does not jump to the pointer when dragged from beside its middle", () => {
    const { points, svg } = board();
    const hit = svg.querySelectorAll(".vz-hit")[1];
    const [x, y] = points()[1];
    pointer("pointerdown", hit, x - 12, y);
    pointer("pointermove", svg, x - 7, y);
    pointer("pointerup", svg, x - 7, y);
    expect(points()[1][0]).toBeCloseTo(x + 5, 6);
  });
});

describe("one pointer drags, and only it (Discussion #3274)", () => {
  it("leaves the held point alone when a second finger moves or lets go", () => {
    const { points, svg } = board();
    const hit = svg.querySelectorAll(".vz-hit")[1];
    const [x, y] = points()[1];
    const second = (type: string, px: number, py: number) => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: px, clientY: -py });
      Object.defineProperty(event, "pointerId", { value: 2 });
      svg.dispatchEvent(event);
    };
    pointer("pointerdown", hit, x, y);
    second("pointerdown", x - 60, y - 60);
    second("pointermove", x - 90, y - 60);
    second("pointerup", x - 90, y - 60);
    expect(points()[1]).toEqual([x, y]);
    pointer("pointermove", svg, x + 6, y);
    pointer("pointerup", svg, x + 6, y);
    expect(points()[1][0]).toBeCloseTo(x + 6, 6);
  });
});
