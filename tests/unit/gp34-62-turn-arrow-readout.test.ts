import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { turnReadout } from "@/lib/geometryRotation";

/*
 * Audit gp34-62: pressing a turn arrow shows the angle the body has before it is dragged. It was rounded to whole
 * degrees: 0.3 showed as 0, and 359.7 (a small turn the other way) as 360, while the panel and the drag had the fraction.
 */
describe("the angle shown when a turn arrow is pressed", () => {
  it("has the fraction the body has", () => {
    expect(turnReadout(0.3)).toBe("0.3°");
    expect(turnReadout(359.7)).toBe("359.7°");
    expect(turnReadout(30.25)).toBe("30.25°");
    expect(turnReadout(90)).toBe("90°");
    expect(turnReadout(0)).toBe("0°");
  });

  it("is written that way at both kinds of arrow, and nowhere to whole degrees", () => {
    const viewport = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
    expect(viewport.split("text: turnReadout(workspaceRef.current.rotationArrowsOnPlate ? 0 : rotationValueForAxis(shape, rotationAxis))").length - 1).toBe(2);
    expect(viewport).not.toMatch(/Math\.round\(rotationValueForAxis\(/);
  });
});
