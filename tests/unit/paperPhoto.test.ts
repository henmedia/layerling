import { describe, expect, it } from "vitest";
import {
  convexOutline,
  fallbackPaperCorners,
  findPaperCorners,
  flatPaper,
  fourSided,
  normalizePaperFormat,
  PAPER_FORMATS,
  paperCornersUsable,
  uprightPaperCorners,
  paperLiesCrosswise,
  paperSides,
  paperSizeInPicture,
  projected,
  projectionBetween,
  type PaperCorners,
  type PaperPoint,
} from "@/lib/paperPhoto";

type Colour = [number, number, number];
const TABLE: Colour = [70, 52, 40];
const PAPER: Colour = [244, 244, 240];
const TOOL: Colour = [30, 30, 34];

/**
 * A photo of a sheet lying on a table, taken at a slant: the sheet's rectangle of `size` mm is seen at
 * `corners`, and `tool` (mm on the sheet) lies on it. Every pixel is the average of 3 x 3 spots, so the
 * edges are as soft as a camera's.
 */
function photo(width: number, height: number, corners: PaperCorners, size: { width: number; height: number }, tool?: { x: number; y: number; width: number; height: number }, table: Colour | ((x: number, y: number) => Colour) = TABLE) {
  const toSheet = projectionBetween(corners, [{ x: 0, y: 0 }, { x: size.width, y: 0 }, { x: size.width, y: size.height }, { x: 0, y: size.height }])!;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < 3; sy += 1) {
        for (let sx = 0; sx < 3; sx += 1) {
          const spot = projected(toSheet, { x: x + (sx + 0.5) / 3, y: y + (sy + 0.5) / 3 });
          const onSheet = spot.x >= 0 && spot.x <= size.width && spot.y >= 0 && spot.y <= size.height;
          const onTool = tool && spot.x >= tool.x && spot.x <= tool.x + tool.width && spot.y >= tool.y && spot.y <= tool.y + tool.height;
          const colour = onTool ? TOOL : onSheet ? PAPER : typeof table === "function" ? table(x + (sx + 0.5) / 3, y + (sy + 0.5) / 3) : table;
          colour.forEach((value, channel) => { sum[channel] += value / 9; });
        }
      }
      data.set([sum[0], sum[1], sum[2], 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

const SLANTED: PaperCorners = [{ x: 148.3, y: 92.6 }, { x: 655.2, y: 71.4 }, { x: 706.8, y: 458.1 }, { x: 96.7, y: 489.5 }];
const UPRIGHT: PaperCorners = [{ x: 240.4, y: 60.2 }, { x: 560.7, y: 75.9 }, { x: 585.3, y: 548.6 }, { x: 212.8, y: 531.1 }];
const A4_CROSSWISE = { width: 297, height: 210 };

/** A green cutting mat with light grid lines `line` pixels wide every `step` pixels, as under the sheet in #2427. */
const cuttingMat = (step: number, line: number) => (x: number, y: number): Colour => (x % step < line || y % step < line ? [222, 228, 220] : [38, 66, 52]);

const off = (a: PaperPoint, b: PaperPoint) => Math.hypot(a.x - b.x, a.y - b.y);

describe("paper formats", () => {
  it("knows the ISO and the North American sheets, the short side first", () => {
    expect(PAPER_FORMATS.a4).toEqual({ short: 210, long: 297 });
    expect(PAPER_FORMATS.a5).toEqual({ short: 148, long: 210 });
    expect(PAPER_FORMATS.letter).toEqual({ short: 215.9, long: 279.4 });
    expect(PAPER_FORMATS.legal.long).toBeCloseTo(355.6);
    Object.values(PAPER_FORMATS).forEach((sides) => expect(sides.short).toBeLessThan(sides.long));
  });

  it("takes A4 for a format it does not know", () => {
    expect(normalizePaperFormat("a5")).toBe("a5");
    expect(normalizePaperFormat("custom")).toBe("custom");
    expect(normalizePaperFormat("a7")).toBe("a4");
    expect(normalizePaperFormat(undefined)).toBe("a4");
  });

  it("puts a sheet of one's own in order and within its limits", () => {
    expect(paperSides("custom", { width: 300, height: 200 })).toEqual({ short: 200, long: 300 });
    expect(paperSides("custom", { width: 5, height: 5000 })).toEqual({ short: 20, long: 1000 });
    expect(paperSides("custom")).toEqual(PAPER_FORMATS.a4);
    expect(paperSides("letter", { width: 1, height: 2 })).toEqual(PAPER_FORMATS.letter);
  });
});

describe("projectionBetween", () => {
  it("maps the four points onto the four others, and what lies between them along", () => {
    const to = [{ x: 0, y: 0 }, { x: 297, y: 0 }, { x: 297, y: 210 }, { x: 0, y: 210 }];
    const matrix = projectionBetween(SLANTED, to)!;
    SLANTED.forEach((corner, index) => expect(off(projected(matrix, corner), to[index])).toBeLessThan(1e-6));
    const back = projectionBetween(to, SLANTED)!;
    const spot = { x: 120, y: 80 };
    expect(off(projected(matrix, projected(back, spot)), spot)).toBeLessThan(1e-6);
  });

  it("gives up on points in a line", () => {
    expect(projectionBetween([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }], SLANTED)).toBeNull();
  });
});

describe("fourSided", () => {
  it("lays four sides round an outline with a corner cut off", () => {
    const outline = convexOutline([{ x: 0, y: 0 }, { x: 90, y: 0 }, { x: 100, y: 10 }, { x: 100, y: 60 }, { x: 0, y: 60 }, { x: 50, y: 30 }]);
    expect(outline).toHaveLength(5);
    const corners = fourSided(outline)!;
    expect(corners).toHaveLength(4);
    expect(corners.some((corner) => off(corner, { x: 100, y: 0 }) < 1e-6)).toBe(true);
  });

  it("has nothing to lay round a triangle", () => {
    expect(fourSided([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }])).toBeNull();
  });
});

describe("findPaperCorners", () => {
  it("finds a sheet photographed at a slant to a share of a pixel", () => {
    const found = findPaperCorners(photo(800, 560, SLANTED, A4_CROSSWISE))!;
    expect(found).not.toBeNull();
    found.forEach((corner, index) => expect(off(corner, SLANTED[index])).toBeLessThan(0.6));
    expect(paperLiesCrosswise(found)).toBe(true);
    expect(paperSizeInPicture(found, PAPER_FORMATS.a4)).toEqual({ width: 297, height: 210 });
  });

  it("finds a sheet standing upright, its top left corner first", () => {
    const found = findPaperCorners(photo(800, 600, UPRIGHT, { width: 210, height: 297 }))!;
    found.forEach((corner, index) => expect(off(corner, UPRIGHT[index])).toBeLessThan(0.6));
    expect(paperLiesCrosswise(found)).toBe(false);
    expect(paperSizeInPicture(found, PAPER_FORMATS.a4)).toEqual({ width: 210, height: 297 });
  });

  it("is not thrown off by a tool that reaches over the sheet's edge and covers a corner", () => {
    const found = findPaperCorners(photo(800, 560, SLANTED, A4_CROSSWISE, { x: 250, y: 150, width: 80, height: 90 }))!;
    found.forEach((corner, index) => expect(off(corner, SLANTED[index])).toBeLessThan(1.5));
  });

  it("is not thrown off by a tool lying in the middle of the sheet", () => {
    const found = findPaperCorners(photo(800, 560, SLANTED, A4_CROSSWISE, { x: 60, y: 50, width: 160, height: 30 }))!;
    found.forEach((corner, index) => expect(off(corner, SLANTED[index])).toBeLessThan(0.6));
  });

  it("does not take a light table of another colour for paper", () => {
    const found = findPaperCorners(photo(800, 560, SLANTED, A4_CROSSWISE, undefined, [235, 205, 120]))!;
    found.forEach((corner, index) => expect(off(corner, SLANTED[index])).toBeLessThan(0.8));
  });

  // Three seconds alone, more than the five allowed when the whole suite shares the machine.
  it("is not thrown off by the light grid lines of a cutting mat that run up to the sheet (#2427)", { timeout: 30_000 }, () => {
    [[30, 2], [24, 3], [40, 4]].forEach(([step, line]) => {
      const found = findPaperCorners(photo(800, 560, SLANTED, A4_CROSSWISE, { x: 60, y: 50, width: 160, height: 30 }, cuttingMat(step, line)))!;
      expect(found).not.toBeNull();
      found.forEach((corner, index) => expect(off(corner, SLANTED[index])).toBeLessThan(1.5));
    });
    [[25, 3], [36, 2], [44, 4]].forEach(([step, line]) => {
      const found = findPaperCorners(photo(800, 600, UPRIGHT, { width: 210, height: 297 }, undefined, cuttingMat(step, line)))!;
      found.forEach((corner, index) => expect(off(corner, UPRIGHT[index])).toBeLessThan(2));
    });
    // A grid line that runs right along a side, touching it, is as light as the sheet and pulls that side out by
    // about its width; the sheet is still found, not the mat.
    const grazed = findPaperCorners(photo(800, 600, UPRIGHT, { width: 210, height: 297 }, undefined, cuttingMat(30, 3)))!;
    grazed.forEach((corner, index) => expect(off(corner, UPRIGHT[index])).toBeLessThan(6));
    // Wider lines at every offset against the sheet: a bump where one meets a side must not tilt that side
    // (Antigravity on #2427: up to 23 px before the first fit took its points from a wider band).
    [0, 6, 12, 18, 24].forEach((shift) => {
      const mat = cuttingMat(30, 5);
      const found = findPaperCorners(photo(800, 560, SLANTED, A4_CROSSWISE, undefined, (x, y) => mat(x + shift, y + shift)))!;
      found.forEach((corner, index) => expect(off(corner, SLANTED[index])).toBeLessThan(6));
    });
  });

  it("finds nothing in a picture that is dark all over", () => {
    const dark = { width: 60, height: 40, data: new Uint8ClampedArray(60 * 40 * 4).fill(20) };
    expect(findPaperCorners(dark)).toBeNull();
    const frame = fallbackPaperCorners(dark);
    expect(paperCornersUsable(frame)).toBe(true);
    expect(frame[0]).toEqual({ x: 4, y: 4 });
    expect(frame[2]).toEqual({ x: 56, y: 36 });
  });
});

describe("paperCornersUsable", () => {
  it("refuses corners that cross or lie in a line", () => {
    expect(paperCornersUsable(SLANTED)).toBe(true);
    expect(paperCornersUsable([SLANTED[0], SLANTED[2], SLANTED[1], SLANTED[3]])).toBe(false);
    expect(paperCornersUsable([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 80 }])).toBe(false);
  });

  it("refuses corners turned the wrong way round, which would mirror the tool (Antigravity on #2426)", () => {
    // Top left, top right, bottom right, bottom left is the order the picture shows them.
    const sheet = [{ x: 10, y: 10 }, { x: 110, y: 10 }, { x: 110, y: 90 }, { x: 10, y: 90 }] as const;
    expect(paperCornersUsable([sheet[0], sheet[1], sheet[2], sheet[3]])).toBe(true);
    // Flipped left to right, and counter-clockwise from the top left.
    expect(paperCornersUsable([sheet[1], sheet[0], sheet[3], sheet[2]])).toBe(false);
    expect(paperCornersUsable([sheet[0], sheet[3], sheet[2], sheet[1]])).toBe(false);
    // Handles dragged past each other on a sheet that is all in place are put right; crossed ones are not.
    const cw = [sheet[0], sheet[1], sheet[2], sheet[3]] as const;
    expect(uprightPaperCorners([...cw] as never)).toEqual(cw);
    for (const corners of [[sheet[3], sheet[2], sheet[1], sheet[0]], [sheet[1], sheet[0], sheet[3], sheet[2]], [sheet[0], sheet[3], sheet[2], sheet[1]]]) {
      const put = uprightPaperCorners(corners as never);
      expect(put).not.toBeNull();
      expect(paperCornersUsable(put!)).toBe(true);
      expect(put![0]).toEqual(sheet[0]);
    }
    expect(uprightPaperCorners([sheet[0], sheet[2], sheet[1], sheet[3]] as never)).toBeNull();
  });
});

describe("flatPaper", () => {
  it("reads the sheet out as seen from above, a tool on it at its true size and place", () => {
    const tool = { x: 60, y: 50, width: 160, height: 30 };
    const source = photo(800, 560, SLANTED, A4_CROSSWISE, tool);
    const flat = flatPaper(source, findPaperCorners(source)!, A4_CROSSWISE)!;
    expect(flat.width).toBe(291);
    expect(flat.height).toBe(204);
    expect(flat.pixelsPerMm).toBeCloseTo(1000 / 291, 6);
    expect(flat.pixels.width).toBe(1000);
    expect(flat.pixels.height).toBe(Math.round(204 * flat.pixelsPerMm));
    // The tool's dark pixels: their box in mm on the sheet, the strip along the edges added again.
    let left = Infinity;
    let right = -Infinity;
    let top = Infinity;
    let bottom = -Infinity;
    let dark = 0;
    for (let y = 0; y < flat.pixels.height; y += 1) {
      for (let x = 0; x < flat.pixels.width; x += 1) {
        if (flat.pixels.data[(y * flat.pixels.width + x) * 4] > 128) continue;
        dark += 1;
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + 1);
      }
    }
    const mm = (pixel: number) => pixel / flat.pixelsPerMm + 3;
    expect(mm(left)).toBeCloseTo(tool.x, 0);
    expect(mm(right)).toBeCloseTo(tool.x + tool.width, 0);
    expect(mm(top)).toBeCloseTo(tool.y, 0);
    expect(mm(bottom)).toBeCloseTo(tool.y + tool.height, 0);
    expect(Math.abs(mm(right) - mm(left) - tool.width)).toBeLessThan(0.6);
    expect(Math.abs(mm(bottom) - mm(top) - tool.height)).toBeLessThan(0.6);
    expect(dark / flat.pixelsPerMm ** 2).toBeCloseTo(tool.width * tool.height, -2);
  });

  it("marks the part of a sheet the photo cut off and paints it as paper, not as the table at the photo's edge (#2427)", () => {
    const tool = { x: 60, y: 50, width: 160, height: 30 };
    // The photo ends at x = 680: the sheet's bottom right corner (706.8, 458.1) lies outside it, its right side partly too.
    const source = photo(680, 560, SLANTED, A4_CROSSWISE, tool);
    expect(SLANTED[2].x).toBeGreaterThan(source.width);
    const flat = flatPaper(source, SLANTED, A4_CROSSWISE)!;
    let dark = 0;
    let right = -Infinity;
    for (let y = 0; y < flat.pixels.height; y += 1) {
      for (let x = 0; x < flat.pixels.width; x += 1) {
        if (flat.pixels.data[(y * flat.pixels.width + x) * 4] > 128) continue;
        dark += 1;
        right = Math.max(right, x + 1);
      }
    }
    // Only the tool is dark: no strip of table drawn out over the part beyond the photo's edge.
    expect(right / flat.pixelsPerMm + 3).toBeCloseTo(tool.x + tool.width, 0);
    expect(dark / flat.pixelsPerMm ** 2).toBeCloseTo(tool.width * tool.height, -2);
    // The sheet's bottom right, which the photo does not show, is marked and carries the paper's colour.
    const last = flat.pixels.height * flat.pixels.width - 1;
    expect(flat.outside?.[last]).toBe(1);
    expect(flat.outside?.[0]).toBe(0);
    expect([...flat.pixels.data.slice(last * 4, last * 4 + 4)]).toEqual([...PAPER, 255]);
  });

  it("reads nothing out of corners that make no sheet", () => {
    const source = photo(200, 140, [{ x: 20, y: 20 }, { x: 180, y: 20 }, { x: 180, y: 120 }, { x: 20, y: 120 }], A4_CROSSWISE);
    expect(flatPaper(source, [{ x: 20, y: 20 }, { x: 180, y: 120 }, { x: 180, y: 20 }, { x: 20, y: 120 }], A4_CROSSWISE)).toBeNull();
  });
});
