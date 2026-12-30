import { orderedJson, sketchBodyOperation } from "@/lib/editorSketchCad";
import { sketchNoteFrame } from "@/lib/sketchNotes";
import { sketchPoseOf } from "@/lib/sketchPlacement";
import { normalizeSketchRevolveSettings } from "@/lib/sketchRevolve";
import { cloneSketchProfile } from "@/lib/sketchSmoothHandles";
import type { SketchOperation, SketchProfile, SketchRevolveSettings, WorkplaneShape } from "@/types/layerling";

/** A body's sketch as Edit sketch opened it, in the coordinates it is shown in. */
export type OpenedSketch = {
  editingId: string;
  operation: SketchOperation;
  /** As shown: turned onto the plate where the body stands turned, notes included. */
  profile: SketchProfile;
  revolve: SketchRevolveSettings;
  /** The extrusion height (in mm) when opened, for detecting height-only edits (#3200). */
  extrudeHeight?: number;
  /** The body's own sketch, in its own frame. */
  body: Pick<WorkplaneShape, "sketchProfile" | "sketchRevolve" | "textPath"> & { operation: SketchOperation; posed: boolean };
  /** Where the notes lie in the sketch of the body as it stands now, for notes changed alone. */
  noteFrame: (now: WorkplaneShape) => ReturnType<typeof sketchNoteFrame>;
};

export function openedSketch(
  body: WorkplaneShape,
  operation: SketchOperation,
  /** The sketch in the body's own frame, as its notes were read with. */
  drawn: SketchProfile,
  shown: SketchProfile,
  revolveSettings?: Partial<SketchRevolveSettings>,
  noteScale?: [number, number, number],
  extrudeHeight?: number,
): OpenedSketch {
  return {
    editingId: body.id,
    operation,
    profile: shown,
    revolve: normalizeSketchRevolveSettings(revolveSettings),
    extrudeHeight: extrudeHeight ?? (operation === "extrude" ? sketchPoseOf(body).height : undefined),
    body: { sketchProfile: body.sketchProfile, sketchRevolve: body.sketchRevolve, textPath: body.textPath, operation: sketchBodyOperation(body), posed: sketchPosed(body) },
    // By its size at the opening, as pins follow a body resized since; where its turn is baked in, by where it stands now.
    noteFrame: (now) => sketchNoteFrame(sketchPosed(body) ? now : body, operation, drawn, revolveSettings, noteScale),
  };
}

/** Whether an edge treatment baked the body's turn into it and the place of its sketch is known. */
const sketchPosed = (body: WorkplaneShape) => sketchPoseOf(body) !== body;

const ownSketch = ({ sketchProfile, sketchRevolve, textPath }: Pick<WorkplaneShape, "sketchProfile" | "sketchRevolve" | "textPath">) =>
  orderedJson([sketchProfile ? cloneSketchProfile(sketchProfile) : null, sketchRevolve ?? null, textPath ?? null]);

/**
 * What was changed in the sketch of a body since it was opened. "none" and "notes" leave the body as it is: building it
 * again from the same sketch took a hollowing, deleted faces, or the size a sweep or an uneven revolve was pulled to, and
 * made a step of its own (GP34). Compared as shown, before the drawing is turned back into the body's frame, which moves
 * its points by the last digits. A body that is no exact one is always built again: the guide names finishing the sketch
 * once more as the way to make a revolve of an older layerling exact. Null `opened`: a sketch that came back after a
 * reload, where what was changed before it is not known. A body gone meanwhile, or with another sketch than the one opened
 * (undone on the 3D tab, changed by the AI), is built from what is drawn too: that is what is on the screen.
 */
export function sketchEditChange(
  opened: OpenedSketch | null,
  body: WorkplaneShape | null,
  now: { profile: SketchProfile; operation: SketchOperation; revolve: Partial<SketchRevolveSettings>; extrudeHeight?: number },
): "sketch" | "notes" | "none" {
  if (!opened || !body || body.id !== opened.editingId || opened.operation !== now.operation) return "sketch";
  if (body.kind !== "text" && sketchBodyOperation(body) !== opened.body.operation) return "sketch";
  if (body.sketchProfile !== opened.body.sketchProfile || body.sketchRevolve !== opened.body.sketchRevolve || body.textPath !== opened.body.textPath) {
    if (ownSketch(body) !== ownSketch(opened.body)) return "sketch";
  }
  if (!body.cadBrep && body.kind !== "text") return "sketch";
  // Only what was typed counts: a body whose height was changed from outside meanwhile keeps that change.
  if (now.operation === "extrude" && now.extrudeHeight !== undefined && opened.extrudeHeight !== undefined
    && Math.abs(opened.extrudeHeight - now.extrudeHeight) > 1e-9) return "sketch";
  if (now.operation === "revolve" && orderedJson(opened.revolve) !== orderedJson(normalizeSketchRevolveSettings(now.revolve))) return "sketch";
  const drawing = (profile: SketchProfile) => orderedJson({ ...cloneSketchProfile(profile), notes: undefined });
  if (drawing(opened.profile) !== drawing(now.profile)) return "sketch";
  if (orderedJson(opened.profile.notes ?? []) === orderedJson(now.profile.notes ?? [])) return "none";
  // Pinned to a treated body as it is, the notes need the place of its sketch: not known where it was treated by an older
  // version or stretched since, and another one where it was treated, or that taken back, while the sketch was open.
  const posed = sketchPosed(body);
  return posed === opened.body.posed && (posed || !(body.edgeTreatments?.length || body.sketchPose)) ? "notes" : "sketch";
}

/** What a sketch's body is built from: the drawing, the kind of body and, for a revolve or extrusion, its settings. */
export type SketchInput = { profile: SketchProfile; operation: SketchOperation; revolve: Partial<SketchRevolveSettings>; extrudeHeight?: number };

/** Whether a body built from `built` is still the one the open sketch asks for (Audit gp35-27). */
export function sameSketchInput(built: SketchInput, now: SketchInput) {
  return built.operation === now.operation
    && (now.operation !== "extrude" || built.extrudeHeight === now.extrudeHeight || (built.extrudeHeight !== undefined && now.extrudeHeight !== undefined && Math.abs(built.extrudeHeight - now.extrudeHeight) <= 1e-9))
    && (now.operation !== "revolve" || orderedJson(normalizeSketchRevolveSettings(built.revolve)) === orderedJson(normalizeSketchRevolveSettings(now.revolve)))
    && orderedJson(cloneSketchProfile(built.profile)) === orderedJson(cloneSketchProfile(now.profile));
}
