import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { CORNER_RELIEF_ARC_STEPS, DEFAULT_CORNER_RELIEF, MAX_CORNER_RELIEF, MIN_CORNER_RELIEF, normalizeCornerRelief, shapeCornerReliefDiameter, shapeTakesCornerRelief } from "@/lib/cornerRelief";
import { meshForShape } from "@/lib/editorMeshCore";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Corner relief (Discussion #2296): a box set as a hole with a small round hole on each corner, so a part with
 * sharp corners fits although the nozzle rounds the hole's corners. The mesh, the cut and the saved design must
 * all carry it; a solid box keeps its sharp corners.
 */

let kernel: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});

function box(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "relief", name: "Box", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, ...extra } as WorkplaneShape;
}

const reliefHole = (extra: Partial<WorkplaneShape> = {}) => box({ hole: true, cornerRelief: 2, ...extra });

/** Four three-quarter circles of 1 mm radius, 5 mm high, drawn with straight pieces as the mesh draws them. */
const LOBES = 4 * (CORNER_RELIEF_ARC_STEPS / 2) * Math.sin((1.5 * Math.PI) / CORNER_RELIEF_ARC_STEPS) * 5;

function volume(source: WorkplaneShape) {
  const mesh = meshForShape(source);
  return analyzeTriangleSoup(mesh.faces.flatMap((face) => face.flatMap((index) => mesh.vertices[index]))).volume;
}

describe("corner relief (Discussion #2296)", () => {
  it("keeps the diameter between its limits, and none or 0 is no relief", () => {
    expect(normalizeCornerRelief(undefined)).toBeUndefined();
    expect(normalizeCornerRelief(0)).toBeUndefined();
    expect(normalizeCornerRelief(-1)).toBeUndefined();
    expect(normalizeCornerRelief(Number.NaN)).toBeUndefined();
    expect(normalizeCornerRelief(0.01)).toBe(MIN_CORNER_RELIEF);
    expect(normalizeCornerRelief(50)).toBe(MAX_CORNER_RELIEF);
    expect(normalizeCornerRelief(DEFAULT_CORNER_RELIEF)).toBe(0.5);
  });

  it("is taken only by a plain box while it is a hole", () => {
    expect(shapeTakesCornerRelief(reliefHole())).toBe(true);
    expect(shapeTakesCornerRelief(box({ cornerRelief: 2 }))).toBe(false);
    expect(shapeTakesCornerRelief(reliefHole({ radius: 2 }))).toBe(false);
    expect(shapeTakesCornerRelief(reliefHole({ extrudeTwist: 20 }))).toBe(false);
    expect(shapeTakesCornerRelief({ ...reliefHole(), kind: "cylinder" })).toBe(false);
    expect(shapeCornerReliefDiameter(box({ cornerRelief: 2 }))).toBe(0);
    expect(shapeCornerReliefDiameter(reliefHole())).toBe(2);
  });

  it("never lets two circles meet on a narrow box", () => {
    expect(shapeCornerReliefDiameter(reliefHole({ width: 3, depth: 2, cornerRelief: 5 }))).toBeCloseTo(1.8, 6);
  });

  it("adds three quarters of a circle on each corner to the hole's mesh", () => {
    const plain = volume(box({ hole: true }));
    expect(plain).toBeCloseTo(20 * 10 * 5, 4);
    // Three quarters of a circle of 1 mm radius on four corners, 5 mm high; the arcs are drawn with straight pieces.
    expect(volume(reliefHole()) - plain).toBeCloseTo(LOBES, 4);
    expect(LOBES / (3 * Math.PI * 5)).toBeGreaterThan(0.99);
    const bounds = meshForShape(reliefHole()).vertices.reduce((reach, [x]) => Math.max(reach, Math.abs(x)), 0);
    expect(bounds).toBeCloseTo(11, 4);
  });

  it("leaves a solid box its sharp corners, vertex for vertex", () => {
    expect(meshForShape(box({ cornerRelief: 2 }))).toEqual(meshForShape(box()));
  });

  it("is built at its size, so a new size or diameter builds it again", () => {
    const signature = shapeGeometrySignature(reliefHole());
    expect(shapeGeometrySignature(reliefHole({ cornerRelief: 1 }))).not.toBe(signature);
    expect(shapeGeometrySignature(reliefHole({ width: 30 }))).not.toBe(signature);
    expect(workplaneShapesEqual(reliefHole(), reliefHole({ cornerRelief: 1 }))).toBe(false);
  });

  it("cuts its corners into a block when grouped, not the plain cuboid", async () => {
    const block = box({ id: "block", width: 30, depth: 20, height: 5, size: 30 });
    const cut = async (hole: WorkplaneShape) => {
      const result = await buildGroupedShapeFromSelection([block, hole], 200_000);
      const mesh = result.group?.importedMesh;
      expect(mesh).toBeTruthy();
      return analyzeTriangleSoup(Array.from(mesh!.positions)).volume;
    };
    // The hole goes through: a millimetre lower and higher than the block.
    const through = { elevation: -1, height: 7 };
    const plain = await cut(box({ id: "hole", hole: true, ...through }));
    const relieved = await cut(reliefHole({ id: "hole", ...through }));
    expect(plain - relieved).toBeCloseTo(LOBES, 2);
  });

  it("keeps it through a saved design", async () => {
    const relieved = reliefHole({ id: "relieved" });
    const plain = box({ id: "plain", hole: true });
    const project = (list: WorkplaneShape[]) => exportLylProject({
      projectId: "relief", projectName: "Corner relief", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: list, history: [editorHistoryEntry(list, [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = new Map((await importLylProject(await project([relieved, plain]))).shapes.map((entry) => [entry.id, entry]));
    expect(restored.get("relieved")?.cornerRelief).toBe(2);
    expect(restored.get("plain")).not.toHaveProperty("cornerRelief");
    expect(meshForShape(restored.get("relieved")!)).toEqual(meshForShape(relieved));
    const broken = [{ ...relieved, cornerRelief: "wide" }] as unknown as WorkplaneShape[];
    await expect(importLylProject(await project(broken))).rejects.toThrow(/cornerRelief/);
  });
});
