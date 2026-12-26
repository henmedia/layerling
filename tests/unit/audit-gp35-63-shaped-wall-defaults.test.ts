import { describe, expect, it } from "vitest";
import { MAX_SHAPED_WALL, MIN_SHAPED_WALL } from "@/lib/shapedCylinderSettings";
import { DEFAULT_WORKPLANE_WORKSPACE, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";

/*
 * Audit gp35-63: normalizeShapeCustomizations for shapedCylinder must normalize positive shapedWall
 * via normalizeShapedWall so saved workspace defaults cannot stay in (0, MIN_SHAPED_WALL).
 */
describe("Audit gp35-63: shapedCylinder saved workspace default shapedWall", () => {
  it("raises positive shapedWall below MIN_SHAPED_WALL to MIN_SHAPED_WALL while keeping 0 and undefined", () => {
    const thin = normalizeWorkspaceSettings({
      ...DEFAULT_WORKPLANE_WORKSPACE,
      shapeCustomizations: { shapedCylinder: { shapedWall: 0.1 } },
    });
    expect(thin.shapeCustomizations.shapedCylinder?.shapedWall).toBe(MIN_SHAPED_WALL);

    const solid = normalizeWorkspaceSettings({
      ...DEFAULT_WORKPLANE_WORKSPACE,
      shapeCustomizations: { shapedCylinder: { shapedWall: 0 } },
    });
    expect(solid.shapeCustomizations.shapedCylinder?.shapedWall).toBe(0);

    const negative = normalizeWorkspaceSettings({
      ...DEFAULT_WORKPLANE_WORKSPACE,
      shapeCustomizations: { shapedCylinder: { shapedWall: -2 } },
    });
    expect(negative.shapeCustomizations.shapedCylinder?.shapedWall).toBe(0);

    const valid = normalizeWorkspaceSettings({
      ...DEFAULT_WORKPLANE_WORKSPACE,
      shapeCustomizations: { shapedCylinder: { shapedWall: 4.5 } },
    });
    expect(valid.shapeCustomizations.shapedCylinder?.shapedWall).toBe(4.5);

    const huge = normalizeWorkspaceSettings({
      ...DEFAULT_WORKPLANE_WORKSPACE,
      shapeCustomizations: { shapedCylinder: { shapedWall: MAX_SHAPED_WALL + 50 } },
    });
    expect(huge.shapeCustomizations.shapedCylinder?.shapedWall).toBe(MAX_SHAPED_WALL);

    const omitted = normalizeWorkspaceSettings({
      ...DEFAULT_WORKPLANE_WORKSPACE,
      shapeCustomizations: { shapedCylinder: { shapedTop: 4 } },
    });
    expect(omitted.shapeCustomizations.shapedCylinder?.shapedWall).toBeUndefined();
  });
});
