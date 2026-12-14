import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  appendEditorHistorySnapshot,
  editorHistoryBranch,
  editorHistoryEntry,
  historyEntryResources,
  historyWithUnfinishedState,
  hydrateEditorHistoryState,
  jumpEditorHistoryState,
  projectSceneFingerprint,
  projectShapesFingerprint,
} from "@/lib/editorHistory";
import { groupedShape } from "@/lib/editorBooleans";
import {
  HISTORY_RELIEF_KEEP_STEPS,
  HISTORY_RELIEF_MIN_NUMBERS,
  historyMeshStandInIsPacked,
  isHistoryMeshStandIn,
  packRelievedHistoryMeshesNow,
} from "@/lib/historyMeshRelief";
import { historyViewLevels } from "@/lib/historyRestore";
import { historyStepSizes } from "@/lib/historyStepSizes";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { objectResourceSignature, resourceSignatureCache } from "@/lib/resourceSignature";
import { importedShapeFromTriangleSoup } from "@/lib/stlImport";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { EdgeTreatmentHistoryEntry, PlacementWorkplane, WorkplaneNote, WorkplaneShape } from "@/types/layerling";

function box(id: string, width = 20, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    size: width,
    width,
    depth: 20,
    height: 10,
    rotation: 0,
    ...extra,
  });
}

function gridSoup(triangles: number, seed = 1): number[] {
  const side = Math.ceil(Math.sqrt(triangles / 2));
  const point = (u: number, v: number) => [u * 0.37 + seed * 0.001, Math.sin(u * 0.3 + seed) * Math.cos(v * 0.2) * 5 + 6, v * 0.41];
  const positions: number[] = [];
  for (let v = 0; v < side; v += 1) {
    for (let u = 0; u < side; u += 1) {
      const a = point(u, v), b = point(u + 1, v), c = point(u, v + 1), d = point(u + 1, v + 1);
      positions.push(...a, ...c, ...b, ...b, ...c, ...d);
    }
  }
  return positions;
}

const LARGE_TRIANGLES = HISTORY_RELIEF_MIN_NUMBERS / 9;

function largeMeshShape(seed: number, id = "mesh"): WorkplaneShape {
  return canonicalizeShape({
    ...importedShapeFromTriangleSoup("part.stl", gridSoup(LARGE_TRIANGLES, seed), undefined),
    id,
  });
}

describe("audit gp2-06: history, mesh relief, and note debounce handling", () => {
  it("preserves full undo history when saving with an uncommitted note or workplane change", async () => {
    const shapes = [box("b1", 30)];
    const steps = [
      editorHistoryEntry([box("b1", 10)], ["b1"]),
      editorHistoryEntry([box("b1", 20)], ["b1"]),
      editorHistoryEntry(shapes, ["b1"], [{ id: "n1", text: "draft 1", x: 1, y: 0, z: 2 }]),
    ];
    const editedNotes: WorkplaneNote[] = [{ id: "n1", text: "draft 2", x: 1, y: 0, z: 2 }];
    const facePlane: PlacementWorkplane = {
      origin: { x: 0, y: 10, z: 0 },
      normal: { x: 0, y: 1, z: 0 },
      xAxis: { x: 1, y: 0, z: 0 },
      zAxis: { x: 0, y: 0, z: 1 },
    };

    const storedNotes = historyWithUnfinishedState(
      steps,
      2,
      projectShapesFingerprint(shapes),
      () => editorHistoryEntry(shapes, ["b1"], editedNotes),
      "unlimited",
      5000,
      projectSceneFingerprint(shapes, editedNotes),
    );
    expect(storedNotes.entries).toHaveLength(4);
    expect(storedNotes.index).toBe(3);

    const bytes = await exportLylProject({
      projectId: "proj-notes",
      projectName: "Notes",
      createdAt: 1000,
      modifiedAt: 2000,
      shapes,
      notes: editedNotes,
      history: storedNotes.entries,
      historyIndex: storedNotes.index,
      assets: [],
      compressionLevel: 1,
    });
    const reopened = await importLylProject(bytes);
    const hydrated = hydrateEditorHistoryState(reopened.shapes, reopened.history, reopened.historyIndex, "unlimited", reopened.notes);
    expect(hydrated.entries).toHaveLength(4);
    expect(hydrated.index).toBe(3);

    const storedPlane = historyWithUnfinishedState(
      steps,
      2,
      projectShapesFingerprint(shapes),
      () => editorHistoryEntry(shapes, ["b1"], steps[2].notes, facePlane),
      "unlimited",
      6000,
      projectSceneFingerprint(shapes, steps[2].notes, facePlane),
    );
    expect(storedPlane.entries).toHaveLength(4);
    expect(storedPlane.entries[3].placementWorkplane).toEqual(facePlane);
  });

  it("adopts resourceSignatureCache for relieved edgeTreatmentHistory without unpacking stand-in meshes during historyStepSizes", () => {
    const beforeMesh = largeMeshShape(1, "before-mesh");
    const edgeEntry: EdgeTreatmentHistoryEntry = {
      id: "et-1",
      before: beforeMesh,
      feature: { kind: "fillet", amount: 1, edgeIds: [1] },
    };
    const treated = canonicalizeShape({
      ...box("treated", 40),
      edgeTreatmentHistory: [edgeEntry],
    });
    const plainExpected = historyEntryResources([treated]);

    let history = { entries: [editorHistoryEntry([treated], ["treated"])], index: 0 };
    for (let step = 1; step <= HISTORY_RELIEF_KEEP_STEPS + 2; step += 1) {
      const next = appendEditorHistorySnapshot(history.entries, history.index, editorHistoryEntry([box("other", 10 + step)], ["other"]));
      history = { entries: next.entries, index: next.index };
    }

    const relievedHistory = history.entries[0].shapes[0].edgeTreatmentHistory!;
    const standIn = relievedHistory[0].before.importedMesh!;
    expect(isHistoryMeshStandIn(standIn)).toBe(true);
    packRelievedHistoryMeshesNow();
    expect(historyMeshStandInIsPacked(standIn)).toBe(true);

    const spyPositions = vi.spyOn(standIn, "positions", "get");
    expect(resourceSignatureCache.has(relievedHistory)).toBe(true);

    const t0 = performance.now();
    const sizes = historyStepSizes(history.entries);
    const newMs = performance.now() - t0;
    const relievedResources = historyEntryResources(history.entries[0].shapes);

    expect(spyPositions).not.toHaveBeenCalled();
    expect(relievedResources.sceneBytes).toBe(plainExpected.sceneBytes);
    expect([...relievedResources.resources.entries()]).toEqual([...plainExpected.resources.entries()]);
    expect(sizes.total).toBeGreaterThan(0);

    // Old path simulation: uncached edgeTreatmentHistory array forced full stand-in unpack + JSON hash.
    const uncachedClone = relievedHistory.map((item) => ({ ...item }));
    const tOld0 = performance.now();
    const oldSig = objectResourceSignature(uncachedClone);
    const oldMs = performance.now() - tOld0;
    expect(spyPositions).toHaveBeenCalled();
    expect(oldSig).toEqual(objectResourceSignature(relievedHistory));
    expect(newMs).toBeLessThan(oldMs);
  }, 60_000);

  it("unpacks current entry stand-ins in editorHistoryBranch and relieves far-ahead redo entries in jumpEditorHistoryState", () => {
    const meshes = Array.from({ length: HISTORY_RELIEF_KEEP_STEPS + 3 }, (_, i) => largeMeshShape(i + 10));
    let history = { entries: [editorHistoryEntry([meshes[0]], ["mesh"])], index: 0 };
    for (const shape of meshes.slice(1)) {
      const next = appendEditorHistorySnapshot(history.entries, history.index, editorHistoryEntry([shape], ["mesh"]));
      history = { entries: next.entries, index: next.index };
    }
    expect(isHistoryMeshStandIn(history.entries[0].shapes[0].importedMesh)).toBe(true);
    expect(isHistoryMeshStandIn(history.entries[history.index].shapes[0].importedMesh)).toBe(false);

    const branch = editorHistoryBranch(history.entries, 0);
    expect(branch.index).toBe(0);
    expect(isHistoryMeshStandIn(branch.entries[0].shapes[0].importedMesh)).toBe(false);

    const jumped = jumpEditorHistoryState(history.entries, history.index, 0);
    expect(jumped.changed).toBe(true);
    expect(jumped.index).toBe(0);
    // Entry at the far redo end (> HISTORY_RELIEF_KEEP_STEPS ahead of index 0) is now relieved to a stand-in.
    expect(isHistoryMeshStandIn(jumped.entries[jumped.entries.length - 1].shapes[0].importedMesh)).toBe(true);
  }, 60_000);

  it("reveals inner parts when opening a hidden group in historyViewLevels", () => {
    const a = box("part-a", 10);
    const b = box("part-b", 12, { x: 20 });
    const hiddenGroup = canonicalizeShape({ ...groupedShape([a, b])!, id: "grp-1", hidden: true });
    const opened = historyViewLevels([hiddenGroup], ["grp-1"]);
    expect(opened.open).toHaveLength(1);
    expect(opened.shapes).toHaveLength(2);
    expect(opened.shapes.every((part) => !part.hidden)).toBe(true);
  });

  it("guards commitShapes refusals, key-run amendments, open-group note detachment, and note debounce flushes in LayerlingEditor", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const notesHook = readFileSync(path.resolve("apps/web/src/lib/useEditorNotes.ts"), "utf8");

    expect(notesHook).toContain("const flushPendingNoteCommit = useCallback(");
    expect(notesHook).toContain("useEffect(() => () => {");

    const checkStart = editor.indexOf("const checkShapeCommitAllowed = useCallback(");
    const commitStart = editor.indexOf("const commitShapes = useCallback(");
    expect(checkStart).toBeGreaterThan(-1);
    expect(commitStart).toBeGreaterThan(checkStart);
    const checkBlock = editor.slice(checkStart, commitStart);
    expect(checkBlock).toContain("notesRef.current = pendingNoteValueRef.current?.current ?? renderedNotesRef.current;");
    expect(checkBlock).toContain("shapeLockBroken(shapesRef.current, canonicalNext)");

    const commitBlock = editor.slice(commitStart, editor.indexOf("const refusePlateChangeInOpenGroup", commitStart));
    expect(commitBlock.indexOf("checkShapeCommitAllowed(next)")).toBeLessThan(commitBlock.indexOf("dropPendingInteractionHistory()"));
    expect(commitBlock).toContain("flushPendingNoteCommitRef.current();");
    expect(commitBlock.indexOf("openGroupLevelsStillOpen(")).toBeLessThan(commitBlock.indexOf("notesAfterShapeChange("));
    expect(commitBlock).toContain("else if (amendNewest && changed && keyRunRef.current?.entry === previousNewest)");
  });
});
