import { describe, expect, it } from "vitest";
import {
  findPaperCorners,
  flatPaper,
  paperCornersUsable,
  projected,
  projectionBetween,
  uprightPaperCorners,
  type PaperCorners,
} from "@/lib/paperPhoto";

const RECT: PaperCorners = [{ x: 0, y: 0 }, { x: 297, y: 0 }, { x: 297, y: 210 }, { x: 0, y: 210 }];
const GOOD: PaperCorners = [{ x: 10, y: 10 }, { x: 90, y: 10 }, { x: 90, y: 90 }, { x: 10, y: 90 }];
const DUMMY = { width: 100, height: 100, data: new Uint8ClampedArray(100 * 100 * 4).fill(200) };

function renderSheetPhoto(width: number, height: number, corners: PaperCorners, size: { width: number; height: number }) {
  const toSheet = projectionBetween(corners, [
    { x: 0, y: 0 }, { x: size.width, y: 0 }, { x: size.width, y: size.height }, { x: 0, y: size.height },
  ])!;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const spot = projected(toSheet, { x: x + 0.5, y: y + 0.5 });
      const onSheet = spot.x >= 0 && spot.x <= size.width && spot.y >= 0 && spot.y <= size.height;
      const at = (y * width + x) * 4;
      const [r, g, b] = onSheet ? [244, 244, 240] : [70, 52, 40];
      data[at] = r; data[at + 1] = g; data[at + 2] = b; data[at + 3] = 255;
    }
  }
  return { width, height, data };
}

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

  it("reconstructs a clipped corner past the photo edge instead of dropping the real paper side", () => {
    const slanted: PaperCorners = [{ x: 148.3, y: 92.6 }, { x: 655.2, y: 71.4 }, { x: 706.8, y: 458.1 }, { x: 96.7, y: 489.5 }];
    const size = { width: 297, height: 210 };
    for (const width of [680, 670]) {
      const found = findPaperCorners(renderSheetPhoto(width, 560, slanted, size));
      expect(found).not.toBeNull();
      found!.forEach((corner, index) => {
        expect(Math.hypot(corner.x - slanted[index].x, corner.y - slanted[index].y)).toBeLessThan(2);
      });
    }
  });

  it("does not throw a cut-off corner far out of the photo where the next side is only a few pixels long", () => {
    const sheet: PaperCorners = [{ x: 68, y: 60 }, { x: 202, y: 46 }, { x: 232, y: 218 }, { x: 78, y: 238 }];
    const found = findPaperCorners(renderSheetPhoto(300, 220, sheet, { width: 160, height: 180 }));
    expect(found).not.toBeNull();
    for (const corner of sheet) {
      expect(Math.min(...found!.map((point) => Math.hypot(point.x - corner.x, point.y - corner.y)))).toBeLessThan(25);
    }
  });
});
