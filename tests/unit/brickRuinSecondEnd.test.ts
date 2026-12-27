import { beforeAll, describe, expect, it } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { normalizeRuinSettings } from "@/lib/brickRuin";
import { openedRuinHouse, ruinPreview, ruinResult } from "@/lib/editorBrickRuin";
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

const shape = (kind: "box" | "sphere", at: Partial<WorkplaneShape>) =>
  canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === kind)!, { x: 0, z: 0 }), ...at });
const volume = (soup: ArrayLike<number>) => {
  let sum = 0;
  for (let i = 0; i < soup.length; i += 9) {
    sum += (soup[i] * (soup[i + 4] * soup[i + 8] - soup[i + 5] * soup[i + 7]) - soup[i + 1] * (soup[i + 3] * soup[i + 8] - soup[i + 5] * soup[i + 6]) + soup[i + 2] * (soup[i + 3] * soup[i + 7] - soup[i + 4] * soup[i + 6])) / 6;
  }
  return sum;
};

describe("Ruin: both ends of a free wall", () => {
  it("breaks the wall at its second end as at its first", async () => {
    const wall = shape("box", { id: "wall", name: "Wall", width: 60, depth: 6, size: 60, height: 34 });
    const settings = normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1 });
    const { bricks } = looseBricks(runtime, surfaceTextureInput(wall), settings);
    const made = (await looseBricksBundle(wall, bricks, settings, { color: "#b35b3a", name: LOOSE_BRICK_NAME }, null, async () => shape("box", {})))!;
    const house = canonicalizeShape({ ...made, width: 90, height: 40 });
    const cover = (x: number) => shape("sphere", { id: `cover${x}`, x, z: 2, elevation: 10, width: 30, depth: 30, size: 30, height: 30 });
    for (const [rough, seed] of [[0, 3], [0.7, 3]] as const) {
      const how = normalizeRuinSettings({ rough, seed });
      const opened = openedRuinHouse(house);
      const whole = volume(surfaceTextureInput(opened.wall));
      const alone = await ruinResult(openedRuinHouse(house), cover(-20), normalizeRuinSettings({ rough, seed: 9 }));
      const first = await ruinResult(opened, cover(22), how);
      const second = await ruinResult(openedRuinHouse(ruinPreview(opened, first)!), cover(-20), normalizeRuinSettings({ rough, seed: 9 }));
      const goes = volume(first.body!) - volume(second.body!);
      // Broken alone the same end loses about as much: no brick at the end keeps the wall behind the fallen ones.
      expect(second.gone.length, `rough ${rough}`).toBeGreaterThan(10);
      expect(goes, `rough ${rough}`).toBeGreaterThan(0.7 * (whole - volume(alone.body!)));
    }
  }, 60_000);
});
