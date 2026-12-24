import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { nameForNewGroup } from "@/lib/groupName";
import { objectListAnchor, objectListClickSelection } from "@/lib/objectListSelection";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, name: string, color: string): WorkplaneShape {
  return canonicalizeShape({
    id,
    kind: "box",
    name,
    x: 0,
    z: 0,
    width: 20,
    depth: 20,
    height: 20,
    elevation: 0,
    rotationY: 0,
    color,
  });
}

describe("selection order consistency (audit gp10-08)", () => {
  it("MCP array_objects uses scene order and nameForNewGroup like UI applyArrayTool and group_objects", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = source.indexOf('if (command.action === "array_objects")');
    expect(start).toBeGreaterThan(-1);
    const end = source.indexOf('if (command.action === "apply_edge_treatment")', start);
    expect(end).toBeGreaterThan(start);
    const block = source.slice(start, end);

    // 1. Must collect picked shapes in scene order (same as group_objects, bundle_objects, hull_objects, UI applyArrayTool),
    //    so reversing params.ids does not change firstSolid.color or child order.
    expect(block).toContain("currentShapes().filter((shape) => pickedIds.has(shape.id))");
    expect(block).not.toContain("ids.map((id) => findShape(id))");

    // 2. When group: true, must name the group via nameForNewGroup(sources, result.group.name) like UI applyArrayTool.
    expect(block).toContain("...nameForNewGroup(sources, result.group.name)");
  });

  it("nameForNewGroup is order-independent across A+B and B+A", () => {
    const named = makeBox("a", "Bracket", "#ef4444");
    const plain = makeBox("b", "Box", "#3b82f6");
    expect(nameForNewGroup([named, plain], "Group").name).toBe("Bracket");
    expect(nameForNewGroup([plain, named], "Group").name).toBe("Bracket");
  });

  it("objectListClickSelection Shift-range always follows list display order", () => {
    const listed = ["s1", "s2", "s3", "s4"];
    const anchorDown = objectListAnchor(listed, ["s1"], "s1");
    expect(objectListClickSelection(listed, ["s1"], anchorDown, "s3", { range: true, toggle: false })).toEqual({
      ids: ["s1", "s2", "s3"],
      mode: "replace",
    });
    const anchorUp = objectListAnchor(listed, ["s3"], "s3");
    expect(objectListClickSelection(listed, ["s3"], anchorUp, "s1", { range: true, toggle: false })).toEqual({
      ids: ["s1", "s2", "s3"],
      mode: "replace",
    });
  });
});
