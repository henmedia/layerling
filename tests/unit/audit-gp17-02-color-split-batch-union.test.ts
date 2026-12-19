import { describe, expect, it } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { splitBodiesByColors, splitSolidByColors, type ColorSplitMesh } from "@/lib/colorSplit";

type FakeSolid = {
  id: string;
  vol: number;
  box: { min: [number, number, number]; max: [number, number, number] };
  islands?: FakeSolid[];
  addCalls: number;
  bboxCalls: number;
  status: () => string;
  numTri: () => number;
  volume: () => number;
  isEmpty: () => boolean;
  boundingBox: () => { min: [number, number, number]; max: [number, number, number] };
  intersect: (other: FakeSolid) => FakeSolid;
  subtract: (other: FakeSolid) => FakeSolid;
  add: (other: FakeSolid) => FakeSolid;
  decompose: () => FakeSolid[];
  delete: () => void;
};

function makeFakeSolid(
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
    addCalls: 0,
    bboxCalls: 0,
    status: () => "NoError",
    numTri: () => 12,
    volume: () => solid.vol,
    isEmpty: () => solid.vol <= 0,
    boundingBox: () => {
      solid.bboxCalls += 1;
      return solid.box;
    },
    intersect: () => makeFakeSolid(`${id}:int`, 400, { min: [0, 0, 0], max: [10, 10, 10] }),
    subtract: () => {
      const restIslands = [
        makeFakeSolid("rest-main", 600, { min: [0, 0, 0], max: [10, 10, 10] }),
        ...Array.from({ length: 12 }, (_, idx) =>
          makeFakeSolid(`sliver-${idx}`, 0.1, { min: [1, 1, 1], max: [2, 2, 2] }),
        ),
      ];
      return makeFakeSolid(`${id}:sub`, 601.2, { min: [0, 0, 0], max: [10, 10, 10] }, restIslands);
    },
    add: (other) => {
      solid.addCalls += 1;
      const merged = makeFakeSolid(`${id}+${other.id}`, solid.vol + other.vol, {
        min: [Math.min(solid.box.min[0], other.box.min[0]), Math.min(solid.box.min[1], other.box.min[1]), Math.min(solid.box.min[2], other.box.min[2])],
        max: [Math.max(solid.box.max[0], other.box.max[0]), Math.max(solid.box.max[1], other.box.max[1]), Math.max(solid.box.max[2], other.box.max[2])],
      });
      return merged;
    },
    decompose: () => solid.islands ?? [solid],
    delete: () => undefined,
  };
  return solid;
}

function twoColorBoxMesh(): ColorSplitMesh {
  const vertices: [number, number, number][] = [
    [0, 0, 0], [10, 0, 0], [10, 10, 0], [0, 10, 0],
    [0, 0, 10], [10, 0, 10], [10, 10, 10], [0, 10, 10],
  ];
  const faces: [number, number, number][] = [
    [0, 2, 1], [0, 3, 2],
    [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4],
    [2, 3, 7], [2, 7, 6],
    [1, 2, 6], [1, 6, 5],
    [3, 0, 4], [3, 4, 7],
  ];
  // 2 faces red (area 100), 10 faces blue (area 500)
  const colors = faces.map((_, i) => (i < 2 ? "#ff0000" : "#0000ff"));
  return { vertices, faces, colors };
}

function oneColorBoxMesh(color: string, offsetX: number): ColorSplitMesh {
  const base = twoColorBoxMesh();
  return {
    vertices: base.vertices.map(([x, y, z]) => [x + offsetX, y, z]),
    faces: base.faces,
    colors: base.faces.map(() => color),
  };
}

describe("Audit gp17-02: colorSplit batches sliver and body unions", () => {
  it("batches multiple rest slivers touching a colour piece into one Manifold.union instead of N sequential .add() calls", () => {
    let unionCalls = 0;
    let unionMaxBatch = 0;
    let totalAddCalls = 0;
    let pieceSolidRef: FakeSolid | null = null;

    const fakeRuntime = {
      Mesh: class {
        merge() { return true; }
      },
      Manifold: {
        ofMesh: () => {
          const body = makeFakeSolid("body", 1000, { min: [0, 0, 0], max: [10, 10, 10] });
          const origIntersect = body.intersect;
          body.intersect = (other: FakeSolid) => {
            const p = origIntersect(other);
            const origAdd = p.add;
            p.add = (rhs: FakeSolid) => {
              totalAddCalls += 1;
              return origAdd(rhs);
            };
            pieceSolidRef = p;
            return p;
          };
          return body;
        },
        levelSet: () => makeFakeSolid("region", 500, { min: [0, 0, 0], max: [10, 10, 10] }),
        union: (list: FakeSolid[]) => {
          unionCalls += 1;
          unionMaxBatch = Math.max(unionMaxBatch, list.length);
          const vol = list.reduce((s, x) => s + x.vol, 0);
          return makeFakeSolid("union", vol, list[0].box);
        },
        compose: (list: FakeSolid[]) => {
          const vol = list.reduce((s, x) => s + x.vol, 0);
          return makeFakeSolid("compose", vol, list[0].box);
        },
      },
    } as unknown as ManifoldToplevel;

    const created: Array<{ delete?: () => void }> = [];
    const res = splitSolidByColors(fakeRuntime, twoColorBoxMesh(), { depth: 2 }, created);
    expect("error" in res).toBe(false);
    if ("error" in res) return;
    // All 12 slivers joined to the red piece in one batched union([piece, ...12 slivers]).
    expect(unionCalls).toBe(1);
    expect(unionMaxBatch).toBe(13);
    expect(totalAddCalls).toBe(0);
    // Piece boundingBox was read once for the piece box cache (and once in takenSoFar), not once per sliver.
    expect(pieceSolidRef!.bboxCalls).toBeLessThanOrEqual(2);
    expect(res.pieces.find((p) => p.color === "#ff0000")!.solid.volume()).toBeCloseTo(401.2, 5);
  });

  it("batches same-colour bodies in splitBodiesByColors into one Manifold.union per colour", () => {
    let unionCalls = 0;
    let unionMaxBatch = 0;
    let addOnBodyCalls = 0;

    const fakeRuntime = {
      Mesh: class {
        merge() { return true; }
      },
      Manifold: {
        ofMesh: () => {
          const body = makeFakeSolid("single", 100, { min: [0, 0, 0], max: [10, 10, 10] });
          const origAdd = body.add;
          body.add = (rhs: FakeSolid) => {
            addOnBodyCalls += 1;
            return origAdd(rhs);
          };
          return body;
        },
        union: (list: FakeSolid[]) => {
          unionCalls += 1;
          unionMaxBatch = Math.max(unionMaxBatch, list.length);
          const vol = list.reduce((s, x) => s + x.vol, 0);
          return makeFakeSolid("union", vol, list[0].box);
        },
      },
    } as unknown as ManifoldToplevel;

    const created: Array<{ delete?: () => void }> = [];
    const inputs = [
      oneColorBoxMesh("#ff0000", 0),
      oneColorBoxMesh("#ff0000", 20),
      oneColorBoxMesh("#ff0000", 40),
      oneColorBoxMesh("#ff0000", 60),
      oneColorBoxMesh("#0000ff", 80),
    ];
    const res = splitBodiesByColors(fakeRuntime, inputs, { depth: 0 }, created);
    expect(res && !("error" in res)).toBe(true);
    // The 4 red bodies are unioned in one batch call, not 3 sequential .add() calls.
    expect(unionCalls).toBe(1);
    expect(unionMaxBatch).toBe(4);
    // Only the overlap-tracking `taken.add(whole)` on the 2nd colour should call .add(), never the 4-body colour merge.
    expect(addOnBodyCalls).toBeLessThanOrEqual(1);
  });
});
