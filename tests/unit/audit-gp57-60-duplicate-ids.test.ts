import { describe, expect, it } from "vitest";
import { mcpExplicitIds, mcpObjectIdsOrSelection, mcpResolveObjectIds } from "@/lib/layerlingMcpProtocol";
import { planThreadMatch, shapesInPickedOrder } from "@/lib/threadMatch";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { threadNaturalFootprint, threadSettings } from "@/lib/threadGeometry";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp57-60: duplicate ids in MCP id lists are deduplicated preserving order", () => {
  it("deduplicates repeated ids in mcpExplicitIds, mcpResolveObjectIds and mcpObjectIdsOrSelection", () => {
    const pool = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(mcpExplicitIds(["a", "a"], "object ids")).toEqual(["a"]);
    expect(mcpExplicitIds(["b", "a", "b", "c", "a"], "object ids")).toEqual(["b", "a", "c"]);
    expect(mcpResolveObjectIds(["a", "a"], pool)).toEqual(["a"]);
    expect(mcpResolveObjectIds(["b", "a", "b"], pool)).toEqual(["b", "a"]);
    expect(mcpObjectIdsOrSelection(["a", "a"], pool, ["a", "b"])).toEqual(["a"]);
  });

  it("deduplicates repeated ids in shapesInPickedOrder so match_threads rejects [a, a] as one part", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.id === "thread")!;
    const merged: WorkplaneShape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "screw", threadRole: "screw", threadDiameter: 16, threadPitch: 2, height: 30 };
    const footprint = threadNaturalFootprint(threadSettings(merged));
    const screw = canonicalizeShape({ ...merged, width: footprint.width, depth: footprint.depth, size: Math.max(footprint.width, footprint.depth) });

    const picked = shapesInPickedOrder([screw], ["screw", "screw"]);
    expect(picked).toHaveLength(1);
    expect(planThreadMatch(picked)).toEqual({ ok: false, reason: "selectTwo" });
  });
});
