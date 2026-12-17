import { describe, expect, it } from "vitest";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { mcpGearHirthPatch } from "@/lib/mcpShapeSettings";
import type { WorkplaneShape } from "@/types/layerling";

describe("null in create_shape and update_object counts as left out (review of gp9-01)", () => {
  it("drops null except where it takes something off", () => {
    expect(mcpShapeParams("update_object", { id: "a", teeth: 24, width: null, stroke: null, letterEdge: null, rotationPivot: null, textPath: null, threadSize: null }))
      .toEqual({ id: "a", teeth: 24, stroke: null, letterEdge: null, rotationPivot: null, textPath: null });
    const other = { group: null };
    expect(mcpShapeParams("group_objects", other)).toBe(other);
  });

  it("sizes a gear with nulls beside its teeth as one without", () => {
    const gear = { id: "g", name: "Gear", kind: "gear", x: 0, z: 0, elevation: 0, size: 44, width: 44, depth: 44, height: 8, gearType: "spur", gearProfile: "involute", teeth: 20 } as unknown as WorkplaneShape;
    const plain = mcpGearHirthPatch(gear, { teeth: 24 }, { teeth: 24 });
    expect(plain.width).toBeGreaterThan(44);
    expect(mcpGearHirthPatch(gear, { teeth: 24 }, mcpShapeParams("update_object", { teeth: 24, width: null, depth: null, size: null }))).toEqual(plain);
  });
});
