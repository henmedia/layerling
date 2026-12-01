import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { hingeKnuckleRadius, lidForSolid, normalizeLidOptions } from "@/lib/lidTool";

type Solid = { delete?: () => void };

async function runtime() {
  const manifold = await Module();
  manifold.setup();
  return manifold;
}

type Kernel = Awaited<ReturnType<typeof runtime>>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;

const HINGED = { type: "plug", thickness: 2, gap: 0.2, depth: 4, wall: 1.6, hinge: true, hingePin: 1.75, hingeGap: 0.3, hingeStyle: "flush" };
const RADIUS = hingeKnuckleRadius({ hingePin: 1.75 });
/** Where the knuckles end inside a box whose back is at z = -20: the filled wall's inner face. */
const FACE = -20 + 2 * RADIUS;

/** A box 60 x 30 x 40 (y up, its back -z), floor 2, walls `wall` thick, upright edges rounded by `corner`; and its cavity. */
function box(kernel: Kernel, created: Solid[], corner: number, wall = 2) {
  const section = (width: number, depth: number, radius: number) =>
    radius > 0 ? kernel.CrossSection.square([width - 2 * radius, depth - 2 * radius], true).offset(radius, "Round", 2, 64) : kernel.CrossSection.square([width, depth], true);
  const outline = section(60, 40, corner);
  const hollow = section(60 - 2 * wall, 40 - 2 * wall, Math.max(0, corner - wall));
  const outer = outline.extrude(30).rotate([-90, 0, 0]);
  const cavity = hollow.extrude(28).rotate([-90, 0, 0]).translate([0, 2, 0]);
  const body = outer.subtract(cavity);
  created.push(outline, hollow, outer, cavity, body);
  return { body, cavity };
}

function made(kernel: Kernel, body: Body, options: Record<string, unknown>, created: Solid[]) {
  const result = lidForSolid(kernel, body, normalizeLidOptions({ ...HINGED, ...options }));
  if ("error" in result) throw new Error(JSON.stringify(result.error));
  const { knuckles, cuts } = result.hinge!;
  created.push(result.lid, knuckles, cuts!);
  const whole = body.add(knuckles).subtract(cuts!);
  created.push(whole);
  return { lid: result.lid, knuckles, cuts: cuts!, whole };
}

function cube(kernel: Kernel, from: [number, number, number], to: [number, number, number], created: Solid[]) {
  const solid = kernel.Manifold.cube([to[0] - from[0], to[1] - from[1], to[2] - from[2]]).translate(from);
  created.push(solid);
  return solid;
}

function volumeOf(solid: Body, created: Solid[]) {
  created.push(solid);
  return solid.volume();
}

describe("a flush hinge with the wall filled to the knuckles' depth (Discussion #2310, real Manifold kernel)", () => {
  for (const corner of [0, 6]) {
    it(`leaves nothing of the hinge hanging into the box and fills the wall down to the floor, corners ${corner} mm`, async () => {
      const kernel = await runtime();
      const created: Solid[] = [];
      try {
        const { body, cavity } = box(kernel, created, corner);
        const { lid, whole } = made(kernel, body, { hingeWallFill: true }, created);
        expect(whole.decompose().length).toBe(1);
        const size = whole.boundingBox();
        expect(size.max[0] - size.min[0]).toBeCloseTo(60, 3);
        expect(size.max[2] - size.min[2]).toBeCloseTo(40, 3);
        expect(size.min[1]).toBeCloseTo(0, 3);

        // In front of the filled wall's face the whole cavity is free, floor to rim.
        const inFront = cavity.intersect(cube(kernel, [-31, 2.001, FACE + 0.01], [31, 30, 21], created));
        created.push(inFront);
        expect(volumeOf(whole.intersect(inFront), created)).toBeLessThan(0.01);

        // Behind the face the cavity is filled up to below the lid's knuckles, rounded inner corners included.
        const behind = cavity.intersect(cube(kernel, [-31, 2.1, -21], [31, 30 - 2 * RADIUS - 1, FACE - 0.01], created));
        created.push(behind);
        expect(behind.volume()).toBeGreaterThan(100);
        expect(volumeOf(behind.subtract(whole), created)).toBeLessThan(0.01);

        // The lid closes without overlap and still opens well past upright, and the pin goes through.
        const turned = lid.rotate([180, 0, 0]);
        const lidBox = turned.boundingBox();
        const closed = turned.translate([-30 - lidBox.min[0], 32 - lidBox.max[1], 20 - lidBox.max[2]]);
        created.push(turned, closed);
        expect(volumeOf(closed.intersect(whole), created)).toBeLessThan(0.01);
        const axisY = 32 - RADIUS;
        const axisZ = -20 + RADIUS;
        let widest = 0;
        for (let degrees = 5; degrees <= 180; degrees += 5) {
          const open = closed.translate([0, -axisY, -axisZ]).rotate([-degrees, 0, 0]).translate([0, axisY, axisZ]);
          created.push(open);
          if (volumeOf(open.intersect(whole), created) > 0.01) break;
          widest = degrees;
        }
        expect(widest).toBeGreaterThanOrEqual(110);
        const filament = kernel.Manifold.cylinder(70, 0.875, 0.875, 48).rotate([0, 90, 0]).translate([-35, axisY, axisZ]);
        created.push(filament);
        expect(volumeOf(whole.intersect(filament), created)).toBeLessThan(0.001);
        expect(volumeOf(closed.intersect(filament), created)).toBeLessThan(0.001);
      } finally {
        created.reverse().forEach((value) => value.delete?.());
      }
    });
  }

  it("leaves a wall as thick as the hinge is deep as it is", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const { body } = box(kernel, created, 0, 7);
      const without = made(kernel, body, {}, created);
      const filled = made(kernel, body, { hingeWallFill: true }, created);
      expect(filled.whole.volume()).toBeCloseTo(without.whole.volume(), 3);
      expect(filled.lid.volume()).toBeCloseTo(without.lid.volume(), 3);
    } finally {
      created.reverse().forEach((value) => value.delete?.());
    }
  });

  it("fills the wall on the side the hinge is on", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const { body, cavity } = box(kernel, created, 0);
      const { whole } = made(kernel, body, { hingeWallFill: true, hingeSide: "front" }, created);
      const front = cavity.intersect(cube(kernel, [-31, 2.1, -FACE + 0.01], [31, 20, 21], created));
      const back = cavity.intersect(cube(kernel, [-31, 2.1, -21], [31, 20, FACE - 0.01], created));
      created.push(front, back);
      expect(volumeOf(front.subtract(whole), created)).toBeLessThan(0.01);
      expect(volumeOf(whole.intersect(back), created)).toBeLessThan(0.01);
    } finally {
      created.reverse().forEach((value) => value.delete?.());
    }
  });

  it("fills the wall on the right and on the left, the sides a quarter turn away", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      for (const sign of [1, -1]) {
        const { body, cavity } = box(kernel, created, 0);
        const { whole } = made(kernel, body, { hingeWallFill: true, hingeSide: sign > 0 ? "right" : "left" }, created);
        // The box is 60 wide: its filled wall ends 2 radii inside the face at x = +30 or -30.
        const face = 30 - 2 * RADIUS;
        const strip = (side: number) => cube(kernel, side > 0 ? [face + 0.01, 2.1, -21] : [-31, 2.1, -21], side > 0 ? [31, 20, 21] : [-face - 0.01, 20, 21], created);
        const hinged = cavity.intersect(strip(sign));
        const other = cavity.intersect(strip(-sign));
        created.push(hinged, other);
        expect(hinged.volume()).toBeGreaterThan(100);
        expect(volumeOf(hinged.subtract(whole), created)).toBeLessThan(0.01);
        expect(volumeOf(whole.intersect(other), created)).toBeLessThan(0.01);
      }
    } finally {
      created.reverse().forEach((value) => value.delete?.());
    }
  });
});
