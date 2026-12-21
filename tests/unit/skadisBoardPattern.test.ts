import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type * as THREE from "three";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import {
  DEFAULT_SKADIS_PATTERN_RIB,
  MAX_SKADIS_PATTERN_RIB,
  MIN_SKADIS_PATTERN_RIB,
  normalizeSkadisBoardPattern,
  normalizeSkadisPatternRib,
  ringArea,
  skadisBoardPatternSetting,
  skadisFreePlaces,
  skadisPatternCells,
  skadisPatternRing,
} from "@/lib/skadisBoardPattern";
import {
  createSkadisGeometry,
  DEFAULT_SKADIS_CLEARANCE,
  SKADIS_BOSS_DIAMETER,
  SKADIS_SLOT_HEIGHT,
  skadisBoardLayout,
  skadisBoardPieces,
  skadisScrewHole,
} from "@/lib/skadisGeometry";
import { SKADIS_SLOT_WIDTH } from "@/lib/shapeSettingLimits";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The Nordic Board's open pattern: a board with far less filament that keeps a solid ring round every slot and screw
 * hole, a solid frame round its edge and a solid band along every cut of a split board.
 */

const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
const GAP = DEFAULT_SKADIS_CLEARANCE;
const SLOT_W = SKADIS_SLOT_WIDTH + 2 * GAP;
const SLOT_H = SKADIS_SLOT_HEIGHT + 2 * GAP;

function signedVolume(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const at = (i: number) => (index ? index.getX(i) : i);
  let volume = 0;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
    const ax = position.getX(a), ay = position.getY(a), az = position.getZ(a);
    const bx = position.getX(b), by = position.getY(b), bz = position.getZ(b);
    const cx = position.getX(c), cy = position.getY(c), cz = position.getZ(c);
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

/** The corners on the board's front face: the slots', the screw holes', the edge's and the openings'. */
function frontCorners(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  let front = -Infinity;
  for (let i = 0; i < position.count; i += 1) front = Math.max(front, position.getZ(i));
  const found: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < position.count; i += 1) if (Math.abs(position.getZ(i) - front) < 1e-4) found.push({ x: position.getX(i), y: position.getY(i) });
  return found;
}

/** How far a point is from a slot: 0 inside it, else the distance to its rounded outline. */
function fromSlot(point: { x: number; y: number }, slot: { x: number; y: number }) {
  const r = SLOT_W / 2;
  const straight = SLOT_H / 2 - r;
  const dy = Math.max(0, Math.abs(point.y - slot.y) - straight);
  return Math.max(0, Math.hypot(point.x - slot.x, dy) - r);
}

const board = (fields: Partial<WorkplaneShape> = {}) => ({ width: 200, height: 200, depth: 13, skadisPart: "board" as const, skadisClearance: GAP, skadisCornerRadius: 5, ...fields });

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("the Nordic Board's open pattern: its settings", () => {
  it("reads the solid board for anything that is not a pattern", () => {
    for (const value of ["mesh", "octagon", "voronoi", "solid"] as const) expect(normalizeSkadisBoardPattern(value)).toBe(value);
    for (const value of [undefined, null, "", "Mesh", "honeycomb", "hex"]) expect(normalizeSkadisBoardPattern(value)).toBe("solid");
  });

  it("is what a changed shape stores: a pattern on a board, nothing for the solid one or another part, and an unknown word is refused", () => {
    expect(skadisBoardPatternSetting("mesh", "board")).toBe("mesh");
    expect(skadisBoardPatternSetting("voronoi", "board")).toBe("voronoi");
    expect(skadisBoardPatternSetting("solid", "board")).toBeUndefined();
    expect(skadisBoardPatternSetting("octagon", "bin")).toBeUndefined();
    expect(skadisBoardPatternSetting("octagon", undefined)).toBeUndefined();
    for (const value of ["", "Mesh", "honeycomb", 3, null, true]) expect(() => skadisBoardPatternSetting(value, "board")).toThrow("skadisBoardPattern must be one of solid, mesh, octagon, voronoi");
  });

  it("holds the rib between 2 and 8 mm, 3 when unset, and makes the rings one and a half ribs wide", () => {
    expect(normalizeSkadisPatternRib(undefined)).toBe(DEFAULT_SKADIS_PATTERN_RIB);
    expect(normalizeSkadisPatternRib(Number.NaN)).toBe(DEFAULT_SKADIS_PATTERN_RIB);
    expect(normalizeSkadisPatternRib(MIN_SKADIS_PATTERN_RIB)).toBe(2);
    expect(normalizeSkadisPatternRib(MAX_SKADIS_PATTERN_RIB)).toBe(8);
    expect(normalizeSkadisPatternRib(0)).toBe(2);
    expect(normalizeSkadisPatternRib(-4)).toBe(2);
    expect(normalizeSkadisPatternRib(50)).toBe(8);
    expect(skadisPatternRing(undefined)).toBe(4.5);
    expect(skadisPatternRing(8)).toBe(12);
  });

  it("is kept on a new board only with a pattern, its rib only when it is not the usual one, and on no other part", () => {
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }).skadisBoardPattern).toBeUndefined();
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisBoardPattern: "solid" as never }).skadisBoardPattern).toBeUndefined();
    const mesh = makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisBoardPattern: "mesh" });
    expect(mesh.skadisBoardPattern).toBe("mesh");
    expect(mesh.skadisPatternRib).toBeUndefined();
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisBoardPattern: "mesh", skadisPatternRib: 4 }).skadisPatternRib).toBe(4);
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisBoardPattern: "mesh", skadisPatternRib: 3 }).skadisPatternRib).toBeUndefined();
    // A rib without a pattern is left out: it would only be stored.
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisPatternRib: 4 }).skadisPatternRib).toBeUndefined();
    for (const id of ["skadis", "skadisBin", "skadisRail"]) {
      const other = makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.id === id)!, { x: 0, z: 0 }, { skadisBoardPattern: "mesh", skadisPatternRib: 4 });
      expect(other.skadisBoardPattern, id).toBeUndefined();
      expect(other.skadisPatternRib, id).toBeUndefined();
    }
    expect(normalizeShapeCustomizations({ skadis: { skadisBoardPattern: "voronoi" } }).skadis?.skadisBoardPattern).toBe("voronoi");
    expect(normalizeShapeCustomizations({ skadis: { skadisBoardPattern: "honeycomb" as never } }).skadis?.skadisBoardPattern).toBeUndefined();
    expect(normalizeShapeCustomizations({ skadis: { skadisPatternRib: 50 } }).skadis?.skadisPatternRib).toBe(MAX_SKADIS_PATTERN_RIB);
    expect(normalizeShapeCustomizations({ skadis: { skadisPatternRib: 1 } }).skadis?.skadisPatternRib).toBe(MIN_SKADIS_PATTERN_RIB);
  });

  it("is read and written by the AI interface, and makes two boards different bodies", () => {
    expect(MCP_SHAPE_SETTING_KEYS).toContain("skadisBoardPattern");
    expect(MCP_SHAPE_SETTING_KEYS).toContain("skadisPatternRib");
    const solid = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "a" } as WorkplaneShape);
    const mesh = { ...solid, skadisBoardPattern: "mesh" } as WorkplaneShape;
    expect(workplaneShapesEqual(solid, mesh)).toBe(false);
    expect(workplaneShapesEqual(mesh, { ...mesh, skadisPatternRib: 4 })).toBe(false);
    expect(workplaneShapesEqual(mesh, { ...mesh })).toBe(true);
  });

  it("is saved with the project and opens again, and a project with an unknown pattern is refused", async () => {
    const shapes = [{ ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisBoardPattern: "octagon", skadisPatternRib: 4 }), id: "board", elevation: 0 } as WorkplaneShape];
    const project = { projectId: "p", projectName: "Patterns", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 };
    const opened = await importLylProject(await exportLylProject({ ...project, shapes }));
    expect(opened.shapes[0]).toMatchObject({ kind: "skadis", skadisPart: "board", skadisBoardPattern: "octagon", skadisPatternRib: 4 });
    const wrong = [{ ...shapes[0], skadisBoardPattern: "honeycomb" } as unknown as WorkplaneShape];
    await expect(exportLylProject({ ...project, shapes: wrong, history: [editorHistoryEntry(wrong, [])] }).then(importLylProject)).rejects.toThrow("skadisBoardPattern must be solid, mesh, octagon or voronoi");
  });
});

describe("the Nordic Board's open pattern: its cells", () => {
  const layout = skadisBoardLayout(200, 200, GAP);
  const input = { width: 200, height: 200, slots: layout.slots, slotWidth: SLOT_W, slotHeight: SLOT_H, rib: 3 };

  it("finds the free places between the slots: each 20 mm from four slots, none on a slot", () => {
    const slots = new Set(layout.slots.map(({ x, y }) => `${x.toFixed(3)}:${y.toFixed(3)}`));
    const places = skadisFreePlaces(input);
    expect(places.length).toBeGreaterThan(40);
    for (const place of places) {
      expect(slots.has(`${place.x.toFixed(3)}:${place.y.toFixed(3)}`)).toBe(false);
      // Every free place inside the board has a slot left, right, above and below it, 20 mm away.
      if (place.x > -80 && place.x < 80 && place.y > 30 && place.y < 170) {
        for (const [dx, dy] of [[20, 0], [-20, 0], [0, 20], [0, -20]]) expect(slots.has(`${(place.x + dx).toFixed(3)}:${(place.y + dy).toFixed(3)}`)).toBe(true);
      }
    }
  });

  it("keeps a whole rib between two cells side by side, and the solid board has none", () => {
    expect(skadisPatternCells({ ...input, pattern: "solid" })).toEqual([]);
    for (const pattern of ["mesh", "octagon", "voronoi"] as const) {
      const cells = skadisPatternCells({ ...input, pattern });
      expect(cells.length, pattern).toBeGreaterThan(40);
      for (const cell of cells) expect(ringArea(cell), pattern).toBeGreaterThan(0);
      // The nearest corners of two different cells are at least a rib apart (a bound that holds for convex cells).
      const sample = cells.slice(0, 40);
      for (let a = 0; a < sample.length; a += 1) {
        for (let b = a + 1; b < sample.length; b += 1) {
          const gap = Math.min(...sample[a].flatMap(([ax, ay]) => sample[b].map(([bx, by]) => Math.hypot(ax - bx, ay - by))));
          expect(gap, pattern).toBeGreaterThanOrEqual(3 - 1e-6);
        }
      }
    }
  });

  it("draws the same Voronoi cells every time", () => {
    expect(skadisPatternCells({ ...input, pattern: "voronoi" })).toEqual(skadisPatternCells({ ...input, pattern: "voronoi" }));
  });

  it("has no cells when the ribs leave no room, and fewer cells' area the wider the rib", () => {
    const area = (rib: number, pattern: "mesh" | "octagon" | "voronoi") => skadisPatternCells({ ...input, rib, pattern }).reduce((sum, cell) => sum + ringArea(cell), 0);
    for (const pattern of ["mesh", "octagon", "voronoi"] as const) expect(area(2, pattern), pattern).toBeGreaterThan(area(8, pattern));
    // With 8 mm ribs the rings round the slots (12 mm) take every octagon's room.
    expect(skadisPatternCells({ ...input, rib: 8, pattern: "octagon" })).toEqual([]);
  });
});

describe("the Nordic Board's open pattern: the board", () => {
  it("takes far less material: about half with the mesh or the Voronoi cells, about a third with the octagons", () => {
    const solid = signedVolume(createSkadisGeometry(board()));
    const saved = (pattern: "mesh" | "octagon" | "voronoi") => 1 - signedVolume(createSkadisGeometry(board({ skadisBoardPattern: pattern }))) / solid;
    expect(saved("mesh")).toBeGreaterThan(0.45);
    expect(saved("voronoi")).toBeGreaterThan(0.4);
    expect(saved("octagon")).toBeGreaterThan(0.3);
    // A wider rib keeps more.
    expect(signedVolume(createSkadisGeometry(board({ skadisBoardPattern: "mesh", skadisPatternRib: 5 })))).toBeGreaterThan(solid * (1 - saved("mesh")) + 1);
    // The bounding box is the board's, as without the pattern.
    const box = createSkadisGeometry(board({ skadisBoardPattern: "mesh" }));
    box.computeBoundingBox();
    expect(box.boundingBox!.max.x - box.boundingBox!.min.x).toBeCloseTo(200, 3);
    expect(box.boundingBox!.max.y - box.boundingBox!.min.y).toBeCloseTo(200, 3);
    expect(box.boundingBox!.max.z - box.boundingBox!.min.z).toBeCloseTo(13, 3);
  });

  it("keeps a solid ring round every slot and screw boss and a solid frame round the edge, also with more screw holes", () => {
    for (const fields of [
      { skadisBoardPattern: "mesh" as const },
      { skadisBoardPattern: "voronoi" as const, width: 400, height: 320, skadisScrewSpacing: 120 },
      { skadisBoardPattern: "octagon" as const, skadisPatternRib: 2, skadisScrewSize: 6 },
      { skadisBoardPattern: "mesh" as const, skadisPatternRib: 5, skadisCornerRadius: 0 },
    ]) {
      const shape = board(fields);
      const ring = skadisPatternRing(shape.skadisPatternRib);
      const layout = skadisBoardLayout(shape.width, shape.height, GAP, true, undefined, shape.skadisScrewSpacing ?? 0);
      const head = skadisScrewHole((shape as { skadisScrewSize?: number }).skadisScrewSize).head / 2;
      const corners = frontCorners(createSkadisGeometry(shape));
      let openingCorners = 0;
      for (const corner of corners) {
        const slot = Math.min(...layout.slots.map((s) => fromSlot(corner, s)));
        const screw = Math.min(...layout.screws.map((s) => Math.hypot(corner.x - s.x, corner.y - s.y)));
        const edge = Math.min(corner.x + shape.width / 2, shape.width / 2 - corner.x, corner.y, shape.height - corner.y);
        const onSlot = slot < 0.05;
        const onScrew = screw < head + 0.05;
        const onEdge = edge < 0.05 || (shape.skadisCornerRadius > 0 && edge < shape.skadisCornerRadius + 0.05);
        if (onSlot || onScrew || onEdge) continue;
        // Any other corner on the front belongs to an opening, which keeps clear of the rings and the frame.
        openingCorners += 1;
        expect(slot, JSON.stringify(fields)).toBeGreaterThan(ring - 0.05);
        expect(screw, JSON.stringify(fields)).toBeGreaterThan(SKADIS_BOSS_DIAMETER / 2 + ring - 0.05);
        expect(edge, JSON.stringify(fields)).toBeGreaterThan(ring - 0.05);
      }
      expect(openingCorners, JSON.stringify(fields)).toBeGreaterThan(100);
    }
  }, 30_000);

  it("follows the screw holes: more of them take more of the pattern away", () => {
    const fewer = signedVolume(createSkadisGeometry(board({ width: 400, height: 400, skadisBoardPattern: "mesh" })));
    const more = signedVolume(createSkadisGeometry(board({ width: 400, height: 400, skadisBoardPattern: "mesh", skadisScrewSpacing: 100 })));
    expect(more).toBeGreaterThan(fewer + 10);
  });

  it("keeps a solid band along every cut of a split board, where its joints are", () => {
    const shape = board({ width: 500, height: 300, skadisSplitBed: 256, skadisBoardPattern: "voronoi" });
    const ring = skadisPatternRing(undefined);
    const split = skadisBoardPieces(500, 300, 256, GAP, true, 5);
    expect(split.cutsX.length + split.cutsY.length).toBeGreaterThan(0);
    const layout = skadisBoardLayout(500, 300, GAP);
    const corners = frontCorners(createSkadisGeometry(shape));
    // No corner of an opening within the band: the cut, the tongue's 6 mm and the ring on both sides.
    const inBand = (corner: { x: number; y: number }) =>
      split.cutsX.some((at) => corner.x > at - ring + 0.05 && corner.x < at + 6.1 + ring - 0.05) || split.cutsY.some((at) => corner.y > at - ring + 0.05 && corner.y < at + 6.1 + ring - 0.05);
    const isOpening = (corner: { x: number; y: number }) => Math.min(...layout.slots.map((s) => fromSlot(corner, s))) > 0.05
      && Math.min(...layout.screws.map((s) => Math.hypot(corner.x - s.x, corner.y - s.y))) > SKADIS_BOSS_DIAMETER / 2
      && Math.min(corner.x + 250, 250 - corner.x, corner.y, 300 - corner.y) > 5.05
      // The joints' own tongues and the play round them lie on the cuts.
      && !split.cutsX.some((at) => corner.x > at - 1.3 && corner.x < at + 6.3) && !split.cutsY.some((at) => corner.y > at - 1.3 && corner.y < at + 6.3);
    const openings = corners.filter(isOpening);
    expect(openings.length).toBeGreaterThan(100);
    expect(openings.filter(inBand)).toEqual([]);
  });

  it("leaves the solid board as it was when unset or solid", () => {
    const solid = signedVolume(createSkadisGeometry(board()));
    expect(signedVolume(createSkadisGeometry(board({ skadisBoardPattern: "solid" as never })))).toBeCloseTo(solid, 6);
    expect(signedVolume(createSkadisGeometry(board({ skadisPatternRib: 6 })))).toBeCloseTo(solid, 6);
  });
});
