// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { MagnetPocketPanel } from "@/components/workplane/MagnetPocketPanel";
import { ThreadInsertPanel } from "@/components/workplane/ThreadInsertPanel";
import { t } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mount() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return { host, root };
}

describe("MagnetPocketPanel and ThreadInsertPanel clear stuck focusedRef when coordinate inputs unmount", () => {
  it("MagnetPocketPanel syncs new X coordinate after X input unmounts while focused", () => {
    const { host, root } = mount();
    const baseProps = {
      targetName: "Box",
      spec: { diameter: 6, height: 3, gap: 0.2, well: false },
      both: false,
      partner: { state: "none" as const },
      partnerResult: null,
      result: { allowed: true, invalid: false, wall: 2, materialDepth: 5, requiredWall: 1, requiredDepth: 3, minimumOuterDiameter: 8, wallShort: false, depthShort: false },
      busy: false,
      made: 0,
      corner: "bottomLeft" as const,
      allCorners: false,
      cornersProblem: null,
      centerAvailable: true,
      onSpec: () => {},
      onBoth: () => {},
      onCoordinates: () => {},
      onCorner: () => {},
      onAllCorners: () => {},
      onCenter: () => {},
      onRepick: () => {},
      onApply: () => {},
      onCancel: () => {},
    };

    act(() => root.render(createElement(MagnetPocketPanel, { ...baseProps, ready: true, coordinates: { x: 10, y: 20 } })));
    const xLabel = t("threadInsert.positionX");
    const xInput = host.querySelector<HTMLInputElement>(`input[aria-label="${xLabel}"]`)!;
    expect(xInput.value).toBe("10");

    // Focus X, type a draft, then unmount the coordinate inputs without firing blur (as on repick/apply).
    act(() => xInput.focus());
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(xInput, "12.");
      xInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(xInput.value).toBe("12.");

    act(() => root.render(createElement(MagnetPocketPanel, { ...baseProps, ready: false, coordinates: null })));
    expect(host.querySelector(`input[aria-label="${xLabel}"]`)).toBeNull();

    // Pick a new spot: the remounted X input must show the new coordinate, not the stale draft.
    act(() => root.render(createElement(MagnetPocketPanel, { ...baseProps, ready: true, coordinates: { x: 50, y: 60 } })));
    const nextX = host.querySelector<HTMLInputElement>(`input[aria-label="${xLabel}"]`)!;
    expect(nextX.value).toBe("50");
  });

  it("ThreadInsertPanel syncs new X coordinate after X input unmounts while focused", () => {
    const { host, root } = mount();
    const baseProps = {
      targetName: "Box",
      preset: "M3",
      customDiameter: "",
      customLength: "",
      spec: { name: "M3", d3: 4, L: 5, W: 1.6 },
      result: { allowed: true, invalid: false, wall: 2, materialDepth: 6, requiredWall: 1.6, requiredDepth: 5, minimumOuterDiameter: 7.2, wallShort: false, depthShort: false },
      busy: false,
      made: 0,
      corner: "bottomLeft" as const,
      allCorners: false,
      cornersProblem: null,
      centerAvailable: true,
      onPreset: () => {},
      onCustomDiameter: () => {},
      onCustomLength: () => {},
      onCoordinates: () => {},
      onCorner: () => {},
      onAllCorners: () => {},
      onCenter: () => {},
      onRepick: () => {},
      onApply: () => {},
      onCancel: () => {},
    };

    act(() => root.render(createElement(ThreadInsertPanel, { ...baseProps, ready: true, coordinates: { x: 10, y: 20 } })));
    const xLabel = t("threadInsert.positionX");
    const xInput = host.querySelector<HTMLInputElement>(`input[aria-label="${xLabel}"]`)!;
    expect(xInput.value).toBe("10");

    act(() => xInput.focus());
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(xInput, "15.");
      xInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(xInput.value).toBe("15.");

    act(() => root.render(createElement(ThreadInsertPanel, { ...baseProps, ready: false, coordinates: null })));
    expect(host.querySelector(`input[aria-label="${xLabel}"]`)).toBeNull();

    act(() => root.render(createElement(ThreadInsertPanel, { ...baseProps, ready: true, coordinates: { x: 42, y: 18 } })));
    const nextX = host.querySelector<HTMLInputElement>(`input[aria-label="${xLabel}"]`)!;
    expect(nextX.value).toBe("42");
  });
});
