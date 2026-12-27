import { describe, expect, it } from "vitest";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { patchKeepingWorldCenter } from "@/components/workplane/viewportResize";
import { brickNaturalSize, brickSettings, type BrickFields } from "@/lib/brick";
import { brickUpdatePatch } from "@/lib/brickEdit";
import { brickSizedPatch } from "@/lib/brickResize";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplaneFrame";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBrick(fields: BrickFields, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === "brick")!;
  const settings = brickSettings(fields);
  const base = { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), id: "brick-1", ...settings } as WorkplaneShape;
  const nat = brickNaturalSize(settings);
  return canonicalizeShape({
    ...base,
    width: nat.width,
    depth: nat.depth,
    height: nat.height,
    size: Math.max(nat.width, nat.depth),
    ...extra,
  } as WorkplaneShape);
}

describe("Audit gp39-07: typed size on free-scale bricks matches drag and MCP with Keep proportions and Grow from center", () => {
  it("matches typed depth and height on free-scale bricks with non-zero fit even when Keep proportions is on", () => {
    const flat = horizontalPlacementWorkplane();
    for (const [brickType, brickPlay] of [
      ["studHoles", 0.5],
      ["studHoles", 0.1],
      ["looseStuds", 0.5],
      ["looseStuds", -0.3],
    ] as const) {
      const brick = makeBrick({ brickType, brickScale: "free", brickPitch: 12, brickLength: 4, brickWidth: 2, brickPlay });
      for (const axis of ["width", "depth", "height"] as const) {
        const current = axis === "width" ? shapeWidth(brick) : axis === "depth" ? shapeDepth(brick) : brick.height;
        const target = Math.round(current * 1.75 * 10) / 10;
        const dragged = canonicalizeShape({ ...brick, ...brickSizedPatch(brick, { [axis]: target }) });
        const viaMcp = canonicalizeShape({ ...brick, ...brickUpdatePatch(brick, { [axis]: target }) });
        const typedOff = canonicalizeShape({ ...brick, ...patchFromInspector(brick, { [axis]: target }, { resizeAxis: axis }, false, null, flat, false) });
        const typedProp = canonicalizeShape({ ...brick, ...patchFromInspector(brick, { [axis]: target }, { resizeAxis: axis }, true, null, flat, false) });

        const label = `${brickType} play=${brickPlay} axis=${axis}`;
        expect(typedProp.brickPitch, label).toBeCloseTo(dragged.brickPitch!, 4);
        expect(typedProp.brickPitch, label).toBeCloseTo(viaMcp.brickPitch!, 4);
        expect(typedProp.brickPitch, label).toBeCloseTo(typedOff.brickPitch!, 4);
        const got = axis === "width" ? shapeWidth(typedProp) : axis === "depth" ? shapeDepth(typedProp) : typedProp.height;
        expect(got, label).toBeCloseTo(target, 2);
      }
    }
  });

  it("fits brick settings and preserves world center in patchKeepingWorldCenter / Grow from center", () => {
    const flat = horizontalPlacementWorkplane();
    const freeBrick = makeBrick({ brickScale: "free", brickPitch: 8, brickLength: 4, brickWidth: 2, brickPlates: 3 });
    const centerBefore = (freeBrick.elevation ?? 0) + freeBrick.height / 2;
    const patch = patchFromInspector(freeBrick, { width: 64 }, { resizeAxis: "width" }, false, null, flat, true);
    const after = canonicalizeShape({ ...freeBrick, ...patch });
    const nat = brickNaturalSize(after);

    expect(after.brickPitch).toBeGreaterThan(15);
    expect(shapeWidth(after)).toBeCloseTo(nat.width, 4);
    expect(shapeDepth(after)).toBeCloseTo(nat.depth, 4);
    expect(after.height).toBeCloseTo(nat.height, 4);
    expect((after.elevation ?? 0) + after.height / 2).toBeCloseTo(centerBefore, 3);

    // Fixed-scale brick with Grow from center snaps to whole studs instead of stretching.
    const normalBrick = makeBrick({ brickScale: "normal", brickLength: 4, brickWidth: 2, brickPlates: 3 });
    const normalPatch = patchKeepingWorldCenter(normalBrick, { width: 48 });
    const afterNormal = canonicalizeShape({ ...normalBrick, ...normalPatch });
    expect(afterNormal.brickLength).toBe(6);
    expect(shapeWidth(afterNormal)).toBeCloseTo(brickNaturalSize(afterNormal).width, 4);
    expect((afterNormal.elevation ?? 0) + afterNormal.height / 2).toBeCloseTo(normalBrick.height / 2, 3);
  });
});
