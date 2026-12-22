import { describe, expect, it } from "vitest";
import { MAX_LID_GASKET_DEPTH, MAX_LID_GASKET_RISE, MAX_LID_GASKET_WIDTH, MIN_LID_GASKET_DEPTH, MIN_LID_GASKET_RING, MIN_LID_GASKET_RISE, MIN_LID_GASKET_WIDTH, lidGasketRim, lidGasketRing } from "@/lib/lidGasket";
import { LID_DEFAULTS, LID_TYPES, lidCornerPart, lidGasketFits, lidPanelAsk, normalizeLidOptions } from "@/lib/lidTool";

const start = { width: LID_DEFAULTS.gasketWidth, depth: LID_DEFAULTS.gasketDepth, rise: LID_DEFAULTS.gasketRise };

describe("a gasket for a lid", () => {
  it("is off to begin with, and its measures are held to what is offered, the limits themselves included", () => {
    expect(LID_DEFAULTS.gasket).toBe(false);
    expect(normalizeLidOptions({ gasket: "true" }).gasket).toBe(true);
    expect(normalizeLidOptions({ gasketWidth: 0, gasketDepth: -1, gasketRise: 0 })).toMatchObject({ gasketWidth: MIN_LID_GASKET_WIDTH, gasketDepth: MIN_LID_GASKET_DEPTH, gasketRise: MIN_LID_GASKET_RISE });
    expect(normalizeLidOptions({ gasketWidth: 99, gasketDepth: 99, gasketRise: 99 })).toMatchObject({ gasketWidth: MAX_LID_GASKET_WIDTH, gasketDepth: MAX_LID_GASKET_DEPTH, gasketRise: MAX_LID_GASKET_RISE });
    expect(normalizeLidOptions({ gasketWidth: MIN_LID_GASKET_WIDTH, gasketRise: "0.7" })).toMatchObject({ gasketWidth: MIN_LID_GASKET_WIDTH, gasketRise: 0.7 });
    expect(normalizeLidOptions({ gasketWidth: "" })).toMatchObject({ gasketWidth: LID_DEFAULTS.gasketWidth });
  });

  it("makes the ring higher than the groove, and narrow enough to be pressed down into it", () => {
    expect(lidGasketRing(start).width).toBeGreaterThan(MIN_LID_GASKET_RING);
    for (const width of [1, 2, 3, 6]) {
      for (const depth of [0.8, 1.6, 5]) {
        for (const rise of [0.1, 0.4, 2]) {
          const ring = lidGasketRing({ width, depth, rise });
          expect(ring.height).toBeCloseTo(depth + rise, 9);
          expect(ring.play).toBeGreaterThanOrEqual(0.1 - 1e-9);
          // Soft filament does not get smaller: all of the ring must find room in the groove.
          expect(ring.width * ring.height).toBeLessThan(width * depth);
        }
      }
    }
    expect(lidGasketRim(2)).toBeCloseTo(3.6, 9);
  });

  it("goes with a lid that lies on the rim, and is not asked for from a lid that does not", () => {
    const fits = (options: Parameters<typeof normalizeLidOptions>[0]) => lidGasketFits(normalizeLidOptions(options));
    expect(LID_TYPES.filter((type) => fits({ type }))).toEqual(["plug", "cap", "both", "flat", "screw"]);
    expect(fits({ type: "screw", threadStandard: "gl45" })).toBe(false);
    expect(fits({ hinge: true })).toBe(true);
    expect(fits({ hinge: true, hingeStyle: "flush" })).toBe(false);
    expect(fits({ hinge: true, hingeStyle: "pivot" })).toBe(false);
    expect(fits({ stackTop: true })).toBe(false);
    expect(fits({ split: "each" })).toBe(false);
    expect(fits({ clickBumps: true })).toBe(false);
    // Left over from another type, where the panel does not show them, they do not stand in the way.
    expect(fits({ type: "screw", hinge: true, hingeStyle: "flush", split: "each", clickBumps: true })).toBe(true);
    expect(lidPanelAsk(normalizeLidOptions({ type: "slide", gasket: true })).gasket).toBe(false);
    expect(lidPanelAsk(normalizeLidOptions({ gasket: true })).gasket).toBe(true);
  });

  it("is found again in the body, so the next lid has no lip in the old groove", () => {
    expect(lidCornerPart({ id: "box-1-gasket-groove-abc" })).toBe("pocket");
    expect(lidCornerPart({ id: "box-1-gasket-rim-abc" })).toBe("post");
    expect(lidCornerPart({ id: "box-1-gasket-abc" })).toBeNull();
  });
});
