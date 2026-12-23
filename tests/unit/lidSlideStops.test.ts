import Module from "manifold-3d";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { lidForSolid, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";

/* A slide-in lid that clicks at every divider across its way, and its finger grip behind the click bump (Discussion #3000). */

let kernel: Awaited<ReturnType<typeof Module>>;
type Body = ReturnType<(typeof kernel)["Manifold"]["cube"]>;
const created: { delete?: () => void }[] = [];
const keep = <T extends { delete?: () => void }>(value: T) => {
  created.push(value);
  return value;
};

beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
});
afterEach(() => {
  created.splice(0).forEach((value) => value.delete?.());
});

const block = (from: [number, number, number], to: [number, number, number]) => keep(keep(kernel.Manifold.cube([to[0] - from[0], to[1] - from[1], to[2] - from[2]])).translate(from));

/** A box 30 wide (x), 20 high (y) and `depth` long (z, its front +z), walls 2 mm, with compartments between the given cuts. */
function box(depth: number, across: [number, number][], along: [number, number][] = []) {
  const half = depth / 2;
  let body: Body = keep(block([-15, 0, -half], [15, 20, half]).subtract(block([-13, 2, 2 - half], [13, 21, half - 2])));
  for (const [from, to] of across) body = keep(body.add(block([-14, 1, from], [14, 20, to])));
  for (const [from, to] of along) body = keep(body.add(block([from, 1, 1 - half], [to, 20, half - 1])));
  return body;
}
/** Three compartments of 24 mm, one behind the other, as a pillbox for morning, noon and night has. */
const pillbox = () => box(78.4, [[-13.2, -12], [12, 13.2]]);

function lidOf(body: Body, given: Partial<LidOptions> = {}) {
  const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "slide", clickBumps: true, slideStops: true, ...given }));
  if ("error" in result) return result.error;
  keep(result.lid);
  if (!result.slide) throw new Error("no slide");
  const cut = keep(body.subtract(keep(result.slide.cuts)));
  return { lid: result.lid, slide: result.slide, cut };
}
function made(body: Body, given: Partial<LidOptions> = {}) {
  const result = lidOf(body, given);
  if ("code" in result) throw new Error(result.code);
  return result;
}
/** The lid turned back over, shut in the body: its end flush with the front, its top with the rim, or `below` it. */
function shut(body: Body, lid: Body, below = 0) {
  const turned = keep(lid.rotate([180, 0, 0]));
  const [at, target] = [turned.boundingBox(), body.boundingBox()];
  return keep(turned.translate([-(at.min[0] + at.max[0]) / 2, target.max[1] - below - at.max[1], target.max[2] - at.max[2]]));
}
const overlap = (a: Body, b: Body, out: number) => keep(keep(a.translate([0, 0, out])).intersect(b)).volume();

describe("a slide-in lid that clicks at every divider", () => {
  it("rests with each divider between its two bumps, held both ways, and is free in between", () => {
    const body = pillbox();
    const { lid, slide, cut } = made(body);
    expect(slide.bumps).toBe(1);
    expect(slide.stops).toBe(2);
    expect(lid.decompose().map(keep)).toHaveLength(1);
    const closed = shut(body, lid);
    expect(overlap(closed, cut, 0)).toBeLessThan(1e-6);
    // How far the lid can go out before it meets something, and where it is free again: over the front wall and the back
    // divider, the front one, and the front wall a second time, each past the first and the second of the bumps.
    const free: [number, number][] = [];
    let from: number | null = null;
    for (let step = 0; step <= 800; step += 1) {
      const out = step / 10;
      const isFree = overlap(closed, cut, out) < 1e-6;
      if (isFree && from === null) from = out;
      if (!isFree && from !== null) {
        free.push([from, out]);
        from = null;
      }
    }
    // A rest is a short free stretch with the lid held on both sides; it comes back at every divider and the front wall.
    const rests = free.filter(([start, end]) => start > 5 && end - start < 1.6);
    expect(rests).toHaveLength(3);
    // The lid's far end then stands just behind the divider: over 24 mm of open compartment all but some 3 mm.
    rests.slice(0, 2).forEach(([start], index) => {
      const farEnd = closed.boundingBox().min[2] + start;
      const divider = [-13.2, 12][index];
      expect(divider - farEnd).toBeGreaterThan(1);
      expect(divider - farEnd).toBeLessThan(4.5);
    });
  });

  it("keeps the bumps clear of a divider that runs along the way, alike on both sides", () => {
    const body = box(78.4, [[-13.2, -12], [12, 13.2]], [[-0.6, 0.6]]);
    const { lid, slide, cut } = made(body);
    expect(slide.stops).toBe(2);
    expect(slide.bumps).toBe(2);
    expect(overlap(shut(body, lid), cut, 0)).toBeLessThan(1e-6);
    // The one bump of a lid without stops does not sit on that divider either.
    const plain = made(body, { slideStops: false });
    expect(plain.slide).toMatchObject({ bumps: 2, stops: 0 });
    expect(overlap(shut(body, plain.lid), plain.cut, 0)).toBeLessThan(1e-6);
  });

  it("goes on to the next line where the nearest one the dividers cross is too short (round pockets)", () => {
    // Two columns of three round pockets: a line next to the middle divider only cuts short chords of them.
    let body: Body = block([-16, 0, -28], [16, 10, 28]);
    for (const x of [-7.25, 7.25]) {
      for (const z of [-17, 0, 17]) {
        const pocket = keep(keep(keep(kernel.Manifold.cylinder(12, 7, 7, 64)).rotate([-90, 0, 0])).translate([x, 2, z]));
        body = keep(body.subtract(pocket));
      }
    }
    const { lid, slide, cut } = made(body);
    expect(slide.stops).toBe(2);
    expect(overlap(shut(body, lid), cut, 0)).toBeLessThan(1e-6);
  });

  it("puts the front bump at the front wall, beside a divider along the front compartment only", () => {
    const body = keep(box(60, [[-0.6, 0.6]]).add(block([-0.6, 1, 0], [0.6, 20, 29])));
    const { lid, slide, cut } = made(body, { slideStops: false });
    expect(slide.bumps).toBe(2);
    const closed = shut(body, lid);
    expect(overlap(closed, cut, 0)).toBeLessThan(1e-6);
    // Over the front wall it has to lift, and past it the lid is free: nothing catches behind the divider along the way.
    expect(overlap(closed, cut, 1)).toBeGreaterThan(1e-6);
    for (const out of [8, 15, 22]) expect(overlap(closed, cut, out)).toBeLessThan(1e-6);
  });

  it("puts no front bump behind a divider along a front compartment too short for one", () => {
    const short = () => box(40, [[-18 + 20 + 14, -16.8 + 20 + 14]]);
    const along = keep(short().add(block([-0.6, 1, 17], [0.6, 20, 19])));
    expect(made(short(), { slideStops: false }).slide.bumps).toBe(0);
    expect(made(along, { slideStops: false }).slide.bumps).toBe(0);
  });

  it("works under a frame and from the other sides", () => {
    const body = pillbox();
    const framed = made(body, { slideFrame: 2, thickness: 3 });
    expect(framed.slide.stops).toBe(2);
    expect(overlap(shut(body, framed.lid, 2), framed.cut, 0)).toBeLessThan(1e-6);
    expect(made(body, { slideSide: "back" }).slide.stops).toBe(2);
    expect(made(keep(body.rotate([0, 20, 0]))).slide.stops).toBe(2);
    expect(made(body, { clickBumpHeight: 0.8, gap: 0.5, thickness: 3.5, }).slide.stops).toBe(2);
  });

  it("says why where it cannot, and leaves other boxes as they were", () => {
    const body = pillbox();
    expect(lidOf(body, { slideSide: "right" })).toEqual({ code: "slideStopsNoDivider" });
    const short = lidOf(box(60, [[-23, -21.8]]));
    expect(short).toMatchObject({ code: "slideStopsShort" });
    const { length } = short as { length: number };
    expect(length).toBeGreaterThan(7);
    expect(length).toBeLessThan(9);
    // A compartment just as long as asked for is enough.
    expect(made(box(60, [[-28 + length, -26.8 + length]])).slide.stops).toBe(1);
    // One opening, or no click bumps: nothing more than before.
    const open = box(60, []);
    const [with3000, without] = [true, false].map((slideStops) => made(open, { slideStops }));
    expect(with3000.slide.stops).toBe(0);
    expect(with3000.lid.volume()).toBeCloseTo(without.lid.volume(), 6);
    expect(made(body, { clickBumps: false }).slide).toMatchObject({ bumps: 0, stops: 0 });
  });

  it("reads the setting, off unless asked for", () => {
    expect(normalizeLidOptions().slideStops).toBe(false);
    expect(normalizeLidOptions({ slideStops: true }).slideStops).toBe(true);
    expect(normalizeLidOptions({ slideStops: "yes" as unknown as boolean }).slideStops).toBe(false);
  });
});

describe("a slide-in lid's finger grip", () => {
  /** Where along the lid the grip's grooves lie, measured from the lid's end at the slide-in wall. */
  const grip = (body: Body, given: Partial<LidOptions>) => {
    const grooved = shut(body, made(body, { slideStops: false, handle: "notch", ...given }).lid);
    const plain = shut(body, made(body, { slideStops: false, ...given }).lid);
    const grooves = keep(plain.subtract(grooved)).boundingBox();
    const end = plain.boundingBox().max[2];
    return [end - grooves.max[2], end - grooves.min[2]];
  };

  it("stays clear of the click bump, and where it was without one", () => {
    const body = box(60, []);
    expect(grip(body, { clickBumps: false })[0]).toBeCloseTo(2, 3);
    // The bump reaches some 4.5 mm in from the end; the grooves start 8 mm behind it.
    const [near, far] = grip(body, {});
    expect(near).toBeGreaterThan(12);
    expect(near).toBeLessThan(13);
    expect(far).toBeLessThan(23);
  });

  it("goes only as far back as a short lid has room for", () => {
    const [near, far] = grip(box(24, []), {});
    expect(near).toBeGreaterThan(2);
    expect(far).toBeLessThan(20);
  });
});
