import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("shape menu touch long-press guard (Audit gp12-05)", () => {
  it("guards onTouchEnd against longPressFiredRef just like onPointerUp does", () => {
    const src = readFileSync("apps/web/src/components/workplane/SecondaryToolbar.tsx", "utf8");
    const touchEndStart = src.indexOf("onTouchEnd={(event) => {");
    expect(touchEndStart).toBeGreaterThan(-1);
    const touchEndBlock = src.slice(touchEndStart, src.indexOf("onDragStart=", touchEndStart));
    expect(touchEndBlock).toContain("if (longPressFiredRef.current)");
  });
});
