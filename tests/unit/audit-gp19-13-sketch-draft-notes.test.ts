import { describe, expect, it } from "vitest";
import { revolveEditVerticalTurn, sketchEditTurn, turnedSketchProfile } from "@/lib/sketchEditTurn";
import { resolvedInitialSketchNotes, sketchNoteFrame, sketchNotesFromBody } from "@/lib/sketchNotes";
import type { SketchProfile, WorkplaneNote, WorkplaneShape } from "@/types/layerling";

const square: SketchProfile = {
  points: [
    { id: "a", x: 0, z: 0 },
    { id: "b", x: 20, z: 0 },
    { id: "c", x: 20, z: 20 },
    { id: "d", x: 0, z: 20 },
  ],
  segments: [
    { id: "s0", startId: "a", endId: "b", kind: "line" },
    { id: "s1", startId: "b", endId: "c", kind: "line" },
    { id: "s2", startId: "c", endId: "d", kind: "line" },
    { id: "s3", startId: "d", endId: "a", kind: "line" },
  ],
};

const turnedBody: WorkplaneShape = {
  id: "b1",
  name: "Turned",
  kind: "mesh",
  color: "#78b96b",
  x: 50,
  z: 20,
  elevation: 0,
  size: 20,
  width: 20,
  depth: 20,
  height: 10,
  rotation: 90,
  sketchProfile: square,
  sketchOperation: "extrude",
  cadBrep: "brep",
  cadBrepFrame: { x: 10, z: 10, elevation: 0, width: 20, depth: 20, height: 10 },
};

const turn = sketchEditTurn({ x: 40, z: 30 }, { x: 0, z: -1 }, { x: 1, z: 0 })!;
const bodyNotes: WorkplaneNote[] = [
  { id: "n1", text: "corner", x: 50, y: 10, z: 20, anchor: { shapeId: "b1", normalized: [0.25, 0.5, 0] } },
];

describe("Audit gp19-13: draft reload preserves sketch notes in plate coordinates", () => {
  it("keeps edited/added draft notes verbatim in plate coordinates and lands at the exact spot after Finish", () => {
    const editedPlateNotes = [
      { id: "n1", text: "edited", x: 52, z: 17 },
      { id: "n2", text: "added", x: 44, z: 25 },
    ];
    const plateDraft = turnedSketchProfile({ ...square, notes: editedPlateNotes }, turn, "toPlate");
    // Override with the exact edited plate coordinates stored in the draft.
    const draftProfile: SketchProfile = { ...plateDraft, notes: editedPlateNotes };

    const loaded = resolvedInitialSketchNotes({
      body: turnedBody,
      drawn: draftProfile,
      notes: bodyNotes,
      operation: "extrude",
      keepDraftNotes: true,
      draftTurn: turn,
    });
    expect(loaded).toEqual(editedPlateNotes);

    const finished = turnedSketchProfile({ ...draftProfile, notes: loaded }, turn, "toBody").notes!;
    expect(finished[0].text).toBe("edited");
    expect(finished[0].x).toBeCloseTo(13, 9);
    expect(finished[0].z).toBeCloseTo(12, 9);
    expect(finished[1].id).toBe("n2");
  });

  it("keeps an explicitly emptied draft notes array instead of resurrecting deleted body notes", () => {
    const draftProfile: SketchProfile = { ...turnedSketchProfile(square, turn, "toPlate"), notes: [] };
    const loaded = resolvedInitialSketchNotes({
      body: turnedBody,
      drawn: draftProfile,
      notes: bodyNotes,
      operation: "extrude",
      keepDraftNotes: true,
      draftTurn: turn,
    });
    expect(loaded).toEqual([]);
  });

  it("turns body notes once into plate coordinates for legacy drafts without notes", () => {
    const originalBodyNote = sketchNotesFromBody(bodyNotes, turnedBody, sketchNoteFrame(turnedBody, "extrude", square))[0];
    const legacyDraft: SketchProfile = { ...turnedSketchProfile(square, turn, "toPlate") };
    delete legacyDraft.notes;

    const loaded = resolvedInitialSketchNotes({
      body: turnedBody,
      drawn: legacyDraft,
      notes: bodyNotes,
      operation: "extrude",
      keepDraftNotes: true,
      draftTurn: turn,
    });
    expect(loaded).toHaveLength(1);
    const afterFinish = turnedSketchProfile({ ...legacyDraft, notes: loaded }, turn, "toBody").notes![0];
    expect(afterFinish.x).toBeCloseTo(originalBodyNote.x, 9);
    expect(afterFinish.z).toBeCloseTo(originalBodyNote.z, 9);
  });

  it("uses body.sketchProfile frame when restoring a legacy revolve draft with a vertical turn", () => {
    const ring: SketchProfile = {
      points: [{ id: "r0", x: -10, z: 0 }, { id: "r1", x: -5, z: 0 }, { id: "r2", x: -5, z: 20 }, { id: "r3", x: -10, z: 20 }],
      segments: [
        { id: "rs0", startId: "r0", endId: "r1", kind: "line" },
        { id: "rs1", startId: "r1", endId: "r2", kind: "line" },
        { id: "rs2", startId: "r2", endId: "r3", kind: "line" },
        { id: "rs3", startId: "r3", endId: "r0", kind: "line" },
      ],
    };
    const revBody: WorkplaneShape = {
      id: "rv1",
      name: "Revolve",
      kind: "mesh",
      color: "#78b96b",
      x: 0,
      z: 0,
      elevation: 10,
      size: 20,
      width: 20,
      depth: 20,
      height: 20,
      rotation: 0,
      sketchProfile: ring,
      sketchOperation: "revolve",
      sketchRevolve: { startAngle: 0, sweepAngle: 360, sides: 64, quality: 6 },
      cadBrep: "brep",
      cadBrepFrame: { x: 0, z: 0, elevation: 10, width: 20, depth: 20, height: 20 },
    };
    const verticalTurn = revolveEditVerticalTurn(10, 20)!;
    const revNotes: WorkplaneNote[] = [
      { id: "rn1", text: "wall", x: -10, y: 20, z: 0, anchor: { shapeId: "rv1", normalized: [-0.5, 0, 0] } },
    ];
    const expectedBody = sketchNotesFromBody(revNotes, revBody, sketchNoteFrame(revBody, "revolve", ring, revBody.sketchRevolve))[0];
    const legacyDraft = turnedSketchProfile(ring, verticalTurn, "toPlate");
    delete legacyDraft.notes;

    const loaded = resolvedInitialSketchNotes({
      body: revBody,
      drawn: legacyDraft,
      notes: revNotes,
      operation: "revolve",
      revolveSettings: revBody.sketchRevolve,
      keepDraftNotes: true,
      draftTurn: verticalTurn,
    });
    const afterFinish = turnedSketchProfile({ ...legacyDraft, notes: loaded }, verticalTurn, "toBody").notes![0];
    expect(afterFinish.x).toBeCloseTo(expectedBody.x, 9);
    expect(afterFinish.z).toBeCloseTo(expectedBody.z, 9);
  });

  it("reads body notes in body coordinates for normal opens (keepDraftNotes false)", () => {
    const originalBodyNote = sketchNotesFromBody(bodyNotes, turnedBody, sketchNoteFrame(turnedBody, "extrude", square))[0];
    const loaded = resolvedInitialSketchNotes({
      body: turnedBody,
      drawn: { ...square, notes: [{ id: "stale", text: "stale", x: 999, z: 999 }] },
      notes: bodyNotes,
      operation: "extrude",
    });
    expect(loaded).toEqual([originalBodyNote]);
  });
});
