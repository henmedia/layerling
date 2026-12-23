"use client";

import { useLayoutEffect, type MutableRefObject } from "react";
import { syncNoteOverlay, type NoteOverlayState, type ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneNote } from "@/types/layerling";

/**
 * Puts the card of a note just placed up within the press that placed it: an iPad opens its keyboard only for a field
 * that takes the cursor then. Every other change of the notes comes with the view's own effect, a moment later.
 */
export function useNewNoteInView(
  stateRef: MutableRefObject<ThreeState | null>,
  notes: WorkplaneNote[],
  visible: boolean,
  editingId: string | null,
  overlayRef: MutableRefObject<NoteOverlayState | null>,
  setOverlay: (overlay: NoteOverlayState | null) => void,
) {
  useLayoutEffect(() => {
    if (!stateRef.current || !editingId || !notes.some((note) => note.id === editingId)) return;
    if (overlayRef.current?.notes.some((note) => note.id === editingId)) return;
    syncNoteOverlay(stateRef.current, notes, visible, overlayRef, setOverlay);
  }, [editingId, notes, overlayRef, setOverlay, stateRef, visible]);
}
