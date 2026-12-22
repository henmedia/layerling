import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidDoorsCut, lidForSolid, lidPanelAsk, lidSplitAlongX, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";

/*
 * Double doors (Discussion #2907): a lid split in two in the middle, each half hinged on its own outer side, so the two
 * open to the left and the right (or to the back and the front) and meet in the middle; stood on its side, the box is a
 * small cupboard.
 */

type Kernel = Awaited<ReturnType<typeof Module>>;
type Solid = import("manifold-3d").Manifold;

/**
 * A box 90 wide (x), 40 deep, 30 tall (y up) with 2 mm walls and floor, open at the top, with `columns` compartments
 * from the left to the right, divided by walls 1.6 thick up to the rim.
 */
async function box(columns = 1): Promise<{ kernel: Kernel; body: Solid }> {
  const kernel = await Module();
  kernel.setup();
  const outer = kernel.Manifold.cube([90, 30, 40], true).translate([0, 15, 0]);
  const inner = kernel.Manifold.cube([86, 30, 36], true).translate([0, 17, 0]);
  let body = outer.subtract(inner);
  for (let index = 1; index < columns; index += 1) {
    const x = -43 + (86 * index) / columns;
    body = body.add(kernel.Manifold.cube([1.6, 30, 36.2], true).translate([x, 15, 0]));
  }
  return { kernel, body };
}

/** The separate pieces of a solid, each as its box in the scene's frame, from the left to the right. */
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

describe("double doors", () => {
  it("meets over the divider nearest the middle, or in the middle where none is near it", () => {
    // Two compartments: over the divider between them.
    expect(lidDoorsCut([[0, 40], [42, 90]], 0, 90)).toBeCloseTo(41, 6);
    // Three: the dividers at 30 and 60 are too far from the middle at 45, so the doors meet over the middle compartment.
    expect(lidDoorsCut([[0, 29], [31, 59], [61, 90]], 0, 90)).toBe(45);
    // Four: over the middle divider.
    expect(lidDoorsCut([[0, 21], [23, 44], [46, 67], [69, 90]], 0, 90)).toBeCloseTo(45, 6);
    expect(lidDoorsCut([], -10, 10)).toBe(0);
  });

  it("cuts across the side the hinges are on, and reads and keeps the setting", () => {
    expect(lidSplitAlongX({ split: "doors", hinge: true, hingeSide: "left" })).toBe(true);
    expect(lidSplitAlongX({ split: "doors", hinge: true, hingeSide: "right" })).toBe(true);
    expect(lidSplitAlongX({ split: "doors", hinge: true, hingeSide: "back" })).toBe(false);
    expect(normalizeLidOptions({ split: "Doors" }).split).toBe("doors");
    expect(lidPanelAsk(normalizeLidOptions({ split: "doors", hinge: true })).split).toBe("doors");
  });

  it("makes two doors hinged on the left and the right, each with its own pin", { timeout: 120_000 }, async () => {
    const { kernel, body } = await box();
    const result = lid(kernel, body, { split: "doors", hinge: true, hingeSide: "left", hingePrintPin: true });
    expect(result.lids).toBe(2);
    const doors = pieces(result.lid);
    expect(doors).toHaveLength(2);
    // Each about half the box wide (45 less half the room between them), plus its knuckles beyond the outer side.
    doors.forEach((door) => {
      expect(door.max[0] - door.min[0]).toBeGreaterThan(44);
      expect(door.max[0] - door.min[0]).toBeLessThan(56);
    });
    // The box's knuckles at both outer sides, none in the middle.
    const knuckles = pieces(result.hinge!.knuckles);
    expect(knuckles.some((part) => part.max[0] < -40)).toBe(true);
    expect(knuckles.some((part) => part.min[0] > 40)).toBe(true);
    expect(knuckles.every((part) => part.max[0] < -40 || part.min[0] > 40)).toBe(true);
    // Two pins, one for each hinge.
    expect(pieces(result.hinge!.pin!)).toHaveLength(2);
  });

  it("makes the doors open to the back and the front with the hinge at the back", { timeout: 120_000 }, async () => {
    const { kernel, body } = await box();
    const result = lid(kernel, body, { split: "doors", hinge: true, hingeSide: "back" });
    expect(result.lids).toBe(2);
    const knuckles = result.hinge!.knuckles.decompose().map((part) => part.boundingBox());
    // In the scene z runs to the front: knuckles at the back (-20) and at the front (+20), none in the middle.
    expect(knuckles.some((part) => part.max[2] < -18)).toBe(true);
    expect(knuckles.some((part) => part.min[2] > 18)).toBe(true);
    expect(knuckles.every((part) => part.max[2] < -18 || part.min[2] > 18)).toBe(true);
  });

  it("meets over a middle divider and keeps the doors shut with magnets at the middle", { timeout: 120_000 }, async () => {
    const { kernel, body } = await box(2);
    const result = lid(kernel, body, { split: "doors", hinge: true, hingeSide: "left", magnets: true, twoCorners: true, thickness: 3 });
    expect(result.lids).toBe(2);
    // Two magnets for each door, in the corners at the divider.
    expect(result.magnets!.pockets).toHaveLength(4);
    result.magnets!.pockets.forEach((pocket) => expect(Math.abs(pocket.x)).toBeLessThan(10));
  });

  it("refuses doors without a hinge, and latches or a notch where they meet", async () => {
    const { kernel, body } = await box();
    const error = (options: Partial<LidOptions>) => {
      const result = lidForSolid(kernel, body, normalizeLidOptions(options));
      return "error" in result ? result.error.code : null;
    };
    expect(error({ split: "doors" })).toBe("splitDoorsHinge");
    expect(error({ split: "doors", hinge: true, latches: 1 })).toBe("splitDoorsSides");
    expect(error({ split: "doors", hinge: true, handle: "notch" })).toBe("splitDoorsSides");
    expect(error({ split: "doors", hinge: true, hingeStyle: "flush" })).toBe("splitHingeStyle");
    expect(error({ split: "doors", hinge: true, type: "cap" })).toBe("splitDoorsCap");
    expect(error({ split: "doors", hinge: true, type: "both" })).toBe("splitDoorsCap");
    expect(error({ split: "doors", type: "both" })).toBe("splitDoorsCap");
  });
});
