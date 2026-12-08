import { describe, expect, it } from "vitest";
import { appendEditorHistorySnapshot, editorHistoryEntry, historyEntryShapes, historyStateAt, hydrateEditorHistoryState, projectShapesFingerprint, type EditorHistoryEntry } from "@/lib/editorHistory";
import { HISTORY_RELIEF_KEEP_STEPS, HISTORY_RELIEF_MIN_NUMBERS, historyMeshStandInIsPacked, isHistoryMeshStandIn, packMeshNumbers, packRelievedHistoryMeshesNow, unpackMeshNumbers } from "@/lib/historyMeshRelief";
import { compactProjectShapeState } from "@/lib/projectShapePersistence";
import { importedShapeFromTriangleSoup } from "@/lib/stlImport";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Old steps of the history keep a large mesh smaller (historyMeshRelief.ts). Whatever reads such a step has to get
 * the very numbers the mesh had, and nothing stored may change: these tests hold the stand-in to the mesh.
 */

/** A closed grid surface as a triangle soup: neighbours share corners, as the meshes of real bodies do. */
function gridSoup(triangles: number, seed = 1): number[] {
  const side = Math.ceil(Math.sqrt(triangles / 2));
  const point = (u: number, v: number) => [u * 0.37 + seed * 0.001, Math.sin(u * 0.3 + seed) * Math.cos(v * 0.2) * 5 + 6, v * 0.41];
  const positions: number[] = [];
  for (let v = 0; v < side; v += 1) for (let u = 0; u < side; u += 1) {
    const a = point(u, v), b = point(u + 1, v), c = point(u, v + 1), d = point(u + 1, v + 1);
    positions.push(...a, ...c, ...b, ...b, ...c, ...d);
  }
  return positions;
}

const LARGE = HISTORY_RELIEF_MIN_NUMBERS / 9;

function meshShape(triangles: number, seed = 1, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({ ...importedShapeFromTriangleSoup("part.stl", gridSoup(triangles, seed), undefined), id: "mesh", ...overrides });
}

function sameNumbers(a: readonly number[], b: readonly number[]) {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) if (!Object.is(a[index], b[index])) return false;
  return true;
}

function historyOf(states: WorkplaneShape[][]) {
  let history = { entries: [editorHistoryEntry(states[0], [])], index: 0 };
  for (const shapes of states.slice(1)) {
    const next = appendEditorHistorySnapshot(history.entries, history.index, editorHistoryEntry(shapes, []));
    history = { entries: next.entries, index: next.index };
  }
  return history;
}

describe("packing a mesh's numbers", () => {
  it("gives every number back bit for bit, minus zero and not-a-number included", () => {
    const positions = gridSoup(2000);
    positions[4] = -0;
    positions[10] = 0;
    positions[22] = Number.NaN;
    const packed = packMeshNumbers(positions);
    expect(packed).not.toBeNull();
    expect(packed!.vertices.byteLength + packed!.indices.byteLength).toBeLessThan(positions.length * 8 * 0.5);
    expect(sameNumbers(unpackMeshNumbers(packed!), positions)).toBe(true);
  });

  it("leaves a mesh whose triangles share no corner, one with a gap and one that is no list of triangles", () => {
    const apart: number[] = [];
    for (let index = 0; index < 900; index += 1) apart.push(index * 1.5 + 0.25);
    expect(packMeshNumbers(apart)).toBeNull();
    const gap = gridSoup(200);
    (gap as unknown[])[7] = undefined;
    expect(packMeshNumbers(gap)).toBeNull();
    expect(packMeshNumbers([1, 2, 3, 4])).toBeNull();
    expect(packMeshNumbers([])).toBeNull();
  });
});

describe("large meshes in old steps of the history", () => {
  it("are kept smaller once no step within a few of the current one holds them, and read as before", () => {
    const meshes = Array.from({ length: 9 }, (_, step) => meshShape(LARGE, step + 1));
    const originals = meshes.map((shape) => shape.importedMesh!);
    const plain = meshes.map((shape) => editorHistoryEntry([shape], []));
    const history = historyOf(meshes.map((shape) => [shape]));
    const old = history.entries.length - 1 - HISTORY_RELIEF_KEEP_STEPS;
    expect(old).toBe(3);
    history.entries.forEach((entry, index) => {
      const mesh = entry.shapes[0].importedMesh!;
      expect(isHistoryMeshStandIn(mesh)).toBe(index < old);
      if (index >= old) expect(mesh).toBe(originals[index]);
      expect(entry.fingerprint).toBe(plain[index].fingerprint);
      expect(entry.estimatedBytes).toBe(plain[index].estimatedBytes);
    });
    const standIn = history.entries[0].shapes[0].importedMesh!;
    expect(historyMeshStandInIsPacked(standIn)).toBe(false);
    packRelievedHistoryMeshesNow();
    expect(historyMeshStandInIsPacked(standIn)).toBe(true);
    expect(Array.isArray(standIn.positions)).toBe(true);
    expect(sameNumbers(standIn.positions, originals[0].positions)).toBe(true);
    expect(Object.keys(standIn)).toEqual(Object.keys(originals[0]));
    expect({ ...standIn, positions: null }).toEqual({ ...originals[0], positions: null });
    expect(projectShapesFingerprint(history.entries[0].shapes)).toBe(projectShapesFingerprint([meshes[0]]));
    // What saving does with a step: a copy by value, and a copy for another thread.
    expect(sameNumbers((JSON.parse(JSON.stringify(standIn)) as typeof standIn).positions, originals[0].positions)).toBe(true);
    expect(sameNumbers(structuredClone(standIn).positions, originals[0].positions)).toBe(true);
    const compact = compactProjectShapeState(history.entries[history.index].shapes, history.entries);
    const stored = [...compact.resources.values()];
    expect(stored).toHaveLength(9);
    expect(stored.some((resource) => sameNumbers(resource.positions, originals[0].positions))).toBe(true);
  }, 60_000);

  it("stay as they are while a recent step still holds them, and small meshes always", () => {
    const large = meshShape(LARGE, 3);
    const small = meshShape(500, 4, { id: "small" });
    const states = Array.from({ length: 12 }, (_, step) => [{ ...large, x: step * 2 }, { ...small, z: step }]);
    const history = historyOf(states);
    expect(history.entries.every((entry) => entry.shapes[0].importedMesh === large.importedMesh && entry.shapes[1].importedMesh === small.importedMesh)).toBe(true);
    // The mesh leaves: from the step after the last one holding it, the old steps keep it smaller, all with one stand-in.
    const other = meshShape(LARGE, 5);
    const later = historyOf([...states, ...Array.from({ length: HISTORY_RELIEF_KEEP_STEPS + 1 }, (_, step) => [{ ...other, x: step }, small])]);
    const standIns = new Set(later.entries.slice(0, 12).map((entry) => entry.shapes[0].importedMesh));
    expect(standIns.size).toBe(1);
    expect(isHistoryMeshStandIn([...standIns][0])).toBe(true);
    expect(later.entries.every((entry) => entry.shapes[1].importedMesh === small.importedMesh)).toBe(true);
    expect(later.entries.slice(12).every((entry) => entry.shapes[0].importedMesh === other.importedMesh)).toBe(true);
  }, 60_000);

  it("are found inside a group", () => {
    const part = meshShape(LARGE, 6, { id: "part" });
    const group = (step: number): WorkplaneShape => canonicalizeShape({ ...meshShape(12, 7), id: "group", x: step, groupedShapes: [part] });
    const other = meshShape(40, 8, { id: "other" });
    const history = historyOf([[group(0)], ...Array.from({ length: HISTORY_RELIEF_KEEP_STEPS + 1 }, (_, step) => [{ ...other, x: step }])]);
    const kept = history.entries[0].shapes[0];
    expect(isHistoryMeshStandIn(kept.groupedShapes![0].importedMesh)).toBe(true);
    expect(isHistoryMeshStandIn(kept.importedMesh)).toBe(false);
    packRelievedHistoryMeshesNow();
    expect(sameNumbers(kept.groupedShapes![0].importedMesh!.positions, part.importedMesh!.positions)).toBe(true);
    expect(sameNumbers(historyEntryShapes(history.entries[0])[0].groupedShapes![0].importedMesh!.positions, part.importedMesh!.positions)).toBe(true);
    expect(isHistoryMeshStandIn(historyEntryShapes(history.entries[0])[0].groupedShapes![0].importedMesh)).toBe(false);
  }, 60_000);

  it("come back as plain meshes when the design returns to such a step, and go back to the same stand-in", () => {
    const meshes = Array.from({ length: 8 }, (_, step) => meshShape(LARGE, step + 11));
    let history = historyOf(meshes.map((shape) => [shape]));
    packRelievedHistoryMeshesNow();
    const standIn = history.entries[0].shapes[0].importedMesh!;
    expect(isHistoryMeshStandIn(standIn)).toBe(true);
    const back = historyStateAt(history.entries, 0)!;
    const plain = back.shapes[0].importedMesh!;
    expect(isHistoryMeshStandIn(plain)).toBe(false);
    expect(Object.getOwnPropertyDescriptor(plain, "positions")!.get).toBeUndefined();
    expect(sameNumbers(plain.positions, meshes[0].importedMesh!.positions)).toBe(true);
    expect(historyEntryShapes(history.entries[0])[0].importedMesh).toBe(plain);
    expect(projectShapesFingerprint(back.shapes)).toBe(projectShapesFingerprint([meshes[0]]));
    // The design goes on from that old step: its mesh is in use again, and leaves again later.
    let state = { entries: history.entries, index: 0 };
    for (let step = 1; step <= HISTORY_RELIEF_KEEP_STEPS + 2; step += 1) {
      const shapes = step <= 1 ? [{ ...back.shapes[0], x: 5 }] : [{ ...meshes[1], x: step }];
      const next = appendEditorHistorySnapshot(state.entries, state.index, editorHistoryEntry(shapes, []));
      state = { entries: next.entries, index: next.index };
    }
    history = state;
    expect(history.entries[0].shapes[0].importedMesh).toBe(standIn);
    expect(history.entries[1].shapes[0].importedMesh).toBe(standIn);
  }, 60_000);

  it("leave a stored history its steps: it is read again as the history of the design", () => {
    const meshes = Array.from({ length: 8 }, (_, step) => meshShape(LARGE, step + 21));
    const history = historyOf(meshes.map((shape) => [shape]));
    packRelievedHistoryMeshesNow();
    const current = history.entries[history.index].shapes;
    const again = hydrateEditorHistoryState(current, history.entries, history.index);
    expect(again.entries).toHaveLength(8);
    expect(again.index).toBe(7);
    expect(again.entries.map((entry) => entry.fingerprint)).toEqual(history.entries.map((entry) => entry.fingerprint));
    // A history read from a file is relieved as it comes in.
    const fresh: EditorHistoryEntry[] = meshes.map((shape) => ({ shapes: [{ ...shape, importedMesh: { ...shape.importedMesh! } }], selectedIds: [], fingerprint: "", estimatedBytes: 0 }));
    const read = hydrateEditorHistoryState(fresh[7].shapes, fresh, 7);
    expect(read.entries).toHaveLength(8);
    expect(read.entries.map((entry) => isHistoryMeshStandIn(entry.shapes[0].importedMesh))).toEqual([true, true, false, false, false, false, false, false]);
    expect(read.entries.map((entry) => entry.fingerprint)).toEqual(history.entries.map((entry) => entry.fingerprint));
    // Read again, it is the same entries: what is kept by an entry is found again.
    const readAgain = hydrateEditorHistoryState(fresh[7].shapes, fresh, 7);
    readAgain.entries.forEach((entry, index) => expect(entry).toBe(read.entries[index]));
    const relievedAgain = hydrateEditorHistoryState(read.entries[7].shapes, read.entries, 7);
    relievedAgain.entries.forEach((entry, index) => expect(entry.shapes).toBe(read.entries[index].shapes));
  }, 60_000);

  it("give the step the design stands at plain meshes when a history is read after Undo far back", () => {
    const meshes = Array.from({ length: 8 }, (_, step) => meshShape(LARGE, step + 31));
    const history = historyOf(meshes.map((shape) => [shape]));
    packRelievedHistoryMeshesNow();
    expect(isHistoryMeshStandIn(history.entries[0].shapes[0].importedMesh)).toBe(true);
    const live = historyStateAt(history.entries, 0)!.shapes;
    const read = hydrateEditorHistoryState(live, history.entries, 0, "unlimited", []);
    expect(read.entries).toHaveLength(8);
    expect(read.index).toBe(0);
    expect(isHistoryMeshStandIn(read.entries[0].shapes[0].importedMesh)).toBe(false);
    expect(read.entries[0].shapes[0].importedMesh).toBe(live[0].importedMesh);
    expect(read.entries[0].fingerprint).toBe(history.entries[0].fingerprint);
    // The same history read again gives the same entry, and a history that holds it stays as it is.
    expect(hydrateEditorHistoryState(live, history.entries, 0, "unlimited", []).entries[0]).toBe(read.entries[0]);
    expect(hydrateEditorHistoryState(live, read.entries, 0, "unlimited", []).entries[0].shapes).toBe(read.entries[0].shapes);
    // Steps far from it keep their stand-ins.
    expect(isHistoryMeshStandIn(read.entries[7].shapes[0].importedMesh)).toBe(true);
  }, 60_000);
});
