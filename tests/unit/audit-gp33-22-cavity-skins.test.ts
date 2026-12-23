import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { unionSplitManifoldComponents, type ManifoldSolid } from "@/lib/manifoldSplit";

let M: ManifoldToplevel;
beforeAll(async () => {
  M = await manifoldModule();
  M.setup();
});

type Range = [number, number];
const made: ManifoldSolid[] = [];
const keep = (solid: ManifoldSolid) => {
  made.push(solid);
  return solid;
};
const box = (x: Range, y: Range, z: Range) => keep(keep(M.Manifold.cube([x[1] - x[0], y[1] - y[0], z[1] - z[0]])).translate([x[0], y[0], z[0]]));

/** The shells of all bodies and cavities in one mesh, the cavities turned inside out. */
function pileOf(skins: readonly ManifoldSolid[], fills: readonly ManifoldSolid[]) {
  const vertProperties: number[] = [];
  const triVerts: number[] = [];
  [...skins, ...fills].forEach((solid, index) => {
    const mesh = solid.getMesh();
    const offset = vertProperties.length / 3;
    for (let at = 0; at < mesh.vertProperties.length; at += mesh.numProp) vertProperties.push(mesh.vertProperties[at], mesh.vertProperties[at + 1], mesh.vertProperties[at + 2]);
    for (let at = 0; at < mesh.triVerts.length; at += 3) {
      const [a, b, c] = [mesh.triVerts[at], mesh.triVerts[at + 1], mesh.triVerts[at + 2]].map((vertex) => vertex + offset);
      triVerts.push(...(index < skins.length ? [a, b, c] : [a, c, b]));
    }
  });
  return keep(M.Manifold.ofMesh(new M.Mesh({ numProp: 3, vertProperties: new Float32Array(vertProperties), triVerts: new Uint32Array(triVerts) })));
}

function joined(skins: readonly ManifoldSolid[], fills: readonly ManifoldSolid[]) {
  const pile = pileOf(skins, fills);
  const proto = Object.getPrototypeOf(pile) as { intersect: (other: ManifoldSolid) => ManifoldSolid };
  const cut = vi.spyOn(proto, "intersect");
  try {
    const result = unionSplitManifoldComponents(M, pile);
    made.push(...result.created);
    return { volume: result.solid!.volume(), cuts: cut.mock.calls.length };
  } finally {
    cut.mockRestore();
  }
}

/** The bodies each with its own cavities cut out, joined by the kernel. */
function truth(bodies: ReadonlyArray<{ skin: ManifoldSolid; fills: readonly ManifoldSolid[] }>) {
  return keep(M.Manifold.union(bodies.map(({ skin, fills }) => fills.reduce((solid, fill) => keep(solid.subtract(fill)), skin)))).volume();
}

describe("Audit gp33-22: which skin a cavity of overlapping hollow bodies is cut from", () => {
  it("a skin tried in vain for one cavity is still open to another", () => {
    const deep: Range = [-22, 6];
    const hollow: Range = [-20, 2];
    const bodies = [
      { skin: box([0.5, 7.5], [1.5, 8.5], deep), fills: [box([1, 7], [5, 8], hollow)] },
      { skin: box([-1, 8], [-1, 12], deep), fills: [box([1, 7], [7.5, 11], hollow), box([3, 6], [2, 7], [0, 4])] },
      { skin: box([-1, 20], [-1, 6], deep), fills: [box([0, 5], [0, 4], hollow)] },
    ];
    const expected = truth(bodies);
    expect(expected).toBeCloseTo(5226, 1);
    const fills = bodies.flatMap((body) => body.fills);
    for (const order of [[0, 1, 2, 3], [3, 2, 1, 0], [1, 3, 0, 2], [2, 0, 3, 1]]) {
      expect(joined(bodies.map((body) => body.skin), order.map((index) => fills[index])).volume, order.join()).toBeCloseTo(expected, 1);
    }
  });

  it("two cavities that lap over one another by a hair do not share a skin", () => {
    const whole: Range = [0, 100];
    const inner: Range = [2, 98];
    const bodies = [
      { skin: box(whole, whole, whole), fills: [box([2, 51], inner, inner)] },
      { skin: box(whole, whole, whole), fills: [box([50.996, 98], inner, inner)] },
    ];
    // The two cavities have 0.004 x 96 x 96 mm in common, and that alone stays empty.
    expect(truth(bodies)).toBeCloseTo(999_963.136, 0);
    expect(joined(bodies.map((body) => body.skin), bodies.flatMap((body) => body.fills)).volume).toBeCloseTo(999_963.136, 0);
  });

  it("gives each hollow box of a stack its own skin without cutting every pair", () => {
    const count = 30;
    const at = (index: number): Range => [index * 0.05, index * 0.05 + 20];
    const skins = Array.from({ length: count }, (_, index) => box(at(index), [0, 20], [0, 20]));
    const fills = Array.from({ length: count }, (_, index) => box([index * 0.05 + 2, index * 0.05 + 18], [2, 18], [2, 18]));
    const { volume, cuts } = joined(skins, fills);
    expect(volume).toBeCloseTo(truth(skins.map((skin, index) => ({ skin, fills: [fills[index]] }))), 1);
    // 465 before: every cavity against those of the skins taken already.
    expect(cuts).toBeLessThanOrEqual(3 * count);
  });
});
