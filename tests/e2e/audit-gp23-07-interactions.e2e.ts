import { beforeAll, describe, expect, it, vi } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import {
  buildGroupedShapeFromSelection,
  previewSplitConnectors,
  shapeToManifoldSolid,
  splitFitPiecesOverBed,
  splitFitPlaneGroups,
  splitShapeIfCrossed,
  splitShapesByPlane,
  splitShapesIntoGrid,
  type SplitPlaneArgs,
} from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { flipSplitPlaneSide } from "@/lib/modelSplit";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { normalizeSkadisOpenEdges, skadisBoardPieces } from "@/lib/skadisGeometry";
import { normalizeSplitConnectorOptions, SPLIT_CONNECTOR_DEFAULTS } from "@/lib/splitConnectors";
import { splitFitConnectorOverhang, splitFitConnectorReach, splitFitPlan, type SplitFitBed } from "@/lib/splitFit";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const manifoldHolder = vi.hoisted(() => ({ runtime: null as Promise<ManifoldToplevel> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => manifoldHolder.runtime,
}));

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let runtime: ManifoldToplevel;
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  manifoldHolder.runtime = manifoldModule().then((m) => {
    m.setup();
    rememberManifoldRuntime(m);
    return m;
  });
  runtime = await manifoldHolder.runtime;
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

const dispose = (items: Array<{ delete?: () => void }>) => {
  for (const item of new Set(items)) item.delete?.();
};

function makeBox(id: string, w: number, h: number, d: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    width: w,
    depth: d,
    height: h,
    size: Math.max(w, d),
    rotation: 0,
    ...overrides,
  });
}

function makeBearing(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === "bearing")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id,
    x: 0,
    z: 0,
    elevation: 0,
    ...overrides,
  });
}

function makeOpenPatternBoard(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id,
    x: 0,
    z: 0,
    elevation: 0,
    width: 160,
    height: 120,
    depth: 13,
    size: 160,
    skadisBoard: 5,
    skadisBoardPattern: "voronoi",
    skadisPatternRib: 2.5,
    ...overrides,
  });
}

function meshBounds(verts: readonly [number, number, number][]) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, y, z] of verts) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  return { dx: maxX - minX, dy: maxY - minY, dz: maxZ - minZ };
}

function solidVolume(shape: WorkplaneShape): { volume: number; components: number; status: string } {
  const created: ManifoldSolid[] = [];
  try {
    const solid = shapeToManifoldSolid(runtime, shape, created);
    const comps = solid.decompose();
    created.push(...comps);
    return { volume: solid.volume(), components: comps.length, status: String(solid.status()) };
  } finally {
    dispose(created);
  }
}

describe("Audit gp23-07: feature interaction laws (bearing, open-pattern Wall-System, grip fins)", () => {
  it("keeps stretched bearing group geometry consistent across boolean cuts, STEP export, and mirror/plate laws", async () => {
    const bearing = makeBearing("b1", {
      bearingOuterDiameter: 40,
      bearingBore: 12,
      bearingWidth: 10,
      width: 40,
      depth: 40,
      height: 10,
      size: 40,
    });
    const side = makeBox("side", 10, 10, 10, { x: 30, z: 0 });
    const grouped = await buildGroupedShapeFromSelection([bearing, side], 250_000);
    expect(grouped.group).toBeTruthy();

    // Unevenly stretched solid-only group (X * 1.5 -> bearing drawn 60x40x10).
    const stretched = canonicalizeShape({
      ...grouped.group!,
      importedMesh: undefined,
      width: shapeWidth(grouped.group!) * 1.5,
      size: shapeWidth(grouped.group!) * 1.5,
    });
    const drawnBounds = meshBounds(meshForShape(stretched).vertices);
    const drawnSolid = solidVolume(stretched);

    // Grouping with a 4x4x10 hole cutting the side box must subtract only ~160 mm3 and preserve the 82.5x40 footprint.
    const hole = makeBox("h1", 4, 20, 4, { x: 45, z: 0, elevation: -5, hole: true });
    const cut = await buildGroupedShapeFromSelection([stretched, hole], 250_000);
    expect(cut.group).toBeTruthy();
    const cutBounds = meshBounds(meshForShape(cut.group!).vertices);
    const cutSolid = solidVolume(cut.group!);
    expect(cutBounds.dx).toBeCloseTo(drawnBounds.dx, 2);
    expect(cutBounds.dz).toBeCloseTo(drawnBounds.dz, 2);
    expect(drawnSolid.volume - cutSolid.volume).toBeCloseTo(160, 0);

    // STEP export uses transformGroupSolid on the stretched group without skipping the bearing.
    const step = await exportShapesToStep([stretched]);
    expect(step.exportedCount).toBe(2);
    expect(step.skipped).toHaveLength(0);

    // Uniform 20% scale (below bearing min OD 10 mm) stays 11x2x8 when grouped with a non-intersecting hole.
    const tiny = canonicalizeShape({
      ...grouped.group!,
      importedMesh: undefined,
      width: shapeWidth(grouped.group!) * 0.2,
      depth: shapeDepth(grouped.group!) * 0.2,
      height: grouped.group!.height * 0.2,
      size: shapeWidth(grouped.group!) * 0.2,
    });
    const tinyDrawn = meshBounds(meshForShape(tiny).vertices);
    const tinyCut = await buildGroupedShapeFromSelection([tiny, makeBox("far-hole", 2, 10, 2, { x: 120, hole: true })], 250_000);
    const tinyAfter = meshBounds(meshForShape(tinyCut.group!).vertices);
    expect(tinyAfter.dx).toBeCloseTo(tinyDrawn.dx, 2);
    expect(tinyAfter.dy).toBeCloseTo(tinyDrawn.dy, 2);
    expect(tinyAfter.dz).toBeCloseTo(tinyDrawn.dz, 2);

    // Mirror + rotation on Plate 4 keeps 2 closed rings and identical volume.
    const baseVol = solidVolume(bearing);
    const plate4Mirrored = makeBearing("b-p4", {
      bearingOuterDiameter: 40,
      bearingBore: 12,
      bearingWidth: 10,
      width: 40,
      depth: 40,
      height: 10,
      size: 40,
      x: 276,
      z: 276,
      rotation: 37,
      mirrorX: true,
    });
    const mirVol = solidVolume(plate4Mirrored);
    expect(mirVol.status).toBe("NoError");
    expect(mirVol.components).toBe(2);
    expect(mirVol.volume).toBeCloseTo(baseVol.volume, 1);
  });

  it("keeps open-pattern Wall-System boards manifold across bed splits, chamfers, screws, open edges, and hole reorder", async () => {
    for (const pattern of ["mesh", "octagon", "voronoi"] as const) {
      const board = makeOpenPatternBoard(`sk-${pattern}`, {
        width: 220,
        height: 120,
        skadisBoardPattern: pattern,
        skadisSplitBed: 120,
        skadisSlotChamfer: 1,
        skadisScrewHoles: true,
        skadisOpenEdges: "left,top",
      });
      const expectedPieces = skadisBoardPieces(
        board.width,
        board.height,
        board.skadisSplitBed ?? 0,
        board.skadisClearance,
        true,
        board.skadisCornerRadius,
        normalizeSkadisOpenEdges(board.skadisOpenEdges),
        board.skadisScrewSpacing,
      ).pieces.length;
      const stats = solidVolume(board);
      expect(stats.status).toBe("NoError");
      expect(stats.volume).toBeGreaterThan(0);
      expect(stats.components).toBe(expectedPieces);
    }

    // Reorder law: cutting two holes in either order gives identical volume on a bed-split Voronoi board.
    const board = makeOpenPatternBoard("sk-reorder", { width: 220, height: 120, skadisSplitBed: 120, skadisBoardPattern: "voronoi" });
    const holeA = makeBox("hA", 24, 24, 40, { x: -45, elevation: 30, hole: true });
    const holeB = makeBox("hB", 24, 24, 40, { x: 45, elevation: 60, hole: true });
    const ab = await buildGroupedShapeFromSelection([board, holeA, holeB], 250_000);
    const ba = await buildGroupedShapeFromSelection([board, holeB, holeA], 250_000);
    expect(ab.group).toBeTruthy();
    expect(ba.group).toBeTruthy();
    const volAB = solidVolume(ab.group!);
    const volBA = solidVolume(ba.group!);
    expect(volAB.status).toBe("NoError");
    expect(volBA.status).toBe("NoError");
    expect(Math.abs(volAB.volume - volBA.volume)).toBeLessThan(0.5);
  });

  it("satisfies grip-fin move, rotation, swap-sides, hollow tube, and Split-to-fit preview/actual laws on Plate 2+", async () => {
    const snaps = normalizeSplitConnectorOptions({ ...SPLIT_CONNECTOR_DEFAULTS, kind: "snaps" });
    const plate4 = { x: 276, z: 276 };

    // Move + non-90° rotation + swap-sides law on Plate 4.
    const originBox = makeBox("b-orig", 60, 40, 40, { rotation: 37 });
    const plate4Box = makeBox("b-p4", 60, 40, 40, { x: plate4.x, z: plate4.z, rotation: 37 });
    const planeOrig: SplitPlaneArgs = { axis: "x", normal: [1, 0, 0], position: 0 };
    const planeP4: SplitPlaneArgs = { axis: "x", normal: [1, 0, 0], position: plate4.x };
    const planeP4Flipped: SplitPlaneArgs = flipSplitPlaneSide(planeP4);

    const prevOrig = await previewSplitConnectors([originBox], planeOrig, snaps);
    const prevP4 = await previewSplitConnectors([plate4Box], planeP4, snaps);
    const cutOrig = await splitShapesByPlane([originBox], planeOrig, () => true, splitShapeIfCrossed, snaps);
    const cutP4 = await splitShapesByPlane([plate4Box], planeP4, () => true, splitShapeIfCrossed, snaps);
    const cutFlipped = await splitShapesByPlane([plate4Box], planeP4Flipped, () => true, splitShapeIfCrossed, snaps);

    expect(prevP4.tally.placed).toBeGreaterThan(0);
    expect(prevP4.tally.placed).toBe(prevOrig.tally.placed);
    expect(cutOrig.status).toBe("done");
    expect(cutP4.status).toBe("done");
    expect(cutFlipped.status).toBe("done");
    if (cutOrig.status === "done" && cutP4.status === "done" && cutFlipped.status === "done") {
      expect(cutP4.connectors?.placed).toBe(prevP4.tally.placed);
      expect(cutFlipped.connectors?.placed).toBe(prevP4.tally.placed);
      const volsOrig = cutOrig.replacements.get("b-orig")!.map((p) => solidVolume(p).volume).sort((a, b) => a - b);
      const volsP4 = cutP4.replacements.get("b-p4")!.map((p) => solidVolume(p).volume).sort((a, b) => a - b);
      const volsFlip = cutFlipped.replacements.get("b-p4")!.map((p) => solidVolume(p).volume).sort((a, b) => a - b);
      expect(volsP4[0]).toBeCloseTo(volsOrig[0], 0);
      expect(volsP4[1]).toBeCloseTo(volsOrig[1], 0);
      expect(volsFlip[0]).toBeCloseTo(volsP4[0], 0);
      expect(volsFlip[1]).toBeCloseTo(volsP4[1], 0);
    }

    // Thick-walled hollow tube on Plate 2 split with grip fins across X and Y planes.
    const plate2 = { x: 276, z: 0 };
    const tube = canonicalizeShape({
      id: "thick-tube",
      name: "thick-tube",
      kind: "tube",
      color: "#3b82f6",
      x: plate2.x,
      z: plate2.z,
      elevation: 0,
      width: 70,
      depth: 70,
      height: 50,
      size: 70,
      bevel: 16,
      sides: 48,
      rotation: 0,
    });
    for (const pl of [
      { axis: "x", normal: [1, 0, 0], position: plate2.x } as SplitPlaneArgs,
      { axis: "y", normal: [0, 1, 0], position: 25 } as SplitPlaneArgs,
    ]) {
      const prev = await previewSplitConnectors([tube], pl, snaps);
      const cut = await splitShapesByPlane([tube], pl, () => true, splitShapeIfCrossed, snaps);
      expect(prev.tally.placed).toBeGreaterThan(0);
      expect(cut.status).toBe("done");
      if (cut.status === "done") {
        expect(cut.connectors?.placed).toBe(prev.tally.placed);
        for (const piece of cut.replacements.get("thick-tube")!) {
          const stats = solidVolume(piece);
          expect(stats.status).toBe("NoError");
          expect(stats.volume).toBeGreaterThan(0);
        }
      }
    }

    // Asymmetric L-shape Split-to-fit grid on Plate 2 with grip fins.
    const legA = makeBox("legA", 36, 40, 140, { x: -50, z: 0 });
    const legB = makeBox("legB", 120, 40, 32, { x: 10, z: -54 });
    const lGroup = await buildGroupedShapeFromSelection([legA, legB], 250_000);
    expect(lGroup.group).toBeTruthy();
    const lShape = canonicalizeShape({ ...lGroup.group!, x: plate2.x, z: plate2.z });
    const bed: SplitFitBed = { width: 100, depth: 100, height: 250, centerX: plate2.x, centerZ: plate2.z, round: false };
    const plan = splitFitPlan(meshForShape(lShape).vertices, bed, 4, splitFitConnectorOverhang(snaps));
    expect(plan?.status).toBe("ready");
    if (plan && plan.status === "ready") {
      const groups = splitFitPlaneGroups(plan.planes, splitFitConnectorReach(snaps));
      let previewPlaced = 0;
      for (const pl of groups.flat()) {
        previewPlaced += (await previewSplitConnectors([lShape], pl, snaps)).tally.placed;
      }
      const grid = await splitShapesIntoGrid(
        [lShape],
        groups,
        plan.axes,
        (targets, pl) => splitShapesByPlane(targets, pl, () => true, splitShapeIfCrossed, snaps),
      );
      expect(grid.status).toBe("done");
      if (grid.status === "done") {
        expect(previewPlaced).toBeGreaterThan(0);
        expect(grid.connectors?.placed).toBe(previewPlaced);
        const pieces = grid.replacements.get(lShape.id)!;
        expect(splitFitPiecesOverBed(pieces, bed)).toHaveLength(0);
      }
    }
  });
});
