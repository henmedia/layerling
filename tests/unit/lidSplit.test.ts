import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { hingePlan, lidForSolid, lidSplitCuts, lidSplitDividers, normalizeLidOptions, parseLidSplitCounts, type LidOptions } from "@/lib/lidTool";

/*
 * Lids side by side over a box with compartments (asked on drucktipps3d.de, thread 51041): one lid over each
 * compartment, or as many compartments under each lid as given, each lid with a hinge of its own in its middle.
 */

type Point = [number, number];
const rect = (x0: number, y0: number, x1: number, y1: number): Point[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/**
 * A box `columns` compartments wide and `rows` deep (scene: y up), 2 mm walls and floor, 1.6 mm dividers up to the rim,
 * each compartment 30 wide and 30 deep, 25 tall. `longFront` leaves the dividers out of the front row.
 */
async function box(columns: number, rows = 1, longFront = false) {
  const kernel = await Module();
  kernel.setup();
  const width = columns * 30 + (columns - 1) * 1.6 + 4;
  const depth = rows * 30 + (rows - 1) * 1.6 + 4;
  const outer = kernel.Manifold.cube([width, 25, depth], true).translate([0, 12.5, 0]);
  const inner = kernel.Manifold.cube([width - 4, 25, depth - 4], true).translate([0, 14.5, 0]);
  let body = outer.subtract(inner);
  for (let column = 1; column < columns; column += 1) {
    const x = -width / 2 + 2 + column * 31.6 - 1.6;
    const reach = longFront ? depth - 4 - 31.6 : depth - 4;
    body = body.add(kernel.Manifold.cube([1.6, 23, reach], false).translate([x, 2, -depth / 2 + 2]));
  }
  for (let row = 1; row < rows; row += 1) {
    const z = -depth / 2 + 2 + row * 31.6 - 1.6;
    body = body.add(kernel.Manifold.cube([width - 4, 23, 1.6], false).translate([-width / 2 + 2, 2, z]));
  }
  return { kernel, body };
}

/** How many separate pieces a solid is made of. */
function pieces(solid: import("manifold-3d").Manifold) {
  return solid.decompose().length;
}

describe("the compartments under each lid as typed", () => {
  it("reads commas, spaces and lists, and leaves out what is no count", () => {
    expect(parseLidSplitCounts("2, 1")).toEqual([2, 1]);
    expect(parseLidSplitCounts("4 2 2")).toEqual([4, 2, 2]);
    expect(parseLidSplitCounts("2,,x,0,3")).toEqual([2, 3]);
    expect(parseLidSplitCounts([1, "2", -1])).toEqual([1, 2]);
    expect(parseLidSplitCounts(undefined)).toEqual([]);
  });

  it("is kept by the options, off by default", () => {
    expect(normalizeLidOptions({}).split).toBe("none");
    const options = normalizeLidOptions({ split: "custom", splitCounts: "2, 1" } as Partial<Record<keyof LidOptions, unknown>>);
    expect(options.split).toBe("custom");
    expect(options.splitCounts).toEqual([2, 1]);
    expect(normalizeLidOptions({ split: "sideways" } as Partial<Record<keyof LidOptions, unknown>>).split).toBe("none");
  });
});

describe("where a lid is split", () => {
  it("finds the dividers between columns of compartments, from the left", () => {
    const dividers = lidSplitDividers([rect(62, 0, 92, 30), rect(0, 0, 30, 30), rect(31, 0, 61, 30)]);
    expect(dividers).toEqual([30.5, 61.5]);
  });

  it("finds a divider in a grid only where it runs from the back to the front", () => {
    // Two compartments at the back, one long one at the front: nothing to split over.
    expect(lidSplitDividers([rect(0, 31, 30, 61), rect(31, 31, 61, 61), rect(0, 0, 61, 30)])).toEqual([]);
    // Two columns of two: one divider.
    expect(lidSplitDividers([rect(0, 31, 30, 61), rect(31, 31, 61, 61), rect(0, 0, 30, 30), rect(31, 0, 61, 30)])).toEqual([30.5]);
  });

  it("cuts over the dividers the counts lead to, and says when they do not add up", () => {
    const dividers = [10, 20, 30];
    expect(lidSplitCuts(dividers, { split: "none", splitCounts: [] })).toEqual({ cuts: [] });
    expect(lidSplitCuts(dividers, { split: "each", splitCounts: [] })).toEqual({ cuts: [10, 20, 30] });
    expect(lidSplitCuts(dividers, { split: "custom", splitCounts: [2, 1, 1] })).toEqual({ cuts: [20, 30] });
    expect(lidSplitCuts(dividers, { split: "custom", splitCounts: [4] })).toEqual({ cuts: [] });
    expect(lidSplitCuts(dividers, { split: "custom", splitCounts: [2, 1] })).toEqual({ error: { code: "splitCount", columns: 4, given: 3 } });
    expect(lidSplitCuts([], { split: "each", splitCounts: [] })).toEqual({ error: { code: "splitNoDividers" } });
  });
});

describe("a hinge for each lid", () => {
  it("puts each lid's knuckles in its own middle, the body's taking turns with them along one line", () => {
    const outline = [rect(0, 0, 100, 40)];
    const options = normalizeLidOptions({ hinge: true });
    const plan = hingePlan(outline, options, 20, 0, undefined, [40]);
    if ("error" in plan) throw new Error(plan.error.code);
    const { segments } = plan;
    // Odd, so the body's knuckles are at both ends; one of them reaches across the cut.
    expect(segments.length % 2).toBe(1);
    const across = segments.filter((_, index) => index % 2 === 0).find(([from, to]) => from < 40 && to > 40);
    expect(across).toBeTruthy();
    // The lid's knuckles on each side of the cut lie round that lid's own middle.
    const lidKnuckles = segments.filter((_, index) => index % 2 === 1);
    const middle = (knuckles: [number, number][]) => (knuckles[0][0] + knuckles[knuckles.length - 1][1]) / 2;
    expect(middle(lidKnuckles.filter(([to]) => to < 40))).toBeCloseTo((plan.start + 40) / 2, 5);
    expect(middle(lidKnuckles.filter(([from]) => from > 40))).toBeCloseTo((40 + plan.end) / 2, 5);
    for (let index = 1; index < segments.length; index += 1) expect(segments[index][0] - segments[index - 1][1]).toBeCloseTo(options.hingeGap, 5);
  });

  it("says when a lid is too narrow for a hinge of its own", () => {
    const plan = hingePlan([rect(0, 0, 100, 40)], normalizeLidOptions({ hinge: true }), 20, 0, undefined, [5]);
    expect(plan).toEqual({ error: { code: "splitHingeShort" } });
  });
});

describe("a lid split over the compartments", () => {
  it("makes one hinged lid over each of three compartments", async () => {
    const { kernel, body } = await box(3);
    const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", hinge: true, split: "each" }));
    if ("error" in result) throw new Error(JSON.stringify(result.error));
    expect(result.lids).toBe(3);
    expect(pieces(result.lid)).toBe(3);
    // The body's knuckles stay one piece with one pin line; the lid's knuckles are shared out over the three.
    expect(result.hinge?.count).toBe(7);
    // Four on the body: one at each end and one over each divider, across the cut.
    expect(result.hinge!.knuckles.decompose().length).toBe(4);
  });

  it("makes as many lids as the counts say", async () => {
    const { kernel, body } = await box(3);
    const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", hinge: true, split: "custom", splitCounts: [2, 1] }));
    if ("error" in result) throw new Error(JSON.stringify(result.error));
    expect(result.lids).toBe(2);
    expect(pieces(result.lid)).toBe(2);
    // The wider lid is the one on the left.
    const [left, right] = result.lid.decompose().sort((a, b) => a.boundingBox().min[0] - b.boundingBox().min[0]);
    const width = (solid: import("manifold-3d").Manifold) => solid.boundingBox().max[0] - solid.boundingBox().min[0];
    expect(width(left)).toBeGreaterThan(1.8 * width(right));
  });

  it("splits a lid without a hinge too", async () => {
    const { kernel, body } = await box(3);
    const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", split: "each" }));
    if ("error" in result) throw new Error(JSON.stringify(result.error));
    expect(pieces(result.lid)).toBe(3);
  });

  it("splits a 3 by 3 grid along the hinge side, each lid over the whole depth", async () => {
    const { kernel, body } = await box(3, 3);
    const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", hinge: true, split: "each" }));
    if ("error" in result) throw new Error(JSON.stringify(result.error));
    expect(pieces(result.lid)).toBe(3);
  });

  it("says when the counts do not add up, or there is nothing to split over", async () => {
    const { kernel, body } = await box(3);
    expect(lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", split: "custom", splitCounts: [2, 2] }))).toEqual({ error: { code: "splitCount", columns: 3, given: 4 } });
    const front = await box(2, 2, true);
    expect(lidForSolid(front.kernel, front.body, normalizeLidOptions({ type: "plug", split: "each" }))).toEqual({ error: { code: "splitNoDividers" } });
    expect(lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", split: "each", magnets: true }))).toEqual({ error: { code: "splitExtras" } });
    expect(lidForSolid(kernel, body, normalizeLidOptions({ type: "slide", split: "each" }))).toEqual({ error: { code: "splitType" } });
  });

  it("leaves a lid that is not split as it was", async () => {
    const { kernel, body } = await box(3);
    const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", hinge: true }));
    if ("error" in result) throw new Error(JSON.stringify(result.error));
    expect(pieces(result.lid)).toBe(1);
    expect(result.lids).toBeUndefined();
  });
});
