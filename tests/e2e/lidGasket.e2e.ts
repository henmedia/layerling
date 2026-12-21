import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { LID_GASKET_WALL, lidGasketRim, lidGasketRing } from "@/lib/lidGasket";
import { LID_DEFAULTS, lidForSolid, normalizeLidOptions, type LidOptions, type LidResult } from "@/lib/lidTool";

type Kernel = Awaited<ReturnType<typeof Module>>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;

let kernel: Kernel;
const created: { delete?: () => void }[] = [];
const keep = <T extends { delete?: () => void }>(value: T): T => {
  created.push(value);
  return value;
};

beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
});
afterAll(() => new Set(created).forEach((value) => value.delete?.()));

const HEIGHT = 30;

/** A box 80 x 60 x 30 (y up) with walls and floor `wall` thick, open at the top, its upright edges rounded by `corner`. */
function openBox(wall: number, corner = 0) {
  const block = (width: number, depth: number, radius: number, from: number) => {
    const plain = keep(kernel.CrossSection.square([width - 2 * radius, depth - 2 * radius], true));
    const section = radius > 0 ? keep(plain.offset(radius, "Round", 2, 64)) : plain;
    return keep(keep(keep(section.extrude(HEIGHT)).rotate([-90, 0, 0])).translate([0, from, 0]));
  };
  return keep(block(80, 60, corner, 0).subtract(block(80 - 2 * wall, 60 - 2 * wall, Math.max(0, corner - wall), wall)));
}

/** A round pot 50 across and 30 high. */
function openPot(wall: number) {
  const outer = keep(keep(kernel.Manifold.cylinder(HEIGHT, 25, 25, 128)).rotate([-90, 0, 0]));
  const inner = keep(keep(keep(kernel.Manifold.cylinder(HEIGHT, 25 - wall, 25 - wall, 128)).rotate([-90, 0, 0])).translate([0, wall, 0]));
  return keep(outer.subtract(inner));
}

type Made = Exclude<LidResult, { error: unknown }>;

function make(body: Body, given: Partial<LidOptions>): Made {
  const result = lidForSolid(kernel, body, normalizeLidOptions({ gasket: true, ...given }));
  if ("error" in result) throw new Error(result.error.code);
  [result.lid, result.gasket?.groove, result.gasket?.rim, result.gasket?.ring, result.magnets?.posts, result.hinge?.knuckles, result.latch?.body, result.latch?.clips, result.screw?.thread].forEach((solid) => solid && keep(solid));
  return result;
}

/** The body as Make lid leaves it: what thickens the rim, the posts and the hinge joined, then the groove and the pockets cut. */
function finished(body: Body, made: Made) {
  let solid = body;
  for (const part of [made.gasket!.rim, made.magnets?.posts, made.hinge?.knuckles, made.latch?.body, made.screw?.thread]) if (part) solid = keep(solid.add(part));
  for (const post of made.magnets?.postParts ?? []) {
    const plain = post.kind === "box" ? keep(kernel.Manifold.cube([post.width, post.height, post.depth], true)) : keep(keep(kernel.Manifold.cylinder(post.height, post.width / 2, post.width / 2, 48, true)).rotate([-90, 0, 0]));
    solid = keep(solid.add(keep(keep(plain.rotate([0, post.rotation, 0])).translate([post.x, post.elevation + post.height / 2, post.z]))));
  }
  for (const pocket of made.magnets?.pockets ?? []) {
    solid = keep(solid.subtract(keep(keep(keep(kernel.Manifold.cylinder(pocket.height, pocket.diameter / 2, pocket.diameter / 2, 48)).rotate([-90, 0, 0])).translate([pocket.x, pocket.elevation, pocket.z]))));
  }
  return keep(solid.subtract(made.gasket!.groove));
}

/** What of the scene's solid lies at height y, seen from above. */
const at = (solid: Body, y: number) => keep(keep(solid.rotate([90, 0, 0])).slice(y));

/** The rim just under its top falls into two closed bands, one on each side of the groove, and each keeps its wall. */
function expectClosedRim(body: Body, height = HEIGHT) {
  const rim = at(body, height - 0.4);
  // Taken in by a hair less than half its wall, no band breaks anywhere: each is still one ring round an opening.
  const thin = keep(rim.offset(-(LID_GASKET_WALL / 2 - 0.05), "Round", 2, 32)).decompose().map(keep);
  const rings = thin.filter((piece) => piece.numContour() >= 2);
  expect(rings.length).toBe(2);
}

describe("a gasket in a box's rim", () => {
  it("cuts a groove as wide and deep as asked, in the middle of a wall thick enough for it", () => {
    const body = openBox(6);
    const made = make(body, {});
    const gasket = made.gasket!;
    expect(gasket.rim).toBeNull();
    expect(gasket.added).toBe(0);
    const box = gasket.groove.boundingBox();
    expect(box.max[0]).toBeCloseTo(40 - 2, 1);
    expect(box.min[1]).toBeCloseTo(HEIGHT - LID_DEFAULTS.gasketDepth, 5);
    const solid = finished(body, made);
    expect(solid.decompose().map(keep).length).toBe(1);
    expectClosedRim(solid);
  });

  it("lays a ring beside the lid that goes into the groove and stands out of it as far as asked", () => {
    for (const rise of [0.1, 0.4, 0.8]) {
      const body = openBox(6);
      const made = make(body, { gasketWidth: 3, gasketDepth: 2, gasketRise: rise });
      const gasket = made.gasket!;
      const ring = gasket.ring.boundingBox();
      const lid = made.lid.boundingBox();
      expect(ring.min[1]).toBeCloseTo(0, 5);
      expect(ring.max[1] - ring.min[1]).toBeCloseTo(2 + rise, 5);
      expect(ring.min[0]).toBeGreaterThan(lid.max[0]);
      expect(gasket.width).toBeCloseTo(lidGasketRing({ width: 3, depth: 2, rise }).width, 9);
      expect(gasket.ring.decompose().map(keep).length).toBe(1);
      expect(gasket.ring.genus()).toBe(1);
      // Set into the groove it touches nothing; pressed down, there is room for all of it.
      const groove = gasket.groove.boundingBox();
      const seated = keep(gasket.ring.translate([(groove.min[0] + groove.max[0] - ring.min[0] - ring.max[0]) / 2, groove.min[1], 0]));
      expect(keep(seated.intersect(finished(body, made))).volume()).toBeLessThan(1e-3);
      expect(gasket.ring.volume()).toBeLessThan(at(gasket.groove, HEIGHT - 0.5).area() * 2);
    }
  });

  it("thickens a thin wall inwards on a slope that prints without support, and the lid's lip clears it", () => {
    for (const corner of [0, 6]) {
      const body = openBox(2, corner);
      const made = make(body, {});
      const gasket = made.gasket!;
      expect(gasket.added).toBeCloseTo(lidGasketRim(2) - 2, 1);
      const solid = finished(body, made);
      // Outside, the box keeps its size.
      expect(solid.boundingBox().max[0]).toBeCloseTo(40, 5);
      expect(solid.decompose().map(keep).length).toBe(1);
      expectClosedRim(solid);
      // Every layer stands on the one below it: no more than its own height further out.
      for (let y = HEIGHT - 8; y < HEIGHT - 3; y += 0.2) {
        const above = at(solid, y + 0.2);
        const below = keep(at(solid, y).offset(0.25, "Round", 2, 32));
        expect(keep(above.subtract(below)).area()).toBeLessThan(0.05);
      }
      // Closed, the lid meets the body nowhere.
      const lid = keep(made.lid.rotate([180, 0, 0]));
      const lidBox = lid.boundingBox();
      const closed = keep(lid.translate([-(lidBox.min[0] + lidBox.max[0]) / 2, HEIGHT + 2 - lidBox.max[1], -(lidBox.min[2] + lidBox.max[2]) / 2]));
      expect(keep(closed.intersect(solid)).volume()).toBeLessThan(1e-3);
    }
  });

  it("runs inside the screws' holes and the magnets' pockets in the corners", () => {
    for (const corners of [{ cornerScrews: true, thickness: 3 }, { magnets: true, thickness: 3 }, { cornerScrews: true, thickness: 3, twoCorners: true, hinge: true }] as Partial<LidOptions>[]) {
      for (const wall of [2, 5]) {
        const body = openBox(wall, 4);
        const made = make(body, corners);
        const solid = finished(body, made);
        const inside = keep(new kernel.CrossSection(at(made.gasket!.groove, HEIGHT - 0.4).toPolygons().slice(), "Positive"));
        for (const pocket of made.magnets!.pockets) {
          const hole = keep(keep(kernel.CrossSection.circle(pocket.diameter / 2 + LID_GASKET_WALL, 48)).translate([pocket.x, -pocket.z]));
          expect(keep(inside.intersect(hole)).area()).toBeLessThan(0.01);
        }
        expect(solid.decompose().map(keep).length).toBe(1);
        expect(made.gasket!.ring.genus()).toBe(1);
      }
    }
  });

  it("goes with a cap, both, a flat lid, a hinge, latches, dividers and a screw lid", () => {
    const divided = keep(openBox(2).add(keep(keep(kernel.Manifold.cube([1.6, HEIGHT, 58], true)).translate([0, HEIGHT / 2, 0]))));
    const cases: [Body, Partial<LidOptions>][] = [
      [openBox(2), { type: "cap" }], [openBox(2), { type: "both" }], [openBox(2), { type: "flat" }],
      [openBox(2), { hinge: true }], [openBox(2), { latches: 2, latchStyle: "draw", latchBack: true }], [divided, {}],
      [openPot(2), {}], [openPot(2), { type: "screw" }],
    ];
    for (const [body, given] of cases) {
      const made = make(body, given);
      expect(made.lid.volume()).toBeGreaterThan(0);
      expect(finished(body, made).decompose().map(keep).length).toBe(1);
      expect(made.gasket!.ring.genus()).toBe(1);
    }
    // The divided box still gets a lip for each compartment.
    expect(at(keep(make(divided, {}).lid), 4).decompose().map(keep).length).toBe(2);
  });

  it("is turned with a box that stands turned, and is the same ring", () => {
    const straight = make(openBox(2), { hinge: true }).gasket!;
    const turned = make(keep(openBox(2).rotate([0, 30, 0])), { hinge: true }).gasket!;
    expect(turned.ring.volume()).toBeCloseTo(straight.ring.volume(), 1);
    expect(turned.groove.volume()).toBeCloseTo(straight.groove.volume(), 1);
  });

  it("says why there is none", () => {
    const code = (body: Body, given: Partial<LidOptions>) => {
      const result = lidForSolid(kernel, body, normalizeLidOptions({ gasket: true, ...given }));
      return "error" in result ? result.error.code : null;
    };
    const box = openBox(2);
    expect(code(box, { type: "slide" })).toBe("gasketType");
    expect(code(box, { clickBumps: true })).toBe("gasketType");
    expect(code(box, { gasketWidth: 1, gasketDepth: 0.8, gasketRise: 2 })).toBe("gasketThinRing");
    expect(code(keep(kernel.Manifold.cube([40, 20, 40])), { type: "flat" })).toBe("notOpen");
    const tray = keep(keep(kernel.Manifold.cube([40, 5, 40], true)).subtract(keep(keep(kernel.Manifold.cube([36, 5, 36], true)).translate([0, 1, 0]))));
    expect(code(tray, { type: "flat", gasketDepth: 4 })).toBe("gasketTooLow");
    const narrow = keep(keep(kernel.Manifold.cube([8, 20, 40], true)).subtract(keep(keep(kernel.Manifold.cube([5, 20, 37], true)).translate([0, 2, 0]))));
    expect(code(narrow, { type: "flat", gasketWidth: 3 })).toBe("gasketNoRoom");
  });
});
