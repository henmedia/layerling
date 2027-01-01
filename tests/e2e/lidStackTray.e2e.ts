import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { hingeKnuckleRadius, lidForSolid, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";

/*
 * The tray on a stacking top has the shape of the box's own bottom, and the solid foot under it can be left out
 * (Issue #3297): a box with a rounded bottom edge or a cup with leaning walls stands on the tray's floor without touching it.
 */
type Kernel = Awaited<ReturnType<typeof Module>>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;
type Section = ReturnType<Body["slice"]>;

const HEIGHT = 40;
const GAP = 0.3;
const created: { delete?: () => void }[] = [];
const keep = <T extends { delete?: () => void }>(value: T) => (created.push(value), value);
let kernel: Kernel;
beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
});
afterAll(() => Array.from(new Set(created)).forEach((value) => value.delete?.()));

/** A solid of discs stacked along the scene's up, from [height, radius] pairs. */
function turnedBody(profile: [number, number][], sides = 96) {
  const pieces = profile.slice(1).map(([z, radius], index) => {
    const [low, from] = profile[index];
    return keep(keep(kernel.Manifold.cylinder(z - low, from, radius, sides)).translate([0, 0, low]));
  });
  return keep(kernel.Manifold.union(pieces));
}
const scene = (up: Body) => keep(up.rotate([-90, 0, 0]));

/** A round box 60 across with 2 mm walls and its bottom edge rounded (Issue #3297's file). */
function roundedCup(radius: number) {
  const edge = Array.from({ length: 13 }, (_, index): [number, number] => {
    const angle = (index / 12) * (Math.PI / 2);
    return [radius * (1 - Math.cos(angle)), 30 - radius + radius * Math.sin(angle)];
  });
  return scene(keep(turnedBody([...edge, [HEIGHT, 30]]).subtract(turnedBody([[radius, 28], [HEIGHT + 1, 28]]))));
}
/** A cup whose walls lean out from `low` at the bottom to `high` at `upTo` and go straight up from there, 2 mm thick. */
function leaningCup(low: number, high: number, upTo = HEIGHT - 0.5) {
  const inner = low - 2 + ((high - low) * 2) / upTo;
  return scene(keep(turnedBody([[0, low], [upTo, high], [HEIGHT, high]]).subtract(turnedBody([[2, inner], [upTo, high - 2], [HEIGHT + 1, high - 2]]))));
}
/** A box 80 by 60 whose bottom edge is chamfered by `size`. */
function chamferedBox(size: number) {
  const slab = (inset: number, z: number) => keep(keep(kernel.Manifold.cube([80 - 2 * inset, 60 - 2 * inset, 0.001], true)).translate([0, 0, z]));
  const outer = keep(kernel.Manifold.hull([slab(size, 0.0005), slab(0, size), slab(0, HEIGHT - 0.0005)]));
  const inside = keep(keep(kernel.Manifold.cube([76, 56, HEIGHT], true)).translate([0, 0, size + HEIGHT / 2]));
  return scene(keep(outer.subtract(inside)));
}

function made(body: Body, asked: Partial<LidOptions>) {
  const options = normalizeLidOptions({ thickness: 2, gap: GAP, depth: 4, stackTop: true, ...asked });
  const result = lidForSolid(kernel, body, options);
  if ("error" in result) throw new Error(JSON.stringify(result.error));
  keep(result.lid);
  const added = result.screw?.thread ?? result.bayonet?.lugs ?? null;
  if (added) keep(added);
  expect(result.lid.status()).toBe("NoError");
  expect(result.lid.decompose().map(keep).length).toBe(1);
  const whole = added ? keep(body.add(added)) : body;
  // Put back onto the body the way the result says it closes.
  return { lid: keep(result.lid.transform(result.closed)), whole };
}
const shared = (one: Body, other: Body) => keep(one.intersect(other)).volume();
/** The lid cut level at the height `y` of the scene. */
const levelAt = (lid: Body, y: number): Section => keep(keep(lid.rotate([90, 0, 0])).slice(y));

/** The next box, standing on the tray's floor `floor`: it touches nothing, and moved by more than the gap it does. */
function standsInTray(whole: Body, lid: Body, floor: number) {
  expect(shared(keep(whole.translate([0, floor + 0.001, 0])), lid)).toBeLessThan(1e-3);
  expect(shared(keep(whole.translate([GAP - 0.1, floor + 0.001, 0])), lid)).toBeLessThan(1e-3);
  expect(shared(keep(whole.translate([GAP + 0.3, floor + 0.001, 0])), lid)).toBeGreaterThan(0.1);
}

describe("a stacking top's tray has the shape of the box's bottom (Issue #3297, real Manifold kernel)", () => {
  for (const type of ["screw", "bayonet", "cap", "both"] as const) {
    for (const radius of [1, 5, 12]) {
      it(`${type}: takes a round box whose bottom edge is rounded by ${radius} mm`, () => {
        const { lid, whole } = made(roundedCup(radius), { type });
        expect(shared(whole, lid)).toBeLessThan(1e-3);
        standsInTray(whole, lid, HEIGHT + 2);
      });
    }
    it(`${type}: takes a box with a chamfered bottom edge or a cup with leaning walls`, () => {
      const round = type === "screw" || type === "bayonet";
      const body = round ? leaningCup(24, 30, 25) : chamferedBox(3);
      const { lid, whole } = made(body, { type });
      standsInTray(whole, lid, HEIGHT + 2);
    });
  }

  it("a push-in or flat lid takes a cup that is narrower at the bottom with its whole bottom too", () => {
    const body = leaningCup(20, 30);
    for (const type of ["plug", "flat"] as const) {
      const { lid, whole } = made(body, { type });
      const top = lid.boundingBox().max[1];
      standsInTray(whole, lid, top - 3);
    }
  });

  it("the tray widens upwards only, as it prints, and follows the rounding", () => {
    const { lid } = made(roundedCup(5), { type: "cap" });
    const rims = [0.1, 0.5, 1, 2, 2.9].map((rise) => levelAt(lid, HEIGHT + 2 + rise).area());
    for (let index = 1; index < rims.length; index += 1) expect(rims[index]).toBeLessThan(rims[index - 1]);
    // Sloped from corner to corner, not built up in thin slabs: the rounding adds few triangles to those of a straight box.
    const straight = made(scene(keep(turnedBody([[0, 30], [HEIGHT, 30]]).subtract(turnedBody([[2, 28], [HEIGHT + 1, 28]])))), { type: "cap" }).lid;
    expect(lid.numTri()).toBeLessThan(straight.numTri() + 12_000);
  });

  it("a box standing on several feet gets one open tray round them", () => {
    const feet = [-30, 30].flatMap((x) => [-20, 20].map((z) => keep(keep(kernel.Manifold.cube([10, 10, 4], true)).translate([x, z, 2]))));
    const upper = keep(keep(kernel.Manifold.cube([80, 60, 36], true)).translate([0, 0, 22]));
    const inside = keep(keep(kernel.Manifold.cube([76, 56, 36], true)).translate([0, 0, 24]));
    const body = scene(keep(keep(kernel.Manifold.union([upper, ...feet])).subtract(inside)));
    const { lid, whole } = made(body, { type: "cap" });
    standsInTray(whole, lid, HEIGHT + 2);
    // Nothing stands in the middle of the tray, between the feet.
    const middle = keep(keep(kernel.Manifold.cube([40, 2.9, 20], true)).translate([0, HEIGHT + 3.5, 0]));
    expect(shared(lid, middle)).toBeLessThan(1e-3);
  });

  it("a bottom with a tip too fine for a cut still gets its tray from the plate up", () => {
    for (const tip of [0.0005, 0.00005, 0.000005]) {
      // A needle 0.5 mm high under a flat bottom: the lowest cuts find nothing, or next to nothing.
      const needle = keep(kernel.Manifold.cylinder(0.6, tip, tip, 4));
      const upper = keep(turnedBody([[0, 25], [5, 30], [HEIGHT - 0.5, 30]]).translate([0, 0, 0.5]));
      const inside = keep(keep(kernel.Manifold.cylinder(HEIGHT, 28, 28, 96)).translate([0, 0, 8]));
      const body = scene(keep(keep(upper.subtract(inside)).add(needle)));
      const { lid, whole } = made(body, { type: "cap" });
      standsInTray(whole, lid, HEIGHT + 2);
      // The tray is open from the flat bottom up, 0.5 mm over its floor, and not only at its top.
      expect(levelAt(lid, HEIGHT + 2.6).area()).toBeLessThan(Math.PI * (32 * 32 - 25 * 25));
    }
  });

  it("with labels the tray is never smaller than the opening they lie over", () => {
    const body = leaningCup(20, 30);
    const plain = made(body, { type: "cap" }).lid;
    const labelled = made(body, { type: "cap", labelSide: "outside", labels: ["A"] }).lid;
    const rim = (lid: Body) => levelAt(lid, lid.boundingBox().max[1] - 2.5).area();
    expect(rim(labelled)).toBeLessThan(rim(plain) - 100);
  });
});

describe("a stacking top without the solid foot (Issue #3297, real Manifold kernel)", () => {
  for (const type of ["plug", "cap", "both", "screw", "bayonet"] as const) {
    it(`${type}: the underside is that of the same lid without a stacking top, and the next box stands in the tray`, () => {
      const body = type === "plug" ? leaningCup(20, 30) : roundedCup(5);
      const solid = made(body, { type }).lid;
      const { lid, whole } = made(body, { type, stackNoFoot: true });
      const plain = made(body, { type, stackTop: false }).lid;
      expect(lid.volume()).toBeLessThan(solid.volume() - 1000);
      // Below the plate's top the two are the same solid.
      const below = keep(lid.trimByPlane([0, -1, 0], -(HEIGHT + 1.9)));
      const plainBelow = keep(plain.trimByPlane([0, -1, 0], -(HEIGHT + 1.9)));
      expect(below.volume()).toBeCloseTo(plainBelow.volume(), 0);
      expect(shared(below, plainBelow)).toBeCloseTo(plainBelow.volume(), 0);
      expect(shared(whole, lid)).toBeLessThan(1);
      standsInTray(whole, lid, HEIGHT + 2);
    });
  }

  it("goes with a hinge and with latches: the lid closes and opens without touching the box", () => {
    const body = chamferedBox(3);
    for (const asked of [{ type: "plug", hinge: true }, { type: "plug", hinge: true, latches: 1 }, { type: "plug", latches: 1 }] as const) {
      const options = normalizeLidOptions({ thickness: 2, gap: GAP, depth: 4, stackTop: true, stackNoFoot: true, ...asked });
      const result = lidForSolid(kernel, body, options);
      if ("error" in result) throw new Error(JSON.stringify([asked, result.error]));
      keep(result.lid);
      expect(result.lid.decompose().map(keep).length).toBe(1);
      const onBody = [body, ...(result.hinge ? [keep(result.hinge.knuckles)] : []), ...(result.latch ? [keep(result.latch.body)] : [])];
      const whole = keep(kernel.Manifold.union(onBody));
      const lid = keep(result.lid.transform(result.closed));
      expect(shared(whole, lid)).toBeLessThan(1e-3);
      if (!("hinge" in asked)) continue;
      const box = lid.boundingBox();
      const radius = hingeKnuckleRadius(options);
      const [y, z] = [box.max[1] - radius, box.min[2] + radius];
      for (let degrees = 15; degrees <= 180; degrees += 15) {
        const open = keep(keep(keep(lid.translate([0, -y, -z])).rotate([-degrees, 0, 0])).translate([0, y, z]));
        expect(shared(whole, open), `${degrees} degrees`).toBeLessThan(1e-3);
      }
    }
  });

  it("changes nothing on a flat lid, which has no foot, nor without a stacking top", () => {
    const body = roundedCup(5);
    for (const asked of [{ type: "flat" }, { type: "cap", stackTop: false }] as const) {
      expect(made(body, { ...asked, stackNoFoot: true }).lid.volume()).toBeCloseTo(made(body, asked).lid.volume(), 6);
    }
  });
});
