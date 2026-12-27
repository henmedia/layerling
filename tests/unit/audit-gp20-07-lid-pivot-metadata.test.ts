import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { groupedShape } from "@/lib/editorBooleans";
import { lidGroupBody, lidGroupWithBoxMetadata } from "@/lib/lidGroup";
import { shapePivotFromWorld, shapePivotWorld } from "@/lib/rotationPivot";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x: 260,
    z: 180,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 30,
    height: 24,
    rotation: 0,
    ...overrides,
  };
}

describe("audit gp20-07: lid group creation and remake preserve rotationPivot and metadata", () => {
  it("lidGroupWithBoxMetadata carries world rotationPivot and metadata onto a lid-body group and round-trips through lidGroupBody", () => {
    const pivotWorld = { x: 274, y: 18, z: 171 };
    const bare = makeBox("box-1", {
      finish: "wood",
      transparent: true,
      listFolder: "boxes",
      shapeLocked: true,
      formulas: { width: "40" },
      pinnedSizes: { width: true },
      pinnedSelections: [{ id: "old-sel", axis: "width", value: 40 } as never],
    });
    const source: WorkplaneShape = { ...bare, rotationPivot: shapePivotFromWorld(bare, pivotWorld) };
    // Hinge knuckles shift the group's bounding box backwards along -Z.
    const knuckles = makeBox("knuckles", { x: 260, z: 162, width: 20, depth: 6, height: 6, elevation: 18 });
    const rawGroup = groupedShape([source, knuckles])!;
    expect(rawGroup.rotationPivot).toBeUndefined();
    expect(rawGroup.finish).toBeUndefined();

    const grouped = lidGroupWithBoxMetadata(source, rawGroup);
    expect(grouped.finish).toBe("wood");
    expect(grouped.transparent).toBe(true);
    expect(grouped.listFolder).toBe("boxes");
    expect(grouped.shapeLocked).toBe(true);
    expect(grouped.formulas).toEqual({ width: "40" });
    expect(grouped.pinnedSizes).toEqual({ width: true });
    expect(grouped.pinnedSelections).toBeUndefined();

    const groupPivot = shapePivotWorld(grouped)!;
    expect(groupPivot).not.toBeNull();
    expect(groupPivot.x).toBeCloseTo(pivotWorld.x, 4);
    expect(groupPivot.y).toBeCloseTo(pivotWorld.y, 4);
    expect(groupPivot.z).toBeCloseTo(pivotWorld.z, 4);

    // Round-trip back out via lidGroupBody keeps the exact same world pivot and metadata.
    const extracted = lidGroupBody(grouped, (child) => child.name === "box-1")!;
    expect(extracted).not.toBeNull();
    expect(extracted.finish).toBe("wood");
    expect(extracted.listFolder).toBe("boxes");
    const extractedPivot = shapePivotWorld(extracted)!;
    expect(extractedPivot.x).toBeCloseTo(pivotWorld.x, 4);
    expect(extractedPivot.y).toBeCloseTo(pivotWorld.y, 4);
    expect(extractedPivot.z).toBeCloseTo(pivotWorld.z, 4);
  });

  it("LayerlingEditor makeLid and withLidsRemade wire lidGroupWithBoxMetadata and keep remade lid rotationPivot", () => {
    const editorPath = path.resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx");
    const source = readFileSync(editorPath, "utf8");
    expect(source).toContain("lidGroupWithBoxMetadata");
    const remadeAt = source.indexOf("const withLidsRemade = useCallback");
    expect(remadeAt).toBeGreaterThan(-1);
    const remadeSlice = source.slice(remadeAt, source.indexOf("const withPartsRemade = useCallback", remadeAt));
    expect(remadeSlice).toContain("old.rotationPivot");
    expect(remadeSlice).toContain("carryPreservedShapeMetadata(old");
  });
});
