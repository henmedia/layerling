import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { openGroupPartOrder, trackOpenGroupParts, type OpenGroupLevel } from "@/lib/openGroupParts";
import type { WorkplaneShape } from "@/types/layerling";

function box(id: string, x: number, color: string): WorkplaneShape {
  return {
    id,
    kind: "box",
    name: id,
    color,
    x,
    z: 0,
    elevation: 0,
    width: 20,
    height: 20,
    depth: 20,
    size: 20,
    rotation: 0,
  };
}

describe("Audit gp19-40: open group Done keeps object list drag order with restored part ids", () => {
  it("matches restored -ungroup- part ids via session.openedIds, not original.groupedShapes ids", () => {
    const group = groupedShape([
      box("part-a", -30, "#ef4444"),
      box("part-b", 0, "#3b82f6"),
      box("part-c", 30, "#22c55e"),
    ]);
    const restored = restoreGroupedChildren(group);
    const childIds = restored.map((part) => part.id);
    const level: OpenGroupLevel = {
      original: group,
      childIds,
      openedIds: childIds,
      notes: [],
    };

    // Sanity: restoreGroupedChildren assigns fresh derived -ungroup- ids that differ from group.groupedShapes.
    const preOpenIds = new Set((group.groupedShapes ?? []).map((part) => part.id));
    expect(childIds.every((id) => !preOpenIds.has(id))).toBe(true);

    // User drags the third part to the front in the object list.
    const draggedListOrder = [childIds[2], childIds[0], childIds[1]];

    // Counter-proof: the old code passed preOpenIds, which matched nothing and discarded the drag.
    expect(openGroupPartOrder(level.childIds, preOpenIds, draggedListOrder)).toEqual(childIds);

    // Fixed: session.openedIds matches the opened loose parts and keeps the dragged order.
    const ordered = openGroupPartOrder(level.childIds, new Set(level.openedIds ?? level.childIds), draggedListOrder);
    expect(ordered).toEqual(draggedListOrder);
  });

  it("keeps replacement parts in their tracked slot while sorting the originally opened parts by list order", () => {
    const group = groupedShape([
      box("part-a", -30, "#ef4444"),
      box("part-b", 0, "#3b82f6"),
      box("part-c", 30, "#22c55e"),
    ]);
    const restored = restoreGroupedChildren(group);
    const openedIds = restored.map((part) => part.id);

    // Middle part is replaced by a new object (e.g. split or grouped) while the group is open.
    const replaced = trackOpenGroupParts(
      openedIds,
      restored,
      [restored[0], restored[2], { id: "replacement-b" }],
    );
    // User drags part-c above part-a; replacement-b sits at the end of the scene list.
    const listOrder = [openedIds[2], openedIds[0], "replacement-b"];

    const ordered = openGroupPartOrder(replaced, new Set(openedIds), listOrder);
    expect(ordered).toEqual([openedIds[2], "replacement-b", openedIds[0]]);
  });

  it("wires openedIds in LayerlingEditor openGroupForEditing and finishOpenGroup", () => {
    const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const openBody = editor.slice(editor.indexOf("const openGroupForEditing"), editor.indexOf("const openGroupForEditing") + 2500);
    const finishBody = editor.slice(editor.indexOf("const finishOpenGroup"), editor.indexOf("const finishOpenGroup") + 1500);
    expect(openBody).toContain("openedIds: childIds");
    expect(finishBody).toContain("const openedIds = new Set(session.openedIds ?? childIds);");
  });
});
