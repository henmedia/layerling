import { describe, expect, it } from "vitest";
import { groupedShape } from "@/lib/editorBooleans";
import { shapeLockBroken } from "@/lib/shapeLock";
import type { WorkplaneShape } from "@/types/layerling";

function box(id: string, x: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#888888", x, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...extra } as WorkplaneShape;
}

describe("shapeLock audit gp40-05", () => {
  it("refuses mirroring an unlocked group that holds a shape-locked part inside it", () => {
    const lockedPart = box("part", 0, { shapeLocked: true });
    const plain = box("plain", 20);
    const group = groupedShape([lockedPart, plain])!;
    expect(group.shapeLocked).toBeUndefined();

    expect(shapeLockBroken([group], [{ ...group, mirrorX: true }])?.id).toBe(group.id);
    expect(shapeLockBroken([group], [{ ...group, mirrorY: true }])?.id).toBe(group.id);
    expect(shapeLockBroken([group], [{ ...group, mirrorZ: true }])?.id).toBe(group.id);
    // Moving or turning the unlocked group still passes.
    expect(shapeLockBroken([group], [{ ...group, x: group.x + 15, rotation: 45 }])).toBeNull();
  });
});
