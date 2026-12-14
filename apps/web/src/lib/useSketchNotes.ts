import { useMemo, useRef } from "react";
import { t } from "@/lib/i18n";
import { sketchNoteNumbers } from "@/lib/sketchNotes";
import { createNoteId, NOTE_COUNT_LIMIT } from "@/lib/workplaneNotes";
import type { SketchNote, SketchProfile, WorkplaneNote } from "@/types/layerling";

/**
 * The open sketch's notes: put, changed and taken away as part of the sketch, so that each is a
 * step of the sketch's own undo. Finishing the sketch pins them to its body (`notesWithSketchNotes`).
 */
export function useSketchNotes({
  profile,
  commit,
  notes,
  editedId,
  onPlaced,
  setNotice,
  getLatestHistoryEntry,
}: {
  profile: SketchProfile;
  commit: (next: SketchProfile, message?: string, keyRunKey?: string, replaceLatest?: boolean) => void;
  /** The design's notes, as the 3D view has them. */
  notes: readonly WorkplaneNote[];
  /** The body whose sketch is open, or null for a new sketch. */
  editedId: string | null;
  /** The note tool puts one note, as in the 3D view, and is put down. */
  onPlaced: () => void;
  setNotice: (message: string) => void;
  /** Returns the current sketch history entry when it is the newest one (not undone), or null otherwise. */
  getLatestHistoryEntry?: () => unknown;
}) {
  const sketchNotes = useMemo(() => profile.notes ?? [], [profile.notes]);
  const numbers = useMemo(() => sketchNoteNumbers(notes, editedId, sketchNotes), [editedId, notes, sketchNotes]);
  const freshEmptyNoteRef = useRef<{ id: string; entry: unknown } | null>(null);
  const withNotes = (next: SketchNote[], message?: string, replaceLatest = false) => commit({ ...profile, notes: next }, message, undefined, replaceLatest);
  return {
    notes: sketchNotes,
    numbers,
    add: (spot: { x: number; z: number }) => {
      onPlaced();
      const elsewhere = notes.filter((note) => !editedId || note.anchor?.shapeId !== editedId).length;
      if (elsewhere + sketchNotes.length >= NOTE_COUNT_LIMIT) {
        setNotice(t("status.noteLimitReached", { count: NOTE_COUNT_LIMIT }));
        return null;
      }
      const note: SketchNote = { id: createNoteId(), text: "", x: spot.x, z: spot.z };
      withNotes([...sketchNotes, note], t("status.noteAdded"));
      freshEmptyNoteRef.current = { id: note.id, entry: getLatestHistoryEntry ? getLatestHistoryEntry() : null };
      return note.id;
    },
    update: (id: string, patch: Partial<SketchNote>) => {
      const fresh = freshEmptyNoteRef.current;
      const existing = sketchNotes.find((note) => note.id === id);
      const replaceLatest = Boolean(
        fresh
        && fresh.id === id
        && typeof patch.text === "string"
        && existing?.text === ""
        && (!getLatestHistoryEntry || (fresh.entry !== null && getLatestHistoryEntry() === fresh.entry)),
      );
      freshEmptyNoteRef.current = null;
      withNotes(sketchNotes.map((note) => (note.id === id ? { ...note, ...patch, id } : note)), undefined, replaceLatest);
    },
    remove: (id: string) => {
      freshEmptyNoteRef.current = null;
      withNotes(sketchNotes.filter((note) => note.id !== id), t("status.noteRemoved"));
    },
  };
}
