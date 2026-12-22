import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { LID_GASKET_WALL } from "@/lib/lidGasket";
import { lidForSolid, normalizeLidOptions, type LidOptions, type LidResult } from "@/lib/lidTool";

type Kernel = Awaited<ReturnType<typeof Module>>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;
type Made = Exclude<LidResult, { error: unknown }>;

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
  new Set(created).forEach((value) => value.delete?.());
});

/** Revolved pot with exact horizontal wall thickness `wall` from `floor` to `h`. */
function taperedPot(rBot: number, rTop: number, h: number, wall: number, floor = 2): Body {
  const rAt = (y: number) => rBot + (rTop - rBot) * (y / h);
  const pts: [number, number][] = [
    [0, 0],
    [rBot, 0],
    [rTop, h],
    [rTop - wall, h],
    [rAt(floor) - wall, floor],
    [0, floor],
  ];
  const profile = keep(new kernel.CrossSection([pts], "NonZero"));
  return keep(keep(profile.revolve(96)).rotate([-90, 0, 0]));
}

function openBox(wall: number, corner = 0): Body {
  const block = (w: number, d: number, r: number, from: number) => {
    const plain = keep(kernel.CrossSection.square([w - 2 * r, d - 2 * r], true));
    const sec = r > 0 ? keep(plain.offset(r, "Round", 2, 64)) : plain;
    return keep(keep(keep(sec.extrude(30)).rotate([-90, 0, 0])).translate([0, from, 0]));
  };
  return keep(block(80, 60, corner, 0).subtract(block(80 - 2 * wall, 60 - 2 * wall, Math.max(0, corner - wall), wall)));
}

function finished(body: Body, made: Made): Body {
  let solid = body;
  for (const part of [made.gasket?.rim, made.magnets?.posts]) if (part) solid = keep(solid.add(part));
  for (const post of made.magnets?.postParts ?? []) {
    const plain = post.kind === "box"
      ? keep(kernel.Manifold.cube([post.width, post.height, post.depth], true))
      : keep(keep(kernel.Manifold.cylinder(post.height, post.width / 2, post.width / 2, 48, true)).rotate([-90, 0, 0]));
    solid = keep(solid.add(keep(keep(plain.rotate([0, post.rotation, 0])).translate([post.x, post.elevation + post.height / 2, post.z]))));
  }
  for (const pocket of made.magnets?.pockets ?? []) {
    solid = keep(solid.subtract(keep(keep(keep(kernel.Manifold.cylinder(pocket.height, pocket.diameter / 2, pocket.diameter / 2, 48)).rotate([-90, 0, 0])).translate([pocket.x, pocket.elevation, pocket.z]))));
  }
  return keep(solid.subtract(made.gasket!.groove));
}

function atY(solid: Body, y: number) {
  return keep(keep(solid.rotate([90, 0, 0])).slice(y));
}

function closedRingsAt(solid: Body, y: number) {
  const rim = atY(solid, y);
  const thin = keep(rim.offset(-(LID_GASKET_WALL / 2 - 0.05), "Round", 2, 32)).decompose().map(keep);
  return thin.filter((piece) => piece.numContour() >= 2).length;
}

function make(body: Body, given: Partial<LidOptions>): Made {
  const res = lidForSolid(kernel, body, normalizeLidOptions({ gasket: true, ...given }));
  if ("error" in res) throw new Error(res.error.code);
  [res.lid, res.gasket?.groove, res.gasket?.rim, res.gasket?.ring, res.magnets?.posts].forEach((s) => s && keep(s));
  return res;
}

describe("audit gp30-02: gasket on leaning walls and magnet corner posts", () => {
  it("keeps the gasket groove inside inward-tapering outer walls without breaching the side", { timeout: 15_000 }, () => {
    const pot = taperedPot(15, 25, 30, 2);
    const made = make(pot, { gasketDepth: 4 });
    const solid = finished(pot, made);
    // Groove below the rim must not break through the tapered exterior wall.
    const belowRim = keep(kernel.Manifold.cube([200, 29.9, 200], true).translate([0, 29.9 / 2, 0]));
    const grooveBelow = keep(made.gasket!.groove.intersect(belowRim));
    expect(keep(grooveBelow.subtract(keep(pot.hull()))).volume()).toBeLessThan(1e-3);
    expect(solid.decompose().map(keep).length).toBe(1);
    expect(closedRingsAt(solid, 29.6)).toBe(2);
    expect(closedRingsAt(solid, 26.2)).toBe(2);
  });

  it("joins the thickened gasket rim cleanly onto outward-tapering walls without shattering into shards", { timeout: 15_000 }, () => {
    const pot = taperedPot(35, 20, 30, 2);
    const made = make(pot, { gasketDepth: 1.6 });
    const solid = finished(pot, made);
    expect(solid.decompose().map(keep).length).toBe(1);
    expect(closedRingsAt(solid, 29.6)).toBe(2);
    expect(closedRingsAt(solid, 28.55)).toBe(2);
    expect(keep(made.gasket!.rim!.subtract(keep(pot.hull()))).volume()).toBeLessThan(1e-3);
  });

  it("keeps straight-walled boxes and large corner magnets intact with closed rims and printable slopes", { timeout: 15_000 }, () => {
    const box = openBox(2, 4);
    const made = make(box, { magnets: true, magnetDiameter: 10, magnetHeight: 3, thickness: 4 });
    const solid = finished(box, made);
    expect(solid.decompose().map(keep).length).toBe(1);
    expect(closedRingsAt(solid, 29.6)).toBe(2);
    expect(made.gasket!.ring.genus()).toBe(1);
    // Every magnet pocket stays clear of the gasket groove by at least LID_GASKET_WALL.
    const grooveSlice = keep(new kernel.CrossSection(atY(made.gasket!.groove, 29.6).toPolygons().slice(), "Positive"));
    for (const pocket of made.magnets!.pockets) {
      const hole = keep(keep(kernel.CrossSection.circle(pocket.diameter / 2 + LID_GASKET_WALL, 48)).translate([pocket.x, -pocket.z]));
      expect(keep(grooveSlice.intersect(hole)).area()).toBeLessThan(0.01);
    }
  });
});
