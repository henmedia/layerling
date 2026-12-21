import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { plateCenterX, plateCenterZ, plateOfShape, packOntoPlates, shapesOnPlateFrame, type PlateWorkspace } from "@/lib/buildPlates";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { splitShapeByPlane } from "@/lib/editorBooleans";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { meshForShape } from "@/lib/editorMeshCore";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { meshFaceComponents, meshPartCount, withCavitiesJoined } from "@/lib/meshPartCount";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { MAX_SKADIS_PATTERN_RIB, MIN_SKADIS_PATTERN_RIB } from "@/lib/skadisBoardPattern";
import { createSkadisGeometry, skadisBoardPieces } from "@/lib/skadisGeometry";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const boardAsset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;

function openEdgeCount(mesh: { vertices: [number, number, number][]; faces: [number, number, number][] }): number {
  const vertexIds = new Map<string, number>();
  let nextId = 0;
  const ids = new Int32Array(mesh.vertices.length);
  for (let i = 0; i < mesh.vertices.length; i += 1) {
    const [x, y, z] = mesh.vertices[i];
    const key = `${Math.round(x * 1e4)}:${Math.round(y * 1e4)}:${Math.round(z * 1e4)}`;
    let id = vertexIds.get(key);
    if (id === undefined) {
      id = nextId++;
      vertexIds.set(key, id);
    }
    ids[i] = id;
  }
  const edgeCounts = new Map<string, number>();
  for (const [i0, i1, i2] of mesh.faces) {
    const a0 = ids[i0];
    const a1 = ids[i1];
    const a2 = ids[i2];
    if (a0 === a1 || a1 === a2 || a2 === a0) continue;
    for (const [a, b] of [[a0, a1], [a1, a2], [a2, a0]]) {
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
    }
  }
  let bad = 0;
  for (const count of edgeCounts.values()) {
    if (count !== 2) bad += 1;
  }
  return bad;
}

beforeAll(async () => {
  (globalThis as { window?: { location?: unknown } }).window ??= {};
  Object.defineProperty((globalThis as { window: { location?: unknown } }).window, "location", {
    value: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
    configurable: true,
  });
  const { requestManifoldRuntime, loadedManifoldRuntime } = await import("@/lib/manifoldHandle");
  requestManifoldRuntime();
  for (let wait = 0; wait < 200 && !loadedManifoldRuntime(); wait += 1) {
    await new Promise((done) => setTimeout(done, 50));
  }
  expect(loadedManifoldRuntime()).toBeTruthy();
});

describe("Audit gp24-11: open-pattern board interactions (split, screws, chamfer, Plate 2+)", () => {
  it("keeps mesh, octagon, and voronoi boards watertight across screw sizes/spacings, no screws, max chamfer, rib bounds, and open edges", () => {
    const cases: Array<{ label: string; patch: Partial<WorkplaneShape> }> = [
      { label: "mesh+minRib+maxChamfer+M8", patch: { width: 200, height: 160, skadisBoard: 5, skadisBoardPattern: "mesh", skadisPatternRib: MIN_SKADIS_PATTERN_RIB, skadisSlotChamfer: 2.5, skadisScrewHoles: true, skadisScrewSize: 8, skadisScrewSpacing: 80 } },
      { label: "octagon+minRib+maxChamfer+M8", patch: { width: 200, height: 160, skadisBoard: 5, skadisBoardPattern: "octagon", skadisPatternRib: MIN_SKADIS_PATTERN_RIB, skadisSlotChamfer: 2.5, skadisScrewHoles: true, skadisScrewSize: 8, skadisScrewSpacing: 80 } },
      { label: "voronoi+noScrews+openEdgesAll+chamfer", patch: { width: 200, height: 160, skadisBoard: 5, depth: 5, skadisBoardPattern: "voronoi", skadisPatternRib: 2, skadisSlotChamfer: 1.5, skadisScrewHoles: false, skadisOpenEdges: { left: true, right: true, top: true, bottom: true } } },
      { label: "mesh+maxRib+chamfer", patch: { width: 200, height: 160, skadisBoard: 6, skadisBoardPattern: "mesh", skadisPatternRib: MAX_SKADIS_PATTERN_RIB, skadisSlotChamfer: 2, skadisScrewHoles: true, skadisScrewSize: 6 } },
      { label: "voronoi+minRib+board10+chamfer4", patch: { width: 200, height: 160, skadisBoard: 10, depth: 20, skadisBoardPattern: "voronoi", skadisPatternRib: MIN_SKADIS_PATTERN_RIB, skadisSlotChamfer: 4, skadisScrewHoles: true, skadisScrewSize: 8 } },
    ];

    for (const entry of cases) {
      const shape = { ...makeShapeFromAsset(boardAsset, { x: 0, z: 0 }), id: entry.label, elevation: 0, ...entry.patch } as WorkplaneShape;
      const solid = { ...shape, skadisBoardPattern: undefined, skadisPatternRib: undefined };
      const mesh = meshForShape(shape);
      const solidMesh = meshForShape(solid);
      expect(meshPartCount(mesh, 0.0005), entry.label).toBe(1);
      expect(openEdgeCount(mesh), entry.label).toBe(0);
      const vol = closedMeshVolume(mesh.vertices, mesh.faces);
      const solidVol = closedMeshVolume(solidMesh.vertices, solidMesh.faces);
      expect(vol, entry.label).toBeGreaterThan(0);
      expect(vol, entry.label).toBeLessThanOrEqual(solidVol + 1e-3);
    }
  });

  it("produces exact watertight split-for-bed piece counts across mesh, octagon, and voronoi with screws, chamfer, and open edges", () => {
    for (const pattern of ["mesh", "octagon", "voronoi"] as const) {
      for (const extra of [
        { tag: "screws+chamfer+minRib", skadisPatternRib: MIN_SKADIS_PATTERN_RIB, skadisSlotChamfer: 2, skadisScrewHoles: true, skadisScrewSize: 8, skadisScrewSpacing: 100 },
        { tag: "noScrews+openEdges+chamfer", skadisPatternRib: 2, skadisSlotChamfer: 1.5, skadisScrewHoles: false, depth: 5, skadisOpenEdges: { left: true, right: true, top: false, bottom: false } },
      ]) {
        const shape = {
          ...makeShapeFromAsset(boardAsset, { x: 0, z: 0 }),
          id: `${pattern}-${extra.tag}`,
          elevation: 0,
          width: 360,
          height: 260,
          skadisBoard: 5,
          skadisSplitBed: 200,
          skadisBoardPattern: pattern,
          ...extra,
        } as WorkplaneShape;
        const split = skadisBoardPieces(
          shape.width,
          shape.height,
          shape.skadisSplitBed!,
          shape.skadisClearance,
          shape.skadisScrewHoles !== false,
          shape.skadisCornerRadius ?? 5,
          shape.skadisOpenEdges,
          shape.skadisScrewSpacing ?? 0,
        );
        const mesh = meshForShape(shape);
        expect(meshPartCount(mesh, 0.0005), `${pattern}/${extra.tag}`).toBe(split.pieces.length);
        expect(openEdgeCount(mesh), `${pattern}/${extra.tag}`).toBe(0);
      }
    }
  });

  it("obeys moving, mirroring, rotating, Separate Parts, Split tool, Plate 2+ framing/packing, .lyl round-trip, and idempotency laws", async () => {
    const ws: PlateWorkspace = { width: 256, depth: 256, plates: ["", "", "", ""], platesPerRow: 2 };
    const p2x = plateCenterX(ws, 1);
    const p2z = plateCenterZ(ws, 1);
    const p4x = plateCenterX(ws, 3);
    const p4z = plateCenterZ(ws, 3);

    const baseBoard = {
      ...makeShapeFromAsset(boardAsset, { x: 0, z: 0 }),
      id: "board-p1",
      elevation: 0,
      width: 320,
      height: 240,
      skadisBoard: 5,
      skadisSplitBed: 200,
      skadisBoardPattern: "voronoi" as const,
      skadisPatternRib: 3.5,
      skadisSlotChamfer: 1.5,
      skadisScrewHoles: true,
      skadisScrewSpacing: 120,
      skadisScrewSize: 5,
    } as WorkplaneShape;
    const p2Board = { ...baseBoard, id: "board-p2", x: p2x, z: p2z };
    const p4Board = { ...baseBoard, id: "board-p4", x: p4x, z: p4z };

    expect(plateOfShape(ws, baseBoard)).toBe(0);
    expect(plateOfShape(ws, p2Board)).toBe(1);
    expect(plateOfShape(ws, p4Board)).toBe(3);

    // Moving law: Plate 1, Plate 2, Plate 4 yield identical face count & volume.
    const m1 = meshForShape(baseBoard);
    const m2 = meshForShape(p2Board);
    const m4 = meshForShape(p4Board);
    const v1 = closedMeshVolume(m1.vertices, m1.faces);
    expect(m2.faces.length).toBe(m1.faces.length);
    expect(m4.faces.length).toBe(m1.faces.length);
    expect(closedMeshVolume(m2.vertices, m2.faces)).toBeCloseTo(v1, 2);
    expect(closedMeshVolume(m4.vertices, m4.faces)).toBeCloseTo(v1, 2);

    // Separate Parts on Plate 2 keeps all 4 pieces on Plate 2 and conserves total volume.
    const comps = withCavitiesJoined(m2, meshFaceComponents(m2, 0.0005).filter((c) => c.length > 0), 0.0005);
    const separated = comps.map((component, idx) => {
      const positions: number[] = [];
      for (const fi of component) {
        const [a, b, c] = m2.faces[fi];
        positions.push(...m2.vertices[a], ...m2.vertices[b], ...m2.vertices[c]);
      }
      return splitShapeFromWorldPositions(p2Board, positions, `sep-${idx}`, `Part ${idx + 1}`)!;
    }).filter(Boolean);
    expect(separated).toHaveLength(4);
    expect(separated.map((piece) => plateOfShape(ws, piece))).toEqual([1, 1, 1, 1]);
    expect(shapesOnPlateFrame(ws, separated, 1)).toHaveLength(4);
    const sepVol = separated.reduce((sum, piece) => {
      const mp = meshForShape(piece);
      return sum + closedMeshVolume(mp.vertices, mp.faces);
    }, 0);
    expect(sepVol).toBeCloseTo(v1, 1);

    const laidFlat = separated.map((piece) => ({ ...piece, rotationX: 90 }));
    const packed = packOntoPlates(ws, laidFlat, new Set(laidFlat.map((piece) => piece.id)));
    expect(packed.leftOver).toHaveLength(0);
    expect(packed.plateCount).toBeGreaterThanOrEqual(2);

    // Split tool with connectors on Plate 2 stays watertight and remains on Plate 2.
    const singleP2 = { ...p2Board, id: "open-p2", width: 160, height: 120, skadisSplitBed: undefined, skadisBoardPattern: "mesh" as const };
    for (const kind of ["none", "pin", "dowels", "dovetail"] as const) {
      const splitRes = await splitShapeByPlane(
        singleP2,
        { axis: "x", normal: [1, 0, 0], position: p2x },
        kind === "none" ? undefined : { kind, count: 2, clearance: 0.2 },
      );
      expect(splitRes.parts, kind).not.toBeNull();
      expect(splitRes.parts!.length, kind).toBeGreaterThanOrEqual(2);
      for (const part of splitRes.parts!) {
        expect(plateOfShape(ws, part), kind).toBe(1);
        expect(openEdgeCount(meshForShape(part)), kind).toBe(0);
      }
    }

    // Mirroring & rotating preserve volume and watertightness.
    const unsplit = { ...baseBoard, skadisSplitBed: undefined, width: 160, height: 120 };
    const baseVol = closedMeshVolume(meshForShape(unsplit).vertices, meshForShape(unsplit).faces);
    for (const transform of [
      { mirrorX: true },
      { mirrorY: true },
      { mirrorZ: true },
      { rotation: 90 },
      { rotationX: 90 },
      { rotation: 45, mirrorX: true },
    ]) {
      const transformedMesh = meshForShape({ ...unsplit, ...transform });
      expect(Math.abs(closedMeshVolume(transformedMesh.vertices, transformedMesh.faces) - baseVol), JSON.stringify(transform)).toBeLessThan(0.5);
      expect(openEdgeCount(transformedMesh), JSON.stringify(transform)).toBe(0);
    }

    // .lyl export/import preserves open-pattern board fields and Plate 2 coordinates.
    const project = {
      projectId: "p-open-board",
      projectName: "Open board on Plate 2",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      history: [editorHistoryEntry([p2Board], [])],
      historyIndex: 0,
      assets: [],
      workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, plates: ["", "Plate 2"] },
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    };
    const reopened = await importLylProject(await exportLylProject({ ...project, shapes: [p2Board] }));
    const reloaded = reopened.shapes[0];
    expect(reloaded.skadisBoardPattern).toBe("voronoi");
    expect(reloaded.skadisPatternRib).toBe(3.5);
    expect(reloaded.skadisSlotChamfer).toBe(1.5);
    expect(reloaded.skadisSplitBed).toBe(200);
    expect(reloaded.skadisScrewSpacing).toBe(120);
    expect(reloaded.skadisScrewSize).toBe(5);
    expect(reloaded.x).toBe(p2x);

    // Idempotency: repeated createSkadisGeometry calls produce bit-identical vertices.
    const g1 = createSkadisGeometry({ width: 160, height: 120, depth: 20, skadisPart: "board", skadisBoardPattern: "voronoi", skadisSlotChamfer: 1.5, skadisScrewHoles: true });
    const g2 = createSkadisGeometry({ width: 160, height: 120, depth: 20, skadisPart: "board", skadisBoardPattern: "voronoi", skadisSlotChamfer: 1.5, skadisScrewHoles: true });
    const p1 = g1.getAttribute("position").array as Float32Array;
    const p2 = g2.getAttribute("position").array as Float32Array;
    expect(p1.length).toBe(p2.length);
    for (let i = 0; i < p1.length; i += 1) {
      if (p1[i] !== p2[i]) throw new Error(`non-idempotent vertex at index ${i}`);
    }
    g1.dispose();
    g2.dispose();
  });
});
