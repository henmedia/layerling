import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildGroupedShapeFromSelection, exportBodiesWithLooseHoles, exportFaceColors, multicolorExportSolids } from "@/lib/editorBooleans";
import { appendEditorHistorySnapshot, editorHistoryEntry, historyStateAt } from "@/lib/editorHistory";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { HISTORY_RELIEF_KEEP_STEPS, HISTORY_RELIEF_MIN_NUMBERS, isHistoryMeshStandIn } from "@/lib/historyMeshRelief";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { normalizePaintStroke, type PaintStroke } from "@/lib/paint";
import { clearPaintedMeshCache, cutMeshAlongPaint } from "@/lib/paintMesh";
import { simplifiedMeshShape } from "@/lib/simplifiedMeshShape";
import { importedShapeFromTriangleSoup } from "@/lib/stlImport";
import { canonicalizeShape, preservesEdgeTreatmentSize } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 29, part D: the history keeps a mesh held in an edge history as held (#12); a mesh only tidied by
 * closeSeams is no cut along the paint (#15); a group resized keeping its edges' size is no affine frame for its parts'
 * paint (#16); Simplify leaves no parametric settings or QR code behind (#18).
 */

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

beforeEach(() => clearPaintedMeshCache());

const RED = "#ff0000";
const BLUE = "#0000ff";
const GREEN = "#00ff00";

function box(id: string, color: string, x: number, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...patch } as unknown as WorkplaneShape;
}

const stroke = (patch: Record<string, unknown>) => normalizePaintStroke({ mode: "circle", diameter: 8, color: GREEN, size: [20, 20, 20], point: [0, 20, 0], normal: [0, 1, 0], ...patch })!;

describe("#12 a large mesh held in an edge history is still held", () => {
  function gridSoup(triangles: number, seed: number): number[] {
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
  const meshShape = (seed: number, patch: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...importedShapeFromTriangleSoup("part.stl", gridSoup(LARGE, seed), undefined), id: "mesh", ...patch });

  function historyOf(states: WorkplaneShape[][]) {
    let history = { entries: [editorHistoryEntry(states[0], [])], index: 0 };
    for (const shapes of states.slice(1)) {
      const next = appendEditorHistorySnapshot(history.entries, history.index, editorHistoryEntry(shapes, []));
      history = { entries: next.entries, index: next.index };
    }
    return history;
  }

  it("leaves the step before a texture its mesh as it is while the textured body still keeps it", () => {
    const original = meshShape(1);
    const textured = meshShape(2, {
      edgeTreatmentHistory: [{ id: "t", createdAt: 1, feature: { kind: "fillet", amount: 1, edgeCount: 1 }, before: original }],
    } as Partial<WorkplaneShape>);
    const history = historyOf([[original], ...Array.from({ length: HISTORY_RELIEF_KEEP_STEPS + 2 }, (_, step) => [{ ...textured, x: step }])]);
    // Step 0 holds the very mesh the recent steps keep in their edge history: no stand-in beside it.
    expect(history.entries[0].shapes[0].importedMesh).toBe(original.importedMesh);
    expect(isHistoryMeshStandIn(history.entries[0].shapes[0].importedMesh)).toBe(false);
  }, 60_000);

  it("keeps the mesh in an old step's edge history smaller once nothing recent holds it, and gives it back plain", () => {
    const original = meshShape(3);
    const textured = meshShape(4, {
      edgeTreatmentHistory: [{ id: "t", createdAt: 1, feature: { kind: "fillet", amount: 1, edgeCount: 1 }, before: original }],
    } as Partial<WorkplaneShape>);
    const other = meshShape(5, { id: "other" });
    const history = historyOf([[textured], ...Array.from({ length: HISTORY_RELIEF_KEEP_STEPS + 2 }, (_, step) => [{ ...other, x: step }])]);
    const kept = history.entries[0].shapes[0];
    expect(isHistoryMeshStandIn(kept.importedMesh)).toBe(true);
    expect(isHistoryMeshStandIn(kept.edgeTreatmentHistory![0].before.importedMesh)).toBe(true);
    const back = historyStateAt(history.entries, 0)!.shapes[0];
    expect(isHistoryMeshStandIn(back.edgeTreatmentHistory![0].before.importedMesh)).toBe(false);
    expect(back.edgeTreatmentHistory![0].before.importedMesh!.positions).toEqual(original.importedMesh!.positions);
  }, 60_000);
});

describe("#15 a mesh only tidied by closeSeams is no cut along the paint", () => {
  /** A box's mesh with a face that has shrunk to a line on its bottom: closeSeams drops it. */
  function boxWithSliver(shape: WorkplaneShape): MeshData {
    const mesh = meshForShape(shape);
    const [a, b] = mesh.faces[0];
    return { ...mesh, faces: [...mesh.faces, [a, b, a]] as MeshData["faces"] };
  }

  it("gives nothing back for a stroke that cuts nothing, though a face was dropped", () => {
    const painted = box("a", RED, 0, { paint: [stroke({ point: [200, 20, 200] })] as PaintStroke[] });
    expect(cutMeshAlongPaint(runtime, boxWithSliver(painted), painted, new THREE.Matrix4())).toBeNull();
  });

  it("still cuts a stroke that lies on the body", () => {
    const painted = box("a", RED, 0, { paint: [stroke({})] as PaintStroke[] });
    const mesh = boxWithSliver(painted);
    const cut = cutMeshAlongPaint(runtime, mesh, painted, new THREE.Matrix4());
    expect(cut).not.toBeNull();
    expect(cut!.faces.length).toBeGreaterThan(mesh.faces.length);
  });
});

describe("#16 a Multicolor group resized keeping its edges' size", () => {
  it("does not cut its parts' paint into the 3MF through a unit box sampled in the kept edge zone", async () => {
    // A hole through the blue box makes the group one mesh cut by the kernel.
    const hole = box("h", BLUE, 20, { width: 4, depth: 4, size: 4, height: 30, elevation: -5, hole: true });
    const built = await buildGroupedShapeFromSelection([box("a", RED, 0), box("b", BLUE, 20), hole], 100_000);
    const group = {
      ...built.group!,
      multicolor: true,
      edgeResizeMode: "preserve",
      edgeTreatments: [{ kind: "fillet", amount: 3, edgeCount: 4 }],
      width: built.group!.width! * 2,
      size: built.group!.width! * 2,
    } as WorkplaneShape;
    group.groupedShapes = group.groupedShapes!.map((part) => (part.color === RED ? { ...part, paint: [stroke({})] as PaintStroke[] } : part));
    expect(preservesEdgeTreatmentSize(group)).toBe(true);
    const { meshes } = await exportBodiesWithLooseHoles([group], { painted: true });
    const mesh: MeshData = meshes[0];
    // Not cut along the paint: the exported mesh is the group's own.
    expect(mesh.faces.length).toBe(meshForShape(group).faces.length);
    const solids = multicolorExportSolids(group)!;
    const colors = exportFaceColors(mesh, solids, group.color);
    solids.forEach((solid) => solid.probe.geometry.dispose());
    expect(colors).toHaveLength(mesh.faces.length);
  });
});

describe("#18 Simplify leaves a plain mesh", () => {
  it("drops the settings of a turned parametric body, a QR code and a group's leftovers", () => {
    const corners = [-5, 5];
    const positions: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[]) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (const x of corners) quad([x, 0, -5], [x, 10, -5], [x, 10, 5], [x, 0, 5]);
    for (const y of [0, 10]) quad([-5, y, -5], [5, y, -5], [5, y, 5], [-5, y, 5]);
    for (const z of corners) quad([-5, 0, z], [5, 0, z], [5, 10, z], [-5, 10, z]);
    const body = {
      ...box("body", RED, 0, { width: 10, depth: 10, height: 10, size: 10 }),
      kind: "mesh",
      importedMesh: { positions, baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 200, sourceFormat: "json" },
      parametricSource: { kind: "thread", width: 10, depth: 10, height: 10, size: 10, rotation: 0, rotationX: 90, rotationZ: 0 },
      qrCode: { text: "x" },
      groupedBaseWidth: 10,
      groupedBaseDepth: 10,
      groupedBaseHeight: 10,
      groupResize: "scale",
      multicolor: true,
    } as unknown as WorkplaneShape;
    const simplified = simplifiedMeshShape(body, positions)!;
    for (const field of ["parametricSource", "qrCode", "groupedBaseWidth", "groupedBaseDepth", "groupedBaseHeight", "groupResize", "multicolor"] as const) {
      expect(simplified[field]).toBeUndefined();
    }
  });
});
