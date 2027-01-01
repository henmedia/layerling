import { describe, expect, it } from "vitest";
import {
  defaultToolSensitivity,
  distanceToMarked,
  drawingExtent,
  drawingPicture,
  normalizeToolInsertSettings,
  pocketContains,
  pocketOutline,
  pocketPathData,
  pocketRingPoints,
  pocketSketchProfile,
  pocketsWithout,
  svgUnitInMm,
  TOOL_INSERT_DEFAULTS,
  toolField,
  toolInsertChamfer,
  toolInsertGripDepth, toolInsertGripPlaces,
  toolInsertPlan,
  type ToolPicture,
} from "@/lib/toolInsert";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import type { SketchProfile } from "@/types/layerling";

const PIXELS_PER_MM = 4;

/**
 * A sheet of `width` x `height` mm seen from above, 4 pixels to the millimetre, on which `paint` says for
 * a spot in mm what lies there: a colour, or nothing for paper. Each pixel is the average of 3 x 3 spots.
 * `shade` darkens the sheet from left to right, as a lamp at one side does.
 */
function sheet(width: number, height: number, paint: (x: number, y: number) => [number, number, number] | null, shade = 0): ToolPicture {
  const pixelWidth = width * PIXELS_PER_MM;
  const pixelHeight = height * PIXELS_PER_MM;
  const data = new Uint8ClampedArray(pixelWidth * pixelHeight * 4);
  for (let row = 0; row < pixelHeight; row += 1) {
    for (let column = 0; column < pixelWidth; column += 1) {
      const sum = [0, 0, 0];
      const paper = 245 - shade * (column / pixelWidth);
      for (let sy = 0; sy < 3; sy += 1) {
        for (let sx = 0; sx < 3; sx += 1) {
          const colour = paint((column + (sx + 0.5) / 3) / PIXELS_PER_MM, (row + (sy + 0.5) / 3) / PIXELS_PER_MM) ?? [paper, paper, paper];
          colour.forEach((value, channel) => { sum[channel] += value / 9; });
        }
      }
      data.set([sum[0], sum[1], sum[2], 255], (row * pixelWidth + column) * 4);
    }
  }
  return { pixels: { width: pixelWidth, height: pixelHeight, data }, pixelsPerMm: PIXELS_PER_MM };
}

const STEEL: [number, number, number] = [40, 42, 48];
const inBox = (x: number, y: number, left: number, top: number, width: number, height: number) => x >= left && x <= left + width && y >= top && y <= top + height;
/** A bar of 60 x 20 mm, its left top corner 30 mm from the left and 25 mm from the top. */
const bar = (x: number, y: number) => (inBox(x, y, 30, 25, 60, 20) ? STEEL : null);

describe("distanceToMarked", () => {
  it("measures straight and across corners", () => {
    const marked = new Uint8Array(7 * 5);
    marked[2 * 7 + 1] = 1;
    const distance = distanceToMarked(marked, 7, 5);
    expect(distance[2 * 7 + 1]).toBe(0);
    expect(distance[2 * 7 + 5]).toBe(4);
    expect(distance[0 * 7 + 1]).toBe(2);
    expect(distance[4 * 7 + 4]).toBeCloseTo(Math.hypot(3, 2), 5);
  });
});

describe("toolField and pocketOutline", () => {
  it("finds a tool at its true size and place", () => {
    const field = toolField(sheet(120, 70, bar), defaultToolSensitivity(sheet(120, 70, bar)));
    expect(field.area).toBeGreaterThan(1150);
    expect(field.area).toBeLessThan(1250);
    const { rings, box } = pocketOutline(field, 0);
    expect(rings).toHaveLength(1);
    expect(box!.minX).toBeCloseTo(30, 0);
    expect(box!.minY).toBeCloseTo(25, 0);
    expect(Math.abs(box!.maxX - box!.minX - 60)).toBeLessThan(0.4);
    expect(Math.abs(box!.maxY - box!.minY - 20)).toBeLessThan(0.4);
    expect(Math.abs((box!.minX + box!.maxX) / 2 - 60)).toBeLessThan(0.15);
    expect(Math.abs((box!.minY + box!.maxY) / 2 - 35)).toBeLessThan(0.15);
  });

  it("grows the pocket by the clearance all round, the corners rounded by it", () => {
    const field = toolField(sheet(120, 70, bar), 60);
    const tight = pocketOutline(field, 0).box!;
    for (const clearance of [0.5, 2, 5]) {
      const { rings, box } = pocketOutline(field, clearance);
      expect(rings).toHaveLength(1);
      expect(Math.abs(box!.maxX - box!.minX - (tight.maxX - tight.minX) - 2 * clearance)).toBeLessThan(0.3);
      expect(Math.abs(box!.maxY - box!.minY - (tight.maxY - tight.minY) - 2 * clearance)).toBeLessThan(0.3);
      // No point of the line lies further from the tool than the clearance: the corners are round, not square.
      const far = Math.max(...pocketRingPoints(rings[0]).map(({ x, y }) => Math.hypot(Math.max(30 - x, 0, x - 90), Math.max(25 - y, 0, y - 45))));
      expect(far).toBeLessThan(clearance + 0.35);
    }
  });

  it("reaches over the picture's edge with the clearance of a tool lying at it", () => {
    const field = toolField(sheet(60, 40, (x, y) => (inBox(x, y, 0, 10, 30, 20) ? STEEL : null)), 60);
    const { box } = pocketOutline(field, 3);
    expect(box!.minX).toBeLessThan(-2.6);
    expect(box!.maxX).toBeCloseTo(33, 0);
  });

  it("gives every tool its own pocket, and one pocket to tools nearer than their clearances", () => {
    const two = sheet(120, 70, (x, y) => (inBox(x, y, 10, 10, 40, 15) || inBox(x, y, 10, 31, 40, 15) ? STEEL : null));
    const field = toolField(two, 60);
    expect(pocketOutline(field, 1).rings).toHaveLength(2);
    expect(pocketOutline(field, 4).rings).toHaveLength(1);
  });

  it("fills a tool's holes and closes a slit too narrow to print a wall in", () => {
    const ring = sheet(80, 60, (x, y) => {
      const reach = Math.hypot(x - 40, y - 30);
      // A ring with a slit of one millimetre through its right side.
      return reach <= 20 && reach >= 12 && !(x > 40 && Math.abs(y - 30) < 0.5) ? STEEL : null;
    });
    const { rings, box } = pocketOutline(toolField(ring, 60), 0);
    expect(rings).toHaveLength(1);
    expect(Math.abs(box!.maxX - box!.minX - 40)).toBeLessThan(0.5);
    // A full round: every point of the line lies at the ring's outer edge, none in its hole or its slit.
    pocketRingPoints(rings[0]).forEach(({ x, y }) => expect(Math.abs(Math.hypot(x - 40, y - 30) - 20)).toBeLessThan(0.5));
  });

  it("smooths a ragged edge into a straight one, without cutting into the tool (#2427)", () => {
    // The bar, its top edge ragged: a notch of 1 mm deep and 1.5 mm wide every 3 mm, as a poorly lit photo leaves it.
    const ragged = sheet(120, 70, (x, y) => (inBox(x, y, 30, 25, 60, 20) && !(x > 33 && x < 87 && y < 26 && x % 3 < 1.5) ? STEEL : null));
    const field = toolField(ragged, 60);
    const topOf = (smoothing: number) => {
      const { rings } = pocketOutline(field, 0, smoothing);
      expect(rings).toHaveLength(1);
      return pocketRingPoints(rings[0]).filter(({ x, y }) => x > 36 && x < 84 && y < 35).map(({ y }) => y);
    };
    const rough = topOf(0);
    expect(Math.max(...rough) - Math.min(...rough)).toBeGreaterThan(0.7);
    const smooth = topOf(2);
    expect(Math.max(...smooth) - Math.min(...smooth)).toBeLessThan(0.3);
    expect(Math.max(...smooth)).toBeLessThan(25.3);
    // Every spot of the tool lies inside the smoothed pocket: it only grows.
    const { rings } = pocketOutline(field, 0, 2);
    for (let x = 30.3; x < 90; x += 0.7) for (const y of [25.3, 35, 44.7]) expect(pocketContains(rings[0], { x, y })).toBe(true);
  });

  it("smooths every pocket on its own, so two tools near each other keep a pocket each", () => {
    const two = sheet(120, 70, (x, y) => (inBox(x, y, 10, 10, 40, 15) || inBox(x, y, 10, 31, 40, 15) ? STEEL : null));
    const field = toolField(two, 60);
    expect(pocketOutline(field, 1, 5).rings).toHaveLength(2);
    // A straight tool is left as it is.
    const plain = pocketOutline(field, 1, 0).box!;
    const smoothed = pocketOutline(field, 1, 5).box!;
    expect(Math.abs(smoothed.minX - plain.minX) + Math.abs(smoothed.maxY - plain.maxY)).toBeLessThan(0.3);
  });

  it("takes out the pockets a spot lies in, and keeps the rest", () => {
    const picture = sheet(120, 70, (x, y) => (inBox(x, y, 30, 25, 60, 20) || inBox(x, y, 100, 10, 6, 6) ? STEEL : null));
    const outline = pocketOutline(toolField(picture, 60), 0.5);
    expect(outline.rings).toHaveLength(2);
    expect(pocketsWithout(outline, [])).toBe(outline);
    const kept = pocketsWithout(outline, [{ x: 103, y: 13 }]);
    expect(kept.rings).toHaveLength(1);
    expect(kept.box!.maxX).toBeLessThan(91);
    // A spot on the paper takes nothing out.
    expect(pocketsWithout(outline, [{ x: 10, y: 60 }]).rings).toHaveLength(2);
  });

  it("leaves out specks and takes a coloured tool as well as a dark one", () => {
    const picture = sheet(120, 70, (x, y) => (inBox(x, y, 30, 25, 60, 20) ? [200, 40, 30] : inBox(x, y, 100, 10, 2, 2) ? STEEL : null));
    const { rings, box } = pocketOutline(toolField(picture, defaultToolSensitivity(picture)), 0);
    expect(rings).toHaveLength(1);
    expect(box!.maxX).toBeLessThan(91);
  });

  it("evens out a sheet lit from one side, so the darker side is not taken for a tool", () => {
    const picture = sheet(120, 70, bar, 70);
    const { rings, box } = pocketOutline(toolField(picture, defaultToolSensitivity(picture)), 0);
    expect(rings).toHaveLength(1);
    expect(Math.abs(box!.maxX - box!.minX - 60)).toBeLessThan(0.6);
  });

  it("finds nothing on an empty sheet", () => {
    const empty = sheet(60, 40, () => null);
    const field = toolField(empty, defaultToolSensitivity(empty));
    expect(field.area).toBe(0);
    expect(pocketOutline(field, 1)).toEqual({ rings: [], box: null });
  });

  it("writes the pockets as path data and as a sketch the kernel takes as one area each", () => {
    const field = toolField(sheet(120, 70, bar), 60);
    const outline = pocketOutline(field, 1);
    expect(pocketPathData(outline)).toMatch(/^M[\d. ]+[LC]/);
    expect(pocketPathData(outline).endsWith("Z")).toBe(true);
    let next = 0;
    const profile = pocketSketchProfile(outline, { x: 60, y: 35 }, (prefix) => `${prefix}-${next += 1}`);
    const regions = cadSketchRegions(profile);
    expect(regions).toHaveLength(1);
    expect(regions[0].holes).toHaveLength(0);
    const xs = profile.points.map((point) => point.x);
    const zs = profile.points.map((point) => point.z);
    expect(Math.min(...xs)).toBeCloseTo(-31, 0);
    expect(Math.max(...xs)).toBeCloseTo(31, 0);
    expect(Math.min(...zs)).toBeCloseTo(-11, 0);
    expect(Math.max(...zs)).toBeCloseTo(11, 0);
  });
});

describe("normalizeToolInsertSettings", () => {
  it("keeps every value within its limits and fills in what is missing", () => {
    expect(normalizeToolInsertSettings(null)).toEqual(TOOL_INSERT_DEFAULTS);
    const settings = normalizeToolInsertSettings({ base: "gridfinity", clearance: 99, pocketDepth: -4, floor: Number.NaN, rim: 0, gripDiameter: 3, cornerRadius: 80, sensitivity: 140, width: 5, depth: 9000 });
    expect(settings).toMatchObject({ base: "gridfinity", clearance: 5, pocketDepth: 1, floor: 2, rim: 1, gripDiameter: 8, cornerRadius: 20, sensitivity: 100, width: 10, depth: 600, fixedSize: false });
    expect(normalizeToolInsertSettings({ base: "drawer" as never }).base).toBe("box");
  });

  it("takes a bevel of 0 to 5 mm and a grip recess straight or round, straight and square unless set", () => {
    expect(TOOL_INSERT_DEFAULTS).toMatchObject({ chamfer: 0, gripShape: "straight" });
    expect(normalizeToolInsertSettings({ chamfer: 1.234, gripShape: "round" })).toMatchObject({ chamfer: 1.23, gripShape: "round" });
    expect(normalizeToolInsertSettings({ chamfer: 9, gripShape: "oval" as never })).toMatchObject({ chamfer: 5, gripShape: "straight" });
    expect(normalizeToolInsertSettings({ chamfer: -1 }).chamfer).toBe(0);
  });

  it("keeps the grips that have a place, each with a name", () => {
    const { grips } = normalizeToolInsertSettings({ grips: [{ id: "a", x: 10.004, y: 20 }, { id: "", x: 1, y: 2 }, { id: "c", x: Number.NaN, y: 3 }] });
    expect(grips).toEqual([{ id: "a", x: 10, y: 20 }, { id: "grip-2", x: 1, y: 2 }]);
  });
});

describe("toolInsertPlan", () => {
  const box = { minX: 29, minY: 24, maxX: 91, maxY: 46 };

  it("sizes a box by its pockets, the rim round them and the floor under them", () => {
    const plan = toolInsertPlan({ ...TOOL_INSERT_DEFAULTS, rim: 5, pocketDepth: 12, floor: 2 }, box);
    expect(plan).toMatchObject({ width: 72, depth: 32, height: 14, cells: null, problem: null, centre: { x: 60, y: 35 } });
  });

  it("keeps a typed size and says when the pockets do not fit in it", () => {
    const fits = toolInsertPlan({ ...TOOL_INSERT_DEFAULTS, fixedSize: true, width: 100, depth: 40 }, box);
    expect(fits).toMatchObject({ width: 100, depth: 40, problem: null });
    expect(fits.least).toEqual({ width: 63.6, depth: 23.6 });
    expect(toolInsertPlan({ ...TOOL_INSERT_DEFAULTS, fixedSize: true, width: 63, depth: 40 }, box).problem).toBe("tooSmall");
  });

  it("takes as many Gridfinity cells as the pockets need, in whole height units above the feet", () => {
    const plan = toolInsertPlan({ ...TOOL_INSERT_DEFAULTS, base: "gridfinity", rim: 4, pocketDepth: 10, floor: 2 }, box);
    // 62 mm and twice the rim are 70: two cells of 42 less the play are 83.5; 22 and 8 are 30: one cell is 41.5.
    expect(plan.cells).toEqual({ x: 2, z: 1, y: 3 });
    expect(plan).toMatchObject({ width: 83.5, depth: 41.5, height: 21, problem: null });
    // 10 deep, 2 of floor and the feet's 4.75 are 16.75: three units of 7.
    expect(toolInsertPlan({ ...TOOL_INSERT_DEFAULTS, base: "gridfinity", pocketDepth: 7, floor: 2 }, box).cells!.y).toBe(2);
  });

  it("refuses pockets wider than six cells, and reports a sheet without tools", () => {
    expect(toolInsertPlan({ ...TOOL_INSERT_DEFAULTS, base: "gridfinity" }, { minX: 0, minY: 0, maxX: 260, maxY: 30 }).problem).toBe("tooLarge");
    expect(toolInsertPlan({ ...TOOL_INSERT_DEFAULTS, base: "gridfinity" }, { minX: 0, minY: 0, maxX: 249, maxY: 30 }).problem).toBeNull();
    expect(toolInsertPlan(TOOL_INSERT_DEFAULTS, null).problem).toBe("empty");
  });

  it("bevels the pockets as set, but no deeper than they are and never through the insert's side", () => {
    // A rim of 5 mm leaves 4.2 mm beside the thinnest wall of 0.8 mm.
    const settings = { ...TOOL_INSERT_DEFAULTS, rim: 5, chamfer: 1.5 };
    const plan = toolInsertPlan(settings, box);
    expect(toolInsertChamfer(settings, plan, 10)).toBe(1.5);
    expect(toolInsertChamfer(settings, plan, 1)).toBe(1);
    expect(toolInsertChamfer({ ...settings, chamfer: 5 }, plan, 10)).toBe(4.2);
    expect(toolInsertChamfer({ ...settings, chamfer: 0 }, plan, 10)).toBe(0);
    // A box of a set size just as large as the pockets need leaves no room for a bevel.
    const tight = { ...TOOL_INSERT_DEFAULTS, fixedSize: true, width: 63.6, depth: 40, chamfer: 2 };
    expect(toolInsertChamfer(tight, toolInsertPlan(tight, box), 10)).toBe(0);
  });

  it("leaves the thinnest wall at a rounded corner of the insert too", () => {
    // The pockets' box stands 3 mm in from each side; the corner's round of 6 mm turns away 3 * sqrt(2) mm from there.
    const round = { ...TOOL_INSERT_DEFAULTS, rim: 3, cornerRadius: 6, chamfer: 2.2 };
    const bevel = toolInsertChamfer(round, toolInsertPlan(round, box), 10);
    expect(bevel).toBeCloseTo(6 - 3 * Math.SQRT2 - 0.8, 2);
    // A square corner or a round that stays clear of the pockets' box takes nothing off.
    const square = { ...round, cornerRadius: 0 };
    expect(toolInsertChamfer(square, toolInsertPlan(square, box), 10)).toBe(2.2);
    const slight = { ...round, cornerRadius: 2 };
    expect(toolInsertChamfer(slight, toolInsertPlan(slight, box), 10)).toBe(2.2);
  });

  it("places the grips from the insert's middle and drops one that does not reach it", () => {
    const settings = { ...TOOL_INSERT_DEFAULTS, rim: 5, gripDiameter: 20, grips: [{ id: "a", x: 60, y: 24 }, { id: "b", x: 200, y: 35 }] };
    const plan = toolInsertPlan(settings, box);
    expect(toolInsertGripPlaces(settings, plan)).toEqual([{ id: "a", x: 0, z: -11 }]);
  });

  it("takes a depth of its own for the grip recesses, 0 for the pockets' depth (Discussion #3249)", () => {
    const depthOf = (gripDepth: unknown) => normalizeToolInsertSettings({ gripDepth: gripDepth as number }).gripDepth;
    expect(TOOL_INSERT_DEFAULTS.gripDepth).toBe(0);
    // Saved before there was one, no number, or below 0: the pockets' depth.
    expect([undefined, null, "6", Number.NaN, -3, 0, 0.004].map(depthOf)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect([0.01, 0.5, 6.126, 120, 500].map(depthOf)).toEqual([0.5, 0.5, 6.13, 120, 120]);
  });

  it("cuts the grip recesses as deep as set, never through the floor (Discussion #3249)", () => {
    const depth = (patch: Partial<ToolInsertSettings>) => {
      const settings = normalizeToolInsertSettings({ ...TOOL_INSERT_DEFAULTS, pocketDepth: 10, floor: 2, ...patch });
      return toolInsertGripDepth(settings, toolInsertPlan(settings, box));
    };
    expect(depth({})).toBe(10);
    expect(depth({ pocketDepth: 30 })).toBe(30);
    expect(depth({ gripDepth: 4 })).toBe(4);
    // Deeper than the pockets, as far as 0.6 mm of floor stays.
    expect(depth({ gripDepth: 11.4 })).toBe(11.4);
    expect(depth({ gripDepth: 11.5 })).toBe(11.4);
    expect(depth({ gripDepth: 120, floor: 20 })).toBe(29.4);
    // With the thinnest floor there is no room below the pockets, but the recesses still reach their floor.
    expect(depth({ gripDepth: 120, floor: 0.6 })).toBe(10);
    // Settings not brought within their limits yet read as the insert is built: 0.25 as 0.5, next to nothing as the pockets.
    const raw = { ...TOOL_INSERT_DEFAULTS, pocketDepth: 10 };
    expect([0.25, 0.004].map((gripDepth) => toolInsertGripDepth({ ...raw, gripDepth }, toolInsertPlan(raw, box)))).toEqual([0.5, 10]);
    // A bin of 21 mm, its feet 4.75 mm high.
    expect(depth({ gripDepth: 120, base: "gridfinity" })).toBe(15.65);
    expect(depth({ gripDepth: 12, base: "gridfinity" })).toBe(12);
  });
});

describe("drawings", () => {
  /** A square of `side` units as a sketch, its left top corner at `at`, with a smaller square inside it. */
  const squares = (side: number): SketchProfile => {
    const ring = (prefix: string, from: number, to: number) => {
      const corners = [[from, from], [to, from], [to, to], [from, to]];
      return {
        points: corners.map(([x, z], index) => ({ id: `${prefix}${index}`, x, z })),
        segments: corners.map((_, index) => ({ id: `${prefix}s${index}`, startId: `${prefix}${index}`, endId: `${prefix}${(index + 1) % 4}` })),
      };
    };
    const outer = ring("o", 0, side);
    const inner = ring("i", side / 4, (3 * side) / 4);
    return { points: [...outer.points, ...inner.points], segments: [...outer.segments, ...inner.segments] };
  };

  it("measures a drawing's outlines", () => {
    expect(drawingExtent(squares(8))).toMatchObject({ width: 8, height: 8, minX: 0, minZ: 0 });
    expect(drawingExtent({ points: [], segments: [] })).toBeNull();
  });

  it("fills a drawing's outlines, whatever lies inside them, at the width it is given", () => {
    const picture = drawingPicture(squares(8), 50)!;
    expect(picture.pixelsPerMm).toBe(8);
    expect(picture.pixels.width).toBe(408);
    const { rings, box } = pocketOutline(toolField(picture, 60), 0);
    expect(rings).toHaveLength(1);
    expect(Math.abs(box!.maxX - box!.minX - 50)).toBeLessThan(0.3);
    expect(Math.abs(box!.maxY - box!.minY - 50)).toBeLessThan(0.3);
    expect(drawingPicture({ points: [], segments: [] }, 50)).toBeNull();
  });

  it("reads a drawing's unit from its width and viewBox", () => {
    expect(svgUnitInMm('<svg width="100mm" height="50mm" viewBox="0 0 200 100">')).toBeCloseTo(0.5);
    expect(svgUnitInMm('<svg width="2in" viewBox="0 0 2 1">')).toBeCloseTo(25.4);
    expect(svgUnitInMm('<svg width="10cm">')).toBeCloseTo(10);
    expect(svgUnitInMm('<svg width="96" height="96">')).toBeCloseTo(25.4 / 96);
    expect(svgUnitInMm('<svg viewBox="0 0 10 10">')).toBeCloseTo(25.4 / 96);
    expect(svgUnitInMm('<svg width="100%">')).toBeCloseTo(25.4 / 96);
  });
});
