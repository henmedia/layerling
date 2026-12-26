import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { cloneWorkplaneShapeSnapshot } from "@/lib/edgeTreatmentHistory";
import { editorHistoryEntry, projectShapesFingerprint, type EditorHistoryEntry } from "@/lib/editorHistory";
import { deleteHistoryEntries, historyFreedBytes, historyStepSizes, historyTotalBytes, largestHistorySteps } from "@/lib/historyStepSizes";
import { exportLylProject, type LylProjectExportInput } from "@/lib/lylProject";
import type { PaintStroke } from "@/lib/paint";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { EdgeTreatmentHistoryEntry, ProjectAsset, WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp37 (Antigravity D4): a rounded or hollowed body remembers the body it was made from. The stored design keeps
 * that body's mesh once, whether a step shows it or only remembers it; the size of the history counted it twice, and
 * "Delete the largest steps" took the step of the import without freeing anything.
 */

const TRIANGLES = 20_000;
const MESH_BYTES = TRIANGLES * 9 * 8;

const box = (patch: Partial<WorkplaneShape> = {}): WorkplaneShape => ({ id: "a", name: "a", kind: "box", color: "#123456", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, locked: false, hidden: false, ...patch });
const mesh = (seed: number, more: Record<string, unknown> = {}) => ({
  positions: Array.from({ length: TRIANGLES * 9 }, (_value, index) => ((index * 7 + seed * 13) % 9973) / 3 + seed),
  baseWidth: 20, baseDepth: 20, baseHeight: 20, triangleCount: TRIANGLES, sourceFormat: "json", ...more,
}) as NonNullable<WorkplaneShape["importedMesh"]>;
const imported = (patch: Partial<WorkplaneShape> = {}) => box({ kind: "mesh", importedMesh: mesh(1), ...patch });

/** The body after a fillet or a hollow, as the editor leaves it: a mesh of its own, and the body before remembered. */
function treated(before: WorkplaneShape, kind: "fillet" | "shell", seed: number, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const entry = { id: `edge-${seed}`, createdAt: seed, feature: { kind, amount: 2, edgeIds: [1, 2] }, before: cloneWorkplaneShapeSnapshot(before) } as unknown as EdgeTreatmentHistoryEntry;
  return { ...before, importedMesh: mesh(seed), edgeTreatmentHistory: [...(before.edgeTreatmentHistory ?? []), entry], ...patch };
}

const steps = (...shapes: WorkplaneShape[]) => shapes.map((shape) => editorHistoryEntry([shape], []));

/** What the stored design holds, unpacked. */
async function storedBytes(entries: EditorHistoryEntry[], assets: ProjectAsset[] = []) {
  const input: LylProjectExportInput = {
    projectId: "p", projectName: "p", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
    shapes: entries.at(-1)!.shapes, history: entries, historyIndex: entries.length - 1, assets,
    workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  };
  return Object.values(unzipSync(await exportLylProject(input))).reduce((sum, file) => sum + file.byteLength, 0);
}

const without = (entries: EditorHistoryEntry[], step: number) => deleteHistoryEntries(entries, entries.length - 1, [step])!.entries;

describe("the size of a history with rounded and hollowed bodies", () => {
  it.each(["fillet", "shell"] as const)("does not promise the mesh of the import back while a %s still remembers it", async (kind) => {
    const part = imported();
    const entries = steps(box(), part, treated(part, kind, 2), treated(part, kind, 2, { x: 30 }));
    const really = await storedBytes(entries) - await storedBytes(without(entries, 1));
    expect(really).toBeLessThan(MESH_BYTES / 50);

    const sizes = historyStepSizes(entries);
    expect(sizes.own[1]).toBeLessThan(MESH_BYTES / 50);
    expect(historyFreedBytes(entries, [1])).toBe(sizes.own[1]);
    expect(largestHistorySteps(sizes, 3)).toEqual([]);
    // The mesh of the import and that of the treated body, not the first one twice.
    expect(sizes.total).toBeGreaterThan(MESH_BYTES * 2);
    expect(sizes.total).toBeLessThan(MESH_BYTES * 2.2);
    expect(historyTotalBytes(entries)).toBe(sizes.total);
  });

  it("the same for a file that travels with the design", async () => {
    const bytes = new Uint8Array(84 + TRIANGLES * 50);
    const asset = { id: "asset-1", name: "part.stl", sourceFormat: "stl", mediaType: "model/stl", bytes, byteLength: bytes.byteLength, createdAt: 1 } as unknown as ProjectAsset;
    const part = imported({ importedMesh: mesh(1, { sourceFormat: "stl", assetId: "asset-1" }) });
    const entries = steps(box(), part, treated(part, "fillet", 2));
    expect(await storedBytes(entries, [asset]) - await storedBytes(without(entries, 1), [asset])).toBeLessThan(MESH_BYTES / 50);
    expect(historyFreedBytes(entries, [1])).toBeLessThan(MESH_BYTES / 50);
  });

  it("still offers a step whose mesh nothing remembers, and frees what it says", async () => {
    const entries = steps(box(), imported(), box({ x: 5 }));
    const really = await storedBytes(entries) - await storedBytes(without(entries, 1));
    const sizes = historyStepSizes(entries);
    expect(largestHistorySteps(sizes, 2)).toEqual([1]);
    expect(really).toBeGreaterThan(MESH_BYTES / 2);
    expect(sizes.own[1]).toBeGreaterThan(MESH_BYTES);
  });

  it("counts what a step alone remembers for that step", () => {
    const part = imported();
    const entries = steps(box(), treated(part, "fillet", 2), box({ x: 5 }));
    // Its own mesh and the one before the fillet.
    expect(historyFreedBytes(entries, [1])).toBeGreaterThan(MESH_BYTES * 2);
    expect(historyFreedBytes(entries, [1])).toBeLessThan(MESH_BYTES * 2.2);
  });

  it("several treatments one after the other, a part of a group, its exact body, paint and picture count once", () => {
    const picture = { width: 512, height: 512, data: "A".repeat(700_000) };
    const stroke = { mode: "faces", color: "#ff0000", size: [20, 10, 20], faces: Array.from({ length: 140_000 }, (_, index) => index), faceCount: 280_000 } as unknown as PaintStroke;
    // An exact body's text is full of line breaks, which a text inside JSON doubles.
    const part = imported({ id: "p", cadBrep: "DBRep_DrawableShape\n1 0 0\n".repeat(40_000), surfaceTexture: { pattern: "image", image: "own", imageOwn: picture, depth: 0.6 } as unknown as WorkplaneShape["surfaceTexture"], paint: [stroke] });
    const once = treated(part, "fillet", 2, { cadBrep: undefined, surfaceTexture: undefined, paint: undefined });
    const twice = treated(once, "shell", 3);
    const group = (child: WorkplaneShape, x = 0) => box({ id: "g", kind: "group", x, groupedShapes: [child, box({ id: "q" })] });
    const entries = steps(box(), group(part), group(once), group(twice), group(twice, 40));
    const large = MESH_BYTES + part.cadBrep!.length * 2 + picture.data.length * 2 + JSON.stringify(stroke).length * 2;
    const sizes = historyStepSizes(entries);
    expect(sizes.own.slice(1).every((bytes) => bytes < 40_000)).toBe(true);
    expect(sizes.total).toBeGreaterThan(large + MESH_BYTES * 2);
    expect(sizes.total).toBeLessThan(large + MESH_BYTES * 2 + 200_000);
    // Going back from the last to the second of them frees what only those remembered: the third mesh.
    expect(historyFreedBytes(entries, [3, 4])).toBeGreaterThan(MESH_BYTES);
    expect(historyFreedBytes(entries, [3, 4])).toBeLessThan(MESH_BYTES + 100_000);
  });

  it("reads each remembered body once, however long the history is, and leaves the fingerprints alone", () => {
    const part = imported();
    const body = treated(part, "fillet", 2);
    const before = projectShapesFingerprint([body]);
    const entries = Array.from({ length: 400 }, (_, x) => editorHistoryEntry([{ ...body, x }], []));
    let read = 0;
    const remembered = entries[0].shapes[0].edgeTreatmentHistory![0];
    expect(entries.every((entry) => entry.shapes[0].edgeTreatmentHistory![0] === remembered)).toBe(true);
    const feature = remembered.feature;
    Object.defineProperty(remembered, "feature", { enumerable: true, configurable: true, get: () => { read += 1; return feature; } });
    const sizes = historyStepSizes(entries);
    expect(historyTotalBytes(entries)).toBe(sizes.total);
    expect(sizes.total).toBeLessThan(MESH_BYTES * 2.6);
    expect(read).toBeGreaterThan(0);
    expect(read).toBeLessThan(5);
    expect(projectShapesFingerprint([body])).toBe(before);
  });
});
