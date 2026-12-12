import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { MOLD_DEFAULTS, moldDieClearance, moldForSolid, normalizeMoldOptions } from "@/lib/moldTool";

/*
 * The relief stamp (Stefan, 11.12.2026: stamp and die of a clean CAD relief came out in steps). A master that nothing
 * hangs over below stands on the stamp's plate as it is; a relief of level steps with upright walls gets its die cut
 * exactly; any other relief is read off at the nodes of a grid, as fine as asked, without growing its edges by a cell,
 * and each cell is split along the diagonal that follows the edge.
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

/** A part's corners z up. */
function corners(solid: Body) {
  const mesh = solid.getMesh();
  const out: [number, number, number][] = [];
  for (let offset = 0; offset < mesh.vertProperties.length; offset += mesh.numProp) out.push([mesh.vertProperties[offset], -mesh.vertProperties[offset + 2], mesh.vertProperties[offset + 1]]);
  return out;
}

/** The punch and the die made of a master (given z up) for a sheet `material` thick. */
function relief(kernel: Kernel, keep: Keep, body: Body, material: number, extra: Record<string, unknown> = {}) {
  const options = normalizeMoldOptions({ ...MOLD_DEFAULTS, kind: "die", dieMode: "relief", material, pins: false, ...extra });
  const result = moldForSolid(kernel, scene(body, keep), options, false);
  if (!("parts" in result)) throw new Error(result.error);
  const punch = keep(result.parts.find(({ role }) => role === "punch")!.solid);
  const die = keep(result.parts.find(({ role }) => role === "die")!.solid);
  const box = body.boundingBox();
  const plate = (box.max[0] - box.min[0] + 16) * (box.max[1] - box.min[1] + 16);
  const c = moldDieClearance("relief", material);
  return { punch, die, b: options.base, c, plate, top: options.base + Math.max(0.5, box.max[2] - box.min[2]) };
}

/** The area of a w x d rectangle grown by `c` all round with round corners. */
const grownRect = (w: number, d: number, c: number) => w * d + 2 * c * (w + d) + Math.PI * c * c;

describe("the relief stamp", () => {
  it("stands a master that nothing hangs over below on the plate as it is", async () => {
    await withKernel((kernel, keep) => {
      const { Manifold } = kernel;
      // A coin: a disc 2 high with a raised ring and a slanted bar on it, nothing overhanging.
      const body = keep(Manifold.union([
        keep(Manifold.cylinder(2, 12, 12, 96)),
        keep(keep(keep(Manifold.cylinder(1.5, 9, 9, 96)).subtract(keep(Manifold.cylinder(1.5, 7.5, 7.5, 96)))).translate([0, 0, 2])),
        keep(keep(keep(Manifold.cube([10, 1.6, 1], true)).rotate([0, 0, 33])).translate([0, 0, 2.5])),
      ]));
      const { punch, b, plate } = relief(kernel, keep, body, 1);
      expect(punch.volume()).toBeCloseTo(plate * b + body.volume(), 1);
      // No grid: the punch has about as many corners as the master and the plate.
      expect(corners(punch).length).toBeLessThan(body.numVert() * 2);
    });
  });

  it("stands a dome without overhang on the plate as it is and works its die out over the grid, finer when asked", async () => {
    await withKernel((kernel, keep) => {
      const { Manifold } = kernel;
      // A dome cut off a large ball: it slopes, so the die cannot be cut in steps, but nothing hangs over.
      const dome = keep(keep(keep(Manifold.sphere(30, 96)).translate([0, 0, -26])).intersect(keep(keep(Manifold.cube([16, 16, 10], true)).translate([0, 0, 5]))));
      const normal = relief(kernel, keep, dome, 1);
      expect(normal.punch.volume()).toBeCloseTo(normal.plate * normal.b + dome.volume(), 1);
      const fine = relief(kernel, keep, dome, 1, { dieDetail: "fine" });
      expect(corners(fine.die).length).toBeGreaterThan(corners(normal.die).length * 2);
      // The die is as deep as the dome is high.
      const depths = corners(normal.die).filter(([, , z]) => z > 1e-3).map(([, , z]) => normal.top - z);
      expect(Math.max(...depths)).toBeCloseTo(4, 2);
    });
  });

  it("does not stand a coin with a chamfered foot on the plate as it is: the chamfer hangs over", async () => {
    await withKernel((kernel, keep) => {
      const { Manifold } = kernel;
      // A disc 2 high whose lowest 0.1 mm narrows by 0.1 mm, too low for cuts a slice apart to see.
      const body = keep(Manifold.union([
        keep(Manifold.cylinder(0.1, 11.9, 12, 96)),
        keep(keep(Manifold.cylinder(1.9, 12, 12, 96)).translate([0, 0, 0.1])),
      ]));
      const { punch } = relief(kernel, keep, body, 1);
      // Over the grid, its foot filled: many more corners than the coin has.
      expect(corners(punch).length).toBeGreaterThan(body.numVert() * 10);
    });
  });

  it("keeps the grid no finer than a 40th of a thick sheet, so a very fine relief for 5 mm sheet stays quick", async () => {
    await withKernel((kernel, keep) => {
      const { Manifold } = kernel;
      const body = keep(Manifold.union([
        keep(keep(Manifold.cube([30, 30, 2], true)).translate([0, 0, 1])),
        keep(keep(Manifold.sphere(6, 64)).translate([0, 0, 6])),
      ]));
      const started = Date.now();
      const { die } = relief(kernel, keep, body, 5, { dieDetail: "veryFine" });
      expect(die.volume()).toBeGreaterThan(0);
      expect(Date.now() - started).toBeLessThan(15_000);
    });
  }, 30_000);

  it("cuts the die of a stepped relief exactly, each step as deep as it is high and grown by the sheet all round", async () => {
    await withKernel((kernel, keep) => {
      const { Manifold } = kernel;
      const body = keep(Manifold.union([
        keep(keep(Manifold.cube([24, 20, 2], true)).translate([0, 0, 1])),
        keep(keep(Manifold.cube([8, 6, 2], true)).translate([3, -2, 3])),
      ]));
      for (const material of [0.5, 1.2]) {
        const { die, top, c, plate } = relief(kernel, keep, body, material);
        const cavity = grownRect(24, 20, c) * 2 + grownRect(8, 6, c) * 2;
        // Within a thousandth: the grown outline's round corners are drawn with straight edges.
        expect(Math.abs(die.volume() - (plate * top - cavity))).toBeLessThan(cavity / 1000);
        // Its deepest point is the relief's height, and its corners do not lie on a grid.
        const depths = corners(die).filter(([, , z]) => z > 1e-3).map(([, , z]) => top - z);
        expect(Math.max(...depths)).toBeCloseTo(4, 4);
        expect(corners(die).length).toBeLessThan(2000);
      }
    });
  });

  it("reads a relief that overhangs at the nodes of the grid, without growing its outline by a cell", async () => {
    await withKernel((kernel, keep) => {
      const { Manifold } = kernel;
      // A plate with a ball on it that is wider above than where it meets the plate: it cannot stand as it is.
      const r = 4;
      const body = keep(Manifold.union([
        keep(keep(Manifold.cube([20, 20, 2], true)).translate([0, 0, 1])),
        keep(keep(Manifold.sphere(r, 96)).translate([0, 0, 2 + r - 1])),
      ]));
      const { punch, b } = relief(kernel, keep, body, 1);
      const raised = corners(punch).filter(([, , z]) => z > b + 2 + 1e-3);
      expect(raised.length).toBeGreaterThan(500);
      const box = body.boundingBox();
      const middle = [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2];
      // Every node raised over the plate lies on the ball as seen from above, none a cell beside it.
      const farthest = Math.max(...raised.map(([x, y]) => Math.hypot(x - middle[0], y - middle[1])));
      expect(farthest).toBeLessThanOrEqual(r + 1e-3);
      // And no node stands higher than the ball over it.
      for (const [x, y, z] of raised) {
        const d = Math.hypot(x - middle[0], y - middle[1]);
        expect(z - b).toBeLessThanOrEqual(2 + r - 1 + Math.sqrt(Math.max(0, r * r - d * d)) + 1e-3);
      }
    });
  });

  // Two and a half seconds alone, more than the five allowed when the whole suite shares the machine.
  it("works a free relief out finer when asked, and keeps the detail level to the ones it knows", { timeout: 30_000 }, async () => {
    await withKernel((kernel, keep) => {
      const { Manifold } = kernel;
      const dome = keep(keep(keep(Manifold.sphere(30, 96)).translate([0, 0, -26])).intersect(keep(keep(Manifold.cube([16, 16, 10], true)).translate([0, 0, 5]))));
      // A dome on a stem: it overhangs, so it goes over the grid.
      const body = keep(Manifold.union([dome, keep(Manifold.cylinder(1, 3, 3, 48).translate([0, 0, -1]))]));
      const normal = corners(relief(kernel, keep, body, 1).punch).length;
      const fine = corners(relief(kernel, keep, body, 1, { dieDetail: "fine" }).punch).length;
      const veryFine = corners(relief(kernel, keep, body, 1, { dieDetail: "veryFine" }).punch).length;
      expect(fine).toBeGreaterThan(normal * 2);
      expect(veryFine).toBeGreaterThan(fine * 2);
      expect(normalizeMoldOptions({ dieDetail: "fine" }).dieDetail).toBe("fine");
      expect(normalizeMoldOptions({ dieDetail: "huge" }).dieDetail).toBe("normal");
    });
  });

  it("splits each cell along the diagonal that follows a slanted edge, so the stamp has no saw teeth", async () => {
    await withKernel((kernel, keep) => {
      const { Manifold } = kernel;
      // A square cap turned 45 degrees on a thin stem: it overhangs, and its edges run slantwise through the grid.
      const cap = keep(keep(keep(Manifold.cube([10, 10, 2], true)).rotate([0, 0, 45])).translate([0, 0, 3]));
      const body = keep(Manifold.union([cap, keep(Manifold.cylinder(2, 1.5, 1.5, 32))]));
      const { punch, b } = relief(kernel, keep, body, 1);
      // The punch's sloping triangles, the ones that join the cap's top to the plate: along an edge that crosses a cell
      // near a corner, the right diagonal leaves one of the cell's two triangles level.
      const mesh = punch.getMesh();
      const heightOf = (index: number) => mesh.vertProperties[mesh.triVerts[index] * mesh.numProp + 1];
      let sloping = 0;
      for (let index = 0; index < mesh.triVerts.length; index += 3) {
        const zs = [heightOf(index), heightOf(index + 1), heightOf(index + 2)];
        if (Math.min(...zs) >= b - 1e-3 && Math.max(...zs) - Math.min(...zs) > 1e-3) sloping += 1;
      }
      // One diagonal for every cell slopes about 360 of them here (both triangles of each cell the edge crosses).
      expect(sloping).toBeGreaterThan(50);
      expect(sloping).toBeLessThan(240);
    });
  });
});
