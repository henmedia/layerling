import { strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { withoutStaleBaseplateMagnets } from "@/lib/gridfinityGeometry";
import { importLylProject, LYL_SCHEMA_ID } from "@/lib/lylProject";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A bin with magnet holes made into a baseplate kept gridfinityMagnets, which a plate ignored until Discussion #2236, so it
 * was saved 5 mm tall. Opened again it must stay as saved: no floor of 3.6 mm under the bins standing on it, no plate
 * taller than the group it sits in.
 */

function plate(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "gridfinity", color: "#12a4cc", x: 0, z: 0, elevation: 0, size: 84, width: 84, depth: 42, height: 5, rotation: 0, rotationX: 0, rotationZ: 0, locked: false, hidden: false, gridfinityType: "baseplate", gridfinityMagnets: true, ...overrides };
}

describe("a baseplate carrying magnets from before Discussion #2236", () => {
  it("drops the switch when the plate was saved without the floor, also inside groups", () => {
    expect(withoutStaleBaseplateMagnets(plate("a")).gridfinityMagnets).toBe(false);
    expect(withoutStaleBaseplateMagnets(plate("a", { height: 7.4, gridfinitySwallowtail: true })).gridfinityMagnets).toBe(false);
    const group = { ...plate("g", { gridfinityType: undefined, kind: "box", gridfinityMagnets: undefined }), groupOperation: "bundle" as const, groupedShapes: [plate("a"), plate("b", { height: 8.6 })] };
    const opened = withoutStaleBaseplateMagnets(group);
    expect(opened.groupedShapes?.map((child) => child.gridfinityMagnets)).toEqual([false, true]);
  });

  it("keeps a plate that has its floor, a bin and a plate without the switch as they are", () => {
    const withFloor = plate("a", { height: 8.6 });
    expect(withoutStaleBaseplateMagnets(withFloor)).toBe(withFloor);
    const bin = plate("b", { gridfinityType: "bin", height: 25 });
    expect(withoutStaleBaseplateMagnets(bin)).toBe(bin);
    const plain = plate("c", { gridfinityMagnets: false });
    expect(withoutStaleBaseplateMagnets(plain)).toBe(plain);
  });

  it("opens a version 0 project, its groups and its history with the height it was saved with", async () => {
    const group = { ...plate("group", { gridfinityType: undefined, kind: "box", gridfinityMagnets: undefined }), groupOperation: "bundle" as const, groupedShapes: [plate("in-group")] };
    const shapes = [plate("single"), group];
    const legacy = strToU8(JSON.stringify({
      schema: LYL_SCHEMA_ID,
      formatVersion: 0,
      project: { id: "stale-magnets", name: "Stale", createdAt: 100, modifiedAt: 200 },
      shapes,
      history: [{ shapes, selectedIds: [] }],
      historyIndex: 0,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: "0.5 mm",
    }));
    const restored = await importLylProject(legacy);
    const single = restored.shapes.find((shape) => shape.id === "single")!;
    expect(single.gridfinityMagnets).toBe(false);
    expect(single.height).toBe(5);
    expect(restored.shapes.find((shape) => shape.id === "group")?.groupedShapes?.[0].gridfinityMagnets).toBe(false);
    expect(restored.history[0].shapes.find((shape) => shape.id === "single")?.height).toBe(5);
  });
});
