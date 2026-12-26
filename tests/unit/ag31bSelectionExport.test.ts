import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { plateCenterX, plateCenterZ, plateOfShape, shapeMovedBy } from "@/lib/buildPlates";
import { shapeBedFootprint } from "@/lib/printBed";
import { normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

// Antigravity round 31, 37.1 and 37.2: exporting a selection from the export window takes the loose holes that cut it
// along (as the 2D drawing and MCP export_mesh do) and moves a selection that stands on one later build plate onto the
// first plate's spot (as exporting a whole plate does). The editor is not importable in a unit test, so the wiring is
// read from its source and the rule is checked on the library functions it is built from.
const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8").replace(/\r\n/g, "\n");

function box(id: string, x: number, z: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#888888", x, z, elevation: 0, width: 20, depth: 20, height: 10, size: 20, rotation: 0, ...extra } as WorkplaneShape;
}

describe("selection export (Antigravity round 31, 37)", () => {
  it("exportSource hands a selection to selectionExportShapes", () => {
    expect(editor).toContain("function selectionExportShapes(workspace: WorkplaneWorkspaceSettings, selected: readonly WorkplaneShape[], all: readonly WorkplaneShape[])");
    expect(editor).toMatch(/hasSelection \? \{ shapes: selectionExportShapes\(workspaceSettingsRef\.current, selectedShapes, shapes\), selection: true \}/);
  });

  it("the export window's counts read the same bodies while it is open", () => {
    expect(editor).toMatch(/if \(hasSelection\) return topPanel === "export" \? selectionExportShapes\(workspaceSettings, selectedShapes, shapes\) : selectedShapes;/);
  });

  it("the drawing takes its holes from the export source, not unmoved from the scene", () => {
    expect(editor).toContain("await buildDrawing(source, source.shapes, title, info, printPaper, format === \"pdf\")");
    expect(editor).toContain("await buildDrawing(source, source.shapes, projectName, { dimensions: [] }, \"A4\", false)");
  });

  it("a loose hole is taken along only where its footprint reaches a selected solid", () => {
    const part = box("part", 0, 0);
    const near = box("near", 8, 0, { hole: true, width: 6, depth: 6 });
    const far = box("far", 200, 0, { hole: true, width: 6, depth: 6 });
    const reach = shapeBedFootprint(part);
    const reaches = (hole: WorkplaneShape) => {
      const footprint = shapeBedFootprint(hole);
      return footprint.minX <= reach.maxX && footprint.maxX >= reach.minX && footprint.minZ <= reach.maxZ && footprint.maxZ >= reach.minZ;
    };
    expect(reaches(near)).toBe(true);
    expect(reaches(far)).toBe(false);
  });

  it("a selection on plate 2 moves by the plates' distance onto the first one, its hole with it", () => {
    const workspace = normalizeWorkspaceSettings({ plates: ["A", "B", "C"] });
    expect(Math.hypot(plateCenterX(workspace, 1), plateCenterZ(workspace, 1))).toBeGreaterThan(100);
    const part = box("part", plateCenterX(workspace, 1), plateCenterZ(workspace, 1));
    const hole = box("hole", plateCenterX(workspace, 1) + 8, plateCenterZ(workspace, 1), { hole: true, width: 6, depth: 6 });
    expect(plateOfShape(workspace, part)).toBe(1);
    const dx = plateCenterX(workspace, 0) - plateCenterX(workspace, 1);
    const dz = plateCenterZ(workspace, 0) - plateCenterZ(workspace, 1);
    const [movedPart, movedHole] = [part, hole].map((shape) => shapeMovedBy(shape, dx, dz));
    expect(plateOfShape(workspace, movedPart)).toBe(0);
    expect(movedHole.x - movedPart.x).toBeCloseTo(8, 9);
    expect(editor).toMatch(/if \(plate === 0 \|\| deciding\.some\(\(shape\) => plateOfShape\(workspace, shape\) !== plate\)\) return scoped;/);
  });
});
