import { describe, expect, it } from "vitest";
import { pinnedSizesOf, togglePinnedSizePatch } from "@/lib/pinnedSizes";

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
});
