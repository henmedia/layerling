import { describe, expect, it } from "vitest";
import { THREAD_SIZE_GROUPS, threadSizeById, threadSizeFor, threadSeriesFor, threadStandardSize, threadUsesInchPitch, threadSizeSettings } from "@/lib/threadGeometry";

describe("UNEF standard sizes", () => {
  const group = THREAD_SIZE_GROUPS.find((entry) => entry.series === "UNEF")!;

  it("contains each size once and retains the unified profile and inch pitch units", () => {
    expect(group.sizes).toHaveLength(25);
    expect(new Set(group.sizes.map((size) => size.id)).size).toBe(group.sizes.length);
    for (const size of group.sizes) {
      expect(size.system).toBe("inch");
      expect(size.profile).toBe("v");
      expect(threadUsesInchPitch(size.diameter)).toBe(true);
      expect(threadSizeById(size.id)).toBe(size);
      expect(threadSizeFor(size.diameter, size.pitch)).toBe(size);
      expect(threadSeriesFor(size)).toBe("UNEF");
      expect(threadStandardSize({ diameter: size.diameter, pitch: size.pitch, taper: false })).toBe(size);
      expect(threadSizeSettings(size, "whitworth", null).profile).toBe("v");
    }
  });
});
