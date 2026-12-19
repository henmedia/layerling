import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { groupedShape } from "@/lib/editorBooleans";
import * as noteAnchoring from "@/lib/noteAnchoring";
import { notesOnNewFrame } from "@/lib/rotationZero";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { meshForShape } from "@/lib/editorMeshCore";
import type { WorkplaneNote, WorkplaneShape } from "@/types/layerling";

function box(id: string, x: number, z: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#1166cc", x, z, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...overrides };
}

function pinnedTo(shape: WorkplaneShape, normalized: [number, number, number], id = "n1"): WorkplaneNote {
  return { id, text: "Pin", ...noteAnchoring.noteAnchorWorld(shape, normalized), anchor: { shapeId: shape.id, normalized } };
}

function expectNear(actual: { x: number; y: number; z: number }, expected: { x: number; y: number; z: number }) {
  expect(actual.x).toBeCloseTo(expected.x, 4);
  expect(actual.y).toBeCloseTo(expected.y, 4);
  expect(actual.z).toBeCloseTo(expected.z, 4);
}

describe("audit gp19-41: anchored notes stay attached across bundle holes and in-place rebuilds", () => {
  it("keeps a note pinned to a hole attached when bundling a solid and hole", () => {
    const solid = box("s1", 0, 0, { width: 20, depth: 20, height: 20 });
    const hole = box("h1", 2, 0, { width: 6, depth: 6, height: 22, elevation: -1, hole: true });
    const note = pinnedTo(hole, [0.5, 0, 0], "n-hole");
    const bundle = { ...groupedShape([solid, hole])!, groupOperation: "bundle" as const };
    const [after] = noteAnchoring.notesAfterShapeChange([note], [solid, hole], [bundle]);
    expect(after.anchor?.shapeId).toBe(bundle.id);
    expectNear(noteAnchoring.noteAnchorWorld(bundle, after.anchor!.normalized), noteAnchoring.noteAnchorWorld(hole, [0.5, 0, 0]));
  });

  it("re-anchors notes on group and added part in notesAfterGroupPartsChange", () => {
    const a = box("a", 0, 0);
    const b = box("b", 20, 0);
    const c = box("c", 40, 0);
    const prevGroup = { ...groupedShape([a, b])!, rotation: 30 };
    const noteOnGroup = pinnedTo(prevGroup, [-0.3, 0.5, 0], "n-group");
    const noteOnAdded = pinnedTo(c, [0.25, 0.5, 0], "n-added");
    const worldGroup = noteAnchoring.noteAnchorWorld(prevGroup, noteOnGroup.anchor!.normalized);
    const worldAdded = noteAnchoring.noteAnchorWorld(c, noteOnAdded.anchor!.normalized);
    const nextGroup = { ...groupedShape([a, b, c])!, id: prevGroup.id };

    const fn = (noteAnchoring as {
      notesAfterGroupPartsChange?: (
        notes: WorkplaneNote[],
        previousGroup: WorkplaneShape,
        nextGroup: WorkplaneShape,
        options: { added?: readonly WorkplaneShape[]; taken?: WorkplaneShape },
      ) => WorkplaneNote[];
    }).notesAfterGroupPartsChange;
    expect(typeof fn).toBe("function");

    const afterAdd = fn!([noteOnGroup, noteOnAdded], prevGroup, nextGroup, { added: [c] });
    expect(afterAdd[0].anchor?.shapeId).toBe(nextGroup.id);
    expect(afterAdd[1].anchor?.shapeId).toBe(nextGroup.id);
    expectNear(noteAnchoring.noteAnchorWorld(nextGroup, afterAdd[0].anchor!.normalized), worldGroup);
    expectNear(noteAnchoring.noteAnchorWorld(nextGroup, afterAdd[1].anchor!.normalized), worldAdded);

    // Take part `c` back out: note on `c` moves to `c`, note on `prevGroup` stays on `nextGroup`.
    const smallGroup = { ...groupedShape([a, b])!, id: prevGroup.id };
    const afterTake = fn!(afterAdd, nextGroup, smallGroup, { taken: c });
    expect(afterTake[0].anchor?.shapeId).toBe(smallGroup.id);
    expect(afterTake[1].anchor?.shapeId).toBe(c.id);
    expectNear(noteAnchoring.noteAnchorWorld(smallGroup, afterTake[0].anchor!.normalized), worldGroup);
    expectNear(noteAnchoring.noteAnchorWorld(c, afterTake[1].anchor!.normalized), worldAdded);
  });

  it("shifts anchored notes accurately in notesAfterStretch (positive, negative, replace) and across baked rotation", () => {
    const fn = (noteAnchoring as {
      notesAfterStretch?: (
        notes: WorkplaneNote[],
        before: WorkplaneShape,
        after: WorkplaneShape,
        plane: { normal: [number, number, number]; position: number },
        stretch: number,
        fill?: string,
      ) => WorkplaneNote[];
    }).notesAfterStretch;
    expect(typeof fn).toBe("function");

    const before = box("st", 0, 0, { width: 20, depth: 10, height: 10, rotation: 30 });
    const mesh = meshForShape(before);
    const positions = mesh.faces.flatMap((face) => face.flatMap((idx) => mesh.vertices[idx]));
    const after = splitShapeFromWorldPositions(before, positions, before.id, before.name)!;
    const fixedNote = pinnedTo(before, [-0.4, 0.5, 0], "n-fixed");
    const movingNote = pinnedTo(before, [0.4, 0.5, 0], "n-moving");
    const fixedWorld = noteAnchoring.noteAnchorWorld(before, fixedNote.anchor!.normalized);
    const movingWorld = noteAnchoring.noteAnchorWorld(before, movingNote.anchor!.normalized);
    const plane = { normal: [1, 0, 0] as [number, number, number], position: 0 };

    // Positive stretch (+12 along +X): fixed side stays put, moving side shifts +12 in X.
    const pos = fn!([fixedNote, movingNote], before, after, plane, 12, "cut");
    expectNear(noteAnchoring.noteAnchorWorld(after, pos[0].anchor!.normalized), fixedWorld);
    expectNear(noteAnchoring.noteAnchorWorld(after, pos[1].anchor!.normalized), { x: movingWorld.x + 12, y: movingWorld.y, z: movingWorld.z });

    // Negative stretch (-4 along +X): moving side past cut (x >= 4) shifts -4; fixed side stays put.
    const neg = fn!([fixedNote, movingNote], before, after, plane, -4, "cut");
    expectNear(noteAnchoring.noteAnchorWorld(after, neg[0].anchor!.normalized), fixedWorld);
    expectNear(noteAnchoring.noteAnchorWorld(after, neg[1].anchor!.normalized), { x: movingWorld.x - 4, y: movingWorld.y, z: movingWorld.z });

    // Replace mode: outer body does not shift, only re-anchored to the baked frame.
    const rep = fn!([fixedNote, movingNote], before, after, plane, 5, "replace");
    expectNear(noteAnchoring.noteAnchorWorld(after, rep[0].anchor!.normalized), fixedWorld);
    expectNear(noteAnchoring.noteAnchorWorld(after, rep[1].anchor!.normalized), movingWorld);

    // Direct notesOnNewFrame check for baked-rotation in-place rebuilds (deformKeepingZones / scaleKeepingZones).
    const [baked] = notesOnNewFrame([movingNote], before, after);
    expectNear(noteAnchoring.noteAnchorWorld(after, baked.anchor!.normalized), movingWorld);
  });

  it("wires LayerlingEditor rebuild sites to re-anchor notes only after lock checks pass", () => {
    const source = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const groupPartsStart = source.indexOf("const commitGroupPartsStep = useCallback(");
    const groupPartsBody = source.slice(groupPartsStart, source.indexOf("}, [commitShapes]);", groupPartsStart));
    expect(groupPartsBody).toContain("shapeLockBroken");
    expect(groupPartsBody).toContain("remapNotes");
    expect(groupPartsBody.indexOf("if (held)")).toBeLessThan(groupPartsBody.indexOf("remapNotes("));

    expect(source).toContain("notesAfterGroupPartsChange(");
    expect(source).toContain("notesAfterStretch(");
    expect(source).toContain("notesOnNewFrame(notesRef.current, shape, result.shape)");
    expect(source).toContain("notesOnNewFrame(notesRef.current, gefunden, deformed.shape)");
    expect(source).toContain("byId.get(shape.id)?.replace");
    expect(source).toContain("notesOnNewFrame(notesRef.current, shape, replaced)");
  });
});
