import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { maxScrewHoleBridge, normalizeScrewHoleBridge, screwHoleOutlines, screwHoleProfile } from "@/lib/screwHoleGeometry";
import { meshForShape } from "@/lib/editorMeshCore";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { bridgeLayersOf, checkPrint } from "@/lib/printCheck";
import { shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A counterbore's bridge layer (Discussion #3327): a closed layer between the pocket and the shaft, for a part printed
 * with the head down. The hole is then two closed bodies, and the layer is taken from the shaft.
 */

const kernel = vi.hoisted(() => ({ runtime: null as Promise<ManifoldToplevel> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

const fields = { kind: "counterbore" as const, width: 6.4, height: 12, screwHoleShaft: 3.4, screwHoleHeadDepth: 3.2 };

function shape(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "bore", name: "bore", color: "#888888", x: 0, z: 0, elevation: 0, size: 6.4, depth: 6.4, rotation: 0, hole: true, screwHoleBridge: 0.2, sides: 96, ...fields, ...extra } as WorkplaneShape;
}

function soup(source: WorkplaneShape) {
  const mesh = meshForShape(source);
  return analyzeTriangleSoup(mesh.faces.flatMap((face) => face.flatMap((index) => mesh.vertices[index])));
}

const polygonArea = (radius: number, corners = 96) => (corners / 2) * radius * radius * Math.sin((2 * Math.PI) / corners);
const rounded = (points: Array<{ r: number; y: number }>) => points.map(({ r, y }) => [Number(r.toFixed(4)), Number(y.toFixed(4))]);

describe("the bridge layer's measures", () => {
  it("is off when left out, leaves half the shaft, and only the counterbore takes it", () => {
    expect(normalizeScrewHoleBridge(undefined, 12, 3.2)).toBe(0);
    expect(normalizeScrewHoleBridge(0, 12, 3.2)).toBe(0);
    expect(normalizeScrewHoleBridge(0.2, 12, 3.2)).toBe(0.2);
    expect(normalizeScrewHoleBridge(0.001, 12, 3.2)).toBe(0.05);
    expect(normalizeScrewHoleBridge(50, 12, 3.2)).toBe(2);
    // A hole with hardly any shaft still takes one.
    expect(normalizeScrewHoleBridge(0.2, 3.4, 3.2)).toBeCloseTo(0.1, 9);
    expect(maxScrewHoleBridge(12, 3.2, "countersink")).toBe(0);
  });

  it("ends the shaft short of the pocket and keeps pocket and length", () => {
    const [shaft, pocket] = screwHoleOutlines({ ...fields, screwHoleBridge: 0.2 });
    expect(rounded(shaft)).toEqual([[1.7, 0], [1.7, 8.6]]);
    expect(rounded(pocket)).toEqual([[3.2, 8.8], [3.2, 12]]);
    expect(screwHoleOutlines(fields)).toEqual([screwHoleProfile(fields)]);
  });

  it("goes with the rim chamfer and the drill point", () => {
    const [shaft, pocket] = screwHoleOutlines({ ...fields, screwHoleBridge: 0.3, screwHoleChamfer: 1, drillPointAngle: 118 });
    expect(shaft[0].r).toBe(0);
    expect(rounded(shaft.slice(1))).toEqual([[1.7, 0], [1.7, 8.5]]);
    expect(rounded(pocket)).toEqual([[3.2, 8.8], [3.2, 11], [4.2, 12]]);
  });
});

describe("a bridged counterbore's mesh", () => {
  it.each([["round", {}], ["slotted", { width: 14, screwHoleSlot: true }], ["with a drill point", { drillPointAngle: 118 }]] as const)("%s: closed, and the layer is missing from the shaft", (_name, extra) => {
    const bridged = soup(shape(extra));
    const open = soup(shape({ ...extra, screwHoleBridge: undefined }));
    expect(bridged.boundaryEdges).toBe(0);
    expect(bridged.nonManifoldEdges).toBe(0);
    const slot = "width" in extra ? 7.6 * 3.4 : 0;
    expect(open.volume - bridged.volume).toBeCloseTo((polygonArea(1.7) + slot) * 0.2, 2);
  });

  it("grouped with a plate it leaves the layer standing: one closed part, no open way through", async () => {
    const plate = { id: "plate", name: "plate", kind: "box", color: "#cccccc", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 12, rotation: 0 } as WorkplaneShape;
    const volumeWith = async (hole: WorkplaneShape) => {
      const { group } = await buildGroupedShapeFromSelection([plate, hole], 400_000);
      const stats = analyzeTriangleSoup(Array.from(group!.importedMesh!.positions));
      expect([stats.boundaryEdges, stats.nonManifoldEdges]).toEqual([0, 0]);
      return stats.volume;
    };
    const layer = (await volumeWith(shape())) - (await volumeWith(shape({ screwHoleBridge: undefined })));
    // The hole is cut a thousandth wider on every side, so the layer is two thousandths thinner.
    expect(layer / polygonArea(1.7)).toBeCloseTo(0.198, 2);
  });

  it.each([
    ["head down", { rotationX: 180 }],
    ["slotted", { rotationX: 180, width: 12, screwHoleSlot: true }],
    ["slotted the other way and turned", { rotationX: 180, rotation: 30, depth: 12, screwHoleSlot: true }],
  ] as const)("the print check does not call it a thin wall, %s, but still a real one", async (_name, extra) => {
    const plate = { id: "plate", name: "plate", kind: "box", color: "#cccccc", x: 5, z: -3, elevation: 0, size: 30, width: 30, depth: 30, height: 12, rotation: 0 } as WorkplaneShape;
    const thin = async (...holes: WorkplaneShape[]) => {
      const { group } = await buildGroupedShapeFromSelection([plate, ...holes], 400_000);
      return (await checkPrint([{ ...group!, rotation: 20 }])).thinWalls!.places.map((place) => place.thinnestMm);
    };
    const bridged = shape({ x: 5, z: -3, ...extra });
    expect(await thin(bridged)).toEqual([]);
    // A pocket from above that stops 0.3 mm over a lower one leaves a wall the slicer drops.
    const box = { ...plate, width: 5, depth: 5, size: 5, x: 16, hole: true } as WorkplaneShape;
    const real = await thin(bridged, { ...box, id: "low", height: 5 }, { ...box, id: "high", elevation: 5.3, height: 6.7 });
    expect(real.length).toBeGreaterThan(0);
    expect(Math.min(...real)).toBeCloseTo(0.3, 1);
  });

  describe("the print check knows the layer however the bore comes to cut", () => {
    const box = (id: string, over: Partial<WorkplaneShape>) => ({ id, name: id, kind: "box", color: "#cccccc", x: 0, z: 0, elevation: 0, size: 30, width: 30, depth: 30, height: 12, rotation: 0, ...over }) as WorkplaneShape;
    const group = async (...shapes: WorkplaneShape[]) => (await buildGroupedShapeFromSelection(shapes, 400_000)).group!;
    const thin = async (...shapes: WorkplaneShape[]) => (await checkPrint(shapes)).thinWalls!.places.map((place) => place.thinnestMm);
    const bore = (over: Partial<WorkplaneShape> = {}) => shape({ x: 4, z: -3, rotationX: 180, ...over });

    it("as a loose hole, and beside another loose hole", async () => {
      expect(await thin(box("plate", {}), bore())).toEqual([]);
      expect(await thin(await group(box("plate", {}), bore()), box("other", { x: -10, width: 4, depth: 4, size: 4, hole: true }))).toEqual([]);
    });

    it("as solid bores in a group that is a hole", async () => {
      const solids = await group(bore({ hole: false }), bore({ id: "second", x: -9, hole: false }));
      expect(await thin(await group(box("plate", {}), { ...solids, hole: true }))).toEqual([]);
    });

    it.each([
      ["twice as high", { height: 24 }],
      ["twice as wide", { width: 60, size: 60 }],
      ["twice as large and turned", { width: 60, depth: 60, size: 60, height: 24, rotation: 35 }],
      ["mirrored and tilted", { width: 45, mirrorX: true, rotationZ: 20, elevation: 20 }],
    ] as const)("in a group made %s", async (_name, stretch) => {
      const made = await group(box("plate", {}), bore());
      expect(await thin({ ...made, ...stretch })).toEqual([]);
      expect(await thin(await group({ ...made, ...stretch }, box("far", { x: 80, size: 10, width: 10, depth: 10 })))).toEqual([]);
    });

    it("in a stretched bundle, its bore a hole or the whole bundle one", async () => {
      const plate = box("plate", { width: 50, depth: 50, size: 50, height: 18 });
      const bundle = (hole: boolean, boreHole: boolean) => ({
        ...box("bundle", { size: 9.6, width: 9.6, depth: 9.6, height: 18, hole }), kind: "mesh", groupOperation: "bundle",
        groupedBaseWidth: 6.4, groupedBaseDepth: 6.4, groupedBaseHeight: 12, groupedShapes: [bore({ x: 0, z: 0, hole: boreHole })],
      }) as WorkplaneShape;
      expect(await thin(plate, bundle(false, true))).toEqual([]);
      expect(await thin(plate, bundle(true, false))).toEqual([]);
    });

    it("but not where the bore cuts nothing", async () => {
      const holes = await group(bore(), bore({ id: "second", x: -9 }));
      expect(bridgeLayersOf([holes])).toHaveLength(holes.hole ? 2 : 0);
      expect(bridgeLayersOf([{ ...holes, hole: true }])).toHaveLength(2);
      expect(bridgeLayersOf([{ ...holes, hole: false }])).toHaveLength(0);
      // A hidden solid among them is not there.
      const withHidden = { ...holes, groupedShapes: [...holes.groupedShapes!, box("away", { hidden: true })] };
      expect(bridgeLayersOf([{ ...withHidden, hole: true }])).toHaveLength(2);
      expect(bridgeLayersOf([{ ...withHidden, hole: false }])).toHaveLength(0);
      const made = await group(box("plate", {}), bore());
      expect(bridgeLayersOf([made])).toHaveLength(1);
      expect(bridgeLayersOf([{ ...made, groupedShapes: made.groupedShapes!.map((part) => ({ ...part, hidden: part.kind === "counterbore" })) }])).toHaveLength(0);
      expect(bridgeLayersOf([{ ...made, hidden: true }, bore({ hidden: true }), bore({ hole: false })])).toHaveLength(0);
    });

    it.each([
      ["along z", { width: 6.4, depth: 25.6 }, { x: 5.8, width: 4, depth: 4 }],
      ["along x", { width: 25.6, depth: 6.4 }, { z: 5.8, width: 4, depth: 4 }],
    ] as const)("of an oval bore %s, but not the thin wall beside it", async (_name, size, at) => {
      const oval = shape({ rotationX: 180, ...size });
      const plate = box("plate", { width: 40, depth: 40, size: 40 });
      expect(await thin(plate, oval)).toEqual([]);
      const layerAt = oval.screwHoleHeadDepth!;
      const wall = [box("low", { ...at, size: 4, height: layerAt, hole: true }), box("high", { ...at, size: 4, elevation: layerAt + 0.2, height: 12 - layerAt, hole: true })];
      const real = await thin(plate, oval, ...wall);
      expect(real.length).toBeGreaterThan(0);
      expect(Math.min(...real)).toBeCloseTo(0.2, 1);
    });
  });

  it("is built again when the layer changes, and counts as a change", () => {
    const off = shape({ screwHoleBridge: undefined });
    expect(shapeGeometrySignature(shape())).not.toBe(shapeGeometrySignature(off));
    expect(workplaneShapesEqual(shape(), off)).toBe(false);
    expect(workplaneShapesEqual(off, { ...off, screwHoleBridge: 0 })).toBe(true);
  });

  it("keeps it through a saved design", async () => {
    const list = [shape()];
    const project = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "bridge", projectName: "Bridge layer", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = (await importLylProject(await project(list))).shapes[0];
    expect(restored.screwHoleBridge).toBe(0.2);
    expect(meshForShape(restored)).toEqual(meshForShape(list[0]));
    await expect(importLylProject(await project([{ ...list[0], screwHoleBridge: "thin" } as unknown as WorkplaneShape]))).rejects.toThrow(/screwHoleBridge/);
  });

  it("made through the AI bridge it keeps the layer, and the countersink takes none", () => {
    const make = (kind: WorkplaneShape["kind"], params: Record<string, unknown>) => makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === kind)!, { x: 0, z: 0 }, { ...(normalizeShapeCustomizations({ [kind]: params })[kind] ?? {}), width: 6.4, depth: 6.4, height: 12 });
    expect(make("counterbore", { screwHoleBridge: 0.2 }).screwHoleBridge).toBe(0.2);
    expect(make("counterbore", { screwHoleBridge: 0 }).screwHoleBridge).toBeUndefined();
    expect(make("countersink", { screwHoleBridge: 0.2 }).screwHoleBridge).toBeUndefined();
  });
});
