import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { shapeFromCadMesh } from "@/lib/editorSketchCad";
import { noteAnchorFromWorld, noteAnchorWorld } from "@/lib/noteAnchoring";
import * as rotationZero from "@/lib/rotationZero";
import { sketchPoseOf } from "@/lib/sketchPlacement";
import type { SketchProfile, WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/*
 * A chamfer, fillet or hollowing bakes a body's turn and mirror into its exact body, and taking it back, laying it again
 * or building the body anew from its sketch gives them back. A pin is a share of the body's size in the body's own
 * directions, so left alone it hung up to 28 mm beside the body each time one of the two happened.
 */
const outline: SketchProfile = {
  points: [[10, 20], [50, 20], [50, 30], [10, 30]].map(([x, z], index) => ({ id: `p${index}`, x, z })),
  segments: [0, 1, 2, 3].map((index) => ({ id: `s${index}`, startId: `p${index}`, endId: `p${(index + 1) % 4}` })),
};
const body = (patch: Partial<WorkplaneShape>): WorkplaneShape => ({
  id: "b", name: "B", kind: "mesh", color: "#fff", x: 100, z: 50, elevation: 3, rotation: 0, width: 40, depth: 10, height: 8, size: 40,
  sketchProfile: outline, sketchOperation: "extrude", cadBrep: "exact", cadBrepFrame: { x: 30, z: 25, elevation: 0, width: 40, depth: 10, height: 8 }, ...patch,
} as WorkplaneShape);

/** The body chamfered: its corners where they stood, turn and mirror gone into the mesh. */
function treated(before: WorkplaneShape): WorkplaneShape {
  const corners = [-0.5, 0.5].flatMap((x) => [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) => noteAnchorWorld(before, [x, y, z]))));
  const faces = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
  const baked = shapeFromCadMesh(before, new Float32Array(corners.flatMap(({ x, y, z }) => [x, y, z])), new Float32Array(0), new Uint32Array(faces), "chamfered")!;
  return { ...baked, edgeTreatments: [{ kind: "chamfer", amount: 1, edgeCount: 1 }] } as unknown as WorkplaneShape;
}
/** The body as it is built again from its sketch: turned as its sketch lay, its own size back. */
function builtAgain(baked: WorkplaneShape, before: WorkplaneShape): WorkplaneShape {
  const pose = sketchPoseOf(baked);
  return { ...before, x: pose.x, z: pose.z, elevation: pose.elevation, rotation: pose.rotation, rotationX: pose.rotationX, rotationZ: pose.rotationZ, mirrorX: pose.mirrorX, mirrorY: pose.mirrorY, mirrorZ: pose.mirrorZ };
}
const pinned = (shape: WorkplaneShape, normalized: [number, number, number]): WorkplaneNote =>
  ({ id: "n", text: "here", ...noteAnchorWorld(shape, normalized), anchor: { shapeId: shape.id, normalized } });
const off = (shape: WorkplaneShape, note: WorkplaneNote, spot: { x: number; y: number; z: number }) => {
  const at = noteAnchorWorld(shape, note.anchor!.normalized);
  return Math.hypot(at.x - spot.x, at.y - spot.y, at.z - spot.z);
};
const corner: [number, number, number] = [0.5, 0.5, 0.5];

const cases: Array<[string, Partial<WorkplaneShape>]> = [
  ["turned by 45 degrees", { rotation: 45 }],
  ["on a side wall", { rotationX: 90 }],
  ["tilted every way", { rotation: 35, rotationX: 20, rotationZ: -50 }],
  ["mirrored", { mirrorX: true }],
  ["mirrored and turned", { mirrorZ: true, rotation: 200, rotationX: 30 }],
];

describe("notes on a sketch body whose turn is baked in or given back (gp33-83)", () => {
  it.each(cases)("%s: the first chamfer, taking it back and laying it again leave the note where it stood", (_name, patch) => {
    const before = body(patch);
    const baked = treated(before);
    const note = pinned(before, corner);
    const spot = noteAnchorWorld(before, corner);
    // Left alone, the pin hangs well beside its corner.
    expect(off(baked, note, spot)).toBeGreaterThan(5);
    const [first] = rotationZero.notesOnNewFrame([note], before, baked);
    expect(off(baked, first, spot)).toBeLessThan(1e-3);
    const back = builtAgain(baked, before);
    const [given] = rotationZero.notesOnRebuiltBody([first], baked, back);
    expect(off(back, given, spot)).toBeLessThan(1e-3);
    const [again] = rotationZero.notesOnRebuiltBody([given], back, treated(back));
    expect(off(treated(back), again, spot)).toBeLessThan(1e-3);
  });

  // update_object with a turn and a changed sketch in one call: the pin turns with the body first, as it does with a turn
  // alone, so the rebuild starts from the turned body. Taken from the body before the call it stayed where it hung.
  it.each(cases)("%s: turned and built again in one call, the note goes along to its corner", (_name, patch) => {
    const before = body(patch);
    for (const [standing, note] of [[before, pinned(before, corner)], [treated(before), pinned(treated(before), noteAnchorFromWorld(treated(before), noteAnchorWorld(before, corner)))]] as const) {
      const turned = { ...standing, rotation: standing.rotation + 30 };
      const spot = noteAnchorWorld(turned, note.anchor!.normalized);
      const rebuilt = builtAgain(turned, before);
      const [kept] = rotationZero.notesOnRebuiltBody([note], turned, rebuilt);
      expect(off(rebuilt, kept, spot)).toBeLessThan(1e-3);
      kept.anchor!.normalized.forEach((share, axis) => expect(share).toBeCloseTo(corner[axis], 4));
      const [fromBefore] = rotationZero.notesOnRebuiltBody([note], standing, rebuilt);
      expect(off(rebuilt, fromBefore, spot)).toBeGreaterThan(5);
    }
  });

  it("a body built again with the turn it had keeps its pins as they are, also at another size", () => {
    const before = body({ rotation: 45, mirrorX: true });
    const notes = [pinned(before, corner)];
    expect(rotationZero.notesOnRebuiltBody(notes, before, { ...before, width: 80 })).toBe(notes);
    // The same turn in other angles.
    expect(rotationZero.notesOnRebuiltBody(notes, body({ rotation: 0 }), body({ rotation: 180, rotationX: 180, rotationZ: 180 }))).toBe(notes);
  });

  it("the editor asks for it wherever a body is built again under its own id", () => {
    const source = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    /** The part of the editor from `anchor` on up to where the step is made. */
    const upTo = (anchor: string, commit: string) => {
      const start = source.indexOf(anchor);
      expect(start, anchor).toBeGreaterThan(0);
      return source.slice(start, source.indexOf(commit, start));
    };
    expect(upTo("const removeEdgeTreatment = useCallback(", "if (!commitShapes(")).toContain("notesOnRebuiltBody(notesRef.current, currentTarget, restored.shape)");
    expect(upTo("const editEdgeTreatment = useCallback(", "if (!commitShapes(")).toContain("notesOnRebuiltBody(notesRef.current, currentTarget, restored.shape)");
    expect(upTo("const scheduleSketchFillUpdate = useCallback(", "commitShapes(shapesRef")).toContain("notesOnRebuiltBody(notesRef.current, sourceTarget, rebuilt)");
    expect(upTo("const scheduleRevolveShapeUpdate = useCallback(", "commitShapes(shapesRef")).toContain("notesOnRebuiltBody(notesRef.current, standing, updated)");
    expect(upTo("const changeEdgeTreatmentForMcp = useCallback(", "commitShapes(")).toContain("notesOnRebuiltBody(notesRef.current, currentTarget, changed)");
    const rebuilt = upTo("const replaceRebuiltShape = useCallback(", "syncProjectShapes(next)");
    expect(rebuilt).toContain("editorHistoryEntry(next, selectedIdsRef.current, notesNow, placementWorkplaneRef.current)");
    expect(rebuilt).toContain("setNotes(notesNow)");
    const asked = upTo("let sketchProfileReplaced = false;", "commitShapes(");
    expect(asked.match(/sketchRebuilds\.push\(\[updated, rebuilt\]\)/g)).toHaveLength(2);
    expect(asked).toContain("notesOnRebuiltBody(notesRef.current, before, after)");
  });
});
