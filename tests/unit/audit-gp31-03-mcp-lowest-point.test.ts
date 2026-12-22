import { describe, expect, it } from "vitest";
import { mcpSkadisSnapLockPatch } from "@/lib/mcpShapeSettings";
import { heightPatchKeepingBase } from "@/lib/rotationPivot";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { MIN_SKADIS_SNAP_HEIGHT, MIN_SKADIS_SNAP_PLATE, MIN_SKADIS_SNAP_WIDTH, skadisDepthForPlate } from "@/lib/skadisGeometry";
import { canonicalizeShape, resizedShapeSize } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function hook(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "skadis")!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "hook", x: 0, z: 0, elevation: 0, ...patch } as WorkplaneShape);
}

function snapPeg(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === "skadisSnapPeg")!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "peg", x: 0, z: 0, elevation: 0, ...patch } as WorkplaneShape);
}

function applyMcpPatch(target: WorkplaneShape, raw: Partial<WorkplaneShape>): WorkplaneShape {
  const patch: Partial<WorkplaneShape> = { ...raw };
  Object.assign(patch, mcpSkadisSnapLockPatch(target, patch));
  return canonicalizeShape({ ...target, ...heightPatchKeepingBase(target, patch) } as WorkplaneShape);
}

const bottom = (shape: WorkplaneShape) => worldBoxOfShapes([shape])!.min.y;

describe("Audit gp31-03: MCP lowest point preservation for turned snap peg and snap-lock hook", () => {
  it("keeps the lowest point when editing a lying or tilted snap peg over MCP", () => {
    const rotations: Partial<WorkplaneShape>[] = [
      { rotationX: 90 },
      { rotationZ: 90 },
      { rotationX: 45, rotationZ: 30 },
      { rotation: 40, rotationX: 70, rotationZ: -25 },
    ];
    const edits: Partial<WorkplaneShape>[] = [
      { skadisArm: 60 },
      { skadisArm: 10 },
      { skadisTip: 25 },
      { skadisArmThickness: 14 },
      { skadisBoard: 10 },
      { skadisClearance: 1 },
    ];
    for (const rot of rotations) {
      const start = snapPeg(rot);
      const startBottom = bottom(start);
      for (const edit of edits) {
        const updated = applyMcpPatch(start, edit);
        expect(bottom(updated), `${JSON.stringify(rot)} ${JSON.stringify(edit)}`).toBeCloseTo(startBottom, 3);
      }
    }
  });

  it("keeps the lowest point when enabling snap lock on a small lying or tilted hook over MCP", () => {
    const rotations: Partial<WorkplaneShape>[] = [
      { rotationX: 90 },
      { rotationZ: 90 },
      { rotationX: 45, rotationZ: 30 },
    ];
    for (const rot of rotations) {
      const small = hook({ width: 6, height: 14, depth: skadisDepthForPlate(1, 0.2), size: 14, ...rot });
      const locked = applyMcpPatch(small, { skadisSnapLock: true });
      expect(locked.width).toBeCloseTo(MIN_SKADIS_SNAP_WIDTH, 6);
      expect(locked.height).toBeCloseTo(MIN_SKADIS_SNAP_HEIGHT, 6);
      expect(locked.depth).toBeCloseTo(skadisDepthForPlate(MIN_SKADIS_SNAP_PLATE, 0.2), 6);
      expect(bottom(locked), JSON.stringify(rot)).toBeCloseTo(bottom(small), 3);
    }
  });

  it("leaves upright parts and explicit position/rotation patches unchanged", () => {
    const uprightSmall = hook({ width: 6, height: 14, depth: skadisDepthForPlate(1, 0.2), size: 14 });
    const leastDepth = skadisDepthForPlate(MIN_SKADIS_SNAP_PLATE, 0.2);
    expect(mcpSkadisSnapLockPatch(uprightSmall, { skadisSnapLock: true })).toStrictEqual({
      height: MIN_SKADIS_SNAP_HEIGHT,
      width: MIN_SKADIS_SNAP_WIDTH,
      depth: leastDepth,
      size: resizedShapeSize(MIN_SKADIS_SNAP_WIDTH, leastDepth),
    });
    // Explicit elevation is respected and not overwritten.
    const lyingPeg = snapPeg({ rotationX: 90 });
    const withElevation = mcpSkadisSnapLockPatch(lyingPeg, { skadisArm: 60, elevation: 12 });
    expect("elevation" in withElevation).toBe(false);
    // Explicit rotation is respected and not overwritten.
    const withRotation = mcpSkadisSnapLockPatch(lyingPeg, { skadisArm: 60, rotationX: 0 });
    expect("elevation" in withRotation).toBe(false);
    // Same values sent again produce no shift.
    const again = applyMcpPatch(lyingPeg, { skadisArm: 30 });
    expect(bottom(again)).toBeCloseTo(bottom(lyingPeg), 6);
  });
});
