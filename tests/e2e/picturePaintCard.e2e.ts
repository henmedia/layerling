// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ShapeInspector, type ReferenceImageControls } from "@/components/workplane/ShapeInspector";
import { setLanguage } from "@/lib/i18n";
import { referenceImageShape } from "@/lib/referenceImage";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/** Painting a picture onto the bodies it lies over (Discussion #3096), from the reference image's card. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});
beforeEach(async () => {
  await setLanguage("en", false);
});
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function show(patch: Partial<ReferenceImageControls> = {}, locked = false) {
  const calls: string[] = [];
  const shape = { ...referenceImageShape({ dataUrl: "data:image/png;base64,", mimeType: "image/png", pixelWidth: 40, pixelHeight: 20 }, "Logo", "logo"), locked };
  const referenceImage: ReferenceImageControls = {
    seeThrough: 40, onSeeThrough: () => {}, calibration: null, onCalibrate: () => {}, onCalibrateDistance: () => {}, onCancelCalibration: () => {},
    paint: { colors: 4, background: false }, painting: false,
    onPaintSettings: (settings) => calls.push(JSON.stringify(settings)),
    onPaint: () => calls.push("paint"),
    ...patch,
  };
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: () => {}, onSnapChange: () => {}, onSnapOpenChange: () => {}, referenceImage })));
  const card = container.querySelector<HTMLElement>(".reference-image-card")!;
  return { card, calls, button: card.querySelector<HTMLButtonElement>("[data-testid=reference-image-paint]") };
}

describe("painting the picture from its card", () => {
  it("paints with one click and offers the colours and the background", () => {
    const { card, calls, button } = show();
    expect(card.textContent).toContain("Colours at most");
    const background = [...card.querySelectorAll<HTMLElement>("[role=switch], input[type=checkbox], button[aria-pressed]")].at(-1)!;
    act(() => background.click());
    act(() => button!.click());
    expect(calls).toEqual([JSON.stringify({ background: true }), "paint"]);
  });

  it("paints from a locked picture too, as only the bodies change", () => {
    const { calls, button } = show({}, true);
    act(() => button!.click());
    expect(calls).toEqual(["paint"]);
  });

  it("waits while a picture is being painted, and makes room for calibrating", () => {
    expect(show({ painting: true }).button!.disabled).toBe(true);
    act(() => root!.unmount());
    container!.remove();
    expect(show({ calibration: { step: "first" } }).button).toBeNull();
  });
});
