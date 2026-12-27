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

describe("audit gp39-02: turned bricks on the same wall plane", () => {
  it("keeps the wall's upright course frame even when the first brick is turned 90 degrees", () => {
    const wall = block(-30, 0, -2, 60, 30, 4);
    const soup = soupOf(wall);
    const { bricks } = looseBricks(runtime, soup, normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1 }));
    const front = bricks.filter((b) => b.n[2] > 0.9);
    const cover = ball(15, 0, 5, 2);

    const base = ruinedBricks(runtime, soup, front, soupOf(cover), normalizeRuinSettings({ ragged: 0 }));
    const baseVol = solidOf(base.body!).volume();

    // First brick turned 90 deg in plane with swapped size so its footprint stays identical, only its local axes turn
    const turnedFirst = front.map((b, i) =>
      i === 0 ? { ...b, u: [0, 1, 0] as [number, number, number], v: [-1, 0, 0] as [number, number, number], size: [b.size[1], b.size[0], b.size[2]] as [number, number, number] } : b,
    );
    const res = ruinedBricks(runtime, soup, turnedFirst, soupOf(cover), normalizeRuinSettings({ ragged: 0 }));
    expect(res.gone).toEqual(base.gone);
    expect(solidOf(res.body!).volume()).toBeCloseTo(baseVol, 1);
    for (const cut of res.cuts) expect(cut.v[1]).toBeGreaterThan(0.99);
    wall.delete();
  });

  it("projects a 90-degree turned (soldier) brick's width and height onto the wall frame", () => {
    const wall = block(-30, 0, -2, 60, 30, 4);
    const soup = soupOf(wall);
    const { bricks } = looseBricks(runtime, soup, normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1 }));
    const front = bricks.filter((b) => b.n[2] > 0.9);
    // Pick a brick near the middle and stand it vertically (10mm tall along world Y, 5mm wide along world X)
    const midIdx = front.findIndex((b) => Math.abs(b.center[0]) < 6 && Math.abs(b.center[1] - 15) < 4);
    const turned = front.map((b, i) =>
      i === midIdx ? { ...b, u: [0, 1, 0] as [number, number, number], v: [-1, 0, 0] as [number, number, number] } : b,
    );
    const cover = ball(2.5, front[midIdx].center[0], front[midIdx].center[1], 2);
    const res = ruinedBricks(runtime, soup, turned, soupOf(cover), normalizeRuinSettings({ ragged: 0 }));
    expect(res.gone).toContain(midIdx);
    const ring = res.cuts[0].rings[0];
    const cutW = Math.max(...ring.map((p) => p[0])) - Math.min(...ring.map((p) => p[0]));
    const cutH = Math.max(...ring.map((p) => p[1])) - Math.min(...ring.map((p) => p[1]));
    // Standing brick is ~4mm wide x ~9mm tall; with surrounding joints cut height must exceed cut width
    expect(cutH).toBeGreaterThan(cutW);
    wall.delete();
  });
});
