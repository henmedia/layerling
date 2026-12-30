import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { turnReadout } from "@/lib/geometryRotation";

/*
 * A pressed turn arrow says 0°, as the needle on the protractor does: both count the turn from here. It showed the angle
 * the body already had beside a needle on zero, and jumped to the turn on the first move (Discussion #2961). The angle
 * of the body is in the Rotation card. The readout keeps fractions of a degree (audit gp34-62).
 */
describe("the angle shown when a turn arrow is pressed", () => {
  it("keeps the fraction of a turn", () => {
    expect(turnReadout(0.3)).toBe("0.3°");
    expect(turnReadout(359.7)).toBe("359.7°");
    expect(turnReadout(30.25)).toBe("30.25°");
    expect(turnReadout(90)).toBe("90°");
    expect(turnReadout(0)).toBe("0°");
  });

  it("starts at zero at both kinds of arrow", () => {
    const viewport = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
    expect(viewport.split("text: turnReadout(0),").length - 1).toBe(2);
  });
});
