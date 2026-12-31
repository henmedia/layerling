import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions } from "@/lib/lidTool";
import type { LidHingeDots } from "@/lib/lidHingeDots";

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
afterAll(() => {
  Array.from(new Set(created)).forEach((value) => value.delete?.());
});

/** A box `w` wide (x), `h` high (y, the scene's up) and `d` deep (z), open at the top; its back is -z. */
function openBox(w: number, h: number, d: number, wall = 1.6) {
  const outer = keep(keep(kernel.Manifold.cube([w, h, d], true)).translate([0, h / 2, 0]));
  return keep(outer.subtract(keep(keep(kernel.Manifold.cube([w - 2 * wall, h, d - 2 * wall], true)).translate([0, h / 2 + wall, 0]))));
}

/** A box whose walls lean: as wide and deep at the foot as given, `more` further out on each side at the rim. */
function leaningBox(w: number, h: number, d: number, more: number, wall = 1.6) {
  const slab = (x: number, z: number, y: number) => keep(keep(kernel.Manifold.cube([x, 0.01, z], true)).translate([0, y, 0]));
  const solid = keep(kernel.Manifold.hull([slab(w, d, 0.005), slab(w + 2 * more, d + 2 * more, h - 0.005)]));
  return keep(solid.subtract(keep(kernel.Manifold.hull([slab(w - 2 * wall, d - 2 * wall, wall), slab(w + 2 * more - 2 * wall, d + 2 * more - 2 * wall, h + 0.01)]))));
}

/** A round pot standing on y = 0. */
function pot(radius: number, h: number, wall = 1.6) {
  const solid = keep(kernel.Manifold.cylinder(h, radius, radius, 128));
  return keep(keep(solid.subtract(keep(keep(kernel.Manifold.cylinder(h, radius - wall, radius - wall, 128)).translate([0, 0, wall])))).rotate([-90, 0, 0]));
}

type Asked = Record<string, unknown>;
type Hinged = { body: Body; whole: Body; knuckles: Body; closed: Body; dots: LidHingeDots; axis: { y: number; z: number }; pin: unknown; count: number };

/** The lid made for the body, set closed on it: the hinge at the back, its axis along x at height `y` and depth `z`. */
function hinged(body: Body, asked: Asked = {}): Hinged {
  const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", hinge: true, hingeDots: true, ...asked }));
  if ("error" in result) throw new Error(JSON.stringify(result.error));
  const { knuckles, dots, pin, count } = result.hinge!;
  [result.lid, knuckles].forEach(keep);
  const whole = keep(body.add(knuckles));
  const closed = keep(result.lid.transform(result.closed as unknown as Parameters<Body["transform"]>[0]));
  const box = knuckles.boundingBox();
  return { body, whole, knuckles, closed, dots: dots!, axis: { y: box.max[1] - dots!.radius, z: box.min[2] + dots!.radius }, pin, count };
}

const errorOf = (body: Body, asked: Asked = {}) => {
  const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", hinge: true, hingeDots: true, ...asked }));
  return "error" in result ? result.error : null;
};
const shared = (a: Body, b: Body) => keep(a.intersect(b)).volume();
/** The lid swung open by `degrees` about the hinge's axis, its front rising. */
const swung = ({ closed, axis }: Hinged, degrees: number) =>
  keep(keep(keep(closed.translate([0, -axis.y, -axis.z])).rotate([-degrees, 0, 0])).translate([0, axis.y, axis.z]));

/** The area of the faces that lean over the plate by more than 45 degrees, what stands on the plate left out. */
function overhang(solid: Body, bottom: number, skip: (x: number, y: number, z: number) => boolean = () => false) {
  const mesh = solid.getMesh();
  let area = 0;
  for (let t = 0; t < mesh.triVerts.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((corner) => Array.from(mesh.vertProperties.subarray(mesh.triVerts[t + corner] * mesh.numProp, mesh.triVerts[t + corner] * mesh.numProp + 3)));
    const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(n[0], n[1], n[2]);
    if (length < 1e-9 || n[1] / length > -Math.SQRT1_2 - 0.01 || Math.max(a[1], b[1], c[1]) < bottom + 0.01) continue;
    if (skip((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3)) continue;
    area += length / 2;
  }
  return area;
}

describe("a lid's hinge on two dots (Discussion #2924, real Manifold kernel)", () => {
  it("swings from closed to lying open behind the box without touching it, on every kind of box and lid", () => {
    const cases: [string, Body, Asked][] = [
      ["a small box", openBox(40, 22, 30), {}],
      ["a low box", openBox(30, 10, 20), {}],
      ["the lowest", openBox(30, 7.5, 20), { depth: 3 }],
      ["a narrow box", openBox(10.5, 20, 20), {}],
      ["large dots", openBox(80, 40, 60), { hingeDotReach: 1.2 }],
      ["a wide gap", openBox(40, 30, 30), { hingeGap: 1, hingePinPlay: 0.5 }],
      ["a narrow gap", openBox(40, 30, 30), { hingeGap: 0.1, hingePinPlay: 0.05 }],
      ["a flat lid", openBox(40, 22, 30), { type: "flat" }],
      ["a lid over the top", openBox(40, 30, 30), { type: "cap" }],
      ["a thick lid", openBox(40, 22, 30), { thickness: 6 }],
      ["a stacking top", openBox(40, 30, 30), { stackTop: true, depth: 6 }],
      ["a round pot", pot(20, 30), {}],
      ["walls leaning out", leaningBox(40, 25, 30, 4), {}],
      ["walls leaning in", leaningBox(46, 25, 36, -3), {}],
    ];
    for (const [name, body, asked] of cases) {
      const made = hinged(body, asked);
      expect([made.knuckles.status(), made.closed.status()], name).toEqual(["NoError", "NoError"]);
      expect([made.closed.decompose().map(keep).length, made.whole.decompose().map(keep).length], name).toEqual([1, 1]);
      // No bridge and no hole where a leaf stands free: neither the box nor the lid has a handle.
      expect([made.whole.genus(), made.closed.genus()], name).toEqual([0, 0]);
      expect([made.pin, made.count], name).toEqual([null, 3]);
      for (const degrees of [0, 5, 20, 45, 70, 90, 110, 135, 160, 180]) {
        expect(shared(swung(made, degrees), made.whole), `${name}, open ${degrees} degrees`).toBeLessThan(1e-3);
      }
    }
  });

  it("holds the lid whichever way it is pulled, closed and open", () => {
    for (const [body, asked] of [[openBox(40, 22, 30), {}], [openBox(30, 7.5, 20), { depth: 3 }]] as const) {
      const made = hinged(body, asked);
      for (const degrees of [0, 90, 180]) {
        const lid = swung(made, degrees);
        for (const [y, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          // Only the dots are looked at: closed, the box's rim and the lip hold it as well.
          const dots = keep(made.knuckles.intersect(keep(keep(kernel.Manifold.cylinder(60, made.dots.base + 0.01, made.dots.base + 0.01, 48)).rotate([0, 90, 0])).translate([-30, made.axis.y, made.axis.z])));
          expect(shared(keep(lid.translate([0, 0.8 * y, 0.8 * z])), dots), `open ${degrees}, towards ${y}, ${z}`).toBeGreaterThan(0.02);
        }
      }
    }
  });

  it("lets the closed lid down from above, with nothing but the dots in its way", () => {
    const made = hinged(openBox(40, 22, 30));
    const reach = 60;
    const zone = keep(keep(keep(kernel.Manifold.cylinder(reach, made.dots.base + 0.01, made.dots.base + 0.01, 48)).rotate([0, 90, 0])).translate([-reach / 2, made.axis.y, made.axis.z]));
    const leaves = keep(made.whole.subtract(zone));
    let met = 0;
    for (const height of [0.25, 0.5, 1, 1.5, 2, 3, 4, 6]) {
      const above = keep(made.closed.translate([0, height, 0]));
      expect(shared(above, leaves), `${height} mm above`).toBeLessThan(1e-3);
      met = Math.max(met, shared(above, zone) > 0 ? shared(above, made.whole) : 0);
    }
    expect(met).toBeGreaterThan(0.1);
  });

  it("sets each dot on a leaf that stands free of the wall and has room to bend until its dot is out", () => {
    for (const body of [openBox(40, 22, 30), openBox(30, 10, 20), leaningBox(46, 25, 36, -3), leaningBox(40, 25, 30, 4), pot(20, 30)]) {
      const { whole, dots, axis, knuckles } = hinged(body);
      const root = axis.y - dots.length;
      // Cut across just above the roots there are the box with what is behind the slits, and the two leaves.
      for (const height of [root + 0.05, axis.y - dots.radius]) {
        const cut = keep(keep(whole.rotate([90, 0, 0])).slice(height));
        const pieces = cut.decompose().map(keep).map((piece) => piece.area()).sort((a, b) => a - b);
        expect(pieces.slice(0, 2).every((area) => Math.abs(area - dots.leaf * 2 * dots.radius) < 0.02), JSON.stringify(pieces)).toBe(true);
        expect(pieces).toHaveLength(3);
      }
      // Pushed out by as much as its dot reaches in, a leaf meets nothing, and the dot is clear of the lid's part.
      const box = knuckles.boundingBox();
      const face = box.max[0] - dots.width;
      const leafOnly = keep(knuckles.intersect(keep(keep(kernel.Manifold.cube([dots.leaf + dots.height + 0.1, 100, 100])).translate([face - dots.height - 0.1 + 1e-4, root + 0.2, box.min[2] - 1]))));
      const rest = keep(whole.subtract(leafOnly));
      expect(shared(keep(leafOnly.translate([dots.reach + 0.05, 0, 0])), rest)).toBeLessThan(1e-3);
      expect(shared(keep(leafOnly.translate([dots.slit + 0.2, 0, 0])), rest)).toBeGreaterThan(0.1);
    }
  });

  it("prints without supports: no face leans over by more than 45 degrees", () => {
    for (const [name, body, asked] of [["a box", openBox(40, 30, 30), {}], ["a low box", openBox(30, 10, 20), {}], ["a cap", openBox(40, 30, 30), { type: "cap" }], ["a stacking top", openBox(40, 30, 30), { stackTop: true, depth: 6 }]] as [string, Body, Asked][]) {
      const made = hinged(body, asked);
      expect(overhang(made.whole, 0), name).toBeLessThan(0.02);
      // The hollows, as deep as the lid lies turned over to print (a stacking top stands upright): cut out alone, each is
      // the face of a cone with a round tip, the same up and down.
      const { dots, axis, closed } = made;
      const reach = dots.base + dots.play;
      const core = keep(keep(keep(kernel.Manifold.cylinder(200, reach, reach, 48)).rotate([0, 90, 0])).translate([-100, axis.y, axis.z]));
      const inside = keep(closed.intersect(core));
      const { min, max } = inside.boundingBox();
      for (const lid of [inside, keep(inside.rotate([180, 0, 0]))]) {
        // Only what lies between the ends of the lid's part and the hollows' tips, and not the core's own round.
        const y = lid === inside ? axis.y : -axis.y;
        const z = lid === inside ? axis.z : -axis.z;
        expect(overhang(lid, -1e9, (px, py, pz) => px < min[0] + 1e-3 || px > max[0] - 1e-3 || Math.hypot(py - y, pz - z) > reach * 0.99), `${name}, its hollows`).toBeLessThan(0.02);
      }
    }
  });

  it("stands on the bed beside a box too low for a slope, never below it", () => {
    const low = hinged(openBox(30, 10, 20));
    expect(low.knuckles.boundingBox().min[1]).toBeCloseTo(0, 4);
    const high = hinged(openBox(40, 30, 30));
    expect(high.knuckles.boundingBox().min[1]).toBeGreaterThan(5);
  });

  it("says honestly when a box is too low or too narrow, with the height it takes and the dots that fit", () => {
    expect(errorOf(openBox(30, 7.4, 20), { depth: 3 })).toEqual({ code: "hingeDotsLow", height: 7.5, fits: null });
    expect(errorOf(openBox(30, 7.5, 20), { depth: 3 })).toBeNull();
    const asked = { hingeDotReach: 0.6 };
    const refused = errorOf(openBox(30, 9, 20), asked);
    expect(refused).toEqual({ code: "hingeDotsLow", height: 10.4, fits: 0.45 });
    expect(errorOf(openBox(30, 10.4, 20), asked)).toBeNull();
    expect(errorOf(openBox(30, 9, 20), { hingeDotReach: 0.45 })).toBeNull();
    // The axis of a lid over the top lies below its rim: it needs a higher box.
    expect(errorOf(openBox(30, 11, 20), { type: "cap" })).toMatchObject({ code: "hingeDotsLow", fits: null });
    expect(errorOf(openBox(10, 20, 20))).toEqual({ code: "hingeNoBack" });
    // Large hollows in both ends of the lid's part leave a wall between them: a side a little too short for that is refused.
    const large = { hingeDotReach: 1.2, hingePinPlay: 0.5 };
    const short = 2 * (1.6 + 1.8 + 1.6 + 0.3) + 2 * (1.2 + 0.5) + 1.2 + 1;
    expect(errorOf(openBox(short - 0.05, 40, 30), large)).toEqual({ code: "hingeNoBack" });
    const thin = hinged(openBox(short + 0.05, 40, 30), large);
    const middle = keep(keep(thin.closed.translate([0, -thin.axis.y, -thin.axis.z])).intersect(keep(kernel.Manifold.cube([1.1, 0.5, 0.5], true))));
    expect(middle.volume()).toBeCloseTo(1.1 * 0.25, 4);
    for (const hingeStyle of ["flush", "pivot"]) expect(errorOf(openBox(40, 30, 30), { hingeStyle })).toEqual({ code: "hingeDotsOutside" });
  });

  it("goes with latches, magnets, click bumps, a handle and corner screws, but not with a gasket", () => {
    const body = openBox(60, 36, 40, 2);
    for (const asked of [
      { latches: 1 }, { latches: 1, latchStyle: "snap" }, { latches: 1, latchStyle: "slider" }, { latches: 1, latchStyle: "bolt" }, { latches: 1, latchStyle: "draw" },
      { latches: 1, latchStyle: "turn" }, { latches: 1, latchStyle: "hook" }, { magnets: true, thickness: 3 }, { clickBumps: true }, { handle: "tab" }, { handle: "notch" },
      { cornerScrews: true, twoCorners: true, thickness: 3 },
    ]) {
      const made = hinged(body, asked);
      expect(shared(made.closed, keep(body.add(made.knuckles))) < 1e-3 || "clickBumps" in asked, JSON.stringify(asked)).toBe(true);
      expect(shared(swung(made, 60), made.whole), JSON.stringify(asked)).toBeLessThan(1e-3);
    }
    expect(errorOf(body, { gasket: true, latches: 1 })).toEqual({ code: "gasketDots" });
    expect(errorOf(body, { gasket: true, latches: 1, hingeDots: false })).toBeNull();
  });

  it("goes along any side, and gives every lid of a split box two dots of its own", () => {
    const body = openBox(50, 22, 40);
    for (const hingeSide of ["back", "right", "front", "left"]) {
      const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", hinge: true, hingeDots: true, hingeSide }));
      if ("error" in result) throw new Error(result.error.code);
      [result.lid, result.hinge!.knuckles].forEach(keep);
      const { min, max } = result.hinge!.knuckles.boundingBox();
      const out = { back: -min[2] - 20, front: max[2] - 20, right: max[0] - 25, left: -min[0] - 25 }[hingeSide]!;
      expect(out, hingeSide).toBeCloseTo(2 * result.hinge!.dots!.radius + 0.5, 3);
      expect(shared(keep(result.lid.transform(result.closed as unknown as Parameters<Body["transform"]>[0])), keep(body.add(result.hinge!.knuckles)))).toBeLessThan(1e-3);
    }
    const divided = keep(body.add(keep(keep(kernel.Manifold.cube([1.6, 21, 39], true)).translate([0, 11.5, 0]))));
    const lids = lidForSolid(kernel, divided, normalizeLidOptions({ type: "plug", hinge: true, hingeDots: true, hingePrintPin: true, split: "each" }));
    if ("error" in lids) throw new Error(lids.error.code);
    [lids.lid, lids.hinge!.knuckles].forEach(keep);
    expect([lids.lids, lids.hinge!.count, lids.hinge!.pin]).toEqual([2, 6, null]);
    expect(lids.hinge!.knuckles.decompose().map(keep)).toHaveLength(4);
  });
});
