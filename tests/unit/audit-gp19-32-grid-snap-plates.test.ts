import { describe, expect, it } from "vitest";
import { plateCenterX, plateCenterZ } from "@/lib/buildPlates";
import { snapShapeFootprintToVisibleGrid } from "@/lib/gridSnap";
import { inchGridPresetMm } from "@/lib/workplaneGrid";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(x: number, z: number, width = 20, depth = 20): WorkplaneShape {
  return {
    id: "box-1",
    name: "Box",
    kind: "box",
    color: "#d41721",
    x,
    z,
    elevation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height: 10,
    rotation: 0,
  };
}

describe("Audit gp19-32: snapShapeFootprintToVisibleGrid on multi-plate workspaces", () => {
  it("snaps a shape on plate 2 to plate 2's own visible grid (256 mm Bambu plate, 5 mm grid)", () => {
    const workspace = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      width: 256,
      depth: 256,
      gridBlockSize: 5,
      plates: ["Plate 1", "Plate 2"],
    };
    const center2X = plateCenterX(workspace, 1); // 256 + 20 = 276
    expect(center2X).toBe(276);

    // A 20x20 box slightly off plate 2's center: edges at 267.2..287.2
    // Nearest visible grid lines on plate 2 (276 + k*5) are 266 and 286 (delta = -1.2 -> x = 276).
    const shape = makeBox(center2X + 1.2, 0, 20, 20);
    const bounds = { minX: shape.x - 10, maxX: shape.x + 10, minZ: -10, maxZ: 10 };
    const snapped = snapShapeFootprintToVisibleGrid(shape, bounds, workspace);

    expect(snapped.x).toBeCloseTo(276, 6);
    expect(snapped.z).toBe(0);
    // Both footprint edges lie on plate 2's visible grid lines (276 - 10 = 266, 276 + 10 = 286)
    expect(bounds.minX + snapped.x - shape.x).toBeCloseTo(266, 6);
    expect(bounds.maxX + snapped.x - shape.x).toBeCloseTo(286, 6);
  });

  it("snaps a shape on plate 2 to plate 2's visible inch grid (1/4 in = 6.35 mm)", () => {
    const step = inchGridPresetMm("1/4 in")!;
    const workspace = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      units: "Imperial" as const,
      gridBlockPreset: "1/4 in",
      gridBlockSize: step,
      width: 220,
      depth: 220,
      plates: ["Plate 1", "Plate 2"],
    };
    const center2X = plateCenterX(workspace, 1); // 220 + 20 = 240
    // Box with left edge 0.4 mm right of plate 2's centre grid line (240)
    const shape = makeBox(center2X + 10.4, 0, 20, 20);
    const bounds = { minX: shape.x - 10, maxX: shape.x + 10, minZ: -10, maxZ: 10 };
    const snapped = snapShapeFootprintToVisibleGrid(shape, bounds, workspace);

    // Left edge snaps directly onto plate 2's centre line 240 (x = 250)
    expect(snapped.x).toBeCloseTo(center2X + 10, 6);
    expect(bounds.minX + snapped.x - shape.x).toBeCloseTo(center2X, 6);
  });

  it("snaps a shape on a second row of plates along Z as well", () => {
    const workspace = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      width: 256,
      depth: 256,
      gridBlockSize: 5,
      plates: ["Plate 1", "Plate 2", "Plate 3"],
      platesPerRow: 2,
    };
    const center3Z = plateCenterZ(workspace, 2); // 256 + 20 = 276
    expect(center3Z).toBe(276);

    const shape = makeBox(0, center3Z + 1.2, 20, 20);
    const bounds = { minX: -10, maxX: 10, minZ: shape.z - 10, maxZ: shape.z + 10 };
    const snapped = snapShapeFootprintToVisibleGrid(shape, bounds, workspace);

    expect(snapped.x).toBe(0);
    expect(snapped.z).toBeCloseTo(center3Z, 6);
  });

  it("keeps single-plate snapping identical to world origin", () => {
    const workspace = { ...DEFAULT_WORKPLANE_WORKSPACE, width: 256, depth: 256, gridBlockSize: 5 };
    const shape = makeBox(11.2, -3.4, 20, 20);
    const bounds = { minX: 1.2, maxX: 21.2, minZ: -13.4, maxZ: 6.6 };
    const snapped = snapShapeFootprintToVisibleGrid(shape, bounds, workspace);

    expect(snapped.x).toBe(10);
    expect(snapped.z).toBe(-5);
  });
});
