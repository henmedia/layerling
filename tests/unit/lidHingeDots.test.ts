import { describe, expect, it } from "vitest";
import { lidHingeDotAnswer, lidHingeDotChoices, lidHingeDotLeafLength, lidHingeDotLow, lidHingeDotRoom, lidHingeDotSizes, LID_HINGE_DOT_STRAIN, MAX_LID_HINGE_DOT_REACH, MIN_LID_HINGE_DOT_REACH, normalizeLidHingeDotReach } from "@/lib/lidHingeDots";
import { LID_DEFAULTS, lidErrorMessage, lidGasketFits, lidHingeHasDots, lidPanelAsk, normalizeLidOptions } from "@/lib/lidTool";
import { mcpValidateMakeLidParams } from "@/lib/layerlingMcpProtocol";

/** What bending the end of an upright leaf aside by `aside` strains it by at its root. */
const strain = (leaf: number, length: number, aside: number) => (1.5 * leaf * aside) / length ** 2;

describe("the sizes of a lid's hinge on two dots (Discussion #2924)", () => {
  it("makes every leaf long enough to bend as far as its dot asks for, and stops it half as far again", () => {
    for (const asked of [0, MIN_LID_HINGE_DOT_REACH, 0.45, 0.6, 0.85, MAX_LID_HINGE_DOT_REACH]) {
      for (const depth of [8, 10, 14, 25, 60]) {
        for (const dots of lidHingeDotChoices(asked, 0.3, 0.2, () => depth)) {
          expect(strain(dots.leaf, dots.length, dots.reach)).toBeCloseTo(LID_HINGE_DOT_STRAIN, 9);
          expect(strain(dots.leaf, dots.length, dots.slit)).toBeLessThanOrEqual(1.5 * LID_HINGE_DOT_STRAIN + 1e-9);
          // The dot has to come out past the lid's part before the leaf meets what is behind it.
          expect(dots.slit).toBeGreaterThan(dots.reach);
          // Two lines of a 0.4 mm nozzle at least, and it fits the box with its root.
          expect(dots.leaf).toBeGreaterThanOrEqual(0.8);
          expect(dots.length).toBeLessThanOrEqual(depth - 1.6 + 1e-9);
          if (asked) expect(dots.reach).toBe(asked);
        }
      }
    }
  });

  it("gives the dots flanks of 45 degrees, a wall round the hollows and a round tip, whatever the gap and the play", () => {
    for (const [gap, play] of [[0.1, 0.05], [0.3, 0.2], [1, 0.05], [1, 0.5]]) {
      const dots = lidHingeDotSizes(0.6, 1.6, gap, play);
      expect(dots.height).toBeCloseTo(0.6 + gap, 9);
      // The flank from the foot touches the ball at the tip: its middle is a tip's radius times the root of 2 below the cone's point.
      expect(dots.height - dots.tip + Math.SQRT2 * dots.tip).toBeCloseTo(dots.base, 9);
      // At the end of the lid's part the hollow is as wide as the dot was `gap` further in, and its play.
      expect(dots.radius - (dots.base + play - gap)).toBeCloseTo(1.2, 9);
      expect(dots.radius).toBeGreaterThan(dots.base);
    }
  });

  it("takes 0.6 mm by itself, on thinner leaves in a low box, then dots that reach in less, and none at all below that", () => {
    const best = (depth: number, asked = 0) => lidHingeDotChoices(asked, 0.3, 0.2, () => depth)[0];
    expect(best(40)).toMatchObject({ reach: 0.6, leaf: 1.6 });
    expect(best(40).length).toBeCloseTo(12, 9);
    expect(best(12.2)).toMatchObject({ reach: 0.6 });
    expect(best(12.2).leaf).toBeLessThan(1.6);
    expect(best(9)).toMatchObject({ reach: 0.45, leaf: 0.8 });
    expect(best(lidHingeDotRoom(0)).reach).toBe(MIN_LID_HINGE_DOT_REACH);
    expect(best(lidHingeDotRoom(0) - 0.01)).toBeUndefined();
    // Asked for, they are not made smaller: there are none where they do not fit.
    expect(best(lidHingeDotRoom(1.2), 1.2).reach).toBe(1.2);
    expect(best(lidHingeDotRoom(1.2), 1.2).leaf).toBeCloseTo(1.6, 9);
    expect(best(lidHingeDotRoom(1.2) - 0.01, 1.2)).toBeUndefined();
  });

  it("stands on a slope from the wall, or on the bed beside a box too low for one", () => {
    const dots = lidHingeDotSizes(0.6, 1.6, 0.3, 0.2);
    const out = dots.radius + 0.5;
    const low = lidHingeDotLow(dots, 30, out, 0);
    expect(low).toBeCloseTo(30 - 12 - 1 - out - dots.radius, 9);
    expect(lidHingeDotLow(dots, low - 30 < 0 ? 30 - low + 0.41 : 0, out, 0)).toBeCloseTo(0.41, 9);
    expect(lidHingeDotLow(dots, 30 - low + 0.39, out, 0)).toBe(0);
  });

  it("keeps the reach to 0 for automatic or between its limits", () => {
    expect(normalizeLidHingeDotReach(0)).toBe(0);
    expect(normalizeLidHingeDotReach(-1)).toBe(0);
    expect(normalizeLidHingeDotReach(Number.NaN)).toBe(0);
    expect(normalizeLidHingeDotReach(0.05)).toBe(MIN_LID_HINGE_DOT_REACH);
    expect(normalizeLidHingeDotReach(MIN_LID_HINGE_DOT_REACH)).toBe(MIN_LID_HINGE_DOT_REACH);
    expect(normalizeLidHingeDotReach(MAX_LID_HINGE_DOT_REACH)).toBe(MAX_LID_HINGE_DOT_REACH);
    expect(normalizeLidHingeDotReach(5)).toBe(MAX_LID_HINGE_DOT_REACH);
    expect(lidHingeDotLeafLength(0.8, 0.3)).toBeCloseTo(6, 9);
  });

  it("tells its sizes rounded, with the strain in percent", () => {
    expect(lidHingeDotAnswer(lidHingeDotSizes(0.6, 1.6, 0.3, 0.2))).toEqual({
      reach: 0.6, diameter: 2.25, height: 0.9, knuckleDiameter: 4.45, spring: { thickness: 1.6, length: 12, slit: 0.9, strainPercent: 1 },
    });
  });
});

describe("asking for a lid's hinge on two dots", () => {
  it("is off unless asked for, and a lid stored before it stays as it was", () => {
    expect(LID_DEFAULTS).toMatchObject({ hingeDots: false, hingeDotReach: 0 });
    const { hingeDots, hingeDotReach, ...before } = { ...LID_DEFAULTS, hinge: true, hingeSnap: true };
    expect([hingeDots, hingeDotReach]).toEqual([false, 0]);
    expect(normalizeLidOptions(before)).toEqual({ ...LID_DEFAULTS, hinge: true, hingeSnap: true });
    expect(normalizeLidOptions({ hingeDots: "true", hingeDotReach: "0.8" })).toMatchObject({ hingeDots: true, hingeDotReach: 0.8 });
    expect(normalizeLidOptions({ hingeDotReach: 0.1 }).hingeDotReach).toBe(MIN_LID_HINGE_DOT_REACH);
    expect(() => mcpValidateMakeLidParams({ hingeDots: true, hingeDotReach: "a lot" }, ["plug"])).toThrow(/hingeDotReach/);
    expect(() => mcpValidateMakeLidParams({ hingeDots: true, hingeDotReach: 0 }, ["plug"])).not.toThrow();
  });

  it("goes only with a hinge outside, and then without a pin of any kind", () => {
    const tool = { ...LID_DEFAULTS, hinge: true, hingeDots: true, hingeSnap: true, hingePrintPin: true };
    expect(lidPanelAsk(tool)).toMatchObject({ hingeDots: true, hingeSnap: false, hingePrintPin: false });
    expect(lidPanelAsk({ ...tool, hingeStyle: "flush" })).toMatchObject({ hingeDots: false, hingeSnap: false, hingePrintPin: true });
    expect(lidPanelAsk({ ...tool, type: "cap", hingeStyle: "flush" })).toMatchObject({ hingeDots: true });
    expect(lidHingeHasDots(tool)).toBe(true);
    expect(lidHingeHasDots({ ...tool, hinge: false })).toBe(false);
    expect(lidHingeHasDots({ ...tool, hingeStyle: "pivot" })).toBe(false);
    expect(lidHingeHasDots({ ...tool, type: "both" })).toBe(false);
  });

  it("does not hold a gasket down", () => {
    const tool = { ...LID_DEFAULTS, hinge: true, gasket: true };
    expect(lidGasketFits(tool)).toBe(true);
    expect(lidGasketFits({ ...tool, hingeDots: true })).toBe(false);
    expect(lidPanelAsk({ ...tool, hingeDots: true }).gasket).toBe(false);
    // Left over from before the hinge was switched off or moved into the wall, they are in nobody's way.
    expect(lidGasketFits({ ...tool, hinge: false, hingeDots: true })).toBe(true);
  });

  it("says how high the body has to be, and which dots do fit this one", () => {
    expect(lidErrorMessage({ code: "hingeDotsLow", height: 10.4, fits: 0.45 })).toBe("The body is too low for these dots: the springs that carry them would be so short that they break. It has to be at least 10.4 mm high; on a lower body take a hinge with a pin. Dots that reach in 0.45 mm fit this body.");
    expect(lidErrorMessage({ code: "hingeDotsLow", height: 7.5, fits: null })).toMatch(/at least 7\.5 mm high; on a lower body take a hinge with a pin\.$/);
    expect(lidErrorMessage({ code: "hingeDotsOutside" })).toBe("Two dots instead of a pin go only with the hinge outside.");
    expect(lidErrorMessage({ code: "gasketDots" })).toMatch(/^A gasket pushes the lid up harder/);
  });
});
