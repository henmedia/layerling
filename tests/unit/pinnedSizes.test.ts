import { describe, expect, it } from "vitest";
import { pinShiftPx, pinnableBoreDiameter, pinnedSizesOf, togglePinnedSizePatch } from "@/lib/pinnedSizes";
import { patchFitsShapeLock } from "@/lib/shapeLock";

describe("pinned sizes (Discussion #2458)", () => {
  it("lists the pinned sizes in a fixed order and drops anything else", () => {
    expect(pinnedSizesOf({ pinnedSizes: ["height", "width"] })).toEqual(["width", "height"]);
    expect(pinnedSizesOf({ pinnedSizes: ["height", "bogus"] as never })).toEqual(["height"]);
    expect(pinnedSizesOf({ pinnedSizes: "width" as never })).toEqual([]);
    expect(pinnedSizesOf(undefined)).toEqual([]);
  });

  it("pins and unpins one size, and leaves the field out when the last one goes", () => {
    const one = togglePinnedSizePatch({}, "height");
    expect(one.pinnedSizes).toEqual(["height"]);
    const two = togglePinnedSizePatch(one, "width");
    expect(two.pinnedSizes).toEqual(["width", "height"]);
    expect(togglePinnedSizePatch(two, "width").pinnedSizes).toEqual(["height"]);
    expect(togglePinnedSizePatch(one, "height").pinnedSizes).toBeUndefined();
  });

  it("is display only: a part of locked shape still takes a pin", () => {
    expect(patchFitsShapeLock({ pinnedSizes: ["width"] })).toBe(true);
    expect(patchFitsShapeLock({ pinnedSizes: undefined })).toBe(true);
  });

  it("keeps the pin clear of a long number", () => {
    expect(pinShiftPx("20.00")).toBeGreaterThanOrEqual(26);
    expect(pinShiftPx("1234.56")).toBeGreaterThan(pinShiftPx("20.00"));
  });

  it("pins the bore of a round tube or ring, and of nothing else", () => {
    expect(pinnableBoreDiameter({ kind: "tube", size: 34, width: 34, depth: 34, bevel: 6 } as never)).toBeCloseTo(22);
    expect(pinnableBoreDiameter({ kind: "ring", size: 20, bevel: 4 } as never)).toBeCloseTo(12);
    expect(pinnableBoreDiameter({ kind: "tube", size: 34, width: 40, depth: 30, bevel: 6 } as never)).toBeNull();
    expect(pinnableBoreDiameter({ kind: "cylinder", size: 34, width: 34, depth: 34 } as never)).toBeNull();
    expect(pinnableBoreDiameter({ kind: "tube", size: 34, width: 34, depth: 34, bevel: 6, taperTopWidth: 0.5, taperTopDepth: 0.5 } as never)).toBeNull();
    expect(pinnedSizesOf({ pinnedSizes: ["inner", "height"] })).toEqual(["height", "inner"]);
    expect(togglePinnedSizePatch({ pinnedSizes: ["width"] }, "inner").pinnedSizes).toEqual(["width", "inner"]);
  });
});
