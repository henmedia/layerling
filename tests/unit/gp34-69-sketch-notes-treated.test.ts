import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { shapeFromCadMesh } from "@/lib/editorSketchCad";
import { noteAnchorFromWorld, noteAnchorWorld } from "@/lib/noteAnchoring";
import { openedSketch, sketchEditChange } from "@/lib/sketchEditChange";
import { notesWithSketchNotes, resolvedInitialSketchNotes, sketchNoteFrame } from "@/lib/sketchNotes";
import { bakedSketchPose, sketchPoseOf } from "@/lib/sketchPlacement";
import type { SketchNote, SketchOperation, SketchProfile, WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/*
 * GP34: a chamfer bakes a sketch body's turn and mirror into its exact body. Its sketch lies turned in it, so a note
 * drawn at a corner of the sketch, pinned as if the sketch lay straight, hung in the air beside the body.
 */
const outline: SketchProfile = {
  points: [[10, 20], [50, 20], [50, 30], [10, 30]].map(([x, z], index) => ({ id: `p${index}`, x, z })),
  segments: [0, 1, 2, 3].map((index) => ({ id: `s${index}`, startId: `p${index}`, endId: `p${(index + 1) % 4}` })),
};
/** A quarter of a ring: 5 to 25 mm from the axis, 8 mm high, as the revolve draws it left of the axis. */
const section: SketchProfile = {
  points: [[-25, 0], [-5, 0], [-5, 8], [-25, 8]].map(([x, z], index) => ({ id: `p${index}`, x, z })),
  segments: outline.segments,
};
const turned = { startAngle: 0, sweepAngle: 90, sides: 64, quality: 5 };
const body = (patch: Partial<WorkplaneShape>): WorkplaneShape => ({
  id: "b", name: "B", kind: "mesh", color: "#fff", x: 100, z: 50, elevation: 3, rotation: 0, width: 40, depth: 10, height: 8, size: 40,
  sketchProfile: outline, sketchOperation: "extrude", cadBrep: "exact", cadBrepFrame: { x: 30, z: 25, elevation: 0, width: 40, depth: 10, height: 8 }, ...patch,
} as WorkplaneShape);
const revolve = { sketchOperation: "revolve", sketchProfile: section, sketchRevolve: turned, width: 25, depth: 25, size: 25, cadBrepFrame: { x: 12.5, z: -12.5, elevation: 0, width: 25, depth: 25, height: 8 } } as Partial<WorkplaneShape>;

/** The body chamfered: its corners where they stood, turn and mirror gone into the mesh. */
function treated(before: WorkplaneShape): WorkplaneShape {
  const corners = [-0.5, 0.5].flatMap((x) => [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) => noteAnchorWorld(before, [x, y, z]))));
  const faces = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
  const baked = shapeFromCadMesh(before, new Float32Array(corners.flatMap(({ x, y, z }) => [x, y, z])), new Float32Array(0), new Uint32Array(faces), "chamfered")!;
  return { ...baked, edgeTreatments: [{ kind: "chamfer", amount: 1, edgeCount: 1 }] } as unknown as WorkplaneShape;
}
const settingsOf = (shape: WorkplaneShape) => shape.sketchRevolve;
const frameOf = (shape: WorkplaneShape) => sketchNoteFrame(shape, shape.sketchOperation as SketchOperation, shape.sketchProfile!, settingsOf(shape));
const read = (shape: WorkplaneShape, notes: WorkplaneNote[]) =>
  resolvedInitialSketchNotes({ body: shape, drawn: shape.sketchProfile!, notes, operation: shape.sketchOperation as SketchOperation, revolveSettings: settingsOf(shape) });
const far = (a: { x: number; y?: number; z: number }, b: { x: number; y?: number; z: number }) => Math.hypot(a.x - b.x, (a.y ?? 0) - (b.y ?? 0), a.z - b.z);

const cases: Array<[string, Partial<WorkplaneShape>]> = [
  ["straight", {}],
  ["turned upright", { rotation: 45 }],
  ["on a side wall", { rotationX: 90 }],
  ["tilted every way", { rotation: 35, rotationX: 20, rotationZ: -50 }],
  ["mirrored", { mirrorX: true }],
  ["mirrored and turned", { mirrorZ: true, rotation: 200, rotationX: 30 }],
  ["a sweep, tilted", { sketchOperation: "sweep", rotationX: 90, rotation: 20 }],
  ["a revolve", { ...revolve }],
  ["a revolve on a side wall", { ...revolve, rotationZ: -90 }],
  ["a revolve, mirrored and turned", { ...revolve, mirrorX: true, rotation: 70 }],
];

describe("notes of a treated sketch body (gp34-69)", () => {
  it.each(cases)("%s: drawn in the sketch they are on the body where they were drawn, and shown there again", (_name, patch) => {
    const before = body(patch);
    const baked = treated(before);
    expect(baked.sketchPose).toBeDefined();
    const spots: SketchNote[] = before.sketchOperation === "revolve"
      ? [{ id: "n0", text: "corner", x: -25, z: 0 }, { id: "n1", text: "inside", x: -8, z: 6, offPlane: 70 }]
      : [{ id: "n0", text: "corner", x: 10, z: 20 }, { id: "n1", text: "side", x: 42, z: 30, offPlane: -0.2 }];
    // Where they stand on the body before the chamfer, which stood in its sketch's own frame.
    const wanted = notesWithSketchNotes([], null, before, spots, frameOf(before));
    for (const moved of [{}, { x: baked.x + 7, z: baked.z - 4, elevation: 9 }, { rotation: 30, rotationX: 10 }]) {
      const now = { ...baked, ...moved } as WorkplaneShape;
      const pinned = notesWithSketchNotes([], now.id, now, spots, frameOf(now));
      const share = (point: { x: number; y?: number; z: number }) => noteAnchorFromWorld(baked, { x: point.x, y: point.y!, z: point.z });
      pinned.forEach((note, index) => {
        // The baked mesh is held in single precision.
        expect(far(note, noteAnchorWorld(now, share(wanted[index])))).toBeLessThan(1e-3);
        expect(far(note, noteAnchorWorld(now, note.anchor!.normalized))).toBeLessThan(1e-9);
      });
      read(now, pinned).forEach((note, index) => {
        expect(far(note, spots[index])).toBeLessThan(1e-3);
        expect(note.offPlane ?? null).toEqual(spots[index].offPlane === undefined ? null : expect.closeTo(spots[index].offPlane!, 3));
      });
    }
  });

  it("the body built anew takes a note shown in the sketch to where it stood", () => {
    const before = body({ rotation: 35, rotationX: 20, mirrorX: true });
    const baked = treated(before);
    const notes: WorkplaneNote[] = [{ id: "n", text: "here", ...noteAnchorWorld(baked, [0.2, 0.5, -0.1]), anchor: { shapeId: "b", normalized: [0.2, 0.5, -0.1] } }];
    const pose = sketchPoseOf(baked);
    const rebuilt = { ...before, x: pose.x, z: pose.z, elevation: pose.elevation, rotation: pose.rotation, rotationX: pose.rotationX, rotationZ: pose.rotationZ };
    const after = notesWithSketchNotes(notes, "b", rebuilt, read(baked, notes), frameOf(rebuilt));
    expect(far(after[0], notes[0])).toBeLessThan(1e-3);
  });

  it("changed alone they leave the body as it is only where the place of its sketch is known", () => {
    const asked = (atOpening: WorkplaneShape, now: WorkplaneShape = atOpening) => {
      const opened = openedSketch(atOpening, "extrude", outline, outline);
      return sketchEditChange(opened, now, { profile: { ...outline, notes: [{ id: "n", text: "new", x: 12, z: 22 }] }, operation: "extrude", revolve: {} });
    };
    const plain = body({ rotation: 45 });
    const baked = treated(plain);
    expect(asked(plain)).toBe("notes");
    expect(asked(baked)).toBe("notes");
    // Treated by an older version, or stretched since: built anew, as before.
    expect(asked({ ...baked, sketchPose: undefined })).toBe("sketch");
    expect(asked({ ...baked, width: baked.width * 2 })).toBe("sketch");
    // Treated, or the treatment taken back, while the sketch was open.
    expect(asked(plain, baked)).toBe("sketch");
    expect(asked(baked, plain)).toBe("sketch");
    expect(bakedSketchPose(plain)).toBeDefined();
    expect(new THREE.Vector3(baked.x, 0, baked.z).distanceTo(new THREE.Vector3(100, 0, 50))).toBeLessThan(1e-3);
  });
});
