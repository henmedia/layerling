import { beforeAll, describe, expect, it } from "vitest";
import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { normalizeRuinSettings, ruinedBricks, type RuinBrick } from "@/lib/brickRuin";
import { openedRuinHouse, ruinResult } from "@/lib/editorBrickRuin";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { LOOSE_BRICK_NAME, looseBricks } from "@/lib/surfaceTextureLooseBricks";
import { looseBricksBundle, surfaceTextureInput } from "@/lib/surfaceTextureShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href);
  runtime = await getManifoldRuntime();
});

const solidOf = (soup: ArrayLike<number>) => {
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(soup), triVerts: Uint32Array.from({ length: soup.length / 3 }, (_, i) => i) });
  mesh.merge();
  return new runtime.Manifold(mesh);
};
const soupOf = (solid: Manifold) => {
  const { triVerts, vertProperties, numProp } = solid.getMesh();
  return Float64Array.from(Array.from(triVerts).flatMap((i) => [0, 1, 2].map((k) => vertProperties[i * numProp + k])));
};
const det3 = (u: readonly number[], v: readonly number[], n: readonly number[]) =>
  u[0] * (v[1] * n[2] - v[2] * n[1]) - u[1] * (v[0] * n[2] - v[2] * n[0]) + u[2] * (v[0] * n[1] - v[1] * n[0]);

function makeShape(kind: "box" | "sphere", at: Partial<WorkplaneShape> = {}) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...at });
}

describe("audit gp39-02: mirrored walls and right-handed cut frames", () => {
  it("breaks mirrored houses identically along X and Z, and handles Y mirror with right-handed cuts", async () => {
    const wall = makeShape("box", { id: "wall", name: "Wall", width: 60, depth: 12, size: 60, height: 30 });
    const settings = normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1 });
    const { bricks } = looseBricks(runtime, surfaceTextureInput(wall), settings);
    const dummyExtrude = async () => makeShape("box");
    const house = (await looseBricksBundle(wall, bricks, settings, { color: "#b35b3a", name: LOOSE_BRICK_NAME }, null, dummyExtrude))!;
    const cover = makeShape("sphere", { id: "cover", x: 24, z: 6, elevation: 14, width: 26, depth: 26, size: 26, height: 26 });

    const base = await ruinResult(openedRuinHouse(house), cover, normalizeRuinSettings({ ragged: 0 }));
    const baseVol = solidOf(base.body!).volume();

    for (const [label, h, c] of [
      ["mirrorX", canonicalizeShape({ ...house, mirrorX: true }), canonicalizeShape({ ...cover, x: -cover.x })],
      ["mirrorZ", canonicalizeShape({ ...house, mirrorZ: true }), canonicalizeShape({ ...cover, z: -cover.z })],
      ["mirrorXZ", canonicalizeShape({ ...house, mirrorX: true, mirrorZ: true }), canonicalizeShape({ ...cover, x: -cover.x, z: -cover.z })],
    ] as const) {
      const res = await ruinResult(openedRuinHouse(h), c, normalizeRuinSettings({ ragged: 0 }));
      expect(res.gone.length, label).toBe(base.gone.length);
      expect(res.cuts.length, label).toBe(base.cuts.length);
      expect(res.body, label).not.toBeNull();
      expect(solidOf(res.body!).volume(), label).toBeCloseTo(baseVol, 0);
      for (const cut of res.cuts) expect(det3(cut.u, cut.v, cut.n), label).toBeGreaterThan(0.99);
    }

    // mirrorY flips vertically: covering the top corner on the mirrored house still cuts the wall with right-handed frames
    const houseY = canonicalizeShape({ ...house, mirrorY: true });
    const resY = await ruinResult(openedRuinHouse(houseY), cover, normalizeRuinSettings({ ragged: 0 }));
    expect(resY.gone.length).toBeGreaterThan(0);
    expect(resY.cuts.length).toBeGreaterThan(0);
    expect(resY.body).not.toBeNull();
    for (const cut of resY.cuts) {
      expect(det3(cut.u, cut.v, cut.n)).toBeGreaterThan(0.99);
      expect(cut.v[1]).toBeGreaterThan(0.99);
    }
  });

  it("breaks the bricks of a mirrored or turned house inside their own outline", async () => {
    const wall = makeShape("box", { id: "wall", name: "Wall", width: 60, depth: 12, size: 60, height: 30 });
    const settings = normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1 });
    const { bricks } = looseBricks(runtime, surfaceTextureInput(wall), settings);
    const house = (await looseBricksBundle(wall, bricks, settings, { color: "#b35b3a", name: LOOSE_BRICK_NAME }, null, async () => makeShape("box")))!;
    const cover = makeShape("sphere", { id: "cover", x: 0, z: 0, elevation: 16, width: 26, depth: 26, size: 26, height: 26 });
    for (const patch of [{}, { mirrorX: true }, { mirrorZ: true }, { mirrorX: true, mirrorZ: true }, { mirrorY: true }, { rotation: 35 }, { rotation: 35, mirrorX: true }]) {
      const opened = openedRuinHouse(canonicalizeShape({ ...house, ...patch }));
      const result = await ruinResult(opened, cover, normalizeRuinSettings({ ragged: 0, rough: 0.8 }));
      expect(result.broken.length, JSON.stringify(patch)).toBeGreaterThan(2);
      for (const { brick, body, piece } of result.broken) {
        const whole = solidOf(surfaceTextureInput(opened.bricks[brick]));
        const part = solidOf(body);
        expect(det3(piece.u, piece.v, piece.n)).toBeGreaterThan(0.99);
        expect(part.volume()).toBeGreaterThan(0);
        expect(part.volume()).toBeLessThan(whole.volume());
        expect(part.subtract(whole).volume(), JSON.stringify(patch)).toBeLessThan(0.02 * part.volume());
      }
    }
  });

  it("handles mirrored extruded (non-box) bricks along mirrorY and mirrorZ", async () => {
    const wall = makeShape("box", { id: "wall", name: "Wall", width: 40, depth: 6, size: 40, height: 20 });
    const settings = normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1 });
    const { bricks } = looseBricks(runtime, surfaceTextureInput(wall), settings);
    // Force every brick through the non-box extruded path (outline) so its local normal is +Y
    const extruded = bricks.map((b) => ({
      ...b,
      outline: [[[-b.size[0] / 2, -b.size[1] / 2], [b.size[0] / 2, -b.size[1] / 2], [b.size[0] / 2, b.size[1] / 2], [-b.size[0] / 2, b.size[1] / 2]] as [number, number][]],
    }));
    const fakeExtrude = async (outline: [number, number][][], height: number) => {
      const pts = outline.flat();
      const xs = pts.map((p) => p[0]);
      const zs = pts.map((p) => p[1]);
      const width = Math.max(...xs) - Math.min(...xs);
      const depth = Math.max(...zs) - Math.min(...zs);
      return makeShape("box", { kind: "mesh" as WorkplaneShape["kind"], width, depth, size: Math.max(width, depth), height });
    };
    const house = (await looseBricksBundle(wall, extruded, settings, { color: "#b35b3a", name: LOOSE_BRICK_NAME }, null, fakeExtrude))!;
    const cover = makeShape("sphere", { id: "cover", x: 14, z: 3, elevation: 8, width: 20, depth: 20, size: 20, height: 20 });

    for (const [label, h, c] of [
      ["extruded mirrorY", canonicalizeShape({ ...house, mirrorY: true }), cover],
      ["extruded mirrorZ", canonicalizeShape({ ...house, mirrorZ: true }), canonicalizeShape({ ...cover, z: -cover.z })],
    ] as const) {
      const res = await ruinResult(openedRuinHouse(h), c, normalizeRuinSettings({ ragged: 0 }));
      expect(res.cuts.length, label).toBeGreaterThan(0);
      expect(res.body, label).not.toBeNull();
      for (const cut of res.cuts) expect(det3(cut.u, cut.v, cut.n), label).toBeGreaterThan(0.99);
    }
  });

  it("normalizes a direct left-handed RuinBrick frame passed to ruinedBricks", () => {
    const body = runtime.Manifold.cube([40, 20, 4]).translate([-20, 0, -2]);
    const bricks: RuinBrick[] = [
      { center: [0, 10, 2.3], u: [-1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], size: [10, 5, 1] },
      { center: [11, 10, 2.3], u: [-1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], size: [10, 5, 1] },
    ];
    const cover = runtime.Manifold.sphere(6, 20).translate([0, 10, 2]);
    const res = ruinedBricks(runtime, soupOf(body), bricks, soupOf(cover), normalizeRuinSettings({ ragged: 0 }));
    expect(res.cuts.length).toBeGreaterThan(0);
    for (const cut of res.cuts) expect(det3(cut.u, cut.v, cut.n)).toBeGreaterThan(0.99);
    body.delete();
    cover.delete();
  });
});
