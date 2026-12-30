import { describe, expect, it } from "vitest";
import {
  appendEditorHistorySnapshot,
  continuesKeyRun,
  editorHistoryEntry,
  projectSceneFingerprint,
  projectShapesFingerprint,
  withHistoryPlateChange,
  type EditorHistoryEntry,
  type KeyRun,
} from "@/lib/editorHistory";
import { sceneShape } from "@/lib/shapeCatalog";
import { shapesBeforeDragWithStep } from "@/lib/dragCancelWithStep";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const box = (x: number, color = "#5f6b76"): WorkplaneShape =>
  sceneShape({ id: "box-1", name: "Box", kind: "box", color, x, z: 0, elevation: 0, width: 20, depth: 20, height: 10 });

const commitPiece = editorSource("const checkShapeCommitAllowed = useCallback(", "const commitPlateShapes = useCallback(");

function makeHarness(initialEntries: EditorHistoryEntry[]) {
  const shapesRef = { current: initialEntries[initialEntries.length - 1].shapes };
  const selectedIdsRef = { current: initialEntries[initialEntries.length - 1].selectedIds };
  const renderedSelectionRef = { current: selectedIdsRef.current };
  const notesRef = { current: [] as unknown[] };
  const renderedNotesRef = { current: [] as unknown[] };
  const pendingNoteValueRef = { current: null as { current: unknown[] } | null };
  const placementWorkplaneRef = { current: undefined };
  const projectInteractionActiveRef = { current: false };
  const interactionStartShapesRef = { current: null as WorkplaneShape[] | null };
  const interactionCancelRef = { current: null as { shapes: WorkplaneShape[]; step: EditorHistoryEntry | undefined } | null };
  const lidFollowStartRef = { current: null as WorkplaneShape[] | null };
  const historyViewStateRef = { current: null };
  const geometryAbortRef = { current: new AbortController() };
  const editorClosedRef = { current: false };
  const keyRunRef = { current: null as KeyRun | null };
  const commitRefusalRef = { current: null as string | null };
  const openGroupsRef = { current: [] as unknown[] };
  const openGroupTransitionRef = { current: false };
  const flushPendingNoteCommitRef = { current: () => undefined };
  const historyRef = { current: initialEntries };
  const historyIndexRef = { current: initialEntries.length - 1 };

  const appendHistoryEntry = (entry: EditorHistoryEntry, replaceCurrent = false) => {
    const result = appendEditorHistorySnapshot(
      historyRef.current,
      historyIndexRef.current,
      entry,
      "unlimited",
      Date.now(),
      replaceCurrent,
    );
    historyRef.current = result.entries;
    historyIndexRef.current = result.index;
    return result.changed;
  };

  const api = editorPiece<{
    commitShapes: (
      asked: WorkplaneShape[],
      nextSelection?: string | string[] | null,
      message?: string,
      keyRunKey?: string,
      amendNewest?: boolean,
    ) => boolean;
  }>(
    commitPiece,
    () => ({
      shapesRef,
      selectedIdsRef,
      renderedSelectionRef,
      notesRef,
      renderedNotesRef,
      pendingNoteValueRef,
      placementWorkplaneRef,
      projectInteractionActiveRef,
      interactionStartShapesRef,
      interactionCancelRef,
      lidFollowStartRef,
      historyViewStateRef,
      geometryAbortRef,
      editorClosedRef,
      keyRunRef,
      commitRefusalRef,
      openGroupsRef,
      openGroupTransitionRef,
      flushPendingNoteCommitRef,
      historyRef,
      historyIndexRef,
      setShapes: () => undefined,
      setSelectedIds: () => undefined,
      setNotes: () => undefined,
      setOpenGroupLevels: () => undefined,
      syncProjectShapes: () => undefined,
      setNotice: () => undefined,
      dropPendingInteractionHistory: () => undefined,
      appendHistoryEntry,
      t: (key: string) => key,
      withPartsFollowing: (_a: WorkplaneShape[], b: WorkplaneShape[]) => b,
      canonicalShapeList: (list: WorkplaneShape[]) => list,
      keepDefaultNames: (_prev: WorkplaneShape[], next: WorkplaneShape[]) => next,
      keepListFolders: (_prev: WorkplaneShape[], next: WorkplaneShape[]) => next,
      shapeLockBroken: () => null,
      displayShapeName: (s: WorkplaneShape) => s.name,
      trackOpenGroupLevels: (ids: unknown) => ids,
      levelsWithNewPaint: (levels: unknown) => levels,
      openGroupLevelsStillOpen: () => 0,
      measuredForView: <T,>(fn: () => T) => fn(),
      notesAfterShapeChange: (n: unknown[]) => n,
      shapesBeforeDragWithStep,
      continuesKeyRun,
      withHistoryPlateChange,
      editorHistoryEntry,
      projectSceneFingerprint,
      projectShapesFingerprint,
    }),
    "{ commitShapes }",
  );

  return { commitShapes: api().commitShapes, historyRef, historyIndexRef, keyRunRef };
}

describe("Audit gp48-26: key-run returning to start does not overwrite prior unrelated step", () => {
  it("preserves prior non-key step when tapped arrow keys nudge +1, -1 (back to start), then -1", () => {
    const s0 = editorHistoryEntry([], []);
    const s1 = editorHistoryEntry([box(0, "#cc3333")], ["box-1"]);
    const { commitShapes, historyRef, historyIndexRef, keyRunRef } = makeHarness([s0, s1]);

    // Step 1: ArrowRight nudges box to x=1 (starts key run).
    expect(commitShapes([box(1, "#cc3333")], ["box-1"], undefined, "move:box-1")).toBe(true);
    expect(historyRef.current).toHaveLength(3);
    expect(historyIndexRef.current).toBe(2);
    expect(keyRunRef.current).not.toBeNull();

    // Step 2: ArrowLeft returns box to x=0 -> pops the temporary nudge step back to s1.
    expect(commitShapes([box(0, "#cc3333")], ["box-1"], undefined, "move:box-1")).toBe(true);
    expect(historyRef.current).toHaveLength(2);
    expect(historyIndexRef.current).toBe(1);
    expect(keyRunRef.current).toBeNull();

    // Step 3: ArrowLeft nudges box to x=-1 -> must append a new step, NOT overwrite s1 (x=0)!
    expect(commitShapes([box(-1, "#cc3333")], ["box-1"], undefined, "move:box-1")).toBe(true);
    expect(historyRef.current).toHaveLength(3);
    expect(historyIndexRef.current).toBe(2);
    expect(historyRef.current[0].shapes).toHaveLength(0);
    expect(historyRef.current[1].shapes[0].x).toBe(0);
    expect(historyRef.current[2].shapes[0].x).toBe(-1);
  });

  it("clears keyRunRef when a held-key amendNewest commit returns to the prior state", () => {
    const s0 = editorHistoryEntry([], []);
    const s1 = editorHistoryEntry([box(0, "#2255aa")], ["box-1"]);
    const { commitShapes, historyRef, historyIndexRef, keyRunRef } = makeHarness([s0, s1]);

    // First tap creates key-run step at x=1.
    expect(commitShapes([box(1, "#2255aa")], ["box-1"], undefined, "move:box-1")).toBe(true);
    expect(historyRef.current).toHaveLength(3);

    // Held key finishes via amendNewest right back at x=0 -> pops back to s1 and clears keyRunRef.
    expect(commitShapes([box(0, "#2255aa")], ["box-1"], undefined, undefined, true)).toBe(true);
    expect(historyRef.current).toHaveLength(2);
    expect(historyIndexRef.current).toBe(1);
    expect(keyRunRef.current).toBeNull();

    // Next tap must keep s1 intact.
    expect(commitShapes([box(-1, "#2255aa")], ["box-1"], undefined, "move:box-1")).toBe(true);
    expect(historyRef.current).toHaveLength(3);
    expect(historyRef.current[1].shapes[0].x).toBe(0);
    expect(historyRef.current[2].shapes[0].x).toBe(-1);
  });
});
