import { describe, expect, it } from "vitest";
import { BRICK_LEGACY_TYPES, BRICK_TYPES } from "@/lib/brick";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { normalizeShapeCustomizations, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";

describe("Audit gp30-08: saved shapeCustomizations.brick.brickType preserves legacy brick types", () => {
  it.each(BRICK_LEGACY_TYPES)("keeps saved legacy brickType %s when normalizing workspace settings", (type) => {
    const normalized = normalizeWorkspaceSettings({
      shapeCustomizations: {
        brick: { brickType: type, brickLength: 4 },
      },
    });
    expect(normalized.shapeCustomizations.brick).toEqual({ brickType: type, brickLength: 4 });
  });

  it("rejects unknown brick types while keeping all offered types and leaving new bricks on standard defaults", () => {
    for (const type of BRICK_TYPES) {
      expect(normalizeShapeCustomizations({ brick: { brickType: type } }).brick?.brickType).toBe(type);
    }
    expect(normalizeShapeCustomizations({ brick: { brickType: "notABrick" as never } }).brick).toBeUndefined();

    const brickAsset = toolbarShapeAssets.find((a) => a.kind === "brick")!;
    const fresh = makeShapeFromAsset(brickAsset);
    expect(fresh.brickType).toBe("block");
    expect(BRICK_TYPES).not.toContain("axle");
  });
});
