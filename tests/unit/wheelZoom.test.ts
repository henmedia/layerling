import { describe, expect, it } from "vitest";
import { noteForwardedWheel, wheelZoomDelta, WHEEL_ALONE_GAP_MS, WHEEL_NOTCH_DELTA, PINCH_WHEEL_FACTOR, pinchWheelDelta } from "@/lib/wheelZoom";

const pixels = (deltaY: number, ctrlKey = false) => ({ deltaY, deltaMode: 0, ctrlKey });

describe("wheelZoomDelta (#331)", () => {
  it("counts a small step that stands alone as a notch of 100, in its direction", () => {
    expect(wheelZoomDelta(pixels(-12), 500)).toBe(-WHEEL_NOTCH_DELTA);
    expect(wheelZoomDelta(pixels(12), 500)).toBe(WHEEL_NOTCH_DELTA);
    expect(wheelZoomDelta(pixels(-12), WHEEL_ALONE_GAP_MS)).toBe(-WHEEL_NOTCH_DELTA);
  });

  it("leaves the steps of a stream alone, as a trackpad or a smooth wheel sends them", () => {
    expect(wheelZoomDelta(pixels(-3), 16)).toBe(-3);
    expect(wheelZoomDelta(pixels(7.5), WHEEL_ALONE_GAP_MS - 1)).toBe(7.5);
  });

  it("leaves a notch of 100 or more as it comes", () => {
    expect(wheelZoomDelta(pixels(100), 500)).toBe(100);
    expect(wheelZoomDelta(pixels(-240), 500)).toBe(-240);
  });

  it("counts a pinch on a trackpad (Ctrl, small steps) ten times over, as OrbitControls would (Chrome, mail 21.10.2026)", () => {
    expect(wheelZoomDelta(pixels(-4, true), 500)).toBe(-4 * PINCH_WHEEL_FACTOR);
    expect(wheelZoomDelta(pixels(2.5, true), 16)).toBe(2.5 * PINCH_WHEEL_FACTOR);
  });

  it("leaves a mouse notch with Ctrl held alone", () => {
    expect(wheelZoomDelta(pixels(-100, true), 500)).toBe(-100);
  });

  it("counts a wheel in lines or pages in pixels: three lines or one page are a notch (Edge, one screen at a time, 22.10.2026)", () => {
    expect(wheelZoomDelta({ deltaY: -3, deltaMode: 1, ctrlKey: false }, 500)).toBeCloseTo(-WHEEL_NOTCH_DELTA);
    expect(wheelZoomDelta({ deltaY: -1, deltaMode: 2, ctrlKey: false }, 500)).toBe(-WHEEL_NOTCH_DELTA);
    expect(wheelZoomDelta({ deltaY: 1, deltaMode: 2, ctrlKey: true }, 500)).toBe(WHEEL_NOTCH_DELTA);
  });

  it("does not turn a step of zero into a notch, and takes the first step ever as one that stands alone", () => {
    expect(wheelZoomDelta(pixels(0), 500)).toBe(0);
    expect(wheelZoomDelta(pixels(-12), Number.POSITIVE_INFINITY)).toBe(-WHEEL_NOTCH_DELTA);
  });
});

describe("a finely resolved wheel sends a notch in parts (Issue #2756)", () => {
  const part = (deltaY: number, wheelDeltaY: number) => ({ deltaY, deltaMode: 0, ctrlKey: false, wheelDeltaY });

  it("adds the parts up to one notch, turned quickly or slowly", () => {
    for (const gap of [12, 300]) {
      let sum = 0;
      for (let step = 0; step < 8; step += 1) sum += wheelZoomDelta(part(12.5, -15), step ? gap : 500, false);
      expect(sum).toBeCloseTo(WHEEL_NOTCH_DELTA);
    }
  });

  it("still counts a whole notch with a small step as one: zoomed page, fewer lines per notch", () => {
    expect(wheelZoomDelta(part(66.7, -120), 500, false)).toBe(WHEEL_NOTCH_DELTA);
    expect(wheelZoomDelta(part(-33, 120), 500, false)).toBe(-WHEEL_NOTCH_DELTA);
  });

  it("tells a notch from a part on a scaled screen or a zoomed page, where wheelDeltaY is divided and cut", () => {
    for (const ratio of [0.5, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3]) {
      const whole = part(Math.min(99, 100 / ratio), -Math.trunc(120 / ratio));
      expect(wheelZoomDelta(whole, 500, false, ratio), `notch at ${ratio}`).toBe(WHEEL_NOTCH_DELTA);
      const eighth = part(12.5 / ratio, -Math.trunc(15 / ratio));
      expect(wheelZoomDelta(eighth, 500, false, ratio), `part at ${ratio}`).toBe(12.5 / ratio);
    }
    expect(wheelZoomDelta(part(0.4, 0), 500, false, 2)).toBe(0.4);
  });

  it("takes the pixel ratio of the window the event came from, also for a copy sent on", () => {
    const whole = { ...part(66.7, -80), view: { devicePixelRatio: 1.5 } };
    expect(wheelZoomDelta(whole, 500, false)).toBe(WHEEL_NOTCH_DELTA);
    const copy = part(66.7, 0);
    noteForwardedWheel(copy, whole);
    expect(wheelZoomDelta(copy, 500, false)).toBe(WHEEL_NOTCH_DELTA);
  });

  it("keeps the notch of a plain mouse on a Mac, which is small in wheelDeltaY too (#331)", () => {
    expect(wheelZoomDelta(part(12, -36), 500, true)).toBe(WHEEL_NOTCH_DELTA);
  });

  it("asks for the mode before the step, as Firefox gives lines only then", () => {
    const asked: string[] = [];
    const event = { ctrlKey: false, get deltaMode() { asked.push("mode"); return 1; }, get deltaY() { asked.push("step"); return 3; } };
    expect(wheelZoomDelta(event, 500, false)).toBeCloseTo(WHEEL_NOTCH_DELTA);
    expect(asked[0]).toBe("mode");
  });

  it("counts a copy sent on from an overlay as the step it stands for", () => {
    const copy = part(12.5, -120);
    noteForwardedWheel(copy, part(12.5, -15));
    expect(wheelZoomDelta(copy, 500, false)).toBe(12.5);
  });
});

describe("a pinch on a trackpad in Safari zooms as far as the wheel step it stands for (forum)", () => {
  // OrbitControls scales the distance by 0.95 ^ (zoom speed * step / 100), the step as wheelZoomDelta passes it on.
  const distanceScale = (step: number, zoomSpeed: number) =>
    Math.pow(0.95, zoomSpeed * Math.abs(wheelZoomDelta(pixels(step, true), 16)) * 0.01);

  it("a spread comes closer by the inverse of the scale it grew by", () => {
    const step = pinchWheelDelta(1.2, 1)!;
    expect(step).toBeLessThan(0);
    expect(distanceScale(step, 1)).toBeCloseTo(1 / 1.2, 6);
  });

  it("a pinch together goes away by the inverse of the scale it shrank by", () => {
    const step = pinchWheelDelta(0.8, 1)!;
    expect(step).toBeGreaterThan(0);
    expect(distanceScale(step, 1)).toBeCloseTo(0.8, 6);
  });

  it("follows the zoom speed: twice as fast, half the step", () => {
    expect(pinchWheelDelta(1.1, 2)!).toBeCloseTo(pinchWheelDelta(1.1, 1)! / 2, 9);
  });

  it("ignores no change and nonsense", () => {
    expect(pinchWheelDelta(1, 1)).toBeNull();
    expect(pinchWheelDelta(Number.NaN, 1)).toBeNull();
    expect(pinchWheelDelta(0, 1)).toBeNull();
    expect(pinchWheelDelta(1.1, 0)).toBeNull();
  });
});
