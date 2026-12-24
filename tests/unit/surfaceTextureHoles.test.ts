import manifoldModule from "manifold-3d";
import { describe, expect, it } from "vitest";
import {
  applySurfaceTexture,
  createSurfaceTextureSession,
  insideToScreenPositions,
  normalizeSurfaceTexture,
  surfaceTextureAsMade,
  surfaceTextureToChange,
  type SurfaceTextureResult,
  type SurfaceTextureSettings,
} from "@/lib/surfaceTexture";
import { holeInsideFaces } from "@/lib/surfaceTextureHoles";
import { prepareSurfaceBase, surfaceMeshReport } from "@/lib/surfaceTextureMesh";

type Vec3 = [number, number, number];
const SMALL = { maxTriangles: 200_000 };
const COARSE = { maxTriangles: 30_000 };
const HOLE = 4, THICK = 32, WIDE = 24;

/**
 * An upright block (inside frame, y up), THICK along x, with a round hole through it along x: `mouth` makes it wider at the
 * front, over 2 mm (a countersink), `floor` ends it that far behind the front, `slant` shifts it up by that much on its way
 * from the front to the back, straight at the middle.
 */
function slabWithHole({ mouth = HOLE, floor = 0, slant = 0, n = 48 } = {}): number[] {
  const out: number[] = [];
  const put = (x: number, a: number, r: number): Vec3 => [x, WIDE / 2 + r * Math.cos(a), r * Math.sin(a)];
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  const angle = (k: number) => (2 * Math.PI * k) / n;
  const rim = (x: number, k: number) => put(x, angle(k), WIDE / 2 / Math.max(Math.abs(Math.cos(angle(k))), Math.abs(Math.sin(angle(k)))));
  const ring = (x: number, r: number, k: number): Vec3 => {
    const [at, y, z] = put(x, angle(k), r);
    return [at, y + slant * (0.5 - x / THICK), z];
  };
  const deep = floor ? THICK - floor : 0;
  for (let k = 0; k < n; k += 1) {
    quad(ring(THICK, mouth, k), rim(THICK, k), rim(THICK, k + 1), ring(THICK, mouth, k + 1));
    quad(rim(THICK, k), rim(0, k), rim(0, k + 1), rim(THICK, k + 1));
    quad(ring(THICK, mouth, k + 1), ring(THICK - 2, HOLE, k + 1), ring(THICK - 2, HOLE, k), ring(THICK, mouth, k));
    quad(ring(THICK - 2, HOLE, k + 1), ring(deep, HOLE, k + 1), ring(deep, HOLE, k), ring(THICK - 2, HOLE, k));
    if (floor) {
      out.push(...put(deep, 0, 0), ...ring(deep, HOLE, k), ...ring(deep, HOLE, k + 1));
      out.push(...put(0, 0, 0), ...rim(0, k + 1), ...rim(0, k));
    } else quad(ring(0, HOLE, k), ring(0, HOLE, k + 1), rim(0, k + 1), rim(0, k));
  }
  return out;
}

function expectClosed(result: SurfaceTextureResult) {
  expect(surfaceMeshReport(result.indices, result.vertices.length / 3)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
}

/** How far the points well inside the block leave the hole's own side, mm at most (its sides are 48 flats). */
function offTheHole(result: SurfaceTextureResult, slant = 0) {
  let most = 0;
  for (const i of new Set(result.indices)) {
    const [x, y, z] = [0, 1, 2].map((k) => result.vertices[i * 3 + k]);
    const r = Math.hypot(y - slant * (0.5 - x / THICK) - WIDE / 2, z);
    if (x > 1 && x < THICK - 1 && r < HOLE + 1.5) most = Math.max(most, r - HOLE, HOLE * Math.cos(Math.PI / 48) - r);
  }
  return most;
}
const spread = (result: SurfaceTextureResult) => Math.max(...Array.from(new Set(result.indices), (i) => result.vertices[i * 3])) - THICK;

describe("a raised pattern leaves the inside faces of a hole smooth", () => {
  it("in a wall thicker than twice the run-out, where it bulged into the hole", () => {
    const session = createSurfaceTextureSession(slabWithHole());
    for (const [pattern, direction] of [["knurl", "outward"], ["knurl", "both"], ["honeycomb", "outward"], ["cells", "both"], ["bricks", "outward"], ["hammered", "outward"]] as const) {
      const settings: Partial<SurfaceTextureSettings> = { pattern, direction };
      const result = session.apply(settings, COARSE);
      expectClosed(result);
      expect(offTheHole(result), `${pattern} ${direction}`).toBeLessThan(1e-3);
      expect(spread(result), `${pattern} ${direction}`).toBeGreaterThan(0.15);
      expect(offTheHole(session.apply({ ...settings, asIn1213: true }, COARSE)), `${pattern} ${direction} as it was`).toBeGreaterThan(0.1);
    }
  }, 120_000);

  it("in a slanted hole as well, all the way through", () => {
    const slant = 8;
    const session = createSurfaceTextureSession(slabWithHole({ slant }));
    for (const [pattern, direction] of [["knurl", "outward"], ["cells", "both"], ["bricks", "outward"]] as const) {
      const result = session.apply({ pattern, direction, projection: "auto" }, COARSE);
      expectClosed(result);
      expect(offTheHole(result, slant), `${pattern} ${direction}`).toBeLessThan(1e-3);
      expect(spread(result), `${pattern} ${direction}`).toBeGreaterThan(0.15);
    }
  }, 120_000);

  it("but not where the pattern was asked for: the inner walls, all round, picked faces", () => {
    const session = createSurfaceTextureSession(slabWithHole());
    const raised: Partial<SurfaceTextureSettings> = { pattern: "knurl", direction: "outward" };
    // The bore's own face, picked by a point on its floor (inside frame, y up).
    const bore = { at: [0.9, (WIDE / 2 - HOLE) / WIDE, 0.5] as Vec3, normal: [0, 1, 0] as Vec3 };
    for (const settings of [{ inside: true }, { projection: "allRound" as const }, { faces: [bore] }]) {
      const result = session.apply({ ...raised, ...settings }, SMALL);
      expectClosed(result);
      expect(offTheHole(result), JSON.stringify(settings)).toBeGreaterThan(0.2);
    }
  }, 60_000);

  it("keeps it there where the texture of a design saved before is laid on again unasked", () => {
    const body = slabWithHole();
    const saved = { ...normalizeSurfaceTexture({ pattern: "knurl", direction: "outward" }) } as Partial<SurfaceTextureSettings>;
    delete saved.asIn1213;
    const again = surfaceTextureAsMade(saved as SurfaceTextureSettings);
    // Saved with 1.213.0: the slope at the edge is there already.
    expect([again.knurlLines, again.easedRunOut, again.asIn1213]).toEqual([false, false, true]);
    // As many triangles as it had, and the points where they were.
    const result = applySurfaceTexture(body, normalizeSurfaceTexture(again), SMALL);
    expect([result.indices.length / 3, Math.round(result.vertices.reduce((sum, x) => sum + Math.abs(x), 0))]).toEqual([13198, 859925]);
    expect(surfaceTextureAsMade(normalizeSurfaceTexture({ pattern: "knurl" })).asIn1213).toBe(false);
    expect(surfaceTextureToChange(again).asIn1213).toBe(false);
  }, 60_000);
});

/** How far the points in the first `fade` mm round the hole's mouth stand over the slope rising from it, mm at most, and the highest there. */
function overTheSlope(result: SurfaceTextureResult, fade: number, depth: number) {
  let over = 0, most = 0;
  for (const i of new Set(result.indices)) {
    const [x, y, z] = [0, 1, 2].map((k) => result.vertices[i * 3 + k]);
    const away = Math.hypot(y - WIDE / 2, z) - HOLE * Math.cos(Math.PI / 48);
    if (x < THICK - 0.01 || away > 0.95 * fade) continue;
    over = Math.max(over, x - THICK - (depth * Math.max(0, away)) / fade);
    most = Math.max(most, x - THICK);
  }
  return { over, most };
}

describe("every raised pattern ends under a slope rising from the edge", () => {
  it("cells, bricks, tiles, rope and the rest, as knurling did already", () => {
    const session = createSurfaceTextureSession(slabWithHole());
    const depth = 1, fade = 2;
    const before: string[] = [];
    for (const pattern of ["cells", "bricks", "squares", "triangles", "rope", "weave", "siding", "timber", "stones", "hammered"] as const) {
      const settings: Partial<SurfaceTextureSettings> = { pattern, direction: "outward", depth, fade };
      const result = session.apply(settings, COARSE);
      expectClosed(result);
      const { over, most } = overTheSlope(result, fade, depth);
      // A brick's or a tile's long triangles take the round edge in chords.
      expect(over, pattern).toBeLessThan(0.07);
      expect(most, `${pattern} is there`).toBeGreaterThan(0.3);
      if (overTheSlope(session.apply({ ...settings, asIn1213: true }, COARSE), fade, depth).over > 0.085) before.push(pattern);
    }
    // As they were, eased down in a curve, they stood over it.
    expect(before.length).toBeGreaterThanOrEqual(6);
  }, 300_000);

  it("all round too", () => {
    const session = createSurfaceTextureSession(slabWithHole());
    const depth = 0.6, fade = 1;
    for (const pattern of ["knurl", "cells", "squares"] as const) for (const direction of ["outward", "both"] as const) {
      // All round asked for lays it in the hole as well: there the slope starts at the hole's edge only with the hole kept smooth.
      const result = session.apply({ pattern, direction, depth, fade, projection: "auto" }, COARSE);
      expect(result.stats.projection).toBe("allRound");
      expectClosed(result);
      expect(overTheSlope(result, fade, direction === "both" ? depth / 2 : depth).over, `${pattern} ${direction}`).toBeLessThan(0.02);
    }
  }, 120_000);
});

describe("bricks out of the body", () => {
  /** How much of the front's area lies at the top and how much at the bottom of the relief (each within a tenth of its depth), away from its edges. */
  const levels = (result: SurfaceTextureResult, [low, high]: [number, number]) => {
    const { vertices: v, indices } = result;
    let top = 0, bottom = 0, all = 0;
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((d) => v[indices[t + k] * 3 + d]));
      const middle = [0, 1, 2].map((d) => (a[d] + b[d] + c[d]) / 3);
      if (middle[0] < THICK - 1 || Math.abs(middle[2]) > 9 || Math.abs(middle[1] - WIDE / 2) > 9 || Math.hypot(middle[1] - WIDE / 2, middle[2]) < HOLE + 2) continue;
      const area = Math.abs((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])) / 2;
      const at = (middle[0] - THICK - low) / (high - low);
      all += area;
      if (at > 0.9) top += area;
      if (at < 0.1) bottom += area;
    }
    return { top: top / all, bottom: bottom / all };
  };

  it("stand out, the joints low, as they do cut into it", () => {
    const session = createSurfaceTextureSession(slabWithHole());
    const laid: Partial<SurfaceTextureSettings> = { pattern: "bricks", depth: 0.6, spacing: 8, brickHeight: 3, brickJoint: 0.6 };
    const spans = { inward: [-0.6, 0], outward: [0, 0.6], both: [-0.3, 0.3] } as const;
    for (const direction of ["inward", "outward", "both"] as const) {
      const result = session.apply({ ...laid, direction }, SMALL);
      expectClosed(result);
      const { top, bottom } = levels(result, [...spans[direction]]);
      expect(top, direction).toBeGreaterThan(0.6);
      expect(bottom, direction).toBeLessThan(0.25);
      // A design saved before keeps the joints it raised; cut in nothing was to turn over.
      const saved = levels(session.apply({ ...laid, direction, asIn1213: true }, SMALL), [...spans[direction]]);
      if (direction === "inward") expect(saved).toEqual({ top, bottom });
      else expect(saved.bottom, direction).toBeGreaterThan(0.6);
    }
  }, 60_000);

  it("laid unevenly, each stand a little less high by its own amount", () => {
    const result = applySurfaceTexture(slabWithHole(), { pattern: "bricks", direction: "outward", depth: 0.6, spacing: 8, brickHeight: 3, brickJoint: 0.6, brickVary: 1 }, SMALL);
    expectClosed(result);
    const { top, bottom } = levels(result, [0, 0.6]);
    expect(top).toBeLessThan(0.4);
    expect(bottom).toBeLessThan(0.25);
  }, 60_000);
});

describe("the inside faces of a hole", () => {
  /** The faces found, as how many there are for each stretch along x and each way they look. */
  const found = (body: number[]) => {
    const inside = holeInsideFaces(prepare(body), 30);
    if (!inside) return null;
    const base = prepare(body);
    const at: Vec3[] = [];
    inside.forEach((yes, f) => {
      if (yes) at.push([0, 1, 2].map((k) => [0, 1, 2].reduce((sum, c) => sum + base.vertices[base.indices[f * 3 + c] * 3 + k] / 3, 0)) as Vec3);
    });
    return at;
  };
  const prepare = (body: number[]) => prepareSurfaceBase(insideToScreenPositions(body));

  it("are its sides with the countersink, without its floor", () => {
    expect(found(slabWithHole())!.length).toBe(4 * 48);
    const sunk = found(slabWithHole({ mouth: 7 }))!;
    expect(sunk.filter(([x]) => x > THICK - 2).length).toBe(2 * 48);
    expect(sunk.length).toBe(4 * 48);
    const blind = found(slabWithHole({ floor: 6 }))!;
    expect(blind.length).toBe(4 * 48);
    expect(blind.every(([x]) => x > THICK - 6 + 0.5)).toBe(true);
  });

  it("are the whole of it however far it is slanted, with a countersink or a floor", () => {
    for (const slant of [1, 4, 8, 12, -12]) for (const shape of [{}, { mouth: 5 }, { floor: 26 }]) {
      const sides = found(slabWithHole({ slant, ...shape }));
      expect(sides?.length, `${slant} ${JSON.stringify(shape)}`).toBe(4 * 48);
    }
  });

  it("are the slanted bore too where the mouth has a splinter leaning another way", () => {
    for (const shape of [{ slant: 8 }, { slant: 12, floor: 26 }]) {
      const body = slabWithHole(shape), on = (k: number) => body.slice(k, k + 3);
      // The first side with two corners at the mouth: a point 5 thousandths of a millimetre behind its edge, a hair off its plane.
      const at = [...Array(body.length / 9).keys()].map((t) => t * 9).find((t) => {
        const front = [0, 3, 6].filter((k) => body[t + k] === THICK);
        return front.length === 2 && front.every((k) => Math.hypot(body[t + k + 1] - WIDE / 2 + shape.slant / 2, body[t + k + 2]) < HOLE + 0.1);
      })!;
      const first = [0, 3, 6].find((k) => body[at + k] === THICK && body[at + ((k + 3) % 9)] === THICK)!;
      const [p, q, r] = [0, 3, 6].map((k) => on(at + ((first + k) % 9)));
      const middle = p.map((x, k) => (x + q[k]) / 2), off = Math.hypot(...r.map((x, k) => x - middle[k]));
      const near = middle.map((x, k) => x + (0.005 * (r[k] - x)) / off + (k ? (3e-4 * ((k === 1 ? WIDE / 2 - shape.slant / 2 : 0) - x)) / HOLE : 0));
      body.splice(at, 9, ...p, ...q, ...near, ...q, ...r, ...near, ...r, ...p, ...near);
      expect(found(body)?.length, JSON.stringify(shape)).toBeGreaterThanOrEqual(4 * 48 + 1);
    }
  });

  it("are a slanted bore out across an edge as well, but no face outside: a cup's wall, a groove it meets", async () => {
    const kernel = await manifoldModule();
    kernel.setup();
    const cylinder = (height: number, low: number, high = low) => kernel.Manifold.cylinder(height, low, high, 48, true);
    const block = kernel.Manifold.cube([60, 60, 30], true);
    // Of the faces whose corners all lie where `at` says so: how many there are and how many are in a hole.
    const where = (body: typeof block, at: (p: Vec3) => boolean) => {
      const { numProp, triVerts, vertProperties } = body.getMesh();
      const base = prepareSurfaceBase(Float64Array.from(Array.from(triVerts, (i) => [0, 1, 2].map((k) => vertProperties[i * numProp + k])).flat()));
      const inside = holeInsideFaces(base, 30);
      let all = 0, smooth = 0;
      for (let f = 0; f * 3 < base.indices.length; f += 1) {
        if (![0, 1, 2].every((c) => at([0, 1, 2].map((k) => base.vertices[base.indices[f * 3 + c] * 3 + k]) as Vec3))) continue;
        all += 1;
        if (inside?.[f]) smooth += 1;
      }
      return { all, smooth };
    };
    // `away` mm from an axis along `way` through `on`.
    const round = (body: typeof block, on: Vec3, way: Vec3, away: number) => where(body, (p) => {
      const d = on.map((o, k) => p[k] - o);
      return Math.abs(Math.hypot(d[1] * way[2] - d[2] * way[1], d[2] * way[0] - d[0] * way[2], d[0] * way[1] - d[1] * way[0]) - away) < 1e-3;
    });
    // Slanted by 40 degrees: out where the back meets the side.
    const turn = (40 * Math.PI) / 180;
    const along: Vec3 = [Math.sin(turn), 0, Math.cos(turn)];
    const across = round(block.subtract(cylinder(160, 4).rotate([0, 40, 0]).translate([-15, 0, 0])), [-15, 0, 0], along, 4);
    expect(across.all).toBeGreaterThan(90);
    expect(across.smooth).toBe(across.all);

    // From a stud standing in a cup out across the cup's lower edge: the cup's edge parts the stud from the wall outside.
    const cup = cylinder(30, 25).subtract(cylinder(10, 20).translate([0, 0, 10])).add(cylinder(10.5, 10).translate([0, 0, 9.75]));
    const drilled = cup.subtract(cylinder(120, 3).rotate([0, 40, 0]).translate([-12.5, 0, 0]));
    const bore = round(drilled, [-12.5, 0, 0], along, 3);
    expect(bore.all).toBeGreaterThan(90);
    expect(bore.smooth).toBe(bore.all);
    const outer = round(drilled, [0, 0, 0], [0, 0, 1], 25);
    expect(outer.all).toBeGreaterThan(90);
    expect(outer.smooth).toBe(0);

    // Down a slanted strut under a flange, a little wider than the strut one way: it breaks out through the strut's walls.
    const strut = kernel.Manifold.cube([10.6, 9.5, 120], true).rotate([0, 40, 0]).trimByPlane([0, 0, 1], -15).trimByPlane([0, 0, -1], -9.5);
    const flange = kernel.Manifold.cube([60, 40, 6], true).translate([0, 0, 12]).add(strut).subtract(cylinder(160, 5).rotate([0, 40, 0]));
    for (const wall of [(p: Vec3) => Math.abs(Math.abs(p[1]) - 4.75) < 1e-3, (p: Vec3) => Math.abs(Math.abs(p[0] * along[2] - p[2] * along[0]) - 5.3) < 1e-3]) {
      const outside = where(flange, wall);
      expect(outside.all).toBeGreaterThan(3);
      expect(outside.smooth).toBe(0);
    }

    // A groove in the top, open by less than half its width: the bore from below ends in it across its edge.
    for (const height of [12, 15]) {
      const grooved = block.subtract(cylinder(80, 8).rotate([90, 0, 0]).translate([0, 0, height])).subtract(cylinder(120, 4).rotate([0, 40, 0]));
      const groove = round(grooved, [0, 0, height], [0, 1, 0], 8);
      expect(groove.all).toBeGreaterThan(40);
      expect(groove.smooth).toBe(0);
    }
  });

  it("are not a flat top on a slope, a boss on a wall or a notch open at one side", () => {
    // A cone's stump with a gentle slope; a disc with a stud on it; a block with a slot from front to back in its top.
    const turned = (profile: [number, number][], n = 48) => {
      const out: number[] = [];
      const at = ([r, y]: [number, number], k: number): Vec3 => [r * Math.cos((2 * Math.PI * k) / n), y, r * Math.sin((2 * Math.PI * k) / n)];
      for (let k = 0; k < n; k += 1) for (let i = 0; i + 1 < profile.length; i += 1) {
        const [a, b] = [profile[i], profile[i + 1]];
        if (a[0] > 0) out.push(...at(a, k), ...at(b, k), ...at(a, k + 1));
        if (b[0] > 0) out.push(...at(b, k), ...at(b, k + 1), ...at(a, k + 1));
      }
      return out;
    };
    expect(found(turned([[0, 0], [20, 0], [8, 6], [0, 6]]))).toBeNull();
    expect(found(turned([[0, 0], [20, 0], [20, 5], [8, 5], [8, 12], [0, 12]]))).toBeNull();
    const outline: [number, number][] = [[0, 0], [20, 0], [20, 10], [14, 10], [14, 4], [6, 4], [6, 10], [0, 10]];
    const notch: number[] = [];
    const faces: [number, number, number][] = [[0, 1, 5], [1, 4, 5], [1, 2, 4], [2, 3, 4], [0, 5, 6], [0, 6, 7]];
    for (const [a, b, c] of faces) {
      notch.push(...outline[a], 8, ...outline[b], 8, ...outline[c], 8);
      notch.push(...outline[a], 0, ...outline[c], 0, ...outline[b], 0);
    }
    outline.forEach(([x, y], k) => {
      const [u, w] = outline[(k + 1) % outline.length];
      notch.push(x, y, 0, u, w, 0, u, w, 8, x, y, 0, u, w, 8, x, y, 8);
    });
    expect(found(notch)).toBeNull();
  });
});
