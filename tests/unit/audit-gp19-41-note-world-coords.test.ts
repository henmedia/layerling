import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { groupedShape } from "@/lib/editorBooleans";
import { findShapeInHistoryState } from "@/lib/historyRestore";
import * as noteAnchoring from "@/lib/noteAnchoring";
import type { WorkplaneNote, WorkplaneShape } from "@/types/layerling";

function box(id: string, x: number, z: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#d41721", x, z, elevation: 0, size: 10, width: 20, depth: 10, height: 12, rotation: 0, ...overrides };
}

describe("audit gp19-41: live world coordinates for anchored notes in MCP", () => {
  it("resolves anchored note coordinates from the live moved/rotated/mirrored/scaled body instead of stale note.x/y/z", () => {
    const start = box("b1", 0, 0);
    const note: WorkplaneNote = {
      id: "n1",
      text: "Corner",
      ...noteAnchoring.noteAnchorWorld(start, [0.5, 0.5, 0.5]),
      anchor: { shapeId: start.id, normalized: [0.5, 0.5, 0.5] },
    };
    const moved = box("b1", 40, -15, { elevation: 8, rotation: 90, mirrorX: true, width: 30, depth: 10, height: 20 });
    const resolve = (noteAnchoring as { noteWorldPosition?: (n: WorkplaneNote, s: WorkplaneShape | null | undefined) => { x: number; y: number; z: number } }).noteWorldPosition;
    expect(typeof resolve).toBe("function");
    const live = resolve!(note, moved);
    const expected = noteAnchoring.noteAnchorWorld(moved, note.anchor!.normalized);
    expect(live.x).toBeCloseTo(expected.x, 5);
    expect(live.y).toBeCloseTo(expected.y, 5);
    expect(live.z).toBeCloseTo(expected.z, 5);
    expect(live.x).not.toBeCloseTo(note.x, 1);

    // Free note and note whose pinned shape is missing fall back to stored coordinates.
    const { anchor: _a, ...free } = note;
    expect(resolve!(free, moved)).toEqual({ x: note.x, y: note.y, z: note.z });
    expect(resolve!(note, null)).toEqual({ x: note.x, y: note.y, z: note.z });
  });

  it("resolves a note pinned to a child inside a moved group via findShapeInHistoryState", () => {
    const child = box("c1", 10, 0);
    const sibling = box("c2", -10, 0);
    const group = groupedShape([child, sibling])!;
    const childId = group.groupedShapes![0].id;
    const note: WorkplaneNote = {
      id: "n-child",
      text: "Inside group",
      ...noteAnchoring.noteAnchorWorld(child, [0, 0.5, 0]),
      anchor: { shapeId: childId, normalized: [0, 0.5, 0] },
    };
    const movedGroup = { ...group, x: group.x + 25, z: group.z - 10 };
    const found = findShapeInHistoryState([movedGroup], childId);
    expect(found).toBeTruthy();
    const resolve = (noteAnchoring as { noteWorldPosition?: (n: WorkplaneNote, s: WorkplaneShape | null | undefined) => { x: number; y: number; z: number } }).noteWorldPosition!;
    expect(typeof resolve).toBe("function");
    const live = resolve(note, found);
    expect(live.x).toBeCloseTo(35, 4);
    expect(live.y).toBeCloseTo(12, 4);
    expect(live.z).toBeCloseTo(-10, 4);
  });

  it("wires mcpNoteInfo in LayerlingEditor.tsx to noteWorldPosition", () => {
    const source = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = source.indexOf("function mcpNoteInfo(");
    expect(start).toBeGreaterThan(-1);
    const body = source.slice(start, source.indexOf("\n}", start) + 2);
    expect(body).toContain("noteWorldPosition(note, pinned)");
    expect(body).not.toContain("round(note.x)");
    expect(body).not.toContain("round(note.z)");
    expect(body).not.toContain("round(note.y)");
  });
});
