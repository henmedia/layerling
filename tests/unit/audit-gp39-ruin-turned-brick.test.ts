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

describe("audit gp39: a brick turned on its wall breaks in its own outline", () => {
  it.each([true, false])("leaves no more of it than there was (wall broken along: %s)", (wall) => {
    const angle = Math.PI / 6;
    const bricks: RuinBrick[] = [];
    for (let row = 0; row < 6; row += 1) for (let column = 0; column < 6; column += 1) {
      bricks.push({ center: [-25 + column * 10, 2.5 + row * 5, 0.5], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], size: [9, 4, 1] });
    }
    const turned = bricks.length;
    bricks.push({ center: [0, 40, 0.5], u: [Math.cos(angle), Math.sin(angle), 0], v: [-Math.sin(angle), Math.cos(angle), 0], n: [0, 0, 1], size: [20, 4, 1] });
    const body = soupOf(runtime.Manifold.cube([64, 50, 5]).translate([-32, 0, -5]));
    let pieces = 0;
    for (let seed = 1; seed <= 6; seed += 1) {
      const shape = soupOf(runtime.Manifold.sphere(5, 32).translate([12.5, 45, 0]));
      // Something has to fall for the edge to be there: a brick beside the turned one.
      const all = [...bricks, { center: [12.5, 45, 0.5], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], size: [4, 4, 1] } satisfies RuinBrick];
      const { broken } = ruinedBricks(runtime, body, all, shape, normalizeRuinSettings({ ragged: 0, rough: 1, seed, wall }));
      for (const { brick, body: piece } of broken) {
        if (brick !== turned) continue;
        pieces += 1;
        for (let i = 0; i < piece.length; i += 3) {
          const [x, y] = [piece[i], piece[i + 1] - 40];
          expect(Math.abs(x * Math.cos(angle) + y * Math.sin(angle))).toBeLessThan(10.02);
          expect(Math.abs(-x * Math.sin(angle) + y * Math.cos(angle))).toBeLessThan(2.02);
        }
      }
    }
    expect(pieces).toBeGreaterThan(0);
  });
});
