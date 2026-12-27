import { beforeAll, describe, expect, it } from "vitest";
import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { normalizeRuinSettings, ruinedBricks, type RuinBrick } from "@/lib/brickRuin";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href);
  runtime = await getManifoldRuntime();
});

const soupOf = (solid: Manifold) => {
  const { triVerts, vertProperties, numProp } = solid.getMesh();
  return Float64Array.from(Array.from(triVerts).flatMap((i) => [0, 1, 2].map((k) => vertProperties[i * numProp + k])));
};
const block = (x: number, y: number, z: number, w: number, h: number, d: number) => runtime.Manifold.cube([w, h, d]).translate([x, y, z]);
const ball = (r: number, x: number, y: number, z: number) => runtime.Manifold.sphere(r, 24).translate([x, y, z]);

describe("audit gp39-02: empty walls and no-cut rounds in ruinedBricks", () => {
  it("does not crash on walls.reduce when all bricks were moved off a multi-piece body", () => {
    const body = runtime.Manifold.union([block(-20, 0, -2, 40, 10, 4), block(-20, 20, -2, 40, 10, 4)]);
    const bricks: RuinBrick[] = [
      { center: [0, 5, 50], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], size: [10, 5, 1] },
      { center: [12, 5, 50], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], size: [10, 5, 1] },
    ];
    const result = ruinedBricks(runtime, soupOf(body), bricks, soupOf(ball(8, 0, 5, 50)), normalizeRuinSettings({ ragged: 0 }));
    expect(result).toEqual({ gone: [0], cuts: [], broken: [], body: null, problem: null });
    body.delete();
  });

  it("leaves a multi-piece body untouched when only a moved-off brick falls and no wall cut occurs", () => {
    const body = runtime.Manifold.union([block(-20, 0, -2, 40, 10, 4), block(-20, 20, -2, 40, 10, 4)]);
    const bricks: RuinBrick[] = [
      { center: [0, 5, 2.3], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], size: [10, 5, 1] },
      { center: [0, 5, 50], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], size: [10, 5, 1] },
    ];
    const result = ruinedBricks(runtime, soupOf(body), bricks, soupOf(ball(8, 0, 5, 50)), normalizeRuinSettings({ ragged: 0 }));
    expect(result).toEqual({ gone: [1], cuts: [], broken: [], body: null, problem: null });
    body.delete();
  });
});
