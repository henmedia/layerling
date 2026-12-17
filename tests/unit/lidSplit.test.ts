import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, lidPanelAsk, lidSplitColumns, lidSplitCounts, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";

/*
 * A lid split over the dividers of a box (asked in the drucktipps3d.de forum): three compartments, three lids, each with
 * its own hinge in its middle; or as many compartments under each lid as asked for, 2 and 1 say.
 */

type Kernel = Awaited<ReturnType<typeof Module>>;
type Solid = import("manifold-3d").Manifold;

/**
 * A box 90 wide (x), 40 deep, 30 tall (y up) with 2 mm walls and floor, open at the top, and `columns` compartments from
 * the left to the right, divided by walls 1.6 thick (or `divider`) up to the rim; with `rows`, also divided from the back
 * to the front.
 */
async function box(columns = 3, rows = 1, divider = 1.6): Promise<{ kernel: Kernel; body: Solid }> {
  const kernel = await Module();
  kernel.setup();
  const outer = kernel.Manifold.cube([90, 30, 40], true).translate([0, 15, 0]);
  const inner = kernel.Manifold.cube([86, 30, 36], true).translate([0, 17, 0]);
  let body = outer.subtract(inner);
  for (let index = 1; index < columns; index += 1) {
    const x = -43 + (86 * index) / columns;
    body = body.add(kernel.Manifold.cube([divider, 30, 36.2], true).translate([x, 15, 0]));
  }
  for (let index = 1; index < rows; index += 1) {
    const z = -18 + (36 * index) / rows;
    body = body.add(kernel.Manifold.cube([86.2, 30, divider], true).translate([0, 15, z]));
  }
  return { kernel, body };
}

/** The separate pieces of a solid, each as its box in the scene's frame. */
function pieces(solid: Solid) {
  return solid.decompose().map((piece) => {
    const bounds = piece.boundingBox();
    piece.delete();
    return bounds;
  }).sort((a, b) => a.min[0] - b.min[0]);
}

function lid(kernel: Kernel, body: Solid, options: Partial<LidOptions>) {
  const result = lidForSolid(kernel, body, normalizeLidOptions(options));
  if ("error" in result) throw new Error(JSON.stringify(result.error));
  return result;
}

describe("lids split over a box's compartments", () => {
  it("finds the columns of compartments along the row, a grid's as one column each", () => {
    const square = (x: number, y: number, size = 10): [number, number][] => [[x, y], [x + size, y], [x + size, y + size], [x, y + size]];
    const grid = [0, 12, 24].flatMap((x) => [0, 12].map((y) => ({ points: square(x, y) })));
    expect(lidSplitColumns(grid, true)).toEqual([[0, 10], [12, 22], [24, 34]]);
    // From the back (the larger y) to the front.
    expect(lidSplitColumns(grid, false)).toEqual([[12, 22], [0, 10]]);
    expect(lidSplitColumns([], true)).toEqual([]);
    expect(lidSplitCounts({ split: "each", splitCounts: [] }, 3)).toEqual([1, 1, 1]);
    expect(lidSplitCounts({ split: "custom", splitCounts: [2, 1] }, 3)).toEqual([2, 1]);
    expect(lidSplitCounts({ split: "none", splitCounts: [2, 1] }, 3)).toEqual([3]);
  });

  it("asks for no split where the panel does not offer it", () => {
    expect(lidPanelAsk(normalizeLidOptions({ split: "each" })).split).toBe("each");
    expect(lidPanelAsk(normalizeLidOptions({ split: "each", type: "screw" })).split).toBe("none");
    expect(lidPanelAsk(normalizeLidOptions({ split: "custom", stackTop: true })).split).toBe("none");
    expect(lidPanelAsk(normalizeLidOptions({ split: "each", type: "slideOver" })).split).toBe("none");
    expect(lidPanelAsk(normalizeLidOptions({ split: "each", type: "slide" })).split).toBe("none");
  });

  it("reads the counts as a list or as text, whole and at least one", () => {
    expect(normalizeLidOptions({ split: "custom", splitCounts: "2, 1" }).splitCounts).toEqual([2, 1]);
    expect(normalizeLidOptions({ split: "Each" }).split).toBe("each");
    expect(normalizeLidOptions({ split: "halves" }).split).toBe("none");
    expect(normalizeLidOptions({ splitCounts: [2.4, 0, -1, "x", 1] }).splitCounts).toEqual([2, 1]);
    expect(normalizeLidOptions({ splitCounts: Array.from({ length: 40 }, () => 1) }).splitCounts).toHaveLength(32);
  });

  it("makes one lid for each compartment, side by side beside the box", { timeout: 60_000 }, async () => {
    const { kernel, body } = await box();
    const result = lid(kernel, body, { split: "each" });
    expect(result.lids).toBe(3);
    const parts = pieces(result.lid);
    expect(parts).toHaveLength(3);
    // Each as wide as its share of the box: a third of it, less half the room between two lids at an inner end.
    const widths = parts.map((part) => part.max[0] - part.min[0]);
    expect(widths[0]).toBeGreaterThan(28);
    expect(widths[0]).toBeLessThan(31);
    expect(widths[1]).toBeLessThan(widths[0]);
    // Beside the box, not over it, and apart from each other.
    expect(parts[0].min[0]).toBeGreaterThan(45);
    expect(parts[1].min[0]).toBeGreaterThan(parts[0].max[0] + 1);
    expect(parts[2].min[0]).toBeGreaterThan(parts[1].max[0] + 1);
  });

  it("puts as many compartments under each lid as asked for", { timeout: 60_000 }, async () => {
    const { kernel, body } = await box();
    const result = lid(kernel, body, { split: "custom", splitCounts: [2, 1] });
    expect(result.lids).toBe(2);
    const widths = pieces(result.lid).map((part) => part.max[0] - part.min[0]);
    expect(widths).toHaveLength(2);
    expect(widths[0]).toBeGreaterThan(58);
    expect(widths[1]).toBeLessThan(31);
  });

  it("refuses counts that do not add up to the row, and says how many it has", async () => {
    const { kernel, body } = await box();
    const result = lidForSolid(kernel, body, normalizeLidOptions({ split: "custom", splitCounts: [2, 2] }));
    expect(result).toEqual({ error: { code: "splitCounts", columns: 3, given: 4 } });
  });

  it("gives every lid its own hinge, the knuckles in one line for one pin", { timeout: 120_000 }, async () => {
    const { kernel, body } = await box();
    const plain = lid(kernel, body, { split: "each" });
    const split = lid(kernel, body, { split: "each", hinge: true, hingePrintPin: true });
    // Every lid has knuckles of its own: each reaches further than its plate, by about a knuckle.
    const hinged = pieces(split.lid);
    const flat = pieces(plain.lid);
    expect(hinged).toHaveLength(3);
    hinged.forEach((part, index) => expect(part.max[2] - part.min[2]).toBeGreaterThan(flat[index].max[2] - flat[index].min[2] + 1));
    // Three knuckles at least on each lid's share of the side, the body's at both ends.
    expect(split.hinge!.count).toBeGreaterThanOrEqual(9);
    // One pin, as long as the row of hinges less a millimetre.
    const pins = pieces(split.hinge!.pin!);
    expect(pins).toHaveLength(1);
    const knuckles = split.hinge!.knuckles.boundingBox();
    expect(pins[0].max[0] - pins[0].min[0]).toBeCloseTo(knuckles.max[0] - knuckles.min[0] - 1, 3);
  });

  it("cuts from the back to the front with the hinge on a side", { timeout: 120_000 }, async () => {
    const { kernel, body } = await box(1, 2);
    const result = lid(kernel, body, { split: "each", hinge: true, hingeSide: "right" });
    expect(result.lids).toBe(2);
    const parts = result.lid.decompose().map((piece) => piece.boundingBox());
    expect(parts).toHaveLength(2);
  });

  it("refuses a flush hinge, a screw lid and latches on the sides it is cut along", async () => {
    const { kernel, body } = await box();
    const error = (options: Partial<LidOptions>) => {
      const result = lidForSolid(kernel, body, normalizeLidOptions({ split: "each", ...options }));
      return "error" in result ? result.error.code : null;
    };
    expect(error({ hinge: true, hingeStyle: "flush" })).toBe("splitHingeStyle");
    expect(error({ type: "slide" })).toBe("splitType");
    expect(error({ type: "slideOver" })).toBe("splitType");
    expect(error({ stackTop: true })).toBe("splitType");
    expect(error({ latches: 1, latchSides: 1 })).toBe("splitSides");
    expect(error({ handle: "notch", notches: 4 })).toBe("splitSides");
  });

  it("keeps each label on the compartment it names", { timeout: 60_000 }, async () => {
    const { kernel, body } = await box();
    const result = lid(kernel, body, { split: "custom", splitCounts: [1, 2], labelSide: "outside", labels: ["A", "B", "C"] });
    const labels = result.labels!.slice().sort((a, b) => a.index - b.index);
    expect(labels.map((label) => [label.index, label.text])).toEqual([[0, "A"], [1, "B"], [2, "C"]]);
    // The labels read in the order of the lids beside the box: A on the first lid, B and C on the second.
    expect(labels[0].point[0]).toBeLessThan(labels[1].point[0]);
    expect(labels[1].point[0]).toBeLessThan(labels[2].point[0]);
    expect(result.rooms).toHaveLength(3);
    // Labels turned to read from another side stay turned on every lid of the split one.
    expect(lid(kernel, body, { split: "each", labelSide: "outside", labels: ["A", "B", "C"], labelTurn: 90 }).labels!.map((label) => label.spin)).toEqual([270, 270, 270]);
    expect(lid(kernel, body, { split: "custom", splitCounts: [1, 2], labelSide: "inside", labels: ["A", "B", "C"], labelTurn: 270 }).labels!.map((label) => label.spin)).toEqual([270, 270, 270]);
  });

  it("gives the lids click bumps as deep at the dividers they were cut along as one lid has there", { timeout: 120_000 }, async () => {
    const { kernel, body } = await box();
    // The dimples in the body: one in each divider face for every bump, each as wide (x) as it reaches into the wall.
    const dimples = (options: Partial<LidOptions>) => pieces(lid(kernel, body, { clickBumps: true, ...options }).clickBumps!.dimples)
      .map((bounds) => [bounds.min[0], bounds.max[0]].map((value) => Math.round(value * 100) / 100));
    const one = dimples({});
    expect(one).toHaveLength(12);
    // Each lid of a split one clicks in at the dividers as firmly as the one lid: the same dimples, the inner lid's too.
    expect(dimples({ split: "each" })).toEqual(one);
    expect(dimples({ split: "custom", splitCounts: [2, 1] })).toEqual(one);
    // With a hinge at the back, every lid has none on that side, and the rest as the one lid has them.
    expect(dimples({ split: "each", hinge: true, hingeSide: "back" })).toEqual(dimples({ hinge: true, hingeSide: "back" }));
    // A loose gap, the lids a millimetre apart over the divider: still the one lid's dimples.
    expect(dimples({ split: "each", gap: 0.5 })).toEqual(dimples({ gap: 0.5 }));
  });

  it("gives every lid a click bump at a thin divider too, aside from the one on the divider's other side", { timeout: 120_000 }, async () => {
    // Dividers 1.2 mm thick, as hollowing a box makes them: too thin for a dimple from each side in one place.
    const { kernel, body } = await box(3, 1, 1.2);
    // The compartments' air: the box's own space, without the body. Every compartment is one piece of it.
    const bounds = body.boundingBox();
    const size = [0, 1, 2].map((axis) => bounds.max[axis] - bounds.min[axis]) as [number, number, number];
    const air = kernel.Manifold.cube(size, false).translate(bounds.min as [number, number, number]).subtract(body).decompose();
    expect(air).toHaveLength(3);
    const made = (options: Partial<LidOptions>) => {
      const result = lid(kernel, body, { clickBumps: true, ...options });
      const each = result.clickBumps!.dimples.decompose();
      // What a dimple leaves of the walls: 0.4 mm to every other dimple and to every compartment but its own.
      for (const [number, dimple] of each.entries()) {
        for (const other of each.slice(number + 1)) expect(dimple.minGap(other, 1)).toBeGreaterThan(0.4 - 1e-3);
        const gaps = air.map((room) => dimple.minGap(room, 1)).sort((a, b) => a - b);
        expect(gaps[0]).toBeLessThan(1e-6);
        expect(gaps[1]).toBeGreaterThan(0.4 - 1e-3);
      }
      // Each dimple as [x from, x to, z from, z to], sorted, for comparing one lid's with the split lids'.
      const boxes = each.map((dimple) => { const at = dimple.boundingBox(); return [at.min[0], at.max[0], at.min[2], at.max[2]].map((value) => Math.round(value * 100) / 100); })
        .sort((a, b) => a[0] - b[0] || a[2] - b[2]);
      each.forEach((dimple) => dimple.delete());
      return { count: result.clickBumps!.count, boxes };
    };
    const one = made({});
    // Four to a compartment: front, back and both sides, the dividers' included.
    expect(one.count).toBe(12);
    // At a divider (its faces at x = -14.93 and -13.73, and the same on the right) the two dimples reach 0.5 mm into it
    // from either side, 2 mm before and behind the side's middle.
    const atDivider = one.boxes.filter(([from, to]) => from < -13.73 && to > -14.93);
    expect(atDivider).toEqual([[-17.63, -14.43, -3.6, -0.4], [-14.23, -11.03, 0.4, 3.6]].map((box) => box.map((value) => expect.closeTo(value, 2))));
    // The split lids click in at the same places: the inner lid on all four sides, as the outer ones.
    const split = made({ split: "each" });
    expect(split).toEqual(one);
    expect(made({ split: "custom", splitCounts: [1, 2] })).toEqual(one);
    air.forEach((room) => room.delete());
  });

  it("leaves out two bumps moved aside that would meet at a thin divider, in the one lid and in the split ones alike", { timeout: 120_000 }, async () => {
    // Two columns, 1.2 mm between them; the left one divided again from the back to the front, off its middle, so the
    // sides along the divider between the columns are not as long as each other. With the cross wall at one of the two
    // places (mirror images of each other) the bumps moved aside come to lie in one place, and both are left out.
    const counts = [];
    for (const z of [-10.6, 10.6]) {
      const { kernel, body } = await box(2, 1, 1.2);
      const parted = body.add(kernel.Manifold.cube([43, 30, 1.2], true).translate([-21.5, 15, z]));
      const dimples = (options: Partial<LidOptions>) => {
        const result = lid(kernel, parted, { clickBumps: true, ...options });
        const each = result.clickBumps!.dimples.decompose();
        for (const [number, dimple] of each.entries()) for (const other of each.slice(number + 1)) expect(dimple.minGap(other, 1)).toBeGreaterThan(0.4 - 1e-3);
        each.forEach((dimple) => dimple.delete());
        return result.clickBumps!.count;
      };
      const one = dimples({});
      expect(dimples({ split: "each" })).toBe(one);
      counts.push(one);
    }
    expect(Math.abs(counts[0] - counts[1])).toBe(2);
  });
});
