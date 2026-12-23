// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { TapeOverlay, type TapeOverlayState } from "@/components/workplane/ViewportOverlays";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement | null = null;
let root: Root | null = null;

afterEach(() => {
  if (root) {
    act(() => { root!.unmount(); });
    root = null;
  }
  host?.remove();
  host = null;
});

function renderTape(overlay: TapeOverlayState) {
  if (!host) {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  }
  act(() => {
    root!.render(
      createElement(TapeOverlay, {
        overlay,
        startPointId: null,
        active: true,
        deleteMode: false,
        moveMode: true,
        onPointPointerDown: () => {},
        onPointPointerMove: () => {},
        onPointPointerUp: () => {},
        onSegmentPointerDown: () => {},
      }),
    );
  });
  return host;
}

describe("Audit gp33-03: TapeOverlay point coordinate tip", () => {
  it("clears hovered point tip and restores hover readouts when the hovered point moves behind the camera", () => {
    const baseOverlay: TapeOverlayState = {
      points: [{ id: "p1", x: 10, y: 20, z: 30, screenX: 200, screenY: 200, coordinates: "X 10   Y -30   Z 20" }],
      segments: [],
      hover: { screenX: 300, screenY: 220, preview: "X 15.00 mm" },
    };
    const container = renderTape(baseOverlay);
    const circle = container.querySelector("circle.tape-point")!;
    expect(circle).not.toBeNull();

    // Pointer enters the point: coordinate tip shows above at normal Y, hover readout stays quiet.
    act(() => {
      circle.dispatchEvent(new MouseEvent("pointerover", { bubbles: true }));
    });
    const normalTip = container.querySelector<HTMLSpanElement>(".tape-tip");
    expect(normalTip).not.toBeNull();
    expect(normalTip!.classList.contains("above")).toBe(true);
    expect(Number.parseFloat(normalTip!.style.top)).toBeLessThan(200);
    expect(container.textContent).toContain("X 10   Y -30   Z 20");
    expect(container.textContent).not.toContain("X 15.00 mm");

    // Camera orbits so p1 moves behind the camera: its <circle> unmounts without firing pointerleave.
    renderTape({
      ...baseOverlay,
      points: [{ id: "p1", x: 10, y: 20, z: 30, screenX: -400, screenY: 900, coordinates: "X 10   Y -30   Z 20", behind: true }],
    });
    expect(container.querySelector("circle.tape-point")).toBeNull();
    // Stale coordinate tip at mirrored behind-camera coordinates must be gone, and hover readout must show again.
    expect(container.textContent).not.toContain("X 10   Y -30   Z 20");
    expect(container.textContent).toContain("X 15.00 mm");
  });

  it("flips hovered/dragged point coordinate tip below the pointer near the top edge of the view", () => {
    const container = renderTape({
      points: [{ id: "p1", x: 10, y: 20, z: 30, screenX: 200, screenY: 12, coordinates: "X 10   Y -30   Z 20" }],
      segments: [],
      hover: null,
    });
    const circle = container.querySelector("circle.tape-point")!;
    act(() => {
      circle.dispatchEvent(new MouseEvent("pointerover", { bubbles: true }));
    });
    const tip = container.querySelector<HTMLSpanElement>(".tape-tip");
    expect(tip).not.toBeNull();
    // Near the top edge (screenY = 12), above would clip at y < 0; it must flip below the pointer.
    expect(tip!.classList.contains("above")).toBe(false);
    expect(Number.parseFloat(tip!.style.top)).toBeGreaterThan(12);
  });
});
