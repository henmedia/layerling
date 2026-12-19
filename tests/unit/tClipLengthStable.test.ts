import { describe, expect, it } from "vitest";
import { tClipBoard, tClipLength } from "@/lib/skadisGeometry";

/*
 * A T-clip's depth is its length, worked out from the board it is made for, and the board is worked out from the depth.
 * Going round once more must give the same length to the last digit, or a saved clip's depth changes each time the file
 * is read (found by the round-trip check of every library shape when the building bricks moved its random numbers).
 */
describe("T-clip: the length worked out from a depth stays the same when worked out again", () => {
  it("holds for standard and flush clips over the whole range of boards", () => {
    for (const flush of [false, true]) {
      for (let depth = 10; depth <= 30; depth += 0.0137) {
        const once = tClipLength(flush, tClipBoard(flush, depth));
        expect(tClipLength(flush, tClipBoard(flush, once))).toBe(once);
      }
    }
  });
});
