import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions, type LidHingeSide } from "@/lib/lidTool";

type Solid = { delete?: () => void };

function dispose(values: Solid[]) {
  Array.from(new Set(values)).forEach((value) => value?.delete?.());
}

async function runtime() {
  const manifold = await Module();
  manifold.setup();
  return manifold;
}

type Kernel = Awaited<ReturnType<typeof runtime>>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;

/**
 * A box `width` wide (x), `height` high (y, the scene's up) and `depth` deep (z), with walls and floor `wall` thick, open
 * at the top; its back is -z, its front +z. 60 x 40 x 30 with 2 mm walls to begin with.
 */
function openBox(kernel: Kernel, created: Solid[], width = 60, depth = 40, wall = 2, height = 30, floor = wall) {
  const outer = kernel.Manifold.cube([width, height, depth], true).translate([0, height / 2, 0]);
  const inner = kernel.Manifold.cube([width - 2 * wall, height, depth - 2 * wall], true).translate([0, height / 2 + floor, 0]);
  const body = outer.subtract(inner);
  created.push(outer, inner, body);
  return body;
}

/** A box as `openBox`, its corners rounded `radius` outside, the hollow's `radius` less the wall inside. */
function roundedBox(kernel: Kernel, created: Solid[], width = 60, depth = 40, wall = 2, height = 30, radius = 5) {
  const rounded = (w: number, d: number, r: number) => {
    const square = kernel.CrossSection.square([w - 2 * r, d - 2 * r], true);
    const grown = square.offset(r, "Round", 2, 64);
    created.push(square, grown);
    return grown;
  };
  const outer = rounded(width, depth, radius).extrude(height).rotate([-90, 0, 0]);
  const inner = rounded(width - 2 * wall, depth - 2 * wall, radius - wall).extrude(height).rotate([-90, 0, 0]).translate([0, wall, 0]);
  const body = outer.subtract(inner);
  created.push(outer, inner, body);
  return body;
}

/** The volume two solids share. */
function shared(a: Body, b: Body, created: Solid[]) {
  const common = a.intersect(b);
  created.push(common);
  return common.volume();
}

/** The way out of the box through the side the lid slides in through, in the scene (x right, z front). */
const OUT: Record<LidHingeSide, [number, number]> = { front: [0, 1], back: [0, -1], right: [1, 0], left: [-1, 0] };

/**
 * The lid turned back over and slid onto the body as it closes it: its roof the gap above the rim, its front skirt the
 * gap outside the wall it slides in from, its back end flush with the opposite wall, in the middle the other way.
 */
function closing(body: Body, lid: Body, side: LidHingeSide, gap: number, thickness: number, created: Solid[]) {
  const turned = lid.rotate([180, 0, 0]);
  const bodyBox = body.boundingBox();
  const box = turned.boundingBox();
  const [outX, outZ] = OUT[side];
  // Along the way it slides: its back end flush with the far wall; across it, in the middle.
  const along = (axis: 0 | 2, out: number) => (out > 0 ? bodyBox.min[axis] - box.min[axis] : out < 0 ? bodyBox.max[axis] - box.max[axis] : (bodyBox.min[axis] + bodyBox.max[axis]) / 2 - (box.min[axis] + box.max[axis]) / 2);
  const placed = turned.translate([along(0, outX), bodyBox.max[1] + gap + thickness - box.max[1], along(2, outZ)]);
  created.push(turned, placed);
  return placed;
}

function moved(solid: Body, offset: [number, number, number], created: Solid[]) {
  const result = solid.translate(offset);
  created.push(result);
  return result;
}

/** A block of the solid between two corners, as a volume: to tell whether material is there. */
function within(kernel: Kernel, solid: Body, from: [number, number, number], to: [number, number, number], created: Solid[]) {
  const block = kernel.Manifold.cube([to[0] - from[0], to[1] - from[1], to[2] - from[2]]).translate(from);
  created.push(block);
  return shared(solid, block, created);
}

/**
 * How many faces look down more steeply than 45 degrees, other than those lying at the solid's lowest height, on the
 * printer's plate, and their area all together; faces smaller than `least` in mm² (a click bump's ball) left out.
 */
function overhangArea(solid: Body, least = 0) {
  const mesh = solid.getMesh();
  const point = (index: number) => [0, 1, 2].map((axis) => mesh.vertProperties[mesh.triVerts[index] * mesh.numProp + axis]);
  const lowest = solid.boundingBox().min[1];
  let area = 0;
  for (let triangle = 0; triangle < mesh.triVerts.length / 3; triangle += 1) {
    const [a, b, c] = [0, 1, 2].map((corner) => point(3 * triangle + corner));
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...normal);
    if (length < 1e-12 || normal[1] / length > -Math.SQRT1_2 - 1e-3) continue;
    if ([a, b, c].every((corner) => Math.abs(corner[1] - lowest) < 1e-4)) continue;
    if (length / 2 < least) continue;
    area += length / 2;
  }
  return area;
}

const OVER = { type: "slideOver", thickness: 2, gap: 0.2, wall: 1.6, depth: 4 };

/** The lid for `body` with these options, its cut taken out of the body: both, and what came with them. */
function made(kernel: Kernel, body: Body, given: Record<string, unknown>, created: Solid[]) {
  const result = lidForSolid(kernel, body, normalizeLidOptions({ ...OVER, ...given }));
  if ("error" in result) throw new Error(JSON.stringify(result.error));
  created.push(result.lid, result.slide!.cuts);
  const cut = body.subtract(result.slide!.cuts);
  created.push(cut);
  return { lid: result.lid, slide: result.slide!, cut };
}

function error(kernel: Kernel, body: Body, given: Record<string, unknown>) {
  const result = lidForSolid(kernel, body, normalizeLidOptions({ ...OVER, ...given }));
  if (!("error" in result)) {
    result.lid.delete?.();
    result.slide?.cuts.delete?.();
    return null;
  }
  return result.error;
}

describe("a lid that slides over a box (real Manifold kernel, drucktipps3d.de forum)", () => {
  it("is a roof with skirts down three sides, its tongues in grooves in the outside of the side walls, the gap from the body everywhere", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const body = openBox(kernel, created);
      const { lid, slide, cut } = made(kernel, body, {}, created);
      expect(lid.status()).toBe("NoError");
      expect(lid.decompose().length).toBe(1);
      expect(cut.decompose().length).toBe(1);
      expect(cut.genus()).toBe(body.genus());
      // 2 mm walls keep 0.8 mm behind the groove: 1.2 mm deep.
      expect(slide.depth).toBeCloseTo(1.2, 9);
      expect(slide.wall).toBeCloseTo(2, 6);
      expect(slide.side).toBe("front");
      expect(slide.bumps).toBe(0);
      expect(slide.frame).toBe(0);
      // A wall and the gap wider than the box on both sides and at the front, flush at the back; the skirts reach the
      // groove and 3 mm above it below the rim: 0.4 + 0.28 + 1.2 + 3 = 4.9 mm, more than the 4 mm asked.
      const box = lid.boundingBox();
      expect(box.max[0] - box.min[0]).toBeCloseTo(60 + 2 * 1.8, 3);
      expect(box.max[2] - box.min[2]).toBeCloseTo(40 + 1.8, 3);
      expect(box.max[1] - box.min[1]).toBeCloseTo(2 + 0.2 + 4.9 - 0.2, 3);
      const closed = closing(body, lid, "front", 0.2, 2, created);
      expect(shared(closed, cut, created)).toBeLessThan(1e-6);
      expect(closed.minGap(cut, 1)).toBeGreaterThan(0.199);
      expect(closed.minGap(cut, 1)).toBeLessThan(0.2 + 1e-3);
      // The grooves: 1.2 mm into the side walls, from 4.9 mm below the rim; nothing of the rim and the wall above
      // them is cut, nor the front and back walls, nor anything inside.
      expect(within(kernel, cut, [29, 25.11, -10], [30, 25.5, 10], created)).toBeLessThan(1e-6);
      expect(within(kernel, cut, [-30, 25.11, -10], [-29, 25.5, 10], created)).toBeLessThan(1e-6);
      expect(within(kernel, cut, [28, 25.11, -10], [28.75, 25.5, 10], created)).toBeCloseTo(0.75 * 0.39 * 20, 4);
      expect(within(kernel, cut, [-31, 27.5, -21], [31, 30, 21], created)).toBeCloseTo(within(kernel, body, [-31, 27.5, -21], [31, 30, 21], created), 6);
      expect(within(kernel, cut, [-28, -1, -21], [28, 31, 21], created)).toBeCloseTo(within(kernel, body, [-28, -1, -21], [28, 31, 21], created), 6);
    } finally {
      dispose(created);
    }
  });

  it("slides off to the front and nowhere else: it cannot be lifted off, nor pushed further on", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const body = openBox(kernel, created);
      const { lid, cut } = made(kernel, body, {}, created);
      const closed = closing(body, lid, "front", 0.2, 2, created);
      // Out to the front, all the way, it touches nothing.
      for (const step of [1, 5, 20, 41, 60]) expect(shared(moved(closed, [0, 0, step], created), cut, created)).toBeLessThan(1e-6);
      // Up, back or sideways, it runs into the body at once.
      expect(shared(moved(closed, [0, 0.5, 0], created), cut, created)).toBeGreaterThan(0.1);
      expect(shared(moved(closed, [0, 0, -0.5], created), cut, created)).toBeGreaterThan(0.1);
      expect(shared(moved(closed, [0.5, 0, 0], created), cut, created)).toBeGreaterThan(0.1);
      expect(shared(moved(closed, [-0.5, 0, 0], created), cut, created)).toBeGreaterThan(0.1);
    } finally {
      dispose(created);
    }
  });

  it("prints without support: the box upright and the lid on its roof", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const body = openBox(kernel, created);
      const { lid, cut } = made(kernel, body, {}, created);
      expect(overhangArea(lid)).toBeLessThan(1e-6);
      expect(overhangArea(cut)).toBeLessThan(1e-6);
    } finally {
      dispose(created);
    }
  });

  it("clicks in with a bump on each side skirt, in a dimple in each side wall", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const body = openBox(kernel, created);
      const { lid, slide, cut } = made(kernel, body, { clickBumps: true, clickBumpHeight: 0.4 }, created);
      expect(slide.bumps).toBe(2);
      expect(lid.decompose().length).toBe(1);
      const closed = closing(body, lid, "front", 0.2, 2, created);
      expect(shared(closed, cut, created)).toBeLessThan(1e-6);
      // A little way out, the bumps stand in the walls: the skirts bend out to pass.
      expect(shared(moved(closed, [0, 0, 1.5], created), cut, created)).toBeGreaterThan(1e-3);
      // Further out they are past the front wall, and the lid is free.
      expect(shared(moved(closed, [0, 0, 6], created), cut, created)).toBeLessThan(1e-6);
      // The rim is still whole: the dimples lie in the band of wall below it.
      expect(within(kernel, cut, [-31, 29.8, -21], [31, 30, 21], created)).toBeCloseTo(within(kernel, body, [-31, 29.8, -21], [31, 30, 21], created), 6);
    } finally {
      dispose(created);
    }
  });

  it("slides in from the side picked, on a box with rounded corners too", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      for (const side of ["back", "right", "left"] as const) {
        const body = openBox(kernel, created);
        const { lid, slide, cut } = made(kernel, body, { slideSide: side }, created);
        expect(slide.side).toBe(side);
        const closed = closing(body, lid, side, 0.2, 2, created);
        expect(shared(closed, cut, created)).toBeLessThan(1e-6);
        const [x, z] = OUT[side];
        expect(shared(moved(closed, [70 * x, 0, 70 * z], created), cut, created)).toBeLessThan(1e-6);
        expect(shared(moved(closed, [0, 0.5, 0], created), cut, created)).toBeGreaterThan(0.1);
      }
      const rounded = roundedBox(kernel, created);
      const { lid, cut } = made(kernel, rounded, {}, created);
      const closed = closing(rounded, lid, "front", 0.2, 2, created);
      expect(shared(closed, cut, created)).toBeLessThan(1e-6);
      expect(shared(moved(closed, [0, 0, 60], created), cut, created)).toBeLessThan(1e-6);
    } finally {
      dispose(created);
    }
  });

  it("rounds its corners as the box's are, and clicks in where the walls run straight (drucktipps3d.de forum)", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const rounded = roundedBox(kernel, created);
      const { lid, cut } = made(kernel, rounded, {}, created);
      expect(lid.decompose().length).toBe(1);
      const closed = closing(rounded, lid, "front", 0.2, 2, created);
      expect(shared(closed, cut, created)).toBeLessThan(1e-6);
      expect(closed.minGap(cut, 1)).toBeGreaterThan(0.199);
      // The roof reaches 1.8 mm past the box at the front and the sides, and ends flush with the back...
      expect(within(kernel, closed, [-1, 31, 21.5], [1, 32, 21.7], created)).toBeCloseTo(2 * 1 * 0.2, 6);
      expect(within(kernel, closed, [31.5, 31, -1], [31.7, 32, 1], created)).toBeCloseTo(0.2 * 1 * 2, 6);
      expect(within(kernel, closed, [-1, 31, -20], [1, 32, -19.8], created)).toBeCloseTo(2 * 1 * 0.2, 6);
      // ...but no square corner stands out over the box's round ones, at the front or at the back, nor any tongue.
      for (const x of [31, -31.8]) {
        expect(within(kernel, closed, [x, 20, 21], [x + 0.8, 33, 21.8], created), `${x}, front`).toBeLessThan(1e-6);
        expect(within(kernel, closed, [x, 20, -20], [x + 0.8, 33, -16.6], created), `${x}, back`).toBeLessThan(1e-6);
      }
      // A square box keeps its square lid.
      const square = openBox(kernel, created);
      const plain = made(kernel, square, {}, created);
      const shut = closing(square, plain.lid, "front", 0.2, 2, created);
      expect(within(kernel, shut, [31, 31, 21], [31.8, 32, 21.8], created)).toBeCloseTo(0.8 * 1 * 0.8, 6);
      // The click bumps sit behind the front corners' rounding, 5 mm deep, on the straight walls.
      const bumped = made(kernel, rounded, { clickBumps: true }, created);
      expect(bumped.slide.bumps).toBe(2);
      const bumps = bumped.lid.subtract(lid);
      created.push(bumps);
      const shutBumped = closing(rounded, bumped.lid, "front", 0.2, 2, created);
      expect(shared(shutBumped, bumped.cut, created)).toBeLessThan(1e-6);
      const bumpsClosed = shutBumped.subtract(closed);
      created.push(bumpsClosed);
      expect(bumpsClosed.volume()).toBeGreaterThan(0.01);
      const box = bumpsClosed.boundingBox();
      expect(box.max[2]).toBeLessThan(15);
      expect(box.min[0]).toBeLessThan(-29.9);
      expect(box.max[0]).toBeGreaterThan(29.9);
    } finally {
      dispose(created);
    }
  });

  it("puts its click bumps where both walls are in their reach, and keeps its front skirt whole past a recess (PR #2760)", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      // A box whose outline is given, in x and the scene's z, with a 54 x 34 hollow (or 4 mm less deep than the box).
      const shaped = (points: [number, number][], depth = 40) => {
        const area = new kernel.CrossSection([points.map(([x, z]): [number, number] => [x, -z])], "NonZero");
        const outer = area.extrude(20).rotate([-90, 0, 0]);
        const inner = kernel.Manifold.cube([54, 20, depth - 6], true).translate([0, 12, 0]);
        const body = outer.subtract(inner);
        created.push(area, outer, inner, body);
        return body;
      };
      const bumpsOf = (body: Body) => {
        const { slide, cut, lid } = made(kernel, body, { clickBumps: true }, created);
        const plain = made(kernel, body, {}, created);
        const dimples = plain.cut.subtract(cut);
        created.push(dimples);
        expect(slide.bumps).toBe(dimples.volume() > 1e-6 ? 2 : 0);
        expect(lid.decompose().length).toBe(1);
        // Where the dimples lie by their volume, not their bounds: films of no volume along the wall would count there.
        const part = (from: number, to: number) => within(kernel, dimples, [-50, 0, from], [50, 40, to], created);
        return { volume: dimples.volume(), part };
      };
      const square = bumpsOf(shaped([[-30, 20], [30, 20], [30, -20], [-30, -20]]));
      expect(square.volume).toBeGreaterThan(2);
      expect(square.part(16, 19)).toBeCloseTo(square.volume, 6);
      // The right wall 0.4 mm further in at the front than at the back: only from the middle on do the bumps reach it.
      const askew = bumpsOf(shaped([[-30, 20], [29.6, 20], [30, -20], [-30, -20]]));
      expect(askew.volume).toBeGreaterThan(square.volume * 0.7);
      expect(askew.part(-5, 0)).toBeCloseTo(askew.volume, 6);
      // A recess in the right wall where the bumps would sit: both behind it.
      const recessed = bumpsOf(shaped([[-30, 20], [30, 20], [30, 19], [29.2, 19], [29.2, 12], [30, 12], [30, -20], [-30, -20]]));
      expect(recessed.volume).toBeCloseTo(square.volume, 6);
      expect(recessed.part(7, 11)).toBeCloseTo(recessed.volume, 6);
      // Corners rounded so far that the straight walls between them are short.
      const round = bumpsOf(roundedBox(kernel, created, 80, 20, 2, 20, 9.5));
      expect(round.volume).toBeGreaterThan(square.volume * 0.8);
      expect(round.part(-3, 3)).toBeCloseTo(round.volume, 6);
      // Side walls bowed in: by 1 mm they still reach the bumps right at the front; by 2.5 mm nowhere, so there are none,
      // rather than some that hold nothing.
      const bowed = (by: number) => {
        const wall = Array.from({ length: 33 }, (_, index): [number, number] => [30 - by * Math.sin((index / 32) * Math.PI), 20 - index * 1.25]);
        return bumpsOf(shaped([...wall, ...wall.map(([x, z]): [number, number] => [-x, z]).reverse()]));
      };
      expect(bowed(1).volume).toBeGreaterThan(square.volume * 0.7);
      expect(bowed(2.5).volume).toBeCloseTo(0, 6);
      // A recess in the front wall, 2 mm deep: the skirt runs straight past it, 1.6 mm thick.
      const notched = shaped([[-30, 20], [-5, 20], [-5, 18], [5, 18], [5, 20], [30, 20], [30, -20], [-30, -20]]);
      const { lid, cut } = made(kernel, notched, {}, created);
      expect(lid.decompose().length).toBe(1);
      const closed = closing(notched, lid, "front", 0.2, 2, created);
      expect(shared(closed, cut, created)).toBeLessThan(1e-6);
      const front = (x: number) => within(kernel, closed, [x, 17, 15], [x + 2, 18, 25], created);
      expect(front(-1)).toBeCloseTo(2 * 1 * 1.6, 6);
      expect(front(-1)).toBeCloseTo(front(15), 6);
    } finally {
      dispose(created);
    }
  });

  it("reaches further down when asked, and takes a pull tab or a finger grip at its front", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const body = openBox(kernel, created);
      const deep = made(kernel, body, { depth: 8 }, created);
      const box = deep.lid.boundingBox();
      expect(box.max[1] - box.min[1]).toBeCloseTo(2 + 8, 3);
      const tab = made(kernel, body, { handle: "tab" }, created);
      expect(tab.lid.boundingBox().max[2] - tab.lid.boundingBox().min[2]).toBeGreaterThan(41.8 + 5);
      const notch = made(kernel, body, { handle: "notch" }, created);
      const plain = made(kernel, body, {}, created);
      expect(notch.lid.volume()).toBeLessThan(plain.lid.volume() - 1);
    } finally {
      dispose(created);
    }
  });

  it("refuses walls too thin for a groove, a round pot and a box too low for the skirts", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      expect(error(kernel, openBox(kernel, created, 60, 40, 1.2), {})).toEqual({ code: "slideThinWall", wall: 1.4 });
      const pot = kernel.Manifold.cylinder(30, 20, 20, 64).subtract(kernel.Manifold.cylinder(30, 18, 18, 64).translate([0, 0, 2])).rotate([-90, 0, 0]);
      created.push(pot);
      expect(error(kernel, pot, {})).toEqual({ code: "slideNotBox" });
      expect(error(kernel, openBox(kernel, created, 60, 40, 2, 4.5), {})).toEqual({ code: "tooShallow" });
      // Magnets and a hinge do not go with it, as with the slide-in lid.
      expect(error(kernel, openBox(kernel, created), { magnets: true })).toEqual({ code: "slideExtras" });
    } finally {
      dispose(created);
    }
  });
});
