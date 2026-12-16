import { describe, expect, it } from "vitest";
import { groupedShape, splitShapesByPlane, type RebuildStretchedGroup } from "@/lib/editorBooleans";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function box(id: string, x: number, width: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#d41721",
    x,
    z: 0,
    elevation: 0,
    rotation: 0,
    width,
    depth: 20,
    height: 10,
    size: Math.max(width, 20),
    ...extra,
  } as unknown as WorkplaneShape);
}

function collectAllIds(shapes: readonly WorkplaneShape[], out: string[] = []): string[] {
  for (const shape of shapes) {
    out.push(shape.id);
    if (shape.groupedShapes) collectAllIds(shape.groupedShapes, out);
  }
  return out;
}

describe("audit gp5-30: splitGroupByParts gives nested hole groups fresh descendant IDs", () => {
  it("produces no duplicate nested IDs and round-trips through .lyl without ID repair", async () => {
    const solid = box("plate", 0, 40);
    const holeA = box("hole-a", -4, 8, { hole: true });
    const holeB = box("hole-b", 4, 8, { hole: true });
    const holeGroup = canonicalizeShape(withHoleMode(groupedShape([holeA, holeB])!, true));
    const outer = canonicalizeShape({ ...groupedShape([solid, holeGroup])!, name: "Outer", groupOperation: "group" });

    // Minimal deterministic splitOne for the solid box along x = 0
    const splitOne: Parameters<typeof splitShapesByPlane>[3] = async (shape) => ({
      parts: [
        canonicalizeShape({ ...shape, id: `${shape.id}-pos`, x: shape.x + shape.width / 4, width: shape.width / 2, size: Math.max(shape.width / 2, shape.depth) }),
        canonicalizeShape({ ...shape, id: `${shape.id}-neg`, x: shape.x - shape.width / 4, width: shape.width / 2, size: Math.max(shape.width / 2, shape.depth) }),
      ],
      closedHoles: 0,
    });

    const rebuildGroup: RebuildStretchedGroup = async (group, parts) =>
      canonicalizeShape({ ...groupedShape(parts)!, id: group.id, name: group.name, groupOperation: "group" });

    const outcome = await splitShapesByPlane(
      [outer],
      { axis: "x", normal: [1, 0, 0], position: 0 },
      () => true,
      splitOne,
      undefined,
      undefined,
      rebuildGroup,
    );

    expect(outcome.status).toBe("done");
    if (outcome.status !== "done") return;
    const halves = outcome.replacements.get(outer.id)!;
    expect(halves).toHaveLength(2);

    const allIds = collectAllIds(halves);
    const uniqueIds = new Set(allIds);
    expect(uniqueIds.size).toBe(allIds.length);

    // Also verify save/open (.lyl) keeps every nested ID intact (no -repaired- mutation)
    const bytes = await exportLylProject({
      projectName: "SplitNestedHole",
      shapes: halves,
      history: [editorHistoryEntry(halves, [])],
      historyIndex: 0,
      assets: [],
      workspace: { width: 220, depth: 220, gridSize: 5 },
    });
    const imported = await importLylProject(bytes);
    const reopenedIds = collectAllIds(imported.shapes);
    expect(reopenedIds).toEqual(allIds);
    expect(reopenedIds.some((id) => id.includes("-repaired-"))).toBe(false);
  });
});
