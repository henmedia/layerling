import { describe, expect, it } from "vitest";
import {
  appendEditorHistorySnapshot,
  editorHistoryEntry,
  type EditorHistoryEntry,
} from "@/lib/editorHistory";
import {
  horizontalPlacementWorkplane,
  normalizePlacementWorkplane,
  placementWorkplaneFingerprint,
  placementWorkplaneIsBase,
  type PlacementWorkplane,
} from "@/lib/placementWorkplane";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneNote, WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const box = (x: number): WorkplaneShape =>
  sceneShape({ id: "box-1", name: "Box", kind: "box", color: "#5f6b76", x, z: 0, elevation: 0, width: 20, depth: 20, height: 10 });

const wpPiece = editorSource("const setActivePlacementWorkplane = useCallback(", "const setViewportPlacementWorkplane = useCallback(");

describe("Audit gp48-26: setActivePlacementWorkplane flushes pending note and interaction history first", () => {
  it("keeps a pending note edit and a pending drag as their own undo steps before the workplane step", () => {
    const baseWp = horizontalPlacementWorkplane();
    const elevatedWp: PlacementWorkplane = normalizePlacementWorkplane({
      origin: { x: 0, y: 10, z: 0 },
      normal: { x: 0, y: 1, z: 0 },
      xAxis: { x: 1, y: 0, z: 0 },
      zAxis: { x: 0, y: 0, z: 1 },
    });

    const initialShapes = [box(0)];
    const initialNotes: WorkplaneNote[] = [{ id: "n1", text: "old", x: 0, y: 0, z: 0 }];
    const editedNotes: WorkplaneNote[] = [{ id: "n1", text: "new", x: 0, y: 0, z: 0 }];

    // History currently holds S0 (box at x=0, note "old", base workplane).
    // Meanwhile a note edit ("new") and a finished drag (box at x=15) are pending flush.
    const historyRef = { current: [editorHistoryEntry(initialShapes, ["box-1"], initialNotes, baseWp)] as EditorHistoryEntry[] };
    const historyIndexRef = { current: 0 };
    const shapesRef = { current: [box(15)] };
    const selectedIdsRef = { current: ["box-1"] };
    const notesRef = { current: editedNotes };
    const placementWorkplaneRef = { current: baseWp };
    const placementElevationRef = { current: 0 };
    const keyRunRef = { current: null as unknown };

    const appendHistoryEntry = (entry: EditorHistoryEntry) => {
      const result = appendEditorHistorySnapshot(historyRef.current, historyIndexRef.current, entry);
      historyRef.current = result.entries;
      historyIndexRef.current = result.index;
      return result.changed;
    };

    let interactionFlushed = false;
    let noteFlushed = false;

    const flushPendingInteractionHistory = () => {
      if (interactionFlushed) return;
      interactionFlushed = true;
      // Commits the drag (box at x=15) with the notes as they stood before the note flush, on the old workplane.
      appendHistoryEntry(editorHistoryEntry(shapesRef.current, selectedIdsRef.current, initialNotes, placementWorkplaneRef.current));
    };

    const flushPendingNoteCommitRef = {
      current: () => {
        if (noteFlushed) return;
        noteFlushed = true;
        // Commits the pending note edit ("new") on the old workplane.
        appendHistoryEntry(editorHistoryEntry(shapesRef.current, selectedIdsRef.current, notesRef.current, placementWorkplaneRef.current));
      },
    };

    const api = editorPiece<{ setActivePlacementWorkplane: (next: PlacementWorkplane, source: "shape" | "base") => void }>(
      wpPiece,
      () => ({
        historyViewStateRef: { current: null },
        commitRefusalRef: { current: null },
        placementWorkplaneRef,
        placementElevationRef,
        shapesRef,
        selectedIdsRef,
        notesRef,
        keyRunRef,
        flushPendingInteractionHistory,
        flushPendingNoteCommitRef,
        setPlacementWorkplane: () => undefined,
        setPlacementElevation: () => undefined,
        normalizePlacementWorkplane,
        placementWorkplaneFingerprint,
        placementWorkplaneIsBase,
        appendHistoryEntry,
        editorHistoryEntry,
        syncProjectShapes: () => undefined,
        setNotice: () => undefined,
        t: (k: string) => k,
      }),
      "{ setActivePlacementWorkplane }",
    );

    api().setActivePlacementWorkplane(elevatedWp, "shape");

    expect(interactionFlushed).toBe(true);
    expect(noteFlushed).toBe(true);
    // S0 (base, x=0, "old") -> S1 (base, x=15, "old") -> S2 (base, x=15, "new") -> S3 (elevated, x=15, "new").
    expect(historyRef.current).toHaveLength(4);
    expect(historyRef.current[1].placementWorkplane).toBeUndefined();
    expect(historyRef.current[1].shapes[0].x).toBe(15);
    expect(historyRef.current[2].placementWorkplane).toBeUndefined();
    expect(historyRef.current[2].notes?.[0].text).toBe("new");
    expect(historyRef.current[3].placementWorkplane?.origin.y).toBe(10);
  });
});
