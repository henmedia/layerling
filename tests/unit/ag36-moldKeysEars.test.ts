import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { MOLD_DEFAULTS, moldForSolid, normalizeMoldOptions } from "@/lib/moldTool";

/*
 * Keys, ears and the relief stamp's plate stay inside the mold (Antigravity, round 36): the cone keys of four parts on a
 * long block pointed out through its side, the cones of two halves through the top of a low upper half, the ears of a
 * low mold stood out under and over it and closed the bolt holes, and the relief worked out over the grid reached past
 * the stamp's plate on a large master and a thick sheet. A key that points out through a wall makes a hole through it
 * (one more handle of the part), a cone or an ear that stands out makes the parts larger than the mold without them.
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

/** A master given z up, as it stands in the scene (y up). */
const scene = (body: Body, keep: Keep) => keep(body.rotate([-90, 0, 0]));

function mold(kernel: Kernel, keep: Keep, body: Body, extra: Record<string, unknown>) {
  const options = normalizeMoldOptions({ ...MOLD_DEFAULTS, sprue: false, vents: false, prySlots: false, shrinkage: 0, ...extra });
  const result = moldForSolid(kernel, scene(body, keep), options, false);
  if (!("parts" in result)) throw new Error(result.error);
  result.parts.forEach(({ solid }) => keep(solid));
  return result;
}

function boxOf(parts: { solid: Body }[]) {
  const boxes = parts.map(({ solid }) => solid.boundingBox());
  return [0, 1, 2].flatMap((k) => [Math.min(...boxes.map((box) => box.min[k])), Math.max(...boxes.map((box) => box.max[k]))]);
}

describe("keys, ears and the stamp's plate stay inside the mold", () => {
  it("keeps the cone keys of four parts inside a long block, smaller where the wall is near", async () => {
    await withKernel((kernel, keep) => {
      const body = keep(kernel.Manifold.cube([80, 30, 20], true));
      const settings = { pieces: "four", direction: "z", wall: 5, keySize: 8 };
      const keyed = mold(kernel, keep, body, settings);
      const plain = mold(kernel, keep, body, { ...settings, keys: false });
      expect(keyed.keys).toBeGreaterThan(0);
      // The block: 12 mm (the key and 4 mm) round the master's sides, the wall under and over it; z up is the scene's y.
      boxOf(keyed.parts).forEach((value, index) => expect(value).toBeCloseTo([-52, 52, -15, 15, -27, 27][index], 6));
      keyed.parts.forEach((part, index) => expect(part.solid.genus()).toBe(plain.parts[index].solid.genus()));
    });
  });

  it("keeps the cone keys of four parts as they were on a block as wide as deep", async () => {
    await withKernel((kernel, keep) => {
      const body = keep(kernel.Manifold.cube([40, 40, 20], true));
      const keyed = mold(kernel, keep, body, { pieces: "four", direction: "z", wall: 5, keySize: 8 });
      // Two heights on each of the four seams.
      expect(keyed.keys).toBe(8);
      boxOf(keyed.parts).forEach((value, index) => expect(value).toBeCloseTo([-32, 32, -15, 15, -32, 32][index], 6));
    });
  });

  it("keeps the cone keys of two halves under the top of a low upper half", async () => {
    await withKernel((kernel, keep) => {
      const body = keep(kernel.Manifold.cube([40, 40, 2], true));
      const settings = { direction: "z", wall: 2, keySize: 8 };
      const keyed = mold(kernel, keep, body, settings);
      const plain = mold(kernel, keep, body, { ...settings, keys: false });
      expect(keyed.keys).toBe(4);
      keyed.parts.forEach((part, index) => expect(part.solid.genus()).toBe(plain.parts[index].solid.genus()));
      boxOf(keyed.parts).forEach((value, index) => expect(value).toBeCloseTo([-32, 32, -3, 3, -32, 32][index], 6));
    });
  });

  it("keeps the ears of a low mold within its height, their bolt holes through", async () => {
    await withKernel((kernel, keep) => {
      const body = keep(kernel.Manifold.cube([40, 20, 2], true));
      const settings = { direction: "z", wall: 2, keys: false };
      const eared = mold(kernel, keep, body, { ...settings, ears: true });
      const plain = mold(kernel, keep, body, settings);
      // Up in the scene is y: the ears reach out sideways, never under or over the mold.
      const [, , y0, y1] = boxOf(eared.parts);
      const [, , p0, p1] = boxOf(plain.parts);
      expect(y0).toBeCloseTo(p0, 6);
      expect(y1).toBeCloseTo(p1, 6);
      // Each half's two ears with a hole through each.
      eared.parts.forEach((part, index) => expect(part.solid.genus()).toBe(plain.parts[index].solid.genus() + 2));
    });
  });

  it("keeps the relief worked out over the grid on the stamp's plate", async () => {
    await withKernel((kernel, keep) => {
      // A ball hangs over below, so it is worked out over the grid; 300 mm across and a 5 mm sheet reach past 8 mm.
      const body = keep(kernel.Manifold.sphere(150, 64));
      const result = mold(kernel, keep, body, { kind: "die", dieMode: "relief", material: 5, pins: false });
      const punch = result.parts.find(({ role }) => role === "punch")!.solid;
      const die = result.parts.find(({ role }) => role === "die")!.solid;
      const [px0, px1, , , pz0, pz1] = boxOf([{ solid: punch }]);
      const [dx0, dx1, , , dz0, dz1] = boxOf([{ solid: die }]);
      expect(px1 - px0).toBeCloseTo(dx1 - dx0, 6);
      expect(pz1 - pz0).toBeCloseTo(dz1 - dz0, 6);
    });
  }, 120000);
});
