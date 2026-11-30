import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { MOLD_DEFAULTS, moldDieClearance, moldForSolid, normalizeMoldOptions } from "@/lib/moldTool";

/*
 * The relief stamp's height field: the master's top over a grid, and the same grown by the sheet's thickness as a ball
 * rolled over it. The field is read into flat lists and grown node by node outward now; what the punch and the die
 * come out as must not have changed. Each height of both parts is held here against the field worked out the plain
 * way: a height per cell under a text key, and every node looking at every node within the ball's reach.
 */

type Solid = { delete?: () => void };
const kernelPromise = (async () => {
  const manifold = await Module();
  manifold.setup();
  return manifold;
})();
type Kernel = Awaited<typeof kernelPromise>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;
type Keep = <S extends Solid>(value: S) => S;

async function withKernel<T>(run: (kernel: Kernel, keep: Keep) => T) {
  const kernel = await kernelPromise;
  const created: Solid[] = [];
  const keep = <S extends Solid>(value: S) => (created.push(value), value);
  try {
    return run(kernel, keep);
  } finally {
    created.forEach((value) => value.delete?.());
  }
}

const SCENE_TO_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1] as const;
const scene = (body: Body, keep: Keep) => keep(body.rotate([-90, 0, 0]));
const up = (body: Body, keep: Keep) => keep(body.transform([...SCENE_TO_UP] as never));

/** The field the plain way: `node(i, j)` the relief's height at a node, `grown(i, j)` the same grown by `t`. */
function plainField(solid: Body, cell: number, x0: number, y0: number, x1: number, y1: number, bottom: number, t: number) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / cell));
  const ny = Math.max(1, Math.ceil((y1 - y0) / cell));
  const mesh = solid.getMesh();
  const heights = new Map<string, number>();
  const put = (i: number, j: number, z: number) => {
    const key = `${i},${j}`;
    const current = heights.get(key);
    if (current === undefined || z > current) heights.set(key, z);
  };
  const at = (index: number) => {
    const offset = mesh.triVerts[index] * mesh.numProp;
    return [mesh.vertProperties[offset] - x0, mesh.vertProperties[offset + 1] - y0, mesh.vertProperties[offset + 2]];
  };
  for (let index = 0; index < mesh.triVerts.length; index += 3) {
    const [a, b, c] = [at(index), at(index + 1), at(index + 2)];
    for (const point of [a, b, c]) put(Math.floor(point[0] / cell), Math.floor(point[1] / cell), point[2]);
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-9) continue;
    const i0 = Math.floor(Math.min(a[0], b[0], c[0]) / cell);
    const i1 = Math.floor(Math.max(a[0], b[0], c[0]) / cell);
    const j0 = Math.floor(Math.min(a[1], b[1], c[1]) / cell);
    const j1 = Math.floor(Math.max(a[1], b[1], c[1]) / cell);
    for (let i = i0; i <= i1; i += 1) {
      for (let j = j0; j <= j1; j += 1) {
        const x = (i + 0.5) * cell;
        const y = (j + 0.5) * cell;
        const u = ((b[0] - x) * (c[1] - y) - (c[0] - x) * (b[1] - y)) / area;
        const v = ((c[0] - x) * (a[1] - y) - (a[0] - x) * (c[1] - y)) / area;
        const w = 1 - u - v;
        if (u >= -1e-9 && v >= -1e-9 && w >= -1e-9) put(i, j, u * a[2] + v * b[2] + w * c[2]);
      }
    }
  }
  const cellAt = (i: number, j: number) => (i < 0 || j < 0 || i >= nx || j >= ny ? 0 : Math.fround(Math.max(0, (heights.get(`${i},${j}`) ?? bottom) - bottom)));
  const node = (i: number, j: number) => Math.max(cellAt(i - 1, j - 1), cellAt(i, j - 1), cellAt(i - 1, j), cellAt(i, j));
  const reach = Math.ceil(t / cell);
  const grown = (i: number, j: number) => {
    let best = t;
    for (let di = -reach; di <= reach; di += 1) {
      for (let dj = -reach; dj <= reach; dj += 1) {
        const d = Math.hypot(di, dj) * cell;
        if (d > t) continue;
        const ii = i + di;
        const jj = j + dj;
        if (ii < 0 || jj < 0 || ii > nx || jj > ny) continue;
        best = Math.max(best, node(ii, jj) + Math.sqrt(t * t - d * d));
      }
    }
    return Math.fround(best);
  };
  return { nx, ny, y1: y0 + ny * cell, node, grown };
}

/** A part's corners z up, each as a text of its three 32-bit numbers. */
function corners(solid: Body) {
  const mesh = solid.getMesh();
  const out: [number, number, number][] = [];
  // Scene (y up) back to z up: (x, y, z) to (x, -z, y), exact.
  for (let offset = 0; offset < mesh.vertProperties.length; offset += mesh.numProp) out.push([mesh.vertProperties[offset], -mesh.vertProperties[offset + 2], mesh.vertProperties[offset + 1]]);
  return out;
}
const text = (x: number, y: number, z: number) => `${Math.fround(x)},${Math.fround(y)},${Math.fround(z)}`;

/** What the punch's and the die's relief corners must be for a master, and what they are. */
function reliefCorners(kernel: Kernel, keep: Keep, body: Body, material: number) {
  const options = normalizeMoldOptions({ ...MOLD_DEFAULTS, kind: "die", dieMode: "relief", material, pins: false });
  const sceneBody = scene(body, keep);
  const result = moldForSolid(kernel, sceneBody, options, false);
  if (!("parts" in result)) throw new Error(result.error);
  const punch = corners(keep(result.parts.find(({ role }) => role === "punch")!.solid));
  const die = corners(keep(result.parts.find(({ role }) => role === "die")!.solid));

  const master = up(sceneBody, keep);
  const box = master.boundingBox();
  const [bx0, by0, bz0] = box.min;
  const [bx1, by1, bz1] = box.max;
  const c = moldDieClearance("relief", options.material);
  const b = options.base;
  const top = b + Math.max(0.5, bz1 - bz0);
  const cell = Math.max(0.2, Math.max(bx1 - bx0, by1 - by0) / 220);
  const x0 = bx0 - c - 2 * cell;
  const y0 = by0 - c - 2 * cell;
  const field = plainField(master, cell, x0, y0, bx1 + c + 2 * cell, by1 + c + 2 * cell, bz0, c);
  // The plate's middle front to back, about which the die is mirrored (a margin of 8 all round without pins).
  const middleY = ((by0 - 8) + (by1 + 8)) / 2;
  const punchWanted = new Set<string>();
  const dieWanted = new Set<string>();
  for (let i = 0; i <= field.nx; i += 1) {
    for (let j = 0; j <= field.ny; j += 1) {
      const high = Math.fround(b + field.node(i, j));
      if (high > b + 1e-3) punchWanted.add(text(x0 + i * cell, y0 + j * cell, high));
      const low = Math.fround(top - Math.max(0, field.grown(i, field.ny - j) - c));
      if (low < top - 1e-3) dieWanted.add(text(x0 + i * cell, 2 * middleY - field.y1 + j * cell, low));
    }
  }
  const punchMade = new Set(punch.filter(([, , z]) => z > b + 1e-3).map(([x, y, z]) => text(x, y, z)));
  const dieMade = new Set(die.filter(([, , z]) => z > 1e-3 && z < top - 1e-3).map(([x, y, z]) => text(x, y, z)));
  return { punchWanted, punchMade, dieWanted, dieMade, top, b };
}

const sorted = (set: Set<string>) => [...set].sort();

describe("the relief stamp's height field", () => {
  it("gives the punch and the die of a medallion the heights of the field worked out the plain way", async () => {
    await withKernel((kernel, keep) => {
      const { Manifold } = kernel;
      // A plate 24 x 20 x 2 with a cone, a ball, a slanted bar and a ring on it: flat ground, slopes and steps.
      const body = keep(Manifold.union([
        keep(Manifold.cube([24, 20, 2], true).translate([0, 0, 1])),
        keep(keep(Manifold.cylinder(4, 3.5, 0.4, 40)).translate([-6, 4, 0])),
        keep(keep(Manifold.sphere(2.5, 32)).translate([6, -4, 2])),
        keep(keep(keep(Manifold.cube([9, 1.6, 5], true)).rotate([20, 0, 30])).translate([4, 5, 1.5])),
        keep(keep(keep(Manifold.cylinder(3, 4, 4, 48)).subtract(keep(Manifold.cylinder(4, 2.6, 2.6, 48)))).translate([-6, -5, 0])),
      ]));
      for (const material of [0.5, 1.2]) {
        const { punchWanted, punchMade, dieWanted, dieMade } = reliefCorners(kernel, keep, body, material);
        expect(punchWanted.size).toBeGreaterThan(3000);
        expect(dieWanted.size).toBeGreaterThan(punchWanted.size);
        expect(sorted(punchMade)).toEqual(sorted(punchWanted));
        expect(sorted(dieMade)).toEqual(sorted(dieWanted));
      }
    });
  });

  it("grows a tilted block and a dome with no flat ground the same way", async () => {
    await withKernel((kernel, keep) => {
      const { Manifold } = kernel;
      const tilted = keep(keep(Manifold.cube([14, 9, 4], true)).rotate([14, 22, 31]));
      const dome = keep(keep(keep(Manifold.sphere(30, 96)).translate([0, 0, -26])).intersect(keep(keep(Manifold.cube([16, 16, 10], true)).translate([0, 0, 5]))));
      for (const [body, material] of [[tilted, 0.8], [dome, 2]] as const) {
        const { punchWanted, punchMade, dieWanted, dieMade } = reliefCorners(kernel, keep, body, material);
        expect(punchWanted.size).toBeGreaterThan(1000);
        expect(sorted(punchMade)).toEqual(sorted(punchWanted));
        expect(sorted(dieMade)).toEqual(sorted(dieWanted));
      }
    });
  });

  it("presses a level block as deep into the die as it is high, and no deeper beside it than the ball lets it", async () => {
    await withKernel((kernel, keep) => {
      const { Manifold } = kernel;
      const body = keep(keep(Manifold.cube([12, 10, 3], true)).translate([0, 0, 1.5]));
      const { punchMade, dieMade, top, b } = reliefCorners(kernel, keep, body, 1);
      const heights = (set: Set<string>) => [...set].map((entry) => Number(entry.split(",")[2]));
      // The punch stands 3 high on its plate, nowhere else.
      expect(new Set(heights(punchMade).map((z) => z.toFixed(4)))).toEqual(new Set([(b + 3).toFixed(4)]));
      // The die's cavity is 3 deep over the block and rises to the face within the sheet's thickness beside it.
      const depths = heights(dieMade).map((z) => top - z);
      expect(Math.max(...depths)).toBeCloseTo(3, 4);
      expect(depths.filter((depth) => Math.abs(depth - 3) < 1e-4).length).toBeGreaterThan(2000);
      expect(Math.min(...depths)).toBeGreaterThan(1e-3);
    });
  });
});
