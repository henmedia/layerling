import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { openedSketch, sketchEditChange } from "@/lib/sketchEditChange";
import { sketchEditTurn, turnedSketchProfile } from "@/lib/sketchEditTurn";
import { notesWithSketchNotes, resolvedInitialSketchNotes } from "@/lib/sketchNotes";
import { cloneSketchProfile } from "@/lib/sketchSmoothHandles";
import type { SketchProfile, WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/* GP34: a sketch body opened with Edit sketch and finished without a change stays the body it is. */
const square: SketchProfile = {
  points: [[-10, -5], [10, -5], [10, 5], [-10, 5]].map(([x, z], index) => ({ id: `p${index}`, x: x + 0.1, z: z + 0.7 })),
  segments: [0, 1, 2, 3].map((index) => ({ id: `s${index}`, startId: `p${index}`, endId: `p${(index + 1) % 4}` })),
};
const hollowed = {
  id: "body", name: "Box", kind: "mesh", color: "#fff", x: 12.3, z: -7.7, elevation: 0, rotation: 30, width: 20, depth: 10, height: 8, size: 20,
  sketchProfile: square, sketchOperation: "extrude", cadBrep: "exact", cadBrepFrame: { x: 0.1, z: 0.7, elevation: 0, width: 20, depth: 10, height: 8 },
} as WorkplaneShape;
const c = Math.cos(Math.PI / 6);
const s = Math.sin(Math.PI / 6);
const turn = sketchEditTurn({ x: 12.3, z: -7.7 }, { x: c, z: -s }, { x: s, z: c })!;
const notes: WorkplaneNote[] = [
  { id: "n1", text: "hole here", x: 0, z: 0, elevation: 0, anchor: { shapeId: "body", normalized: [0.25, 0.5, -0.3] } } as WorkplaneNote,
];

/** As Edit sketch opens the body: its notes added, turned onto the plate. */
function open(body: WorkplaneShape = hollowed) {
  const own = { ...square, notes: resolvedInitialSketchNotes({ body, drawn: square, notes, operation: "extrude" }) };
  const shown = cloneSketchProfile(turnedSketchProfile(own, turn, "toPlate"));
  return { opened: openedSketch(body, "extrude", square, cloneSketchProfile(shown)), shown };
}
const now = (profile: SketchProfile) => ({ profile, operation: "extrude" as const, revolve: {} });

describe("a body's sketch finished without a change (gp34-69)", () => {
  it("was another body only by the last digits of turning it onto the plate and back", () => {
    const { notes: _notes, ...back } = turnedSketchProfile(open().shown, turn, "toBody");
    const print = (profile: SketchProfile) => editorHistoryEntry([{ ...hollowed, sketchProfile: profile }], [], []).fingerprint;
    expect(print(cloneSketchProfile(back))).not.toBe(print(cloneSketchProfile(square)));
  });

  it("leaves the body as it is, also after an edit was taken back", () => {
    const { opened, shown } = open();
    expect(sketchEditChange(opened, hollowed, now(shown))).toBe("none");
    expect(sketchEditChange(opened, hollowed, now(cloneSketchProfile({ ...shown, stroke: undefined })))).toBe("none");
  });

  it("builds the body again after a real change", () => {
    const { opened, shown } = open();
    const moved = { ...shown, points: shown.points.map((point, index) => (index ? point : { ...point, x: point.x + 0.01 })) };
    expect(sketchEditChange(opened, hollowed, now(moved))).toBe("sketch");
    expect(sketchEditChange(opened, hollowed, now({ ...shown, stroke: { width: 2, align: "center", join: "round", cap: "round" } as SketchProfile["stroke"] }))).toBe("sketch");
    expect(sketchEditChange(opened, hollowed, { ...now(shown), operation: "sweep" })).toBe("sketch");
    expect(sketchEditChange(opened, { ...hollowed, id: "other" }, now(shown))).toBe("sketch");
    expect(sketchEditChange(null, hollowed, now(shown))).toBe("sketch");
  });

  it("builds the body again when it is gone or has another sketch than the one opened", () => {
    const { opened, shown } = open();
    // Undone or deleted on the 3D tab: what is drawn is all there is.
    expect(sketchEditChange(opened, null, now(shown))).toBe("sketch");
    // Undone to an earlier outline, or changed by the AI: Finish means the drawing on the screen.
    const earlier = { ...hollowed, sketchProfile: { ...square, points: square.points.map((point, index) => (index ? point : { ...point, x: point.x - 3 })) } };
    expect(sketchEditChange(opened, earlier, now(shown))).toBe("sketch");
    // Made another kind of body from the same sketch.
    expect(sketchEditChange(opened, { ...hollowed, sketchOperation: "sweep" }, now(shown))).toBe("sketch");
    expect(sketchEditChange(opened, { ...hollowed, sketchOperation: undefined }, now(shown))).toBe("none");
    // Only moved, or the same sketch in another object, as undo and redo leave it.
    expect(sketchEditChange(opened, { ...hollowed, x: 50, sketchProfile: cloneSketchProfile(square) }, now(shown))).toBe("none");
    const revolve = { ...hollowed, sketchOperation: "revolve", sketchRevolve: { startAngle: 0, sweepAngle: 360, sides: 64, quality: 5 } } as WorkplaneShape;
    const turned = openedSketch(revolve, "revolve", square, cloneSketchProfile(square), revolve.sketchRevolve);
    const changed = { ...revolve, sketchRevolve: { ...revolve.sketchRevolve!, sweepAngle: 180 } } as WorkplaneShape;
    expect(sketchEditChange(turned, changed, { profile: square, operation: "revolve", revolve: revolve.sketchRevolve! })).toBe("sketch");
  });

  it("asks a revolve's own settings too, and builds a revolve that is no exact body again (guide)", () => {
    const revolve = { ...hollowed, sketchOperation: "revolve", sketchRevolve: { startAngle: 0, sweepAngle: 360, sides: 64, quality: 5 } } as WorkplaneShape;
    const opened = openedSketch(revolve, "revolve", square, cloneSketchProfile(square), revolve.sketchRevolve);
    const at = (settings: object, body = revolve) => sketchEditChange(opened, body, { profile: square, operation: "revolve", revolve: { ...revolve.sketchRevolve, ...settings } });
    expect(at({})).toBe("none");
    expect(at({ sweepAngle: 180 })).toBe("sketch");
    expect(at({}, { ...revolve, cadBrep: undefined })).toBe("sketch");
  });

  it("puts changed notes back where they were drawn, on the body as it is", () => {
    const { opened, shown } = open();
    const written = { ...shown, notes: [{ ...shown.notes![0], text: "other text" }, { id: "n2", text: "new", x: 12.3, z: -7.7 }] };
    expect(sketchEditChange(opened, hollowed, now(written))).toBe("notes");
    const after = notesWithSketchNotes(notes, "body", hollowed, turnedSketchProfile(written, turn, "toBody").notes!, opened.noteFrame(hollowed));
    expect(after.map((note) => note.text)).toEqual(["other text", "new"]);
    after[0].anchor!.normalized!.forEach((value, index) => expect(value).toBeCloseTo([0.25, 0.5, -0.3][index], 9));
  });

  it("builds the body again for notes when the place of its sketch is baked into it and no longer known", () => {
    // Made exact while it was turned, then mirrored once: no edge treatment, but its own frame is not the sketch's either.
    const exact = { ...hollowed, rotation: 0, sketchPose: { anchor: { x: 0, z: 0 }, height: 8, transform: { position: [0, 0, 0], rotation: [0, 0.785, 0], scale: [1, 1, 1] } }, mirrorX: true } as unknown as WorkplaneShape;
    const opened = { ...open().opened, body: { ...open().opened.body, posed: false } };
    const { shown } = open();
    expect(sketchEditChange(opened, exact, now(shown))).toBe("none");
    expect(sketchEditChange(opened, exact, now({ ...shown, notes: [{ id: "n2", text: "new", x: 0, z: 0 }] }))).toBe("sketch");
  });

  it("is asked by Finish before anything is built, and never for a sketch that came back after a reload", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const finish = editor.indexOf("const finishSketch = useCallback");
    const asked = editor.indexOf("sketchEditChange(openedSketchRef.current, editedBody", finish);
    expect(asked).toBeGreaterThan(finish);
    expect(asked).toBeLessThan(editor.indexOf("if (sketchOfText) {", finish));
    expect(editor).toContain("openedSketchRef.current = body && !draftOptions ? openedSketch(");
  });
});
