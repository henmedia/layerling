// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PenHoverTips } from "@/components/PenHoverTips";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { setLanguage } from "@/lib/i18n";
import { normalizeLidOptions } from "@/lib/lidTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLElement;
beforeEach(() => { setLanguage("en"); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;

function slider(props: Record<string, unknown>, start: number, kept: (value: number) => number) {
  let now = start;
  function Held() {
    const [value, set] = useState(start);
    now = value;
    return createElement(EdgeModifierSlider, { label: "Turn", min: 0, max: 90, step: 5, decimals: 0, workspace: DEFAULT_WORKPLANE_WORKSPACE, ...props, value, onChange: (next: number) => set(kept(next)) });
  }
  act(() => root.render(createElement(Held)));
  const range = host.querySelector<HTMLInputElement>('input[type="range"]')!;
  const to = (value: number) => {
    act(() => { setValue.call(range, String(value)); range.dispatchEvent(new Event("input", { bubbles: true })); });
    return now;
  };
  const press = () => act(() => { range.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true })); });
  const release = () => act(() => { window.dispatchEvent(new MouseEvent("pointerup")); });
  return { to, press, release };
}
const turn = (value: number) => normalizeLidOptions({ bayonetTurn: value }).bayonetTurn;
const knuckles = (value: number) => normalizeLidOptions({ hingeKnuckles: value }).hingeKnuckles;

describe("dragging a slider over a gap", () => {
  it("does not go back and forth between both ends of the gap", () => {
    const { to, press, release } = slider({ gap: { from: 0, to: 15 } }, 0, turn);
    press();
    expect([5, 5, 10, 10, 5, 10, 20].map(to)).toEqual([15, 15, 15, 15, 15, 15, 20]);
    expect(to(0)).toBe(0);
    release();
    to(20);
    press();
    expect([15, 10, 5, 10].map(to)).toEqual([15, 0, 0, 0]);
    release();
  });

  it("still crosses the gap with the arrow keys, which do not drag", () => {
    const { to } = slider({ gap: { from: 0, to: 15 } }, 0, turn);
    expect(to(5)).toBe(15);
    expect(to(10)).toBe(0);
  });

  it("reaches every count of hinge knuckles", () => {
    const { to, press } = slider({ max: 15, step: 1, buttonStep: 2, gap: { from: 0, to: 3 } }, 9, knuckles);
    press();
    expect([7, 5, 3, 0].map(to)).toEqual([7, 5, 3, 0]);
  });
});

describe("a help card opened with Tab", () => {
  it("stays when its field is rolled into view", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    act(() => root.render(createElement("div", null,
      createElement("aside", { className: "edge-modifier-panel" }, createElement(EdgeModifierSlider, { label: "Radius", hint: "Radius of the rounded edge.", value: 2, min: 0, max: 20, step: 1, workspace: DEFAULT_WORKPLANE_WORKSPACE, onChange: () => undefined })),
      createElement(PenHoverTips, { cards: true }))));
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true })); });
    act(() => { host.querySelector<HTMLInputElement>('input[type="text"]')!.focus(); });
    expect(document.querySelector(".tool-help-card")).not.toBeNull();
    act(() => { host.querySelector("aside")!.dispatchEvent(new Event("scroll")); });
    expect(document.querySelector(".tool-help-card")).not.toBeNull();
    act(() => { host.querySelector<HTMLInputElement>('input[type="text"]')!.blur(); });
    expect(document.querySelector(".tool-help-card")).toBeNull();
  });
});
