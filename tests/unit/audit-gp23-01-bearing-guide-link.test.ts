import { describe, expect, it } from "vitest";
import { guideChapterForShape, guideSectionForShape } from "@/lib/guideLinks";

describe("Audit gp23-01: bearing help link in guideLinks", () => {
  it("maps bearing to chapter 9 gears section alongside gear, hirth and pulley", () => {
    expect(guideSectionForShape({ kind: "bearing" })).toBe("gears");
    expect(guideChapterForShape({ kind: "bearing" })).toBe("threads");
  });

  it("keeps existing mechanics and basic shapes unchanged", () => {
    expect(guideSectionForShape({ kind: "gear" })).toBe("gears");
    expect(guideSectionForShape({ kind: "hirth" })).toBe("gears");
    expect(guideSectionForShape({ kind: "pulley" })).toBe("gears");
    expect(guideSectionForShape({ kind: "box" })).toBe("shapeSettings");
  });
});
