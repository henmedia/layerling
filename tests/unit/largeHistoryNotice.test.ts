import { describe, expect, it } from "vitest";
import { LARGE_HISTORY_BYTES, largeHistoryNotice } from "@/lib/historyStepSizes";

// Discussion #2253: 52 steps of a textured vase held about 700 MB; the editor now says so once per design.
describe("large history note", () => {
  it("shows once when the history reaches the size, and not again while it stays there", () => {
    expect(largeHistoryNotice(LARGE_HISTORY_BYTES - 1, false)).toBe("none");
    expect(largeHistoryNotice(LARGE_HISTORY_BYTES, false)).toBe("show");
    expect(largeHistoryNotice(LARGE_HISTORY_BYTES * 3, true)).toBe("none");
  });

  it("may come once more after steps were deleted and the history grew back", () => {
    expect(largeHistoryNotice(10 * 1024 * 1024, true)).toBe("rearm");
    expect(largeHistoryNotice(LARGE_HISTORY_BYTES + 1, false)).toBe("show");
  });
});
