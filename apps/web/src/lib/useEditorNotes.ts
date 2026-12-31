import { useCallback, useEffect, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import { t, tPlural } from "@/lib/i18n";
import { newGuideLines, type GuideLineSegment } from "@/lib/guideLines";
import { newReferencePositions, type ReferencePosition } from "@/lib/referencePoints";
import { createNoteId, guideLines, NOTE_COUNT_LIMIT, patchNote, referencePoints } from "@/lib/workplaneNotes";
import type { WorkplaneNote } from "@/types/layerling";

/**
 * So lange darf eine Notiz getippt oder gezogen werden, ohne dass daraus ein
 * Schritt im Verlauf wird. Danach steht sie darin - wie ein Absatz in einem
 * Textfeld, nicht wie ein Buchstabe.
 */
const NOTE_COMMIT_IDLE_MS = 700;

const weakEntry = (entry: unknown) => (entry !== null && typeof entry === "object" ? new WeakRef(entry) : entry);
const sameWeakEntry = (stored: unknown, live: unknown) => (stored instanceof WeakRef ? stored.deref() === live : stored === live);

/**
 * What the editor does with its notes and reference points: put, change and take them away.
 * Every way goes through `commitNotes`, so each leaves a step that undo takes back.
 */
export function useEditorNotes({
  notesRef,
  setNotes,
  commitNotes,
  setNotice,
  setNotesVisible,
  getLatestHistoryEntry,
}: {
  notesRef: MutableRefObject<WorkplaneNote[]>;
  setNotes: Dispatch<SetStateAction<WorkplaneNote[]>>;
  commitNotes: (next: WorkplaneNote[], message?: string, replaceLatest?: boolean) => void;
  setNotice: (message: string) => void;
  setNotesVisible: Dispatch<SetStateAction<boolean>>;
  /** Returns the current history entry when it is the newest one (not undone), or null otherwise. */
  getLatestHistoryEntry?: () => unknown;
}) {
  const noteCommitTimerRef = useRef<number | null>(null);
  const pendingNotesRef = useRef<WorkplaneNote[] | null>(null);
  const pendingReplaceLatestRef = useRef(false);
  /** Tracks a freshly placed empty note so its first text edit replaces the creation undo step. */
  const freshEmptyNoteRef = useRef<{ id: string; entry: unknown } | null>(null);

  const canReplaceFreshNote = useCallback(
    (id: string, patch: Partial<WorkplaneNote>) => {
      const fresh = freshEmptyNoteRef.current;
      if (!fresh || fresh.id !== id) return false;
      const isTextCommit = typeof patch.text === "string" || (pendingReplaceLatestRef.current && Object.keys(patch).length === 0);
      if (!isTextCommit) return false;
      if (!getLatestHistoryEntry) return true;
      return fresh.entry !== null && sameWeakEntry(fresh.entry, getLatestHistoryEntry());
    },
    [getLatestHistoryEntry],
  );

  const cancelPendingNoteCommit = useCallback(() => {
    if (noteCommitTimerRef.current !== null) {
      window.clearTimeout(noteCommitTimerRef.current);
      noteCommitTimerRef.current = null;
    }
    pendingNotesRef.current = null;
    pendingReplaceLatestRef.current = false;
    freshEmptyNoteRef.current = null;
  }, []);

  const flushPendingNoteCommit = useCallback(() => {
    const pending = pendingNotesRef.current;
    if (noteCommitTimerRef.current === null || !pending) return;
    window.clearTimeout(noteCommitTimerRef.current);
    noteCommitTimerRef.current = null;
    pendingNotesRef.current = null;
    const fresh = freshEmptyNoteRef.current;
    const replaceLatest = pendingReplaceLatestRef.current
      && (!getLatestHistoryEntry || (fresh !== null && fresh.entry !== null && sameWeakEntry(fresh.entry, getLatestHistoryEntry())));
    pendingReplaceLatestRef.current = false;
    freshEmptyNoteRef.current = null;
    // Preserve any subsequent synchronous notesRef transformation made by a caller right before commitShapes.
    const current = notesRef.current;
    commitNotes(pending, undefined, replaceLatest);
    if (current !== pending) notesRef.current = current;
  }, [commitNotes, getLatestHistoryEntry, notesRef]);

  useEffect(() => () => {
    if (noteCommitTimerRef.current !== null) {
      window.clearTimeout(noteCommitTimerRef.current);
      noteCommitTimerRef.current = null;
    }
    pendingNotesRef.current = null;
    pendingReplaceLatestRef.current = false;
    freshEmptyNoteRef.current = null;
  }, []);

  const addNote = useCallback(
    (note: { x: number; y: number; z: number; anchor?: WorkplaneNote["anchor"] }) => {
      if (notesRef.current.length >= NOTE_COUNT_LIMIT) {
        setNotice(t("status.noteLimitReached", { count: NOTE_COUNT_LIMIT }));
        return null;
      }
      flushPendingNoteCommit();
      const created: WorkplaneNote = { id: createNoteId(), text: "", x: note.x, y: note.y, z: note.z };
      if (note.anchor) created.anchor = note.anchor;
      commitNotes([...notesRef.current, created], note.anchor ? t("status.notePinned") : t("status.noteAdded"));
      freshEmptyNoteRef.current = { id: created.id, entry: weakEntry(getLatestHistoryEntry ? getLatestHistoryEntry() : null) };
      return created.id;
    },
    [commitNotes, flushPendingNoteCommit, getLatestHistoryEntry, notesRef, setNotice],
  );

  /**
   * Reference points: bare marks in space that shapes snap to. They live among
   * the notes (so they are saved, undone and shared like them) but are not notes.
   */
  const addReferencePoints = useCallback(
    (positions: ReferencePosition[]) => {
      const fresh = newReferencePositions(notesRef.current, positions);
      if (fresh.length === 0) {
        setNotice(t("status.pointsExist"));
        return [] as string[];
      }
      const room = NOTE_COUNT_LIMIT - notesRef.current.length;
      if (room <= 0) {
        setNotice(t("status.noteLimitReached", { count: NOTE_COUNT_LIMIT }));
        return [] as string[];
      }
      flushPendingNoteCommit();
      freshEmptyNoteRef.current = null;
      const created: WorkplaneNote[] = fresh.slice(0, room).map((position) => ({
        id: createNoteId(),
        text: "",
        ...position,
        kind: "point",
        collapsed: true,
      }));
      setNotesVisible(true);
      commitNotes([...notesRef.current, ...created], tPlural(created.length, "status.pointsAddedOne", "status.pointsAdded"));
      return created.map((point) => point.id);
    },
    [commitNotes, flushPendingNoteCommit, notesRef, setNotesVisible, setNotice],
  );

  const removeAllReferencePoints = useCallback(() => {
    const points = referencePoints(notesRef.current);
    if (points.length === 0) return;
    flushPendingNoteCommit();
    freshEmptyNoteRef.current = null;
    commitNotes(notesRef.current.filter((note) => note.kind !== "point"), tPlural(points.length, "status.pointsRemovedOne", "status.pointsRemoved"));
  }, [commitNotes, flushPendingNoteCommit, notesRef]);

  /**
   * Guide lines: dashed construction lines in space that shapes snap to (#128).
   * Stored among the notes (kind: "line") so they travel with undo, .lyl files and server storage.
   */
  const addGuideLines = useCallback(
    (segments: GuideLineSegment[]) => {
      const fresh = newGuideLines(notesRef.current, segments);
      if (fresh.length === 0) {
        setNotice(t("status.guideLinesExist"));
        return [] as string[];
      }
      const room = NOTE_COUNT_LIMIT - notesRef.current.length;
      if (room <= 0) {
        setNotice(t("status.noteLimitReached", { count: NOTE_COUNT_LIMIT }));
        return [] as string[];
      }
      flushPendingNoteCommit();
      freshEmptyNoteRef.current = null;
      const created: WorkplaneNote[] = fresh.slice(0, room).map((segment) => ({
        id: createNoteId(),
        text: "",
        ...segment,
        kind: "line",
        collapsed: true,
      }));
      setNotesVisible(true);
      commitNotes([...notesRef.current, ...created], tPlural(created.length, "status.guideLineAdded", "status.guideLinesAdded"));
      return created.map((line) => line.id);
    },
    [commitNotes, flushPendingNoteCommit, notesRef, setNotesVisible, setNotice],
  );

  const removeAllGuideLines = useCallback(() => {
    const lines = guideLines(notesRef.current);
    if (lines.length === 0) return;
    flushPendingNoteCommit();
    freshEmptyNoteRef.current = null;
    commitNotes(notesRef.current.filter((note) => note.kind !== "line"), tPlural(lines.length, "status.guideLineRemoved", "status.guideLinesRemoved"));
  }, [commitNotes, flushPendingNoteCommit, notesRef]);

  /**
   * Beim Tippen und beim Ziehen faellt pro Anschlag eine Aenderung an. Jede
   * davon in den Verlauf zu legen, machte Rueckgaengig unbrauchbar - also geht
   * ein solcher Zwischenstand nur in den Zustand, und der Verlauf bekommt ihn,
   * wenn die Hand stillhaelt oder das Feld den Fokus abgibt.
   */
  const updateNote = useCallback(
    (id: string, patch: Partial<WorkplaneNote>, transient = false) => {
      // A new note's field left without a word typed: its first text is still one step with the note itself.
      if (!transient && !pendingNotesRef.current && Object.keys(patch).length === 0) return;
      const next = patchNote(notesRef.current, id, patch);
      if (!next) return;
      if (noteCommitTimerRef.current !== null) {
        window.clearTimeout(noteCommitTimerRef.current);
        noteCommitTimerRef.current = null;
      }
      const replaceLatest = canReplaceFreshNote(id, patch);
      if (!transient) {
        pendingNotesRef.current = null;
        pendingReplaceLatestRef.current = false;
        freshEmptyNoteRef.current = null;
        commitNotes(next, undefined, replaceLatest);
        return;
      }
      pendingNotesRef.current = next;
      pendingReplaceLatestRef.current = replaceLatest;
      notesRef.current = next;
      setNotes(next);
      noteCommitTimerRef.current = window.setTimeout(() => {
        noteCommitTimerRef.current = null;
        pendingNotesRef.current = null;
        const fresh = freshEmptyNoteRef.current;
        const shouldReplace = pendingReplaceLatestRef.current
          && (!getLatestHistoryEntry || (fresh !== null && fresh.entry !== null && sameWeakEntry(fresh.entry, getLatestHistoryEntry())));
        pendingReplaceLatestRef.current = false;
        freshEmptyNoteRef.current = null;
        commitNotes(notesRef.current, undefined, shouldReplace);
      }, NOTE_COMMIT_IDLE_MS);
    },
    [canReplaceFreshNote, commitNotes, getLatestHistoryEntry, notesRef, setNotes],
  );

  /** Notes still being typed go on over a state taken from another tab: stored as one step when the hand rests. */
  const resumePendingNotes = useCallback(
    (next: WorkplaneNote[]) => {
      cancelPendingNoteCommit();
      pendingNotesRef.current = next;
      notesRef.current = next;
      setNotes(next);
      noteCommitTimerRef.current = window.setTimeout(() => {
        noteCommitTimerRef.current = null;
        pendingNotesRef.current = null;
        commitNotes(notesRef.current);
      }, NOTE_COMMIT_IDLE_MS);
    },
    [cancelPendingNoteCommit, commitNotes, notesRef, setNotes],
  );

  const removeNote = useCallback(
    (id: string) => {
      flushPendingNoteCommit();
      freshEmptyNoteRef.current = null;
      const current = notesRef.current;
      const removed = current.find((note) => note.id === id);
      if (!removed) return;
      commitNotes(
        current.filter((note) => note.id !== id),
        t(removed.kind === "line" ? "status.guideLineRemoved" : removed.kind === "point" ? "status.pointRemoved" : "status.noteRemoved"),
      );
    },
    [commitNotes, flushPendingNoteCommit, notesRef],
  );

  return { addNote, addReferencePoints, removeAllReferencePoints, addGuideLines, removeAllGuideLines, updateNote, removeNote, flushPendingNoteCommit, cancelPendingNoteCommit, resumePendingNotes, pendingNotesRef };
}
