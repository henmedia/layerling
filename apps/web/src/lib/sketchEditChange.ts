import { orderedJson } from "@/lib/editorSketchCad";
import { sketchNoteFrame } from "@/lib/sketchNotes";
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
  /** The body's own sketch, in its own frame. */
  body: Pick<WorkplaneShape, "sketchProfile" | "sketchRevolve" | "textPath">;
  /** Where the body's notes lay in the sketch, for notes changed alone. */
  noteFrame: () => ReturnType<typeof sketchNoteFrame>;
};

export function openedSketch(
  body: WorkplaneShape,
  operation: SketchOperation,
  /** The sketch in the body's own frame, as its notes were read with. */
  drawn: SketchProfile,
  shown: SketchProfile,
  revolveSettings?: Partial<SketchRevolveSettings>,
  noteScale?: [number, number, number],
): OpenedSketch {
  return {
    editingId: body.id,
    operation,
    profile: shown,
    revolve: normalizeSketchRevolveSettings(revolveSettings),
    body: { sketchProfile: body.sketchProfile, sketchRevolve: body.sketchRevolve, textPath: body.textPath },
    noteFrame: () => sketchNoteFrame(body, operation, drawn, revolveSettings, noteScale),
  };
}

const ownSketch = ({ sketchProfile, sketchRevolve, textPath }: OpenedSketch["body"]) =>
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
  now: { profile: SketchProfile; operation: SketchOperation; revolve: Partial<SketchRevolveSettings> },
): "sketch" | "notes" | "none" {
  if (!opened || !body || body.id !== opened.editingId || opened.operation !== now.operation) return "sketch";
  if (body.sketchProfile !== opened.body.sketchProfile || body.sketchRevolve !== opened.body.sketchRevolve || body.textPath !== opened.body.textPath) {
    if (ownSketch(body) !== ownSketch(opened.body)) return "sketch";
  }
  if (!body.cadBrep && body.kind !== "text") return "sketch";
  if (now.operation === "revolve" && orderedJson(opened.revolve) !== orderedJson(normalizeSketchRevolveSettings(now.revolve))) return "sketch";
  const drawing = (profile: SketchProfile) => orderedJson({ ...cloneSketchProfile(profile), notes: undefined });
  if (drawing(opened.profile) !== drawing(now.profile)) return "sketch";
  return orderedJson(opened.profile.notes ?? []) === orderedJson(now.profile.notes ?? []) ? "none" : "notes";
}
