import { describe, expect, it } from "vitest";
import {
  LID_BOLT_TEAR_WALL,
  MAX_LID_BOLT_DIAMETER,
  MAX_LID_BOLT_PLAY,
  MIN_LID_BOLT_DIAMETER,
  MIN_LID_BOLT_PLAY,
  lidBoltTearTip,
  lidBoltTubeRadius,
} from "@/lib/lidTool";

describe("the teardrop bores of a bolt latch (Discussion #2438)", () => {
  it("leave a whole wall over the tip in the tube and under it in the keeper, for every bolt offered", () => {
    for (let diameter = MIN_LID_BOLT_DIAMETER; diameter <= MAX_LID_BOLT_DIAMETER; diameter += 0.5) {
      for (const play of [MIN_LID_BOLT_PLAY, 0.3, MAX_LID_BOLT_PLAY]) {
        const outer = lidBoltTubeRadius(diameter, play);
        // The tube's bore (bolt and play) points up, the keeper's (bolt and 0.4 mm) down; both inside the same radius.
        for (const radius of [diameter / 2 + play, diameter / 2 + 0.4]) {
          const tip = lidBoltTearTip(radius, outer);
          expect(outer - tip.height).toBeGreaterThanOrEqual(LID_BOLT_TEAR_WALL - 1e-9);
          // Still above the round bore, and the flat bit left is a short bridge on the 45 degree roof.
          expect(tip.height).toBeGreaterThan(radius);
          expect(tip.height + tip.halfWidth).toBeCloseTo(radius * Math.SQRT2, 9);
          expect(tip.halfWidth * 2).toBeLessThan(5);
        }
      }
    }
  });

  it("was the bug: the full tip came within 0.25 mm of the top at the default bolt, and through it from 7.5 mm on", () => {
    expect(lidBoltTubeRadius(6, 0.3) - 3.3 * Math.SQRT2).toBeLessThan(0.25);
    expect(lidBoltTubeRadius(7.5, 0.3) - 4.05 * Math.SQRT2).toBeLessThan(0);
    // Now the default keeps 1.2 mm, its flat top about 2 mm across.
    const tip = lidBoltTearTip(3.3, lidBoltTubeRadius(6, 0.3));
    expect(tip.height).toBeCloseTo(3.7, 9);
    expect(tip.halfWidth * 2).toBeCloseTo(1.93, 1);
  });

  it("keeps the full teardrop where the wall is thick enough", () => {
    expect(lidBoltTearTip(2, 10)).toEqual({ height: 2 * Math.SQRT2, halfWidth: 0 });
  });
});
