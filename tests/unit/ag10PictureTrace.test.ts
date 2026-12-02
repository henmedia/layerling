import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultTraceSettings, preparePicture, tracePicture } from "@/lib/pictureTrace";

type RGBA = [number, number, number, number];
const BLACK: RGBA = [0, 0, 0, 255];
const WHITE: RGBA = [255, 255, 255, 255];

function picture(width: number, height: number, paint: (x: number, y: number) => RGBA) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) data.set(paint(x, y), (y * width + x) * 4);
  }
  return { width, height, data };
}

/** A gear with square teeth: many corners on one long outline. */
function gear(size: number, teeth: number) {
  const centre = size / 2;
  return picture(size, size, (x, y) => {
    const dx = x + 0.5 - centre;
    const dy = y + 0.5 - centre;
    const along = ((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * teeth;
    const outer = along - Math.floor(along) < 0.5 ? size * 0.44 : size * 0.38;
    const radius = Math.hypot(dx, dy);
    return radius < outer && radius > size * 0.1 ? BLACK : WHITE;
  });
}

/** How many distances (Math.hypot) a piece of work measures: the tracer's lengths and colour distances all go through it. */
function distancesIn(work: () => void) {
  const spy = vi.spyOn(Math, "hypot");
  work();
  const count = spy.mock.calls.length;
  spy.mockRestore();
  return count;
}

describe("pictureTrace: work that does not change is not done again (audit round 10, item 18)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("does not walk the whole outline for every corner at every tolerance tried", () => {
    const prepared = preparePicture(gear(300, 12));
    const settings = defaultTraceSettings(prepared);
    const first = tracePicture(prepared, settings);
    expect(first.corners).toBeGreaterThanOrEqual(40);
    // A fresh picture, so nothing is kept yet: fewer points than the closest fit has, so the tolerance is searched for.
    const fresh = preparePicture(gear(300, 12));
    let trace = first;
    const measured = distancesIn(() => { trace = tracePicture(fresh, { ...settings, points: first.corners + 6 }); });
    expect(trace.corners).toBe(first.corners);
    // The outline is some 1500 steps long: its length for each of 48 corners in 14 fits was a million distances alone.
    const steps = 1500;
    expect(measured).toBeLessThan(first.corners * steps * 4);
  });

  it("stops filling a clicked patch once it has reached the picture's edge, with the same answer", () => {
    const pixels = picture(240, 180, (x, y) => (x >= 100 && x < 140 && y >= 70 && y < 110 ? BLACK : WHITE));
    const prepared = preparePicture(pixels);
    const settings = defaultTraceSettings(prepared);
    const plain = tracePicture(prepared, settings);
    const without = distancesIn(() => { tracePicture(prepared, settings); });
    let clicked = plain;
    const withClick = distancesIn(() => { clicked = tracePicture(prepared, { ...settings, areas: [{ id: "back", x: 120.5, y: 20.5 }] }); });
    // The background is not an area: not taken, and the trace is what it was without the click.
    expect(clicked.rejected).toEqual(["back"]);
    expect({ ...clicked, rejected: undefined }).toEqual({ ...plain, rejected: undefined });
    // Filling all 43,200 pixels of the background compared each with the clicked colour; down to the edge it is a few hundred.
    expect(withClick - without).toBeLessThan(5000);
    // A patch that does not reach the edge is still taken whole.
    const inside = tracePicture(prepared, { ...settings, areas: [{ id: "square", x: 120.5, y: 90.5 }] });
    expect(inside.rejected).toBeUndefined();
    expect(inside.rings.some((ring) => ring.key === "a:square")).toBe(true);
  });

  it("starts the fill at the clicked pixel even when that lies on the picture's edge", () => {
    const pixels = picture(40, 30, (x, y) => (x >= 10 && x < 20 && y >= 10 && y < 20 ? BLACK : WHITE));
    const prepared = preparePicture(pixels);
    const settings = defaultTraceSettings(prepared);
    const trace = tracePicture(prepared, { ...settings, areas: [{ id: "edge", x: 0.5, y: 0.5 }, { id: "last", x: 39.5, y: 29.5 }, { id: "out", x: 40, y: 5 }] });
    expect(trace.rejected).toEqual(["edge", "last", "out"]);
  });
});
