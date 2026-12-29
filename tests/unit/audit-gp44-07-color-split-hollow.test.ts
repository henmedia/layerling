import { describe, expect, it } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { splitSolidByColors, type ColorSplitMesh } from "@/lib/colorSplit";

type FakeSolid = {
  id: string;
  vol: number;
  box: { min: [number, number, number]; max: [number, number, number] };
  islands?: FakeSolid[];
  status: () => string;
  numTri: () => number;
  volume: () => number;
  isEmpty: () => boolean;
  boundingBox: () => { min: [number, number, number]; max: [number, number, number] };
  intersect: (other: FakeSolid) => FakeSolid;
  subtract: (other: FakeSolid) => FakeSolid;
  add: (other: FakeSolid) => FakeSolid;
  decompose: () => FakeSolid[];
  getMesh: () => { numProp: number; vertProperties: Float32Array; triVerts: Uint32Array };
  delete: () => void;
};

function fakeSolid(
  id: string,
  vol: number,
  box: { min: [number, number, number]; max: [number, number, number] },
  islands?: FakeSolid[],
): FakeSolid {
  const solid: FakeSolid = {
    id,
    vol,
    box,
    islands,
    status: () => "NoError",
    numTri: () => 12,
    volume: () => solid.vol,
    isEmpty: () => solid.vol === 0,
    boundingBox: () => solid.box,
    intersect: () => fakeSolid(`${id}:int`, 400, { min: [-20, -20, -20], max: [20, 20, 20] }),
    subtract: () => fakeSolid(`${id}:sub`, 50_000, { min: [-20, -20, -20], max: [20, 20, 20] }),
    add: (other) => fakeSolid(`${id}+${other.id}`, solid.vol + other.vol, solid.box),
    decompose: () => solid.islands ?? [solid],
    getMesh: () => ({
      numProp: 3,
      vertProperties: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
      triVerts: new Uint32Array([0, 1, 2]),
    }),
    delete: () => undefined,
  };
  return solid;
}

function twoColorBoxMesh(): ColorSplitMesh {
  const vertices: [number, number, number][] = [
    [-20, -20, -20], [20, -20, -20], [20, 20, -20], [-20, 20, -20],
    [-20, -20, 20], [20, -20, 20], [20, 20, 20], [-20, 20, 20],
  ];
  const faces: [number, number, number][] = [
    [0, 2, 1], [0, 3, 2],
    [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4],
    [2, 3, 7], [2, 7, 6],
    [1, 2, 6], [1, 6, 5],
    [3, 0, 4], [3, 4, 7],
  ];
  const colors = faces.map((_, i) => (i < 2 ? "#ff0000" : "#808080"));
  return { vertices, faces, colors };
}

describe("Audit gp44-07: colorSplit preserves internal cavities of hollow bodies", () => {
  it("never treats a negative-volume cavity in rest as a sliver to attach to a colour piece", () => {
    const outer = fakeSolid("rest-outer", 63_000, { min: [-20, -20, -20], max: [20, 20, 20] });
    const cavity = fakeSolid("rest-cavity", -13_824, { min: [-12, -12, -12], max: [12, 12, 12] });
    const restHollow = fakeSolid("rest-hollow", 49_176, { min: [-20, -20, -20], max: [20, 20, 20] }, [outer, cavity]);

    const pieceOuter = fakeSolid("red-outer", 935, { min: [-20, -6, -6], max: [20, 6, 6] });

    const body = fakeSolid("body", 50_176, { min: [-20, -20, -20], max: [20, 20, 20] });
    body.intersect = () => pieceOuter;
    body.subtract = () => restHollow;

    let composeCalledWithNegative = false;
    const fakeRuntime = {
      Mesh: class {
        merge() { return true; }
      },
      Manifold: {
        ofMesh: () => body,
        levelSet: () => fakeSolid("region", 1_000, { min: [-20, -6, -6], max: [20, 6, 6] }),
        union: (list: FakeSolid[]) => fakeSolid("union", list.reduce((s, x) => s + x.vol, 0), list[0].box),
        compose: (list: FakeSolid[]) => {
          if (list.some((x) => x.vol < 0)) composeCalledWithNegative = true;
          // Mirror real Manifold.compose: standalone negative-volume shells are dropped.
          const positive = list.filter((x) => x.vol > 0);
          return fakeSolid("compose", positive.reduce((s, x) => s + x.vol, 0), (positive[0] ?? list[0]).box);
        },
      },
    } as unknown as ManifoldToplevel;

    const created: Array<{ delete?: () => void }> = [];
    const res = splitSolidByColors(fakeRuntime, twoColorBoxMesh(), { depth: 3 }, created);
    expect("error" in res).toBe(false);
    if ("error" in res) return;
    expect(composeCalledWithNegative).toBe(false);
    const red = res.pieces.find((p) => p.color === "#ff0000")!;
    const grey = res.pieces.find((p) => p.color === "#808080")!;
    expect(red.solid.volume()).toBeCloseTo(935, 3);
    expect(grey.solid.volume()).toBeCloseTo(49_176, 3);
  });

  it("never drops a negative-volume cavity inside a painted piece during sliver filtering", () => {
    const redOuter = fakeSolid("red-outer", 32_000, { min: [-20, -20, 0], max: [20, 20, 20] });
    const redCavity = fakeSolid("red-cavity", -1_000, { min: [-5, -5, 5], max: [5, 5, 15] });
    const redPiece = fakeSolid("red-hollow", 31_000, { min: [-20, -20, 0], max: [20, 20, 20] }, [redOuter, redCavity]);
    const restPiece = fakeSolid("grey-solid", 32_000, { min: [-20, -20, -20], max: [20, 20, 0] });

    const body = fakeSolid("body", 63_000, { min: [-20, -20, -20], max: [20, 20, 20] });
    body.intersect = () => redPiece;
    body.subtract = () => restPiece;

    const fakeRuntime = {
      Mesh: class {
        merge() { return true; }
      },
      Manifold: {
        ofMesh: () => body,
        levelSet: () => fakeSolid("region", 32_000, { min: [-20, -20, 0], max: [20, 20, 20] }),
        union: (list: FakeSolid[]) => fakeSolid("union", list.reduce((s, x) => s + x.vol, 0), list[0].box),
        compose: (list: FakeSolid[]) => {
          const positive = list.filter((x) => x.vol > 0);
          return fakeSolid("compose", positive.reduce((s, x) => s + x.vol, 0), (positive[0] ?? list[0]).box);
        },
      },
    } as unknown as ManifoldToplevel;

    const created: Array<{ delete?: () => void }> = [];
    const res = splitSolidByColors(fakeRuntime, twoColorBoxMesh(), { depth: 20 }, created);
    expect("error" in res).toBe(false);
    if ("error" in res) return;
    const red = res.pieces.find((p) => p.color === "#ff0000")!;
    expect(red.solid.volume()).toBeCloseTo(31_000, 3);
  });

  it("rebuilds rest via ofMesh instead of Manifold.compose when moving a genuine sliver off a hollow rest", () => {
    const outer = fakeSolid("rest-outer", 63_000, { min: [-20, -20, -20], max: [20, 20, 20] });
    const cavity = fakeSolid("rest-cavity", -13_824, { min: [-12, -12, -12], max: [12, 12, 12] });
    const sliver = fakeSolid("rest-sliver", 0.5, { min: [18, -2, -2], max: [20, 2, 2] });
    const restHollow = fakeSolid("rest-hollow", 49_176.5, { min: [-20, -20, -20], max: [20, 20, 20] }, [outer, cavity, sliver]);
    const pieceOuter = fakeSolid("red-outer", 935, { min: [17, -6, -6], max: [20, 6, 6] });

    const body = fakeSolid("body", 50_111.5, { min: [-20, -20, -20], max: [20, 20, 20] });
    body.intersect = () => pieceOuter;
    body.subtract = () => restHollow;

    let composeCalledWithNegative = false;
    let ofMeshCalls = 0;
    const fakeRuntime = {
      Mesh: class {
        vertProperties: Float32Array;
        triVerts: Uint32Array;
        constructor(init: { vertProperties: Float32Array; triVerts: Uint32Array }) {
          this.vertProperties = init.vertProperties;
          this.triVerts = init.triVerts;
        }
        merge() { return true; }
      },
      Manifold: {
        ofMesh: (m: { triVerts: Uint32Array }) => {
          ofMeshCalls += 1;
          if (ofMeshCalls === 1) return body;
          // 2 shells merged (outer + cavity): 6 indices
          expect(m.triVerts.length).toBe(6);
          return fakeSolid("rebuilt-hollow", 49_176, { min: [-20, -20, -20], max: [20, 20, 20] });
        },
        levelSet: () => fakeSolid("region", 1_000, { min: [17, -6, -6], max: [20, 6, 6] }),
        union: (list: FakeSolid[]) => fakeSolid("union", list.reduce((s, x) => s + x.vol, 0), list[0].box),
        compose: (list: FakeSolid[]) => {
          if (list.some((x) => x.vol < 0)) composeCalledWithNegative = true;
          const positive = list.filter((x) => x.vol > 0);
          return fakeSolid("compose", positive.reduce((s, x) => s + x.vol, 0), (positive[0] ?? list[0]).box);
        },
      },
    } as unknown as ManifoldToplevel;

    const created: Array<{ delete?: () => void }> = [];
    const res = splitSolidByColors(fakeRuntime, twoColorBoxMesh(), { depth: 3 }, created);
    expect("error" in res).toBe(false);
    if ("error" in res) return;
    expect(composeCalledWithNegative).toBe(false);
    expect(ofMeshCalls).toBe(2);
    expect(res.pieces.find((p) => p.color === "#ff0000")!.solid.volume()).toBeCloseTo(935.5, 3);
    expect(res.pieces.find((p) => p.color === "#808080")!.solid.volume()).toBeCloseTo(49_176, 3);
  });
});
