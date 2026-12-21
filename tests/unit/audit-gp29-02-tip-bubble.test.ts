// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector, type EnergyChainControls } from "@/components/workplane/ShapeInspector";
import { DEFAULT_ENERGY_CHAIN } from "@/lib/energyChain";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { setLanguage } from "@/lib/i18n";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

class TestPointerEvent extends MouseEvent {
  pointerType: string;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerType = init.pointerType ?? "mouse";
  }
}

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  if (typeof window.PointerEvent === "undefined") {
    Object.defineProperty(window, "PointerEvent", { value: TestPointerEvent, configurable: true });
  }
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  localStorage.clear();
  setLanguage("en");
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  setLanguage("en");
});

function renderCard() {
  const shape = canonicalizeShape({
    id: "energy-chain-1",
    name: "Energy chain 10 × 15",
    kind: "mesh",
    x: 0,
    z: 0,
    elevation: 0,
    width: 180,
    depth: 180,
    height: 23,
    size: 180,
    rotation: 0,
    color: "#ff9a1f",
    groupOperation: "group",
    multicolor: true,
    energyChain: DEFAULT_ENERGY_CHAIN,
  } as WorkplaneShape);
  const controls: EnergyChainControls = {
    settings: DEFAULT_ENERGY_CHAIN,
    footprint: { width: 180, depth: 180 },
    plate: { width: 256, depth: 256 },
    onRegenerate: vi.fn(async () => {}),
  };
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape,
      onUpdate: () => {},
      onDelete: () => {},
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
      energyChain: controls,
    }));
  });
  return container;
}

describe("Audit gp29-02: EnergyChainTipText touch, Escape, and edge placement", () => {
  it("closes a focused tip on Escape and marks Escape handled so the editor keeps selection", () => {
    const el = renderCard();
    const tip = el.querySelector<HTMLElement>(".energy-chain-tip");
    expect(tip).not.toBeNull();
    act(() => { tip!.focus(); });
    expect(document.activeElement).toBe(tip);

    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { tip!.dispatchEvent(esc); });

    expect(escapeWasHandled(esc)).toBe(true);
    expect(document.activeElement).not.toBe(tip);
  });

  it("toggles open and closed on touch tap and closes on outside tap or Escape", () => {
    const el = renderCard();
    const tip = el.querySelector<HTMLElement>(".energy-chain-tip")!;
    const touchDown = () => {
      const Ctor = typeof window.PointerEvent === "function" ? window.PointerEvent : TestPointerEvent;
      const ev = new Ctor("pointerdown", { bubbles: true, cancelable: true, pointerType: "touch" });
      if ((ev as PointerEvent).pointerType !== "touch") Object.defineProperty(ev, "pointerType", { value: "touch" });
      return ev;
    };

    // First tap opens.
    act(() => { tip.dispatchEvent(touchDown()); });
    expect(tip.hasAttribute("data-open")).toBe(true);

    // Second tap toggles closed.
    act(() => { tip.dispatchEvent(touchDown()); });
    expect(tip.hasAttribute("data-open")).toBe(false);

    // Tap open again, then tap outside closes it.
    act(() => { tip.dispatchEvent(touchDown()); });
    expect(tip.hasAttribute("data-open")).toBe(true);
    act(() => { document.body.dispatchEvent(touchDown()); });
    expect(tip.hasAttribute("data-open")).toBe(false);

    // Tap open again, then Escape closes it and marks Escape handled.
    act(() => { tip.dispatchEvent(touchDown()); });
    expect(tip.hasAttribute("data-open")).toBe(true);
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { document.dispatchEvent(esc); });
    expect(tip.hasAttribute("data-open")).toBe(false);
    expect(escapeWasHandled(esc)).toBe(true);
  });

  it("keeps the bubble above when near the bottom edge where room above exceeds room below, and flips below near the top", () => {
    const el = renderCard();
    const tip = el.querySelector<HTMLElement>(".energy-chain-tip")!;
    const hint = tip.closest<HTMLElement>(".energy-chain-print-hint")!;
    const prevInnerHeight = window.innerHeight;
    Object.defineProperty(window, "innerHeight", { value: 600, configurable: true });
    try {
      // Near the bottom of a 600px viewport: 360px above, only 40px below.
      vi.spyOn(hint, "getBoundingClientRect").mockReturnValue({ top: 360, bottom: 560, left: 0, right: 300, width: 300, height: 200, x: 0, y: 360, toJSON: () => ({}) });
      act(() => { tip.focus(); });
      expect(tip.hasAttribute("data-below")).toBe(false);

      // Near the top of a 600px viewport: 80px above, 480px below -> flips below.
      vi.spyOn(hint, "getBoundingClientRect").mockReturnValue({ top: 80, bottom: 120, left: 0, right: 300, width: 300, height: 40, x: 0, y: 80, toJSON: () => ({}) });
      act(() => {
        tip.blur();
        tip.focus();
      });
      expect(tip.hasAttribute("data-below")).toBe(true);
    } finally {
      Object.defineProperty(window, "innerHeight", { value: prevInnerHeight, configurable: true });
    }
  });
});
