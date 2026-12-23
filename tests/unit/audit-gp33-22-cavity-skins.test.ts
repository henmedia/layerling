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

  it("a skin tried on a way that led nowhere is open again on the next way", () => {
    // Five hollow bodies over one another, seen from above; all are 20 mm high and their cavities 16 mm.
    const [high, inner]: Range[] = [[0, 20], [2, 18]];
    const skins = ([[[10, 21], [9, 18]], [[6, 18], [4, 18]], [[0, 18], [11, 23]], [[11, 22], [15, 23]], [[4, 20], [6, 24]]] as Array<[Range, Range]>).map(([x, y]) => box(x, y, high));
    const fills = ([[[11, 13], [13, 15]], [[12, 16], [11, 13]], [[7, 9], [5, 7]], [[7, 9], [7, 17]], [[7, 14], [13, 21]], [[1, 5], [12, 14]], [[13, 16], [17, 22]], [[7, 12], [15, 22]], [[7, 15], [8, 15]]] as Array<[Range, Range]>).map(([x, y]) => box(x, y, inner));
    const bodyOf = [0, 0, 1, 1, 2, 2, 3, 4, 4];
    const expected = truth(skins.map((skin, index) => ({ skin, fills: fills.filter((_, at) => bodyOf[at] === index) })));
    expect(expected).toBeCloseTo(7_096, 1);
    expect(joined(skins, fills).volume).toBeCloseTo(expected, 1);
  });

  it("ends soon when there is no way at all", () => {
    // Twelve skins round thirteen cavities that all lap over one another.
    const skins = Array.from({ length: 12 }, (_, index) => box([-index - 1, 40 + index], [-index - 1, 40 + index], [-index - 1, 40 + index]));
    const fills = Array.from({ length: 13 }, (_, index) => box([1 + index, 20 + index], [1, 39], [1, 39]));
    const before = performance.now();
    const { cuts } = joined(skins, fills);
    // Every pair of cavities is cut once, and each cavity with the skins as it was.
    expect(cuts).toBeLessThanOrEqual((13 * 12) / 2 + 60);
    expect(performance.now() - before).toBeLessThan(5_000);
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
