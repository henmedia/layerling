// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
import { escapeWasHandled } from "@/lib/escapeHandled";
import type { SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.PointerEvent ??= class extends MouseEvent {
    pointerId: number;
    pointerType: string;
    isPrimary: boolean;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? "mouse";
      this.isPrimary = init.isPrimary ?? true;
    }
  };
  const matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return matrix; } };
  const element = Element.prototype as unknown as Record<string, unknown>;
  element.hasPointerCapture ??= () => false;
  element.setPointerCapture ??= () => undefined;
  element.releasePointerCapture ??= () => undefined;
  const proto = SVGElement.prototype as unknown as Record<string, unknown>;
  proto.getScreenCTM ??= () => matrix;
  proto.createSVGPoint ??= () => ({ x: 0, y: 0, matrixTransform(this: { x: number; y: number }) { return { x: this.x, y: this.y }; } });
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
});

let cleanup: (() => void) | null = null;
afterEach(() => { cleanup?.(); cleanup = null; });
const profile = { points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 50, z: 0 }], segments: [{ id: "s1", startId: "a", endId: "b" }] } as unknown as SketchProfile;
describe("11a, events one after the other as a browser sends them", () => {
  const open = () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const host = document.createElement("div"); document.body.appendChild(host);
    const root = createRoot(host); const onMovePoint = vi.fn(); const onSelectMany = vi.fn();
    const n = vi.fn();
    act(() => root.render(h(SketchWorkspace, { profile, referenceShapes: [], tool: "select", activePointId: null, selected: null, measurement: null, pendingMeasurementStart: null, initialSnap: 1, onMovePoint, onSelectMany, onPointPress: n, onSelectSegment: n, onToggleSelect: n, onClearMeasurement: n, onMeasureTool: n, onPlanePoint: n } as never)));
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
    cleanup = () => { root.unmount(); host.remove(); };
    return { svg: host.querySelector("svg.sketch-plate")!, host, onMovePoint, onSelectMany };
  };
  const send = (el: Element, type: string, x: number, y: number, id = 1) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: type === "pointerup" ? 0 : 1, pointerId: id, clientX: x, clientY: y }));
  const micro = async () => { for (let i = 0; i < 3; i += 1) await Promise.resolve(); };
  it("down, cancel: the frame goes", async () => {
    const { svg, host } = open();
    send(svg, "pointerdown", 100, 100); await micro();
    expect(host.querySelector(".sketch-selection-marquee")).not.toBeNull();
    send(svg, "pointercancel", 100, 100); await micro();
    expect(host.querySelector(".sketch-selection-marquee")).toBeNull();
  });
  it("a second finger right after the first starts nothing", async () => {
    const { svg, host, onSelectMany } = open();
    send(svg, "pointerdown", 100, 100, 1); await micro();
    send(svg, "pointerdown", 140, 140, 2); await micro();
    const frame = host.querySelector(".sketch-selection-marquee")!;
    expect(frame.getAttribute("x")).toBe("100");
    send(svg, "pointerup", 140, 140, 2); await micro();
    expect(onSelectMany).not.toHaveBeenCalled();
    send(svg, "pointercancel", 100, 100, 1); await micro();
    expect(host.querySelector(".sketch-selection-marquee")).toBeNull();
  });
  it("the last move right before the release counts", async () => {
    const { svg, host, onMovePoint } = open();
    const b = host.querySelector('[data-point-id="b"]')!;
    send(b, "pointerdown", 50, 0); await micro();
    send(svg, "pointermove", 60, 10); await new Promise((done) => setTimeout(done, 30));
    send(svg, "pointermove", 70, 20); await micro();
    send(svg, "pointerup", 70, 20); await micro();
    expect(onMovePoint.mock.calls).toEqual([["b", { x: 70, z: 20 }]]);
  });
});
