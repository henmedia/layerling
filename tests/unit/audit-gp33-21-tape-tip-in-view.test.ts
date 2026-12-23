// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TapeOverlay, type TapeOverlayState } from "@/components/workplane/ViewportOverlays";
import { tapeReadoutLeft } from "@/lib/tapeReadout";

/* A point's coordinates and the readouts at the pointer were cut off at the left and right edge of the view (gp33-03, held back). */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("tapeReadoutLeft", () => {
  it("leaves a readout where it is while all of it is in view", () => {
    for (const x of [68, 200, 732]) expect(tapeReadoutLeft(x, 120, 800)).toBe(x);
  });

  it("holds it 8 px inside at either edge", () => {
    expect(tapeReadoutLeft(5, 120, 800)).toBe(68);
    expect(tapeReadoutLeft(799, 120, 800)).toBe(732);
  });

  it("puts one wider than the view in the middle, and one not measured where the point is", () => {
    expect(tapeReadoutLeft(5, 900, 800)).toBe(400);
    expect(tapeReadoutLeft(5, 0, 800)).toBe(5);
    expect(tapeReadoutLeft(5, 120, 0)).toBe(5);
  });
});

describe("The tape measure's readouts", () => {
  let unmount: (() => void) | null = null;
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(150);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(800);
  });
  afterEach(() => { unmount?.(); unmount = null; vi.restoreAllMocks(); });

  function render() {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    unmount = () => { act(() => root.unmount()); host.remove(); };
    return (overlay: TapeOverlayState) => {
      act(() => root.render(createElement(TapeOverlay, {
        overlay, startPointId: null, active: true, deleteMode: false, moveMode: true,
        onPointPointerDown: () => {}, onPointPointerMove: () => {}, onPointPointerUp: () => {}, onSegmentPointerDown: () => {},
      })));
      return host;
    };
  }
  const at = (screenX: number): TapeOverlayState => ({ points: [{ id: "p1", x: 10, y: 20, z: 30, screenX, screenY: 200, coordinates: "X 10   Y -30   Z 20" }], segments: [], hover: null });

  it("show a point's coordinates whole at the edge, also while it is dragged there and back", () => {
    const show = render();
    const host = show(at(790));
    act(() => void host.querySelector("circle.tape-point")!.dispatchEvent(new MouseEvent("pointerover", { bubbles: true })));
    const left = () => host.querySelector<HTMLElement>(".tape-tip")!.style.left;
    expect(left()).toBe("717px");
    show(at(3));
    expect(left()).toBe("83px");
    show(at(400));
    expect(left()).toBe("400px");
  });

  it("show the length at the pointer whole at the edge", () => {
    const show = render();
    const host = show({ points: [], segments: [], hover: { screenX: 2, screenY: 220, preview: "X 15.00 mm" } });
    expect(host.querySelector<HTMLElement>(".tape-tip")!.style.left).toBe("83px");
  });
});
