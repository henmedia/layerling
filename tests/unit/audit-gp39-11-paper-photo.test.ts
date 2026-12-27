import { describe, expect, it } from "vitest";
import {
  flatPaper,
  paperCornersUsable,
  projectionBetween,
  uprightPaperCorners,
  type PaperCorners,
} from "@/lib/paperPhoto";

const RECT: PaperCorners = [{ x: 0, y: 0 }, { x: 297, y: 0 }, { x: 297, y: 210 }, { x: 0, y: 210 }];
const GOOD: PaperCorners = [{ x: 10, y: 10 }, { x: 90, y: 10 }, { x: 90, y: 90 }, { x: 10, y: 90 }];
const DUMMY = { width: 100, height: 100, data: new Uint8ClampedArray(100 * 100 * 4).fill(200) };

describe("Audit gp39-11: paperPhoto degenerate corners, collinear projections, and invalid sizes", () => {
  it("returns null from projectionBetween when three destination points lie on one line or any point is non-finite", () => {
    const collinearTo: PaperCorners = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 0 }, { x: 0, y: 100 }];
    expect(projectionBetween(RECT, collinearTo)).toBeNull();
    expect(projectionBetween(collinearTo, RECT)).toBeNull();

    const nanTo: PaperCorners = [{ x: NaN, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
    expect(projectionBetween(RECT, nanTo)).toBeNull();
    expect(projectionBetween(nanTo, RECT)).toBeNull();

    const infTo: PaperCorners = [{ x: Infinity, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
    expect(projectionBetween(RECT, infTo)).toBeNull();

    // Valid non-degenerate projection still succeeds.
    expect(projectionBetween(RECT, GOOD)).not.toBeNull();
  });

  it("rejects non-finite corners in paperCornersUsable, uprightPaperCorners, and flatPaper", () => {
    const nanCorners: PaperCorners = [{ x: NaN, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
    expect(paperCornersUsable(nanCorners)).toBe(false);
    expect(uprightPaperCorners(nanCorners)).toBeNull();
    expect(flatPaper(DUMMY, nanCorners, { width: 297, height: 210 })).toBeNull();

    const infCorners: PaperCorners = [{ x: Infinity, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
    expect(paperCornersUsable(infCorners)).toBe(false);
    expect(uprightPaperCorners(infCorners)).toBeNull();
    expect(flatPaper(DUMMY, infCorners, { width: 297, height: 210 })).toBeNull();
  });

  it("rejects non-positive or non-finite paper sizes and insets in flatPaper", () => {
    expect(flatPaper(DUMMY, GOOD, { width: -100, height: 210 })).toBeNull();
    expect(flatPaper(DUMMY, GOOD, { width: 297, height: 0 })).toBeNull();
    expect(flatPaper(DUMMY, GOOD, { width: Infinity, height: 210 })).toBeNull();
    expect(flatPaper(DUMMY, GOOD, { width: NaN, height: 210 })).toBeNull();
    expect(flatPaper(DUMMY, GOOD, { width: 297, height: 210 }, NaN)).toBeNull();
  });
});
