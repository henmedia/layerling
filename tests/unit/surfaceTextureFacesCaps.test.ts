import { describe, expect, it } from "vitest";
import {
  applySurfaceTexture,
  insideToScreenPositions,
  normalizeSurfaceTexture,
  surfaceFalloff,
  surfaceTextureValueAt,
  type SurfaceTextureLayout,
} from "@/lib/surfaceTexture";
import { mergeFlatPoints, prepareSurfaceBase, subdivide, surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { box, closed, cylinder, usedPoints, type SurfaceTextureResult } from "./helpers/surfaceTextureFacesHarness";

/*
 * Surface texture smooth-face coarseness and round-cap rings / direction.
 * Kept in its own file so it runs in parallel with surfaceTextureFaces.test.ts.
 */

describe("faces that stay smooth stay coarse", () => {
  it("keep the smooth top and bottom of a box with bumps at a few triangles", () => {
    // Each face on its own, bumps near the border are left off whole; along the outline they run up to the rims, whose
    // points the top and bottom take in.
    for (const [projection, most] of [["allRound", 200], ["auto", 1000]] as const) {
      const result = applySurfaceTexture(box(40, 40, 40), { pattern: "bumps", projection });
      expect(closed(result)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
      let flat = 0;
      for (let t = 0; t < result.indices.length; t += 3) {
        const ys = [0, 1, 2].map((k) => result.vertices[result.indices[t + k] * 3 + 1]);
        if (ys.every((y) => Math.abs(y - 40) < 1e-9) || ys.every((y) => Math.abs(y) < 1e-9)) flat += 1;
      }
      expect(flat, projection).toBeLessThan(most);
    }
  }, 60_000);

  it("merge points inside flat pieces and along straight creases, without moving any", () => {
    // A cylinder's mantle and caps cut into a fine grid: every facet flat, the creases between them straight.
    const base = prepareSurfaceBase(insideToScreenPositions(cylinder(15, 30, 32)));
    const fine = subdivide(base, 1, 1e6);
    const merged = mergeFlatPoints(fine.vertices, fine.indices);
    expect(merged.merged).toBeGreaterThan(0);
    expect(surfaceMeshReport(merged.indices, fine.vertices.length / 3)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
    // Back to about as coarse as it came in: 32 facets of two, two fans of 32 (each kept point of the rims adds a few).
    expect(merged.indices.length / 3).toBeLessThan(fine.indices.length / 3 / 20);
    // The same volume, so nothing moved out of its surface.
    const volume = (I: Uint32Array) => {
      let sum = 0;
      const v = fine.vertices;
      for (let t = 0; t < I.length; t += 3) {
        const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
        sum += v[a] * (v[b + 1] * v[c + 2] - v[b + 2] * v[c + 1]) - v[a + 1] * (v[b] * v[c + 2] - v[b + 2] * v[c]) + v[a + 2] * (v[b] * v[c + 1] - v[b + 1] * v[c]);
      }
      return sum / 6;
    };
    expect(volume(merged.indices)).toBeCloseTo(volume(fine.indices), 6);
  });
});

describe("round tops in rings, and the direction on top and bottom", () => {
  it("lay grooves on a round top in rings round the middle, picked or not kept smooth", () => {
    // With the mantle grooved too, the edge kept sharp: its slanted grooves would run on over the top (see capEdge).
    for (const settings of [{ faces: ["top"] }, { topFree: 0, capEdge: "sharp" }]) {
      const result = applySurfaceTexture(cylinder(15, 30, 96, true), { pattern: "grooves", ...settings });
      expect(closed(result)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
      const P = result.stats.spacing;
      let inGroove = 0;
      for (const [x, y, z] of usedPoints(result)) {
        const r = Math.hypot(x, z);
        if (y < 25 || r > 13) continue;
        // Pointed grooves 0.6 deep, the share 0.6 of the spacing wide, their middles half a spacing apart from the middle out.
        const t = r / P;
        const expected = 0.6 * surfaceFalloff(Math.abs(t - Math.floor(t) - 0.5) / 0.3, "pointed");
        expect(30 - y).toBeCloseTo(expected, 2);
        if (expected > 0.5) inGroove += 1;
      }
      expect(inGroove).toBeGreaterThan(100);
    }
  }, 120_000);

  it("close rope and knitting in rings round the middle, and leave the mantle as it was", () => {
    const layout: SurfaceTextureLayout = { projection: "cylinder", period: 3, cell: 6, around: 21, angle: 0, center: [0, 0], radius: 20, rMin: 20, rMax: 20, flatCaps: true };
    for (const pattern of ["rope", "knit"]) {
      const s = normalizeSurfaceTexture({ pattern, projection: "cylinder", axis: "z" });
      const top = (r: number, a: number) => surfaceTextureValueAt(r * Math.cos(a), r * Math.sin(a), 30, 0, 0, 1, s, layout);
      let across = 0, round = 0;
      for (let r = 0.5; r < 19; r += 0.37) {
        // No seam where the angle comes round.
        expect(top(r, Math.PI - 1e-9), `${pattern} at ${r}`).toBeCloseTo(top(r, -Math.PI + 1e-9), 6);
        across = Math.max(across, Math.abs(top(r + 0.5, 0.3) - top(r, 0.3)));
        round = Math.max(round, Math.abs(top(r, 0.3) - top(r, 0.3 + 2 / r)));
      }
      // It changes both outwards (the rings) and round (strands, stitches).
      expect(across).toBeGreaterThan(0.3);
      expect(round).toBeGreaterThan(0.3);
      const mantle = surfaceTextureValueAt(20, 0, 15, 1, 0, 0, s, layout);
      expect(mantle).toBeCloseTo(surfaceTextureValueAt(20, 0, 15, 1, 0, 0, s, { ...layout, flatCaps: false }), 12);
    }
  });

  it("refine a round top given in long strips into well-shaped triangles, not slivers", () => {
    // Halving alone kept the strips' shape: rope made 81 000 triangles on this top and knitting 259 000, frayed along them.
    for (const [pattern, most] of [["rope", 50_000], ["knit", 150_000]] as const) {
      const result = applySurfaceTexture(cylinder(20, 30, 96, true), { pattern, faces: ["top"] });
      expect(closed(result)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
      expect(result.indices.length / 3, pattern).toBeLessThan(most);
      expect(usedPoints(result).filter(([, y]) => y > 30.2).length, pattern).toBeGreaterThan(1000);
    }
  }, 120_000);

  it("turn the pattern on the faces seen along the axis, and only there", () => {
    const layout: SurfaceTextureLayout = { projection: "allRound", period: 6, cell: 6, around: null, angle: 30, center: [0, 0], radius: 20, rMin: 20, rMax: 20 };
    for (const pattern of ["rope", "knit", "bumps", "grooves", "weave"]) {
      for (const projection of ["allRound", "flat"]) {
        const s = normalizeSurfaceTexture({ pattern, projection, axis: "z" });
        const turned = { ...s, faceTurn: 90 };
        for (const [x, y] of [[1.3, 2.9], [-7.1, 4.4], [12.5, -3.3]]) {
          // A quarter turn counterclockwise seen from above: what lay at (y, -x) now lies at (x, y).
          expect(surfaceTextureValueAt(x, y, 30, 0, 0, 1, turned, layout), `${pattern} ${projection}`).toBeCloseTo(surfaceTextureValueAt(y, -x, 30, 0, 0, 1, s, layout), 9);
          if (projection === "allRound") expect(surfaceTextureValueAt(20, x, y, 1, 0, 0, turned, layout)).toBe(surfaceTextureValueAt(20, x, y, 1, 0, 0, s, layout));
        }
      }
    }
  });

  it("run a pattern standing out right up to the edge, over a finely refined run-out", () => {
    // Rope 3 mm high came down over a few long triangles at the edge, frayed; it runs out over the fade (1 mm) up to the
    // edge, which stays where it was: under a slope, flat as it is, in a saved design as made up to 1.213.0 over a fine grid.
    for (const asIn1213 of [false, true]) for (const [name, input, onTop] of [
      ["box", box(40, 30, 40), (x: number, z: number) => 20 - Math.max(Math.abs(x), Math.abs(z))],
      ["cylinder", cylinder(20, 30, 96, true), (x: number, z: number) => 20 - Math.hypot(x, z)],
    ] as const) {
      const result = applySurfaceTexture(input, { pattern: "rope", faces: ["top"], asIn1213 });
      expect(closed(result)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
      const v = result.vertices, I = result.indices;
      let nearEdge = 0;
      for (const [x, y, z] of usedPoints(result)) {
        if (y < 29.9) continue;
        const edge = onTop(x, z);
        if (edge < 0.02) expect(y - 30, `${name} on the edge`).toBeLessThan(0.05);
        // No point over the slope (its height over the fade, a cylinder's edge taken in chords).
        if (!asIn1213 && edge > 0 && edge < 1) expect(y - 30, name).toBeLessThan(3 * edge + 0.1);
        // Just past the run-out the rope stands high (round a cylinder its rings lie as they fall at the rim).
        if (edge > 1 && edge < 2) nearEdge = Math.max(nearEdge, y - 30);
      }
      expect(nearEdge, name).toBeGreaterThan(2);
      if (!asIn1213) continue;
      // In the run-out the triangles are about a quarter of the fade across (the grid elsewhere: 0.8 mm).
      let inRunOut = 0;
      for (let t = 0; t < I.length; t += 3) {
        const p = [0, 1, 2].map((k) => [v[I[t + k] * 3], v[I[t + k] * 3 + 1], v[I[t + k] * 3 + 2]]);
        if (p.some(([, y]) => y < 29.9)) continue;
        const middle = onTop((p[0][0] + p[1][0] + p[2][0]) / 3, (p[0][2] + p[1][2] + p[2][2]) / 3);
        if (middle < 0.1 || middle > 0.9) continue;
        inRunOut += 1;
        for (let k = 0; k < 3; k += 1) {
          const [a, b] = [p[k], p[(k + 1) % 3]];
          expect(Math.hypot(a[0] - b[0], a[2] - b[2]), name).toBeLessThan(0.4);
        }
      }
      expect(inRunOut, name).toBeGreaterThan(500);
    }
  }, 120_000);

  it("run rope on a box's top along the front edge, and turned along the side edge", () => {
    /** How much the top's height changes from row to row of 1 mm across `axis` (0: x, 2: z), averaged along it. */
    const rowSpread = (result: SurfaceTextureResult, axis: 0 | 2) => {
      const rows = new Map<number, number[]>();
      for (const p of usedPoints(result)) {
        if (p[1] < 39 || Math.abs(p[0]) > 15 || Math.abs(p[2]) > 15) continue;
        const key = Math.floor(p[axis]);
        rows.set(key, [...(rows.get(key) ?? []), p[1]]);
      }
      const means = [...rows.values()].map((ys) => ys.reduce((a, b) => a + b, 0) / ys.length);
      const mean = means.reduce((a, b) => a + b, 0) / means.length;
      return Math.sqrt(means.reduce((a, b) => a + (b - mean) ** 2, 0) / means.length);
    };
    const along = applySurfaceTexture(box(40, 40, 40), { pattern: "rope", faces: ["top"] });
    const turned = applySurfaceTexture(box(40, 40, 40), { pattern: "rope", faces: ["top"], faceTurn: 90 });
    expect(closed(turned)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
    // The rings of rope lie along the front edge (x): rows across z differ, rows across x hardly.
    expect(rowSpread(along, 2)).toBeGreaterThan(2 * rowSpread(along, 0));
    expect(rowSpread(turned, 0)).toBeGreaterThan(2 * rowSpread(turned, 2));
  }, 120_000);
});
