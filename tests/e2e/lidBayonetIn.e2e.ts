import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { bayonetTurn, lidForSolid, normalizeLidOptions } from "@/lib/lidTool";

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

/** A round pot standing on y = 0 round the y axis, open at the top: 60 across, 50 high, 2 mm wall and floor. */
function openPot(kernel: Kernel, created: Solid[], diameter = 60, height = 50, wall = 2, floor = wall, sides = 192) {
  const outer = kernel.Manifold.cylinder(height, diameter / 2, diameter / 2, sides).rotate([-90, 0, 0]);
  const cavity = kernel.Manifold.cylinder(height, diameter / 2 - wall, diameter / 2 - wall, sides).rotate([-90, 0, 0]).translate([0, floor, 0]);
  const pot = outer.subtract(cavity);
  created.push(outer, cavity, pot);
  return pot;
}

/** A pot or tube turned from its wall's outline seen from the side: (distance from the axis, height) points. */
function turnedWall(kernel: Kernel, created: Solid[], points: [number, number][]) {
  const profile = new kernel.CrossSection([points], "NonZero");
  const upright = profile.revolve(192);
  const body = upright.rotate([-90, 0, 0]);
  created.push(profile, upright, body);
  return body;
}

/** The lid turned back over and set on the body, locked: its plate on the rim, on the y axis the pots stand round. */
function closing(body: Body, lid: Body, created: Solid[], thickness = 2) {
  const turned = lid.rotate([180, 0, 0]);
  const box = turned.boundingBox();
  const placed = turned.translate([-(box.min[0] + box.max[0]) / 2, body.boundingBox().max[1] + thickness - box.max[1], -(box.min[2] + box.max[2]) / 2]);
  created.push(turned, placed);
  return placed;
}

function shared(a: Body, b: Body, created: Solid[]) {
  const common = a.intersect(b);
  created.push(common);
  return common.volume();
}

/** What the lid turned back by `degrees` (anticlockwise seen from above) and lifted by `lift` shares with the body. */
function clash(closed: Body, body: Body, created: Solid[]) {
  return (degrees: number, lift: number) => {
    const moved = closed.rotate([0, degrees, 0]).translate([0, lift, 0]);
    created.push(moved);
    return shared(moved, body, created);
  };
}

/** How far the nearest and the farthest point of a solid lie from the y axis. */
function radii(solid: Body) {
  const mesh = solid.getMesh();
  const all = Array.from({ length: mesh.vertProperties.length / mesh.numProp }, (_, index) => Math.hypot(mesh.vertProperties[index * mesh.numProp], mesh.vertProperties[index * mesh.numProp + 2]));
  return { near: Math.min(...all), far: Math.max(...all) };
}

const BAYONET_IN = { type: "bayonetIn", thickness: 2, gap: 0.2, wall: 1.6, bayonetLugs: 3, bayonetDepth: 8, bayonetAxialGap: 0.3, bayonetDetent: 0.3 };

function made(kernel: Kernel, body: Body, given: Record<string, unknown>, created: Solid[]) {
  const result = lidForSolid(kernel, body, normalizeLidOptions({ ...BAYONET_IN, ...given }));
  if ("error" in result) throw new Error(JSON.stringify(result.error));
  created.push(result.lid, result.bayonet!.lugs);
  const withLugs = body.add(result.bayonet!.lugs);
  created.push(withLugs);
  return { lid: result.lid, bayonet: result.bayonet!, withLugs, closed: closing(body, result.lid, created) };
}

describe("a bayonet lid inside a round body's opening (real Manifold kernel, Discussion #3267)", () => {
  it("puts the lugs inside the opening, leaves the pot's outside as it is, and makes a plate with a slotted plug", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const body = openPot(kernel, created);
      const { lid, bayonet, withLugs, closed } = made(kernel, body, {}, created);
      expect(lid.status()).toBe("NoError");
      expect(bayonet.lugs.status()).toBe("NoError");
      expect(lid.decompose().length).toBe(1);
      expect(bayonet.lugs.decompose().length).toBe(3);
      // The opening is 56 across: lugs 1.4 mm out of the wall and 8.4 wide, the plug the gap smaller than it, a ring.
      expect([bayonet.count, bayonet.turn, bayonet.height, bayonet.inside, bayonet.hollow]).toEqual([3, 40, 1.4, true, true]);
      expect(bayonet.width).toBeCloseTo(0.15 * 56 * Math.cos(Math.PI / 192), 6);
      expect(bayonet.diameter).toBeCloseTo(2 * (28 * Math.cos(Math.PI / 192) - 0.2), 6);
      // Added inside: one piece, no bit of the pot is gone, and its outside is where it was.
      expect(withLugs.decompose().length).toBe(1);
      expect(withLugs.genus()).toBe(body.genus());
      expect(shared(withLugs, body, created)).toBeCloseTo(body.volume(), 3);
      expect(radii(withLugs).far).toBeCloseTo(30, 5);
      const lugs = radii(bayonet.lugs);
      expect(lugs.near).toBeGreaterThan(28 - 1.4 - 0.1);
      expect(lugs.near).toBeLessThan(28 - 1.4 + 0.01);
      expect(lugs.far).toBeLessThan(29);
      expect(bayonet.lugs.boundingBox().max[1]).toBeCloseTo(50 - 0.2, 3);
      // Closed: the plate as wide as the pot on its rim, the plug 8 mm down, nothing of it in the pot or its lugs.
      expect(shared(closed, withLugs, created)).toBeLessThan(1e-6);
      const box = closed.boundingBox();
      expect(box.min[1]).toBeCloseTo(50 - 8, 3);
      expect(box.max[1]).toBeCloseTo(52, 3);
      expect(box.max[0]).toBeCloseTo(30, 2);
    } finally {
      dispose(created);
    }
  });

  it("goes down past the lugs, turns clockwise past the ribs to the stop, and then holds; the gap is kept everywhere", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const body = openPot(kernel, created);
      const { bayonet, withLugs, closed } = made(kernel, body, {}, created);
      const at = clash(closed, withLugs, created);
      expect(bayonet.turn).toBe(bayonetTurn(3));
      for (const lift of [10, 8, 6, 4, 3, 2, 1, 0.5, 0.2, 0]) expect(at(40, lift), `open, ${lift} mm up`).toBeLessThan(1e-6);
      expect(at(30, 3)).toBeGreaterThan(0.1);
      expect(at(50, 3)).toBeGreaterThan(0.1);
      // Down on the rim, only the ribs are in the way, just before the lock.
      const sweep = Array.from({ length: 41 }, (_, step) => ({ degrees: 40 - step, volume: at(40 - step, 0) }));
      const touched = sweep.filter(({ volume }) => volume > 1e-6).map(({ degrees }) => degrees);
      expect(touched.length).toBeGreaterThan(0);
      expect(Math.min(...touched)).toBeGreaterThan(0);
      expect(Math.max(...touched)).toBeLessThan(25);
      expect(Math.max(...sweep.map(({ volume }) => volume))).toBeLessThan(3);
      // The stop a step past the lock; locked, it lifts by the axial gap and no further.
      expect(at(-2, 0)).toBeGreaterThan(0.1);
      expect(at(0, 0.25)).toBeLessThan(1e-6);
      expect(at(0, 0.6)).toBeGreaterThan(0.1);
      const standing = bayonet.lugs.subtract(body);
      created.push(standing);
      expect(closed.minGap(standing, 2)).toBeGreaterThan(0.199);
      expect(closed.minGap(standing, 2)).toBeLessThan(0.201);
      // Under the lugs, on the 45 degree slopes, the axial gap.
      const lifted = closed.translate([0, 0.2, 0]);
      created.push(lifted);
      expect(lifted.minGap(standing, 2)).toBeLessThan(0.1 * Math.SQRT1_2 + 0.002);
    } finally {
      dispose(created);
    }
  });

  it("locks the same in wide and narrow openings, with two to four lugs, a turn by hand, no detent and other gaps", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const cases: [number, number, Record<string, unknown>][] = [
        [60, 2, { bayonetDetent: 0 }],
        [100, 2.4, { bayonetLugs: 4, gap: 0.3, bayonetAxialGap: 0.4 }],
        [100, 6, { bayonetLugs: 2, bayonetDetent: 0.5, bayonetTurn: 90 }],
        [60, 0.9, { bayonetLugs: 4, bayonetTurn: 90, bayonetDetent: 0 }],
        [30, 1.2, { bayonetLugs: 2, wall: 0.4 }],
        [24, 1.2, { bayonetLugs: 2, bayonetTurn: 90, wall: 3, bayonetDetent: 0.5 }],
        [180, 3, { bayonetDepth: 30, gap: 1, bayonetAxialGap: 1 }],
      ];
      for (const [diameter, wall, given] of cases) {
        const name = `${diameter} mm, wall ${wall}, ${JSON.stringify(given)}`;
        const body = openPot(kernel, created, diameter, 50, wall, 2);
        const { lid, bayonet, withLugs, closed } = made(kernel, body, given, created);
        const options = normalizeLidOptions({ ...BAYONET_IN, ...given });
        expect(lid.decompose().length, name).toBe(1);
        expect(withLugs.decompose().length, name).toBe(1);
        expect(radii(withLugs).far, name).toBeCloseTo(diameter / 2, 5);
        const at = clash(closed, withLugs, created);
        for (const lift of [options.bayonetDepth + 1, 6, 3, 1, 0]) expect(at(bayonet.turn, lift), `${name}, open, ${lift} mm up`).toBeLessThan(1e-6);
        const sweep = Array.from({ length: 31 }, (_, step) => at(bayonet.turn * (1 - step / 30), 0));
        if (options.bayonetDetent === 0) expect(Math.max(...sweep), name).toBeLessThan(1e-6);
        else expect(Math.max(...sweep), name).toBeGreaterThan(1e-3);
        expect(sweep[30], name).toBeLessThan(1e-6);
        expect(at(-4, 0), name).toBeGreaterThan(0.01);
        expect(at(0, options.bayonetAxialGap - 0.02), name).toBeLessThan(1e-6);
        expect(at(0, options.bayonetAxialGap + 0.4), name).toBeGreaterThan(0.1);
      }
      // Four lugs hold a quarter turn to what leaves a stop before the next slot, as round a cap.
      expect(made(kernel, openPot(kernel, created), { bayonetLugs: 4, bayonetTurn: 90 }, created).bayonet.turn).toBeLessThan(70);
    } finally {
      dispose(created);
    }
  });

  it("makes the plug solid where the opening leaves no room for a hole inside its wall, and it locks as well", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      for (const [wall, hollow] of [[1.6, true], [5, false]] as const) {
        const body = openPot(kernel, created, 17, 40, 1);
        const { lid, bayonet, withLugs, closed } = made(kernel, body, { bayonetLugs: 2, bayonetTurn: 90, wall }, created);
        expect(bayonet.hollow).toBe(hollow);
        expect(lid.genus()).toBe(0);
        expect(lid.decompose().length).toBe(1);
        // The middle of the plug, 4 mm under the rim: air in a ring, all plastic in a solid one.
        const probe = kernel.Manifold.cube([1, 1, 1], true).translate([0, 36, 0]);
        created.push(probe);
        expect(shared(closed, probe, created)).toBeCloseTo(hollow ? 0 : 1, 6);
        const at = clash(closed, withLugs, created);
        for (const lift of [6, 2, 0]) expect(at(bayonet.turn, lift)).toBeLessThan(1e-6);
        expect(at(0, 0)).toBeLessThan(1e-6);
        expect(at(0, 0.8)).toBeGreaterThan(0.1);
      }
    } finally {
      dispose(created);
    }
  });

  it("prints without support: the pot upright with its lugs, the lid turned over on its plate", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const body = openPot(kernel, created);
      const { lid, withLugs } = made(kernel, body, {}, created);
      // The heights of all faces that look down more steeply than 45 degrees.
      const overhangs = (solid: Body) => {
        const mesh = solid.getMesh();
        const point = (index: number) => [0, 1, 2].map((axis) => mesh.vertProperties[mesh.triVerts[index] * mesh.numProp + axis]);
        const heights = new Set<number>();
        for (let triangle = 0; triangle < mesh.triVerts.length / 3; triangle += 1) {
          const [a, b, c] = [0, 1, 2].map((corner) => point(3 * triangle + corner));
          const u = b.map((value, axis) => value - a[axis]);
          const v = c.map((value, axis) => value - a[axis]);
          const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
          const length = Math.hypot(...normal);
          if (length > 1e-9 && normal[1] / length < -Math.SQRT1_2 - 1e-3) heights.add(Math.round(Math.min(a[1], b[1], c[1]) * 100) / 100);
        }
        return [...heights];
      };
      expect(overhangs(withLugs)).toEqual([0]);
      expect(overhangs(lid)).toEqual([Math.round(lid.boundingBox().min[1] * 100) / 100]);
    } finally {
      dispose(created);
    }
  });

  it("goes below a rim rounded on the inside, and closes with its plate on the rim", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      // A wall 3 mm thick whose rim is chamfered by 1 mm inside, and the same rounded all over.
      const round = Array.from({ length: 17 }, (_, step): [number, number] => [28.5 + 1.5 * Math.cos((Math.PI * step) / 16), 48.5 + 1.5 * Math.sin((Math.PI * step) / 16)]);
      for (const rim of [[[30, 50], [28, 50], [27, 49]] as [number, number][], round]) {
        const body = turnedWall(kernel, created, [[0, 0], [30, 0], ...rim, [27, 2], [0, 2]]);
        const { bayonet, withLugs, closed } = made(kernel, body, {}, created);
        expect(bayonet.rimRounding).toBeGreaterThan(0.8);
        expect(bayonet.rimRounding).toBeLessThan(1.8);
        expect(closed.boundingBox().min[1]).toBeCloseTo(50 - bayonet.rimRounding - 8, 2);
        const at = clash(closed, withLugs, created);
        for (const lift of [6, 2, 0]) expect(at(40, lift)).toBeLessThan(1e-6);
        expect(at(0, 0)).toBeLessThan(1e-6);
        expect(at(0, 0.6)).toBeGreaterThan(0.1);
      }
    } finally {
      dispose(created);
    }
  });

  it("stays clear of the floor, and leaves a tube's opening through alone where it would cut the slots", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const options = (given: Record<string, unknown>) => normalizeLidOptions({ ...BAYONET_IN, ...given });
      // The plug's end 8 mm down needs 0.4 mm more: a floor 41.6 up is just low enough.
      expect("error" in lidForSolid(kernel, openPot(kernel, created, 60, 50, 2, 41.5), options({}))).toBe(false);
      expect(lidForSolid(kernel, openPot(kernel, created, 60, 50, 2, 41.8), options({}))).toEqual({ error: { code: "bayonetInShallow", height: 8 } });
      // An open tube: the hole through it is as wide as the opening, so the plug's plate stays whole.
      const tube = turnedWall(kernel, created, [[28, 0], [30, 0], [30, 40], [28, 40]]);
      const { closed } = made(kernel, tube, { leaveOpenings: true }, created);
      const probe = kernel.Manifold.cube([1, 1, 1], true).translate([0, 41, 0]);
      created.push(probe);
      expect(shared(closed, probe, created)).toBeCloseTo(1, 6);
      // A small drain hole in the floor goes through the lid too, inside the plug.
      const drill = kernel.Manifold.cylinder(10, 5, 5, 64).rotate([-90, 0, 0]).translate([0, -2, 0]);
      const drained = openPot(kernel, created).subtract(drill);
      created.push(drill, drained);
      const through = made(kernel, drained, { leaveOpenings: true }, created);
      const high = probe.translate([0, 10, 0]);
      created.push(high);
      expect(shared(through.closed, high, created)).toBeLessThan(1e-6);
    } finally {
      dispose(created);
    }
  });

  it("refuses what it cannot go into, each with its own reason", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const refused = (body: Body, given: Record<string, unknown> = {}) => {
        const result = lidForSolid(kernel, body, normalizeLidOptions({ ...BAYONET_IN, ...given }));
        if (!("error" in result)) created.push(result.lid, result.bayonet!.lugs);
        return "error" in result ? result.error : null;
      };
      // A box; a round body with a square opening; a round opening off the middle; an opening that narrows.
      const cut = (outer: Body, inner: Body) => {
        const body = outer.subtract(inner);
        created.push(outer, inner, body);
        return body;
      };
      const round = (radius: number, height: number) => kernel.Manifold.cylinder(height, radius, radius, 192).rotate([-90, 0, 0]);
      const box = (size: number) => kernel.Manifold.cube([size, 50, size]).translate([-size / 2, 2, -size / 2]);
      expect(refused(cut(kernel.Manifold.cube([60, 50, 60]).translate([-30, 0, -30]), box(56)))).toEqual({ code: "bayonetInNotRound" });
      expect(refused(cut(round(30, 50), box(36)))).toEqual({ code: "bayonetInNotRound" });
      expect(refused(cut(round(30, 50), round(20, 50).translate([5, 2, 0])))).toEqual({ code: "bayonetInNotRound" });
      expect(refused(turnedWall(kernel, created, [[0, 0], [30, 0], [30, 50], [28, 50], [20, 2], [0, 2]]))).toEqual({ code: "bayonetInNotRound" });
      expect(refused(openPot(kernel, created, 60, 50, 0.6))).toEqual({ code: "bayonetThinWall" });
      expect(refused(openPot(kernel, created, 60, 8))).toEqual({ code: "bayonetInShallow", height: 8 });
      expect(refused(openPot(kernel, created), { gap: 0.9 })).toEqual({ code: "bayonetGapDeep", gap: 0.7 });
      expect(refused(openPot(kernel, created), { bayonetDepth: 3 })).toMatchObject({ code: "bayonetInShort" });
      expect(refused(openPot(kernel, created, 24, 50, 1), { bayonetLugs: 4 })).toEqual({ code: "bayonetInNoRoom" });
      // Very small openings are an answer too, never a broken lid.
      for (const diameter of [5, 6, 8, 10, 12, 14]) for (const bayonetTurn of [0, 90]) expect(refused(openPot(kernel, created, diameter, 50, 1), { bayonetLugs: 2, bayonetTurn, gap: 0.1, bayonetDetent: 0.5 }), `${diameter}`).toEqual({ code: "bayonetInNoRoom" });
      expect(refused(openPot(kernel, created), { magnets: true })).toEqual({ code: "bayonetExtras" });
      expect(refused(openPot(kernel, created), { tether: true })).toEqual({ code: "tetherType" });
      expect(refused(openPot(kernel, created), { flipTop: true })).toEqual({ code: "flipTopType" });
      expect(refused(openPot(kernel, created), { stackTop: true })).toEqual({ code: "stackTopType" });
      expect(refused(openPot(kernel, created), { gripNotches: 8 })).toEqual({ code: "gripType" });
    } finally {
      dispose(created);
    }
  });
});
