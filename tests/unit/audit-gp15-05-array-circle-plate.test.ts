import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { plateCenterX, plateMiddleOfShapes, plateOfShape } from "@/lib/buildPlates";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

// Gesamtprüfung 15, package 05 (#2849): layerling_array_objects with mode circle and no centre turned the copies of a body
// on plate 2 round the first plate's middle, so they landed on plate 1 and beyond; the editor's Pattern window starts
// with the centre in the middle of the selection's own plate.

const box = (id: string, x: number, z = 0): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#ff0000", x, z, elevation: 0, size: 20, width: 40, depth: 30, height: 30, rotation: 0,
});

describe("a circle pattern turns round the middle of its own plate (gp15-05)", () => {
  const workspace = { ...DEFAULT_WORKPLANE_WORKSPACE, plates: ["", "", ""], platesPerRow: 2 };

  it("gives the middle of the bodies' plate, rows included, and the origin with one plate", () => {
    expect(plateMiddleOfShapes(workspace, [box("a", plateCenterX(workspace, 1) + 10)])).toEqual({ x: plateCenterX(workspace, 1), z: 0 });
    const onThird = box("c", 5, DEFAULT_WORKPLANE_WORKSPACE.depth + 20 + 5);
    expect(plateOfShape(workspace, onThird)).toBe(2);
    expect(plateMiddleOfShapes(workspace, [onThird])).toEqual({ x: 0, z: DEFAULT_WORKPLANE_WORKSPACE.depth + 20 });
    expect(plateMiddleOfShapes(DEFAULT_WORKPLANE_WORKSPACE, [box("d", 300)])).toEqual({ x: 0, z: 0 });
  });

  it("array_objects takes it when no centre is given, and says so", () => {
    const source = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const handler = source.slice(source.indexOf('if (command.action === "array_objects")'), source.indexOf('if (command.action === "array_objects")') + 6000);
    expect(handler).toMatch(/centerX: mcpNumber\(params\.centerX, plateMiddleOfShapes\(workspaceSettingsRef\.current, sources\)\.x\)/);
    expect(handler).toMatch(/centerY: mcpNumber\(params\.centerY, -plateMiddleOfShapes\(workspaceSettingsRef\.current, sources\)\.z\)/);
    const tool = (tools as Array<{ name: string; inputSchema: { properties: Record<string, { description?: string }> } }>).find((entry) => entry.name === "layerling_array_objects")!;
    expect(tool.inputSchema.properties.centerX.description).toMatch(/middle of the build plate the objects stand on/);
  });
});
