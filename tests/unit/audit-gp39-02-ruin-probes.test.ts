import { beforeAll, describe, expect, it } from "vitest";
import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { normalizeRuinSettings, ruinedBricks } from "@/lib/brickRuin";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { looseBricks } from "@/lib/surfaceTextureLooseBricks";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href);
  runtime = await getManifoldRuntime();
});

const soupOf = (solid: Manifold) => {
  const { triVerts, vertProperties, numProp } = solid.getMesh();
  return Float64Array.from(Array.from(triVerts).flatMap((i) => [0, 1, 2].map((k) => vertProperties[i * numProp + k])));
};
const solidOf = (soup: ArrayLike<number>) => {
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(soup), triVerts: Uint32Array.from({ length: soup.length / 3 }, (_, i) => i) });
  mesh.merge();
  return new runtime.Manifold(mesh);
};
const block = (x: number, y: number, z: number, w: number, h: number, d: number) => runtime.Manifold.cube([w, h, d]).translate([x, y, z]);
const ball = (r: number, x: number, y: number, z: number) => runtime.Manifold.sphere(r, 24).translate([x, y, z]);

describe("audit gp39-02: probe reuse and temporary cleanup in ruinedBricks", () => {
  it("reuses a single probe cube across all surviving bricks and rounds", () => {
    const house = block(-30, 0, -20, 60, 40, 40).subtract(block(-27, 2, -17, 54, 60, 34));
    const soup = soupOf(house);
    const { bricks } = looseBricks(runtime, soup, normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, spacing: 9, brickHeight: 4, brickJoint: 0.8, depth: 1 }));
    const cover = ball(22, 30, 42, 20);
    const coverSoup = soupOf(cover);

    let cubeCalls = 0;
    const origCube = runtime.Manifold.cube.bind(runtime.Manifold);
    (runtime.Manifold as unknown as { cube: typeof origCube }).cube = (...args: Parameters<typeof origCube>) => {
      cubeCalls += 1;
      return origCube(...args);
    };
    let result: ReturnType<typeof ruinedBricks>;
    try {
      result = ruinedBricks(runtime, soup, bricks, coverSoup, normalizeRuinSettings({ seed: 1, ragged: 0.5 }));
    } finally {
      (runtime.Manifold as unknown as { cube: typeof origCube }).cube = origCube;
    }

    expect(cubeCalls).toBe(1);
    expect(result.problem).toBeNull();
    expect(result.gone.length).toBeGreaterThan(10);
    expect(solidOf(result.body!).decompose()).toHaveLength(1);
    house.delete();
    cover.delete();
  });
});
