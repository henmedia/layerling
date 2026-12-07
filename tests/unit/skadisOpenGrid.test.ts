import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { canonicalizeShape, hasFixedSize } from "@/lib/workplaneShapes";
import {
  createSkadisGeometry,
  MAX_OPEN_GRID_CELLS,
  normalizeSkadisPart,
  OPEN_GRID_FULL,
  OPEN_GRID_LITE,
  OPEN_GRID_PITCH,
  OPEN_GRID_SCREW_HEAD,
  OPEN_GRID_SCREW_HOLE,
  OPEN_GRID_SNAP_FULL,
  OPEN_GRID_SNAP_LITE,
  OPEN_GRID_SNAP_SIZE,
  openGridCells,
  openGridIsLite,
  openGridLevels,
  openGridPocketRing,
  openGridScrewNodes,
  skadisFixedSize,
  skadisNeedsKernel,
  skadisPartWithoutHooks,
} from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { displayShapeName, libraryShapeAssets, makeShapeFromAsset, shapeAssetLabel } from "@/lib/shapeCatalog";
import { guideSectionForShape } from "@/lib/guideLinks";

/** Directed half-edges without a partner on a 1e-4 mm grid: holes in the surface. */
function openEdges(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute("position").array as Float32Array;
  const key = (at: number) => `${Math.round(p[at] * 1e4)},${Math.round(p[at + 1] * 1e4)},${Math.round(p[at + 2] * 1e4)}`;
  const count = new Map<string, number>();
  for (let at = 0; at < p.length; at += 9) {
    const corners = [key(at), key(at + 3), key(at + 6)];
    if (new Set(corners).size < 3) continue;
    for (let i = 0; i < 3; i += 1) {
      const edge = `${corners[i]}|${corners[(i + 1) % 3]}`;
      count.set(edge, (count.get(edge) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const [edge, n] of count) {
    const [from, to] = edge.split("|");
    if ((count.get(`${to}|${from}`) ?? 0) !== n) open += 1;
  }
  return open;
}

function signedVolume(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute("position").array as Float32Array;
  let volume = 0;
  for (let at = 0; at < p.length; at += 9) {
    const a = new THREE.Vector3(p[at], p[at + 1], p[at + 2]);
    const b = new THREE.Vector3(p[at + 3], p[at + 4], p[at + 5]);
    const c = new THREE.Vector3(p[at + 6], p[at + 7], p[at + 8]);
    volume += a.dot(b.cross(c)) / 6;
  }
  return volume;
}

/** The area of an octagon: a square of this half width with its corners cut at |x| + |y| = corner. */
const octagonArea = (half: number, corner: number) => 4 * half * half - 2 * (2 * half - corner) ** 2;

/** One cell's opening: the octagons' areas change quadratically between two levels, so Simpson's rule is exact. */
function openingVolume(lite: boolean) {
  const levels = openGridLevels(lite);
  let volume = 0;
  for (let i = 1; i < levels.length; i += 1) {
    const a = levels[i - 1];
    const b = levels[i];
    const mid = octagonArea((a.half + b.half) / 2, (a.corner + b.corner) / 2);
    volume += ((b.at - a.at) / 6) * (octagonArea(a.half, a.corner) + 4 * mid + octagonArea(b.half, b.corner));
  }
  return volume;
}

/** The pocket's area inside the board: its outline starts 1 mm outside the edge, across the 5.13 mm mouth. */
const pocketArea = () => ringArea(openGridPocketRing(64)) - 2 * 2.5672;

function ringArea(ring: Array<[number, number]>) {
  return Math.abs(ring.reduce((sum, [x, y], i) => {
    const [nx, ny] = ring[(i + 1) % ring.length];
    return sum + x * ny - nx * y;
  }, 0)) / 2;
}

/** The opening's half width at a depth from the front, read between its levels. */
function openingHalf(lite: boolean, at: number) {
  const levels = openGridLevels(lite);
  for (let i = 1; i < levels.length; i += 1) {
    const a = levels[i - 1];
    const b = levels[i];
    if (at >= a.at - 1e-9 && at <= b.at + 1e-9) return b.at - a.at < 1e-9 ? Math.min(a.half, b.half) : a.half + ((at - a.at) / (b.at - a.at)) * (b.half - a.half);
  }
  return NaN;
}

describe("openGrid board and snap in the Wall-System (Discussion #2492)", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("follows the published profile: a 25 mm throat behind a 0.4 mm chamfer, 26.4 mm inside, on a 28 mm grid", () => {
    expect(OPEN_GRID_PITCH).toBe(28);
    expect(2 * openingHalf(false, 0)).toBeCloseTo(25.8);
    expect(2 * openingHalf(false, 0.4)).toBeCloseTo(25);
    expect(2 * openingHalf(false, 1.4)).toBeCloseTo(25);
    expect(2 * openingHalf(false, 3.4)).toBeCloseTo(26.4);
    // The full board is the same from the back, the lite one stays wide to its flat back.
    for (const at of [0, 0.2, 0.4, 1, 1.4, 2, 2.4, 3.4]) expect(openingHalf(false, OPEN_GRID_FULL - at)).toBeCloseTo(openingHalf(false, at), 6);
    expect(2 * openingHalf(true, OPEN_GRID_LITE)).toBeCloseTo(26.4);
    // The rib thins at 35 degrees (145 degrees in the drawing) from the throat to the inside.
    expect(Math.atan2(13.2 - 12.5, 1) * (180 / Math.PI)).toBeCloseTo(35, 0);
  });

  it("holds the snap: it passes the throat with room, and its bumps catch behind it inside the rib", () => {
    const half = OPEN_GRID_SNAP_SIZE / 2;
    for (let at = 0; at <= OPEN_GRID_FULL; at += 0.05) expect(openingHalf(false, at) - half, `at ${at.toFixed(2)}`).toBeGreaterThanOrEqual(0.1 - 1e-9);
    const bump = 12.8;
    expect(bump).toBeGreaterThan(openingHalf(false, 1));
    expect(bump).toBeLessThan(openingHalf(false, 3.4));
    // The bumps sit 1.4 to 3.4 mm behind the front, where the rib is thin, the throat in front of them.
    expect(OPEN_GRID_SNAP_FULL - 5.4).toBeCloseTo(1.4);
    expect(OPEN_GRID_SNAP_FULL - 3.4).toBeCloseTo(3.4);
  });

  it("counts whole cells and keeps a board within them", () => {
    expect(openGridCells(112)).toBe(4);
    expect(openGridCells(100)).toBe(4);
    expect(openGridCells(5)).toBe(1);
    expect(openGridCells(5000)).toBe(MAX_OPEN_GRID_CELLS);
    expect(skadisFixedSize({ skadisPart: "openGrid", width: 90, height: 30, depth: 6 })).toEqual({ width: 84, height: 28, depth: OPEN_GRID_FULL });
    expect(skadisFixedSize({ skadisPart: "openGrid", width: 56, height: 56, depth: 4 })).toEqual({ width: 56, height: 56, depth: OPEN_GRID_LITE });
    expect(skadisFixedSize({ skadisPart: "openGridSnap", width: 99, height: 99, depth: 3.4 })).toEqual({ width: 25.6, height: 25.6, depth: OPEN_GRID_SNAP_LITE });
    expect(skadisFixedSize({ skadisPart: "rail", width: 99, height: 99, depth: 7 })).toBeNull();
    expect(openGridIsLite("openGrid", 4)).toBe(true);
    expect(openGridIsLite("openGrid", 6.8)).toBe(false);
    expect(openGridIsLite("openGridSnap", 3.4)).toBe(true);
    expect(openGridIsLite("openGridSnap", undefined)).toBe(false);
  });

  it("puts the lite board's screws where the ribs cross next to each corner, as the published boards do", () => {
    const at = (columns: number, rows: number) => openGridScrewNodes(columns, rows).map(({ column, row }) => `${column},${row}`).sort();
    expect(at(2, 2)).toEqual(["1,1"]);
    expect(at(3, 2)).toEqual(["1,1", "2,1"]);
    expect(at(4, 4)).toEqual(["1,1", "1,3", "3,1", "3,3"]);
    expect(at(5, 5)).toEqual(["1,1", "1,4", "4,1", "4,4"]);
    expect(at(1, 4)).toEqual([]);
  });

  it("builds the full board as a closed body: the plate less its openings, its cut corners and its pockets", () => {
    const geometry = createSkadisGeometry({ width: 84, height: 56, depth: OPEN_GRID_FULL, skadisPart: "openGrid" });
    expect(openEdges(geometry)).toBe(0);
    const box = geometry.boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(84, 3);
    expect(box.min.y).toBeCloseTo(0);
    expect(box.max.y).toBeCloseTo(56);
    expect(box.min.z).toBeCloseTo(-OPEN_GRID_FULL / 2);
    expect(box.max.z).toBeCloseTo(OPEN_GRID_FULL / 2);
    const pockets = 2 * (3 - 1) + 2 * (2 - 1);
    const expected = OPEN_GRID_FULL * (84 * 56 - 4 * (4.2 * 4.2) / 2) - 6 * openingVolume(false) - pockets * pocketArea() * 2.4;
    expect(signedVolume(geometry) / expected).toBeCloseTo(1, 3);
  });

  it("builds the lite board flat at the back, with countersunk screw holes", () => {
    const geometry = createSkadisGeometry({ width: 56, height: 56, depth: OPEN_GRID_LITE, skadisPart: "openGrid" });
    expect(openEdges(geometry)).toBe(0);
    const box = geometry.boundingBox!;
    expect(box.min.z).toBeCloseTo(-OPEN_GRID_LITE / 2);
    expect(box.max.z).toBeCloseTo(OPEN_GRID_LITE / 2);
    const head = OPEN_GRID_SCREW_HEAD / 2;
    const hole = OPEN_GRID_SCREW_HOLE / 2;
    const sink = head - hole;
    const screw = Math.PI * (head * head * 1 + (sink / 3) * (head * head + head * hole + hole * hole) + hole * hole * (OPEN_GRID_LITE - 1 - sink));
    const expected = OPEN_GRID_LITE * (56 * 56 - 2 * 4.2 * 4.2) - 4 * openingVolume(true) - 4 * pocketArea() * 2.4 - screw;
    // The hole is a 48-sided turn, a little smaller than the round one.
    expect(signedVolume(geometry) / expected).toBeCloseTo(1, 3);
  });

  it("builds the snap, full and lite, as closed bodies flush with the board's front", () => {
    for (const [depth, thickness] of [[OPEN_GRID_SNAP_FULL, OPEN_GRID_SNAP_FULL], [OPEN_GRID_SNAP_LITE, OPEN_GRID_SNAP_LITE]]) {
      const geometry = createSkadisGeometry({ width: 50, height: 50, depth, skadisPart: "openGridSnap" });
      expect(openEdges(geometry)).toBe(0);
      const box = geometry.boundingBox!;
      // The bumps stand 0.4 mm out of each side.
      expect(box.max.x - box.min.x).toBeCloseTo(25.6, 3);
      expect(box.min.y).toBeCloseTo(0, 3);
      expect(box.max.y).toBeCloseTo(25.6, 3);
      expect(box.min.z).toBeCloseTo(-thickness / 2, 3);
      expect(box.max.z).toBeCloseTo(thickness / 2, 3);
      const block = thickness * OPEN_GRID_SNAP_SIZE ** 2;
      const volume = signedVolume(geometry);
      expect(volume).toBeLessThan(block);
      expect(volume).toBeGreaterThan(block * 0.8);
    }
  });

  it("is a part without hooks, built by Manifold, the snap in one size and the board in whole cells", () => {
    expect(normalizeSkadisPart("openGrid")).toBe("openGrid");
    expect(normalizeSkadisPart("openGridSnap")).toBe("openGridSnap");
    expect(skadisPartWithoutHooks("openGrid")).toBe(true);
    expect(skadisPartWithoutHooks("openGridSnap")).toBe(true);
    expect(skadisNeedsKernel("openGrid")).toBe(true);
    const base = { id: "s", name: "S", kind: "skadis", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0 };
    const snap = canonicalizeShape({ ...base, skadisPart: "openGridSnap", width: 50, depth: 3, height: 20, size: 50 } as WorkplaneShape);
    expect([snap.width, snap.height, snap.depth, snap.size]).toEqual([25.6, 25.6, OPEN_GRID_SNAP_LITE, 25.6]);
    expect(hasFixedSize(snap)).toBe(true);
    const board = canonicalizeShape({ ...base, skadisPart: "openGrid", width: 150, depth: 9, height: 60, size: 150 } as WorkplaneShape);
    expect([board.width, board.height, board.depth, board.size]).toEqual([140, 56, OPEN_GRID_FULL, 140]);
    expect(hasFixedSize(board)).toBe(false);
  });

  it("comes from the library after the slot peg, in its own size, and opens the Wall-System guide", () => {
    const make = (id: string) => makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === id)!, { x: 0, z: 0 });
    const board = make("skadisOpenGrid");
    expect(board).toMatchObject({ kind: "skadis", skadisPart: "openGrid", width: 112, height: 112, depth: OPEN_GRID_FULL });
    expect(board.skadisFillet).toBeUndefined();
    const snap = make("skadisOpenGridSnap");
    expect(snap).toMatchObject({ kind: "skadis", skadisPart: "openGridSnap", width: 25.6, height: 25.6, depth: OPEN_GRID_SNAP_FULL });
    const ids = libraryShapeAssets.map((asset) => asset.id);
    expect(ids.indexOf("skadisOpenGrid")).toBe(ids.indexOf("skadisRailPeg") + 1);
    for (const shape of [board, snap]) {
      expect(guideSectionForShape(shape)).toBe("skadis");
      expect(displayShapeName(shape)).toBe(shapeAssetLabel(libraryShapeAssets.find((asset) => asset.name === shape.name)!));
    }
  });
});
