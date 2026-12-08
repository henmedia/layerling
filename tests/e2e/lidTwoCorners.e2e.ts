import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";

/*
 * Magnets or screws in only the two corners on the side a lid opens at (Discussion #2329), on the real Manifold kernel:
 * opposite the hinge, on whichever side it is, or at the front without one.
 */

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

/** A box 60 wide (x), 30 high (y, the scene's up) and 40 deep (z), with walls and a floor of 2, open at the top. */
function openBox(kernel: Kernel, created: Solid[]) {
  const outer = kernel.Manifold.cube([60, 30, 40], true).translate([0, 15, 0]);
  const inner = kernel.Manifold.cube([56, 30, 36], true).translate([0, 17, 0]);
  const body = outer.subtract(inner);
  created.push(outer, inner, body);
  return body;
}

/** The pockets' places over the plate (x, z) for a lid made with these settings, or the error. */
function pockets(kernel: Kernel, created: Solid[], options: Partial<LidOptions>) {
  const result = lidForSolid(kernel, openBox(kernel, created), normalizeLidOptions(options));
  if ("error" in result) return result.error;
  created.push(result.lid);
  if (result.magnets?.posts) created.push(result.magnets.posts);
  if (result.hinge) created.push(result.hinge.knuckles, ...(result.hinge.pin ? [result.hinge.pin] : []));
  return (result.magnets?.pockets ?? []).map(({ x, z }) => [Math.sign(Math.round(x)), Math.sign(Math.round(z))]).sort();
}

describe("lid magnets or screws in two corners only (real Manifold kernel, Discussion #2329)", () => {
  it("puts them in the two corners opposite the hinge, on whichever side it is", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      // The scene's front is +z and its right +x: a hinge at the back leaves the two front corners.
      expect(pockets(kernel, created, { magnets: true, thickness: 2.8, hinge: true, twoCorners: true })).toEqual([[-1, 1], [1, 1]]);
      expect(pockets(kernel, created, { magnets: true, thickness: 2.8, hinge: true, hingeSide: "front", twoCorners: true })).toEqual([[-1, -1], [1, -1]]);
      expect(pockets(kernel, created, { magnets: true, thickness: 2.8, hinge: true, hingeSide: "right", twoCorners: true })).toEqual([[-1, -1], [-1, 1]]);
      expect(pockets(kernel, created, { magnets: true, thickness: 2.8, hinge: true, hingeSide: "left", twoCorners: true })).toEqual([[1, -1], [1, 1]]);
      // Without it, all four as before.
      expect(pockets(kernel, created, { magnets: true, thickness: 2.8, hinge: true })).toHaveLength(4);
    } finally {
      dispose(created);
    }
  });

  it("puts them in the two front corners without a hinge", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      expect(pockets(kernel, created, { magnets: true, thickness: 2.8, twoCorners: true })).toEqual([[-1, 1], [1, 1]]);
      expect(pockets(kernel, created, { cornerScrews: true, twoCorners: true })).toEqual([[-1, 1], [1, 1]]);
    } finally {
      dispose(created);
    }
  });

  it("lets two screws go with a hinge outside the back wall, and only with that", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      expect(pockets(kernel, created, { cornerScrews: true, hinge: true, twoCorners: true })).toEqual([[-1, 1], [1, 1]]);
      expect(pockets(kernel, created, { cornerScrews: true, hinge: true })).toEqual({ code: "cornerScrewsHinge" });
      expect(pockets(kernel, created, { cornerScrews: true, hinge: true, hingeStyle: "flush", twoCorners: true })).toEqual({ code: "cornerScrewsHinge" });
      expect(pockets(kernel, created, { cornerScrews: true, hinge: true, hingeStyle: "pivot", twoCorners: true })).toEqual({ code: "cornerScrewsHinge" });
    } finally {
      dispose(created);
    }
  });
});
