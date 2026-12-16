import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, lidGripFits, lidGripPlan, lidPanelAsk, normalizeLidOptions, LID_DEFAULTS } from "@/lib/lidTool";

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

/** A round pot 60 across and 50 high (y up), wall and floor 2 mm, open at the top, as the other lid tests have it. */
function openPot(kernel: Kernel, created: Solid[]) {
  const outer = kernel.Manifold.cylinder(50, 30, 30, 192).rotate([-90, 0, 0]);
  const cavity = kernel.Manifold.cylinder(50, 28, 28, 192).rotate([-90, 0, 0]).translate([0, 2, 0]);
  const pot = outer.subtract(cavity);
  created.push(outer, cavity, pot);
  return pot;
}

/**
 * The cap for the pot with these options: its volume, its rim's radius, how many pieces it is, the notches as made, its
 * volume within the rim's radius (what notches cut into the rim would take away), and how much of it lies in the last
 * tenth of a millimetre inside the ridges' outer face and how much beyond it.
 */
function cap(kernel: Kernel, given: Record<string, unknown>) {
  const created: Solid[] = [];
  try {
    const options = normalizeLidOptions({ type: "screw", thickness: 2, gap: 0.2, wall: 1.6, ...given });
    const result = lidForSolid(kernel, openPot(kernel, created), options);
    if ("error" in result) throw new Error(JSON.stringify(result.error));
    created.push(result.lid, ...(result.screw?.thread ? [result.screw.thread] : []), ...(result.bayonet ? [result.bayonet.lugs] : []));
    const radius = (result.screw?.diameter ?? result.bayonet?.diameter ?? 0) / 2;
    const pieces = result.lid.decompose();
    created.push(...pieces);
    const box = result.lid.boundingBox();
    const middle = [(box.min[0] + box.max[0]) / 2, (box.min[2] + box.max[2]) / 2];
    // The lid's volume within a radius of the cap's axis.
    const withinRadius = (reach: number) => {
      const round = kernel.Manifold.cylinder(box.max[1] - box.min[1] + 2, reach, reach, 512).rotate([-90, 0, 0]).translate([middle[0], box.min[1] - 1, middle[1]]);
      const inside = result.lid.intersect(round);
      created.push(round, inside);
      return inside.volume();
    };
    const outer = result.grip?.outer ?? radius;
    const all = result.lid.volume();
    return { volume: all, radius, pieces: pieces.length, grip: result.grip, within: withinRadius(radius), reachedOuter: withinRadius(outer + 0.02) - withinRadius(outer - 0.1), beyondOuter: all - withinRadius(outer + 0.02) };
  } finally {
    dispose(created);
  }
}

/**
 * Discussion #2777: a smooth screw cap is hard to take hold of and turn, more so with wet or greasy fingers. Finger
 * notches go round its rim: ridges stand out of it with a round notch between each two, so the rim keeps its wall.
 */
describe("finger notches round a screw or bayonet cap", () => {
  it("adds ridges round the rim with the notches between them, the rim's wall left whole", async () => {
    const kernel = await runtime();
    const plain = cap(kernel, {});
    const gripped = cap(kernel, { gripNotches: 12, gripWidth: 8, gripDepth: 1.5 });
    expect(plain.grip).toBeUndefined();
    expect(gripped.grip).toMatchObject({ count: 12, width: 8, depth: 1.5 });
    expect(gripped.grip!.outer).toBeCloseTo(plain.radius + 1.5, 6);
    // The ridges reach the depth out from the rim and no further, the cap is one piece, and it has more plastic than without.
    expect(gripped.reachedOuter).toBeGreaterThan(1);
    expect(gripped.beyondOuter).toBeLessThan(0.01);
    expect(gripped.pieces).toBe(1);
    expect(gripped.volume).toBeGreaterThan(plain.volume + 100);
    // Within the rim's own radius nothing was cut away (to the overcut of a twentieth of a millimetre at each notch).
    expect(gripped.within).toBeGreaterThan(plain.within - 2);
    expect(gripped.within).toBeLessThan(plain.within + 0.5);
  });

  it("works on a bayonet cap and under a rounded top rim", async () => {
    const kernel = await runtime();
    const plain = cap(kernel, { type: "bayonet" });
    const gripped = cap(kernel, { type: "bayonet", gripNotches: 8, gripDepth: 2, topEdge: "round", topEdgeSize: 1 });
    expect(gripped.grip).toMatchObject({ count: 8, depth: 2 });
    expect(gripped.pieces).toBe(1);
    expect(gripped.reachedOuter).toBeGreaterThan(1);
    expect(gripped.beyondOuter).toBeLessThan(0.01);
    expect(gripped.volume).toBeGreaterThan(plain.volume);
  });

  it("holds the width to the room round the cap, and the depth to half the width", () => {
    // Round a cap 30 mm in radius with ridges 1.5 out, twelve notches have 0.75 of the 2 x 31.5 x sin 15 degrees each.
    const room = 0.75 * 2 * 31.5 * Math.sin(Math.PI / 12);
    expect(lidGripPlan({ gripNotches: 12, gripWidth: 30, gripDepth: 1.5 }, 30)).toMatchObject({ count: 12, width: room, depth: 1.5 });
    expect(lidGripPlan({ gripNotches: 6, gripWidth: 2, gripDepth: 6 }, 30)).toMatchObject({ count: 6, width: 2, depth: 1, outer: 31 });
    // On a small cap, as many notches as fit 2 mm wide; none asked, none made.
    const small = lidGripPlan({ gripNotches: 60, gripWidth: 8, gripDepth: 0.4 }, 5)!;
    expect(small.count).toBeLessThan(60);
    expect(small.width).toBeGreaterThanOrEqual(2 - 1e-9);
    expect(lidGripPlan({ gripNotches: 0, gripWidth: 8, gripDepth: 1.5 }, 30)).toBeNull();
    expect(lidGripPlan({ gripNotches: 0.4, gripWidth: 8, gripDepth: 1.5 }, 30)).toBeNull();
    // Where the depth is held to half a held width, the ridges' face comes nearer the axis, and the room there is what
    // counts: every notch still leaves a quarter of it as a ridge (round 1 of the review).
    for (const [notches, width, depth, radius] of [[24, 8, 6, 7.6], [60, 30, 6, 10], [12, 30, 6, 30], [8, 4, 6, 20], [3, 30, 6, 5]]) {
      const plan = lidGripPlan({ gripNotches: notches, gripWidth: width, gripDepth: depth }, radius)!;
      expect(plan.width).toBeLessThanOrEqual(0.75 * 2 * plan.outer * Math.sin(Math.PI / Math.max(plan.count, 2)) + 1e-9);
      expect(plan.depth).toBeLessThanOrEqual(plan.width / 2 + 1e-9);
      expect(plan.outer).toBeCloseTo(radius + plan.depth, 9);
    }
  });

  it("reads and clamps its settings, none unless asked", () => {
    expect(LID_DEFAULTS).toMatchObject({ gripNotches: 0, gripWidth: 8, gripDepth: 1.5 });
    expect(normalizeLidOptions({ gripNotches: 12.4, gripWidth: "10", gripDepth: 2 })).toMatchObject({ gripNotches: 12, gripWidth: 10, gripDepth: 2 });
    expect(normalizeLidOptions({ gripNotches: -3, gripWidth: 1, gripDepth: 0 })).toMatchObject({ gripNotches: 0, gripWidth: 2, gripDepth: 0.4 });
    expect(normalizeLidOptions({ gripNotches: 100, gripWidth: 99, gripDepth: 99 })).toMatchObject({ gripNotches: 60, gripWidth: 30, gripDepth: 6 });
    expect(normalizeLidOptions({ gripNotches: "x" }).gripNotches).toBe(0);
  });

  it("goes only with a screw or bayonet cap, without a tether or a stacking top", async () => {
    expect(lidGripFits({ type: "screw" })).toBe(true);
    expect(lidGripFits({ type: "bayonet" })).toBe(true);
    expect(lidGripFits({ type: "screwIn" })).toBe(false);
    expect(lidGripFits({ type: "cap" })).toBe(false);
    expect(lidGripFits({ type: "screw", tether: true })).toBe(false);
    expect(lidGripFits({ type: "screw", stackTop: true })).toBe(false);
    // The panel does not ask for notches left over from a screw lid when another type is picked.
    expect(lidPanelAsk(normalizeLidOptions({ type: "plug", gripNotches: 12 })).gripNotches).toBe(0);
    expect(lidPanelAsk(normalizeLidOptions({ type: "screw", gripNotches: 12 })).gripNotches).toBe(12);
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const pot = openPot(kernel, created);
      expect(lidForSolid(kernel, pot, normalizeLidOptions({ type: "cap", gripNotches: 6 }))).toEqual({ error: { code: "gripType" } });
      expect(lidForSolid(kernel, pot, normalizeLidOptions({ type: "screw", tether: true, gripNotches: 6 }))).toEqual({ error: { code: "gripType" } });
    } finally {
      dispose(created);
    }
  });
});
