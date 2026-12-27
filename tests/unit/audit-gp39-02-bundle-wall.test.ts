import { beforeAll, describe, expect, it } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { normalizeRuinSettings } from "@/lib/brickRuin";
import { hasLooseBricks, openedRuinHouse, RUIN_NOTHING_LEFT_MESSAGE, ruinPair, ruinResult } from "@/lib/editorBrickRuin";
import { groupedShape } from "@/lib/editorBooleans";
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

function makeShape(kind: "box" | "sphere", at: Partial<WorkplaneShape> = {}) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...at });
}

async function makeBrickedWall() {
  const wall = makeShape("box", { id: "wall", name: "Wall", width: 40, depth: 6, size: 40, height: 20 });
  const settings = normalizeSurfaceTexture({ pattern: "bricks", patternPart: true, brickLoose: true, spacing: 10, brickHeight: 5, brickJoint: 1, depth: 1 });
  const { bricks } = looseBricks(runtime, surfaceTextureInput(wall), settings);
  const dummyExtrude = async () => makeShape("box");
  return (await looseBricksBundle(wall, bricks, settings, { color: "#b35b3a", name: LOOSE_BRICK_NAME }, null, dummyExtrude))!;
}

describe("audit gp39-02: bundle wall selection and hole rejection", () => {
  it("skips a leading hole, non-solid or hidden part and keeps it in rest", async () => {
    const house = await makeBrickedWall();
    const bricks = house.groupedShapes!.filter((p) => p.name === LOOSE_BRICK_NAME);
    const wallPart = house.groupedShapes!.find((p) => p.name !== LOOSE_BRICK_NAME)!;
    const hole = makeShape("box", { id: "h1", name: "Hole", hole: true, width: 5, depth: 10, size: 10, height: 5 });
    const hidden = makeShape("box", { id: "hid", name: "Hidden", hidden: true, width: 5, depth: 5, size: 5, height: 5 });
    const ruler = makeShape("box", { id: "r1", name: "Ruler", kind: "ruler" });

    const bundle = canonicalizeShape({ ...groupedShape([hole, hidden, ruler, wallPart, ...bricks])!, id: "b1", groupOperation: "bundle" });
    expect(hasLooseBricks(bundle)).toBe(true);
    const opened = openedRuinHouse(bundle);
    expect(opened.wall.name).toBe("Wall");
    expect(opened.wall.hole).toBeFalsy();
    expect(opened.rest.map((p) => p.name)).toEqual(["Hole", "Hidden", "Ruler"]);
  });

  it("rejects bundles without a solid visible wall and rejects a house toggled to hole", async () => {
    const house = await makeBrickedWall();
    const bricks = house.groupedShapes!.filter((p) => p.name === LOOSE_BRICK_NAME);
    const hole = makeShape("box", { id: "h1", name: "Hole", hole: true, width: 10, depth: 10, size: 10, height: 10 });
    const cover = makeShape("sphere", { id: "cover", x: 10, z: 0, elevation: 5, width: 20, depth: 20, size: 20, height: 20 });

    const holeOnly = canonicalizeShape({ ...groupedShape([hole, ...bricks])!, id: "bho", groupOperation: "bundle" });
    expect(hasLooseBricks(holeOnly)).toBe(false);
    expect(ruinPair([holeOnly, cover])).toBeNull();
    expect(() => openedRuinHouse(holeOnly)).toThrow(RUIN_NOTHING_LEFT_MESSAGE);

    const holeHouse = canonicalizeShape({ ...house, hole: true });
    expect(hasLooseBricks(holeHouse)).toBe(false);
    expect(ruinPair([holeHouse, cover])).toBeNull();
    expect(() => openedRuinHouse(holeHouse)).toThrow(RUIN_NOTHING_LEFT_MESSAGE);
  });

  it("picks the wall the bricks rest on when an extra solid part was reordered ahead of it", async () => {
    const house = await makeBrickedWall();
    const bricks = house.groupedShapes!.filter((p) => p.name === LOOSE_BRICK_NAME);
    const wallPart = house.groupedShapes!.find((p) => p.name !== LOOSE_BRICK_NAME)!;
    const roof = makeShape("box", { id: "roof", name: "Roof", x: 0, z: 0, elevation: 22, width: 44, depth: 10, size: 44, height: 4 });
    const cover = makeShape("sphere", { id: "cover", x: 15, z: 0, elevation: 10, width: 20, depth: 20, size: 20, height: 20 });

    const reordered = canonicalizeShape({ ...groupedShape([roof, wallPart, ...bricks])!, id: "brf", groupOperation: "bundle" });
    const opened = openedRuinHouse(reordered);
    expect(opened.wall.name).toBe("Wall");
    expect(opened.rest.map((p) => p.name)).toEqual(["Roof"]);
    const res = await ruinResult(opened, cover, normalizeRuinSettings({ ragged: 0 }));
    expect(res.cuts.length).toBeGreaterThan(0);
    expect(res.body).not.toBeNull();
  });
});
