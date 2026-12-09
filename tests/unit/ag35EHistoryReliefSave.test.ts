import { describe, expect, it } from "vitest";
import { appendEditorHistorySnapshot, editorHistoryEntry, historyStateAt } from "@/lib/editorHistory";
import { HISTORY_RELIEF_KEEP_STEPS, HISTORY_RELIEF_MIN_NUMBERS, isHistoryMeshStandIn, packRelievedHistoryMeshesNow } from "@/lib/historyMeshRelief";
import { exportLylProject } from "@/lib/lylProject";
import { forgetDeflatedProjectEntries } from "@/lib/boundedProjectZip";
import { importedShapeFromTriangleSoup } from "@/lib/stlImport";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 35, point 9: a large mesh that an old step keeps smaller is a new object (a stand-in), and the
 * plain mesh made of it on Undo is another. The save's encoded payload of the mesh now counts for both, so the first
 * save after the change does not unpack, encode and hash the whole mesh again; the file stays byte for byte the same.
 */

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

const imported = importedShapeFromTriangleSoup("part.stl", gridSoup(HISTORY_RELIEF_MIN_NUMBERS / 9, 3), undefined);
// Normals, which only encoding the mesh reads.
const normals = imported.importedMesh!.positions.map((_, index) => (index % 3 === 1 ? 1 : 0));
const mesh = canonicalizeShape({ ...imported, id: "mesh", importedMesh: { ...imported.importedMesh!, normals } });
const box = (step: number): WorkplaneShape => canonicalizeShape({
  id: "box", name: "Box", kind: "box", color: "#12a4cc", x: step, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20,
  rotation: 0, rotationX: 0, rotationZ: 0, locked: false, hidden: false,
});

function historyOf(states: WorkplaneShape[][]) {
  let history = { entries: [editorHistoryEntry(states[0], [])], index: 0 };
  for (const shapes of states.slice(1)) {
    const next = appendEditorHistorySnapshot(history.entries, history.index, editorHistoryEntry(shapes, []));
    history = { entries: next.entries, index: next.index };
  }
  return history;
}

function save(history: { entries: ReturnType<typeof editorHistoryEntry>[]; index: number }) {
  return exportLylProject({
    projectId: "p", projectName: "Relief", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
    shapes: history.entries[history.index].shapes, history: history.entries, historyIndex: history.index, assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  });
}

/**
 * Counts reads of a mesh's normals, keeping what the reader gets. Encoding the mesh reads them; nothing else in a save
 * does (canonicalizeShape asks for the length of the positions, see repairClampedMeshBase).
 */
function countReads(target: object) {
  const counter = { reads: 0 };
  for (const key of ["normals"] as const) {
    const own = Object.getOwnPropertyDescriptor(target, key);
    if (!own) continue;
    const get = own.get ?? (() => own.value);
    Object.defineProperty(target, key, { enumerable: true, configurable: true, get: () => { counter.reads += 1; return get.call(target); } });
  }
  return counter;
}

describe("saving after a large mesh was kept smaller in an old step", () => {
  it("takes the mesh's payload over for the stand-in and for the plain mesh again, with the same file", async () => {
    forgetDeflatedProjectEntries();
    const before = historyOf([[mesh, box(0)], [mesh, box(1)]]);
    await save(before);
    const later = historyOf([[mesh, box(0)], [mesh, box(1)], ...Array.from({ length: HISTORY_RELIEF_KEEP_STEPS + 2 }, (_, step) => [box(step + 2)])]);
    const standIn = later.entries[0].shapes[0].importedMesh!;
    expect(isHistoryMeshStandIn(standIn)).toBe(true);
    expect(standIn.normals?.length).toBe(standIn.positions.length);
    packRelievedHistoryMeshesNow();
    const counter = countReads(standIn);
    const kept = await save(later);
    expect(counter.reads).toBe(0);
    // Without the kept deflated file the save reads the stand-in once, to write the file, and writes the same bytes.
    forgetDeflatedProjectEntries();
    const fresh = await save(later);
    expect(counter.reads).toBeGreaterThan(0);
    expect(Buffer.from(fresh).equals(Buffer.from(kept))).toBe(true);
    // Undo back to that step: the plain mesh made of the stand-in is a new object; it too finds the payload.
    const back = historyStateAt(later.entries, 0)!;
    const plain = back.shapes[0].importedMesh!;
    expect(isHistoryMeshStandIn(plain)).toBe(false);
    expect(plain).not.toBe(mesh.importedMesh);
    const plainCounter = countReads(plain);
    await save({ entries: later.entries.map((entry, index) => (index === 0 ? { ...entry, shapes: back.shapes } : entry)), index: 0 });
    expect(plainCounter.reads).toBe(0);
  }, 120_000);
});
