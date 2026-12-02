import { describe, expect, it } from "vitest";
import { loftFrameSize, loftShapePatch, loftStoredMeasures } from "@/lib/loftGeometry";
import { mcpLoftPatch } from "@/lib/mcpShapeSettings";
import type { WorkplaneShape } from "@/types/layerling";

function loft(fields: Partial<WorkplaneShape>): WorkplaneShape {
  const base = {
    id: "loft", name: "loft", kind: "loft", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, size: 40, height: 30,
    loftBottomOutline: "rectangle", loftTopOutline: "round", loftBottomWidth: 40, loftBottomDepth: 40, loftTopWidth: 30, loftTopDepth: 30,
    loftBottomCorner: 0, loftTopCorner: 0, loftOffsetX: 0, loftOffsetZ: 0, loftWall: 0,
    ...fields,
  } as unknown as WorkplaneShape;
  const { width, depth } = loftFrameSize(loftStoredMeasures(base));
  return { ...base, width, depth, size: Math.max(width, depth) };
}

/** update_object as the editor runs it: the place asked for first, then what the loft's measures bring. */
function updated(target: WorkplaneShape, params: Record<string, unknown>, change: Parameters<typeof mcpLoftPatch>[1]) {
  const patch: Partial<WorkplaneShape> = {};
  (["x", "z", "elevation"] as const).forEach((key) => {
    if (typeof params[key] === "number") patch[key] = params[key] as number;
  });
  return Object.assign(patch, mcpLoftPatch(target, change, params));
}

describe("update_object on a loft: a place given with loft values is the place", () => {
  it("keeps x, z and elevation asked for along with a wall", () => {
    const target = loft({ x: 10, z: 20, elevation: 5 });
    // The loft's own patch always names the place, here the one it has: laid over the call's it took the move back.
    expect(loftShapePatch(target, { wall: 2 })).toMatchObject({ x: 10, z: 20 });
    const patch = updated(target, { loftWall: 2, x: 50, z: 30, elevation: 12 }, { wall: 2 });
    expect(patch).toMatchObject({ x: 50, z: 30, elevation: 12, loftWall: 2 });
  });

  it("keeps them on a tipped loft whose top moves, where the patch names a height too", () => {
    const target = loft({ rotationZ: 30, elevation: 10 });
    expect(loftShapePatch(target, { offsetX: 10 }).elevation).toBeCloseTo(11.25, 9);
    const patch = updated(target, { loftOffsetX: 10, x: 50, z: 30, elevation: 12 }, { offsetX: 10 });
    expect(patch).toMatchObject({ x: 50, z: 30, elevation: 12, loftOffsetX: 10 });
  });

  it("moves the frame so the bottom stays, on every axis the call leaves alone", () => {
    const target = loft({ x: 10, z: 20, rotationZ: 30, elevation: 10 });
    const own = loftShapePatch(target, { offsetX: 10, offsetZ: -8 });
    // Without a place the patch is the panel's, to the last digit.
    expect(mcpLoftPatch(target, { offsetX: 10, offsetZ: -8 }, { loftOffsetX: 10, loftOffsetZ: -8 })).toEqual(own);
    const patch = updated(target, { loftOffsetX: 10, loftOffsetZ: -8, x: 50 }, { offsetX: 10, offsetZ: -8 });
    expect(patch.x).toBe(50);
    expect(patch.z).toBe(own.z);
    expect(patch.elevation).toBe(own.elevation);
    expect(own.z).not.toBe(20);
  });

  it("writes nothing without loft values, nor for another kind", () => {
    expect(mcpLoftPatch(loft({}), {}, { x: 50 })).toEqual({});
    expect(mcpLoftPatch({ ...loft({}), kind: "box" } as WorkplaneShape, { wall: 2 }, {})).toEqual({});
  });
});
