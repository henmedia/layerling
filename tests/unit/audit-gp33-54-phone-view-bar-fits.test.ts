// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import postcss, { type AtRule, type Rule } from "postcss";
import { afterEach, describe, expect, it } from "vitest";
import { useViewBarTwoColumns, viewBarFitScale, VIEW_BAR_BOTTOM_MARGIN_PX, VIEW_BAR_SMALLEST_SCALE } from "@/lib/viewBarLayout";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * On a phone with large controls the unfolded view bar was taller than the view even in columns: it ended at 935 of
 * 844 px, and its last buttons were out of reach. jsdom lays nothing out: the bar here has rows of 40 px at Medium, which
 * follow the size, and frames that do not.
 */
const FRAMES = 84;
const width = window.innerWidth;
let root: Root | null = null;
let host: HTMLElement;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  document.documentElement.removeAttribute("style");
  Object.defineProperty(window, "innerWidth", { value: width, configurable: true, writable: true });
});

function mount(given: { phone: boolean; scale: number; stage: number; rows: number; top?: number }) {
  const at = { top: 120, open: true, ...given };
  const measured: string[] = [];
  Object.defineProperty(window, "innerWidth", { value: at.phone ? 390 : 1400, configurable: true, writable: true });
  const Bar = ({ open }: { open: boolean; turn: number }) => {
    const ref = useRef<HTMLDivElement | null>(null);
    useViewBarTwoColumns(ref, open, "all");
    return createElement("div", { ref, className: "camera-controls", style: { top: `${at.top}px` } });
  };
  host = document.body.appendChild(document.createElement("main"));
  host.className = "workplane-stage";
  host.getBoundingClientRect = () => new DOMRect(0, 0, 390, at.stage);
  root = createRoot(host);
  // The CSS top, which the hook reads with the inline one taken off.
  const sheet = document.head.appendChild(document.createElement("style"));
  sheet.textContent = `.camera-controls { top: ${at.top}px; }`;
  const scaleOf = (bar: HTMLElement) => Math.min(at.scale, Number(bar.style.getPropertyValue("--view-bar-fit") || 2));
  const heightOf = (bar: HTMLElement) => FRAMES + at.rows * (bar.dataset.twoColumns === "true" ? 1 : 2) * 40 * scaleOf(bar);
  const original = HTMLElement.prototype.getBoundingClientRect;
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    if (!this.classList.contains("camera-controls")) return original.call(this);
    measured.push(this.style.getPropertyValue("--view-bar-fit"));
    return new DOMRect(0, 0, 102, heightOf(this));
  };
  let turn = 0;
  const draw = (next: Partial<typeof at> = {}) => {
    Object.assign(at, next);
    document.documentElement.style.setProperty("--toolbar-scale", String(at.scale));
    act(() => root!.render(createElement(Bar, { open: at.open, turn: turn += 1 })));
    act(() => void window.dispatchEvent(new Event("resize")));
    return new Promise((done) => setTimeout(done, 60));
  };
  const bar = () => host.querySelector<HTMLElement>(".camera-controls")!;
  return {
    draw, bar, scale: () => scaleOf(bar()), bottom: () => at.top + heightOf(bar()), fit: () => bar().style.getPropertyValue("--view-bar-fit"),
    end: () => { HTMLElement.prototype.getBoundingClientRect = original; sheet.remove(); },
  };
}

describe("Audit gp33-54: on a phone the unfolded view bar ends inside the view", () => {
  it.each([
    ["Large at 390 x 844", 1.25, 713, 120, 12],
    ["Large at 390 x 740", 1.25, 609, 96, 12],
    ["Medium at 390 x 740", 1, 620, 96, 12],
  ])("%s", async (_, scale, stage, top, rows) => {
    const h = mount({ phone: true, scale, stage, top, rows });
    try {
      await h.draw();
      expect(h.bar().dataset.twoColumns).toBe("true");
      expect(top + FRAMES + rows * 40 * scale).toBeGreaterThan(stage);
      expect(h.bottom()).toBeLessThanOrEqual(stage - VIEW_BAR_BOTTOM_MARGIN_PX);
      // No smaller than needed: a hundredth more would not fit.
      expect(h.bottom() + rows * 40 * 0.011).toBeGreaterThan(stage - VIEW_BAR_BOTTOM_MARGIN_PX);
      const first = h.fit();
      await h.draw();
      expect(h.fit()).toBe(first);
    } finally { h.end(); }
  });

  it("takes its full size back in a taller view, at Medium and when it is folded", async () => {
    const h = mount({ phone: true, scale: 1.25, stage: 713, rows: 12 });
    try {
      await h.draw();
      expect(h.scale()).toBeLessThan(1.25);
      await h.draw({ stage: 900 });
      expect(h.fit()).toBe("");
      await h.draw({ stage: 713 });
      expect(h.fit()).not.toBe("");
      await h.draw({ scale: 1 });
      expect(h.fit()).toBe("");
      await h.draw({ scale: 1.25 });
      expect(h.fit()).not.toBe("");
      await h.draw({ open: false });
      expect(h.fit()).toBe("");
      expect(h.bar().dataset.twoColumns).toBeUndefined();
    } finally { h.end(); }
  });

  it("leaves the desktop alone", async () => {
    const h = mount({ phone: false, scale: 1.25, stage: 713, rows: 12 });
    try {
      await h.draw();
      expect(h.bar().dataset.twoColumns).toBe("true");
      expect(h.fit()).toBe("");
    } finally { h.end(); }
  });

  it("stops where a finger would no longer hit the buttons, and never makes them larger", () => {
    expect(viewBarFitScale({ room: 100, scale: 1.25, height: 684, smallerHeight: 384 })).toBe(VIEW_BAR_SMALLEST_SCALE);
    expect(viewBarFitScale({ room: 700, scale: 1.25, height: 684, smallerHeight: 384 })).toBeNull();
    // Small controls are smaller than that already.
    expect(viewBarFitScale({ room: 10, scale: 0.5, height: 684, smallerHeight: 384 })).toBe(0.5);
    // A height that does not follow the size says nothing.
    expect(viewBarFitScale({ room: 500, scale: 1.25, height: 684, smallerHeight: 684 })).toBeNull();
    expect(viewBarFitScale({ room: Number.NaN, scale: 1.25, height: 684, smallerHeight: 384 })).toBeNull();
  });

  it("is what the stylesheet draws the buttons by, on a phone alone, and not what the properties are placed by", () => {
    const found: Array<[string, string]> = [];
    postcss.parse(readFileSync(resolve(process.cwd(), "apps/web/src/app/globals.css"), "utf8")).walkRules((rule: Rule) => {
      rule.walkDecls((declaration) => {
        if (declaration.value.includes("--view-bar-fit")) found.push([`${(rule.parent as AtRule).params} | ${rule.selector}`, `${declaration.prop}: ${declaration.value}`]);
      });
    });
    expect(found).toEqual([["(max-width: 640px) | .workplane-stage > .camera-controls:not(.measure-bar)", "--toolbar-scale: min(var(--bar-scale), var(--view-bar-fit, 2))"]]);
  });
});
