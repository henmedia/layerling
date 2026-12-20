import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { shapeSurfacePolygonOffset, sharedShapeMaterial } from "@/components/workplane/viewportShapeObjects";

function makeBox(id: string, hole = false): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    x: 0,
    z: 0,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 10,
    rotation: 0,
    color: "#e67e22",
    hole,
  };
}

describe("coplanar surface polygonOffset depth bias", () => {
  it("orders holes ahead of selected solids and selected solids ahead of unselected solids, all behind -2/-3 overlays", () => {
    const unselected = shapeSurfacePolygonOffset(false, false);
    const selected = shapeSurfacePolygonOffset(false, true);
    const hole = shapeSurfacePolygonOffset(true, false);
    const selectedHole = shapeSurfacePolygonOffset(true, true);

    expect(unselected.polygonOffset).toBe(false);
    expect(selected.polygonOffset).toBe(true);
    expect(hole.polygonOffset).toBe(true);
    expect(selectedHole).toEqual(hole);

    expect(hole.polygonOffsetFactor).toBeLessThan(selected.polygonOffsetFactor);
    expect(selected.polygonOffsetFactor).toBeLessThan(unselected.polygonOffsetFactor);
    expect(hole.polygonOffsetUnits).toBeLessThan(selected.polygonOffsetUnits);
    expect(selected.polygonOffsetUnits).toBeLessThan(unselected.polygonOffsetUnits);

    // Stay strictly behind edge lines / overlays (-2 / -3).
    expect(hole.polygonOffsetFactor).toBeGreaterThan(-2);
    expect(hole.polygonOffsetUnits).toBeGreaterThan(-2);
  });

  it("caches selected and unselected solid materials separately and keeps hole materials stable across selection", () => {
    const solid = makeBox("solid-1", false);
    const matUnselected = sharedShapeMaterial(solid, false, false);
    const matSelected = sharedShapeMaterial(solid, false, true);

    expect(matSelected).not.toBe(matUnselected);
    expect(matUnselected.polygonOffset).toBe(false);
    expect(matSelected.polygonOffset).toBe(true);
    expect(matSelected.polygonOffsetFactor).toBe(-0.4);
    expect(matSelected.polygonOffsetUnits).toBe(-0.5);

    const hole = makeBox("hole-1", true);
    const holeUnselected = sharedShapeMaterial(hole, false, false);
    const holeSelected = sharedShapeMaterial(hole, false, true);
    expect(holeSelected).toBe(holeUnselected);
    expect(holeUnselected.polygonOffset).toBe(true);
    expect(holeUnselected.polygonOffsetFactor).toBe(-0.75);
    expect(holeUnselected.polygonOffsetUnits).toBe(-1);
  });
});
