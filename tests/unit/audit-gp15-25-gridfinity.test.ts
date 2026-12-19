import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import {
  GRIDFINITY_DRAWER_CLEARANCE,
  GRIDFINITY_GRID,
  GRIDFINITY_HEIGHT_UNIT,
  gridfinityCompartmentPieces,
  gridfinityDrawerMax,
  gridfinityDrawerPatch,
  gridfinityDrawerRoom,
  gridfinityDrawerSize,
  gridfinityFootprintPatch,
  gridfinityGrowth,
  gridfinityLabelledTriangles,
  gridfinityPadding,
  gridfinityPaddingKeepDrawerPatch,
  gridfinityPaddingStripShapes,
  gridfinityPaddingStrips,
  gridfinityPlan,
  gridfinityPlatePieces,
  gridfinityPlateSplit,
  gridfinityPuzzleSides,
  gridfinitySize,
  gridfinityUnits,
  type GridfinityShapeFields,
  type GridfinityWall,
} from "@/lib/gridfinityGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

type Triangle = [number, number, number][];
const WALLS: readonly GridfinityWall[] = ["back", "front", "left", "right"];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function randInt(rng: () => number, lo: number, hi: number) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function randFloat(rng: () => number, lo: number, hi: number, decimals = 2) {
  const p = 10 ** decimals;
  return Math.round((lo + rng() * (hi - lo)) * p) / p;
}

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function solidOf(triangles: Triangle[], dx = 0, dy = 0, dz = 0) {
  const positions = triangles.flat().flatMap(([x, y, z]) => [x + dx, y + dy, z + dz]);
  const mesh = new runtime.Mesh({
    numProp: 3,
    vertProperties: new Float32Array(positions),
    triVerts: new Uint32Array(positions.length / 3).map((_, k) => k),
  });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

describe("Audit gp15-25: Gridfinity under seeded random settings", () => {
  it("gridfinityDrawerSize excludes GridFlock puzzle reach so re-applying it preserves zero padding and puzzle sides", () => {
    const raw: GridfinityShapeFields = {
      width: 42,
      depth: 42,
      height: 5,
      gridfinityType: "baseplate",
      gridfinityPuzzle: true,
      gridfinityPuzzleSides: ["left", "back"],
    };
    const plate: GridfinityShapeFields = {
      ...raw,
      ...gridfinitySize("baseplate", { x: 1, z: 1, y: 1 }, false, GRIDFINITY_GRID, gridfinityGrowth(raw)),
    };
    // 1x1 plate is 42x42 mm; puzzle reach on left (0.48) and back (1.19) must not inflate the drawer size.
    const drawer = gridfinityDrawerSize(plate);
    expect(drawer).toEqual({ width: 42.5, depth: 42.5 });
    // Sending the reported drawer size back into gridfinityDrawerPatch must change nothing and keep the puzzle sides.
    const nextX = { ...plate, ...gridfinityDrawerPatch(plate, "x", drawer.width) };
    const nextZ = { ...nextX, ...gridfinityDrawerPatch(nextX, "z", drawer.depth) };
    expect(gridfinityPadding(nextZ)).toEqual({ back: 0, front: 0, left: 0, right: 0 });
    expect(nextZ.width).toBe(plate.width);
    expect(nextZ.depth).toBe(plate.depth);
    expect(gridfinityPuzzleSides(nextZ)).toEqual({ back: true, front: false, left: true, right: false });
  });

  it("seeded random bins: footprint, units roundtrip, compartment tiling, Manifold mesh validity, and determinism", () => {
    const rng = mulberry32(20261219);
    for (let i = 0; i < 40; i++) {
      const halfGrid = rng() < 0.25;
      const ux = randInt(rng, 1, 8);
      const uz = randInt(rng, 1, 8);
      const uy = randInt(rng, 1, 8);
      const pitch = halfGrid ? 21 : GRIDFINITY_GRID;
      const lip = rng() < 0.75;
      const cx = rng() < 0.5 ? randInt(rng, 1, Math.min(4, ux * (halfGrid ? 1 : 2))) : 1;
      const cz = rng() < 0.5 ? randInt(rng, 1, Math.min(4, uz * (halfGrid ? 1 : 2))) : 1;
      const labelSide = uy >= 3 && rng() < 0.45 ? pick(rng, WALLS) : null;
      const scoopSide = rng() < 0.4 ? pick(rng, WALLS) : null;

      const shape: GridfinityShapeFields = {
        ...gridfinitySize("bin", { x: ux, z: uz, y: uy }, lip, pitch),
        gridfinityType: "bin",
        gridfinityHalfGrid: halfGrid || undefined,
        gridfinityLip: lip,
        gridfinityMagnets: rng() < 0.4,
        gridfinityWallThickness: rng() < 0.35 ? randFloat(rng, 0.8, 3.8, 2) : undefined,
        gridfinityLipChamfer: lip && rng() < 0.3 ? randFloat(rng, 0, 1.2, 2) : undefined,
        gridfinityLipStoppers: lip && rng() < 0.25 ? true : undefined,
        gridfinityCompartmentsX: cx > 1 ? cx : undefined,
        gridfinityCompartmentsZ: cz > 1 ? cz : undefined,
        ...(labelSide === "back" ? { gridfinityLabelBack: true } : {}),
        ...(labelSide === "front" ? { gridfinityLabelFront: true } : {}),
        ...(labelSide === "left" ? { gridfinityLabelLeft: true } : {}),
        ...(labelSide === "right" ? { gridfinityLabelRight: true } : {}),
        ...(scoopSide === "back" ? { gridfinityScoopBack: true } : {}),
        ...(scoopSide === "front" ? { gridfinityScoopFront: true } : {}),
        ...(scoopSide === "left" ? { gridfinityScoopLeft: true } : {}),
        ...(scoopSide === "right" ? { gridfinityScoopRight: true } : {}),
      };

      expect(shape.width).toBeCloseTo(ux * pitch - 0.5, 5);
      expect(shape.depth).toBeCloseTo(uz * pitch - 0.5, 5);
      expect(gridfinityUnits(shape)).toEqual({ x: ux, z: uz, y: uy });
      expect(gridfinityFootprintPatch(shape)).toEqual({ width: shape.width, depth: shape.depth, height: shape.height });

      const plan = gridfinityPlan(shape);
      expect(gridfinityPlan(shape)).toEqual(plan);

      const comps = gridfinityCompartmentPieces(plan, shape);
      if (comps) {
        const wt = plan.wallThickness;
        const sumW = comps.columns.reduce((s, c) => s + (c.to - c.from), 0) + (comps.columns.length - 1) * wt;
        const sumD = comps.rows.reduce((s, r) => s + (r.to - r.from), 0) + (comps.rows.length - 1) * wt;
        expect(Math.abs(sumW - (plan.size.width - 2 * wt))).toBeLessThan(0.02);
        expect(Math.abs(sumD - (plan.size.depth - 2 * wt))).toBeLessThan(0.02);
      }

      if (i < 12) {
        const tris = gridfinityLabelledTriangles(runtime, shape) as Triangle[];
        const solid = solidOf(tris);
        expect(solid.status()).toBe("NoError");
        expect(solid.decompose()).toHaveLength(1);
        expect(solid.volume()).toBeGreaterThan(0);
        solid.delete();
      }
    }
  });

  it("seeded random bin-on-baseplate and bin-on-bin stacking clearance (Manifold)", () => {
    const rng = mulberry32(20261220);
    for (let i = 0; i < 10; i++) {
      const ux = randInt(rng, 1, 2);
      const uz = randInt(rng, 1, 2);
      const uy = randInt(rng, 2, 5);
      const plateMagnets = rng() < 0.5;
      const binShape: GridfinityShapeFields = {
        ...gridfinitySize("bin", { x: ux, z: uz, y: uy }, true, GRIDFINITY_GRID),
        gridfinityType: "bin",
        gridfinityLip: true,
        gridfinityMagnets: rng() < 0.5,
        gridfinityLipStoppers: rng() < 0.4 ? true : undefined,
        gridfinityLabelBack: uy >= 3 && rng() < 0.5 ? true : undefined,
      };
      const plateSize = gridfinitySize("baseplate", { x: ux, z: uz, y: 1 }, false, GRIDFINITY_GRID, undefined, false, plateMagnets);
      const plateShape: GridfinityShapeFields = { ...plateSize, gridfinityType: "baseplate", gridfinityMagnets: plateMagnets };

      const binSolid = solidOf(gridfinityLabelledTriangles(runtime, binShape) as Triangle[]);
      const plateSolid = solidOf(gridfinityLabelledTriangles(runtime, plateShape) as Triangle[]);
      const seated = binSolid.translate([0, plateSize.height - 5 + 0.25, 0]);
      const plateInter = seated.intersect(plateSolid);
      expect(plateInter.volume()).toBeLessThan(0.05);
      plateInter.delete();
      seated.delete();
      plateSolid.delete();

      const topShape: GridfinityShapeFields = { ...gridfinitySize("bin", { x: ux, z: uz, y: 2 }, true, GRIDFINITY_GRID), gridfinityType: "bin", gridfinityLip: true };
      const topSolid = solidOf(gridfinityLabelledTriangles(runtime, topShape) as Triangle[], 0, uy * GRIDFINITY_HEIGHT_UNIT - 0.35, 0);
      const stackInter = binSolid.intersect(topSolid);
      expect(stackInter.volume()).toBeLessThan(0.05);
      stackInter.delete();
      topSolid.delete();
      binSolid.delete();
    }
  });

  it("seeded random drawer fill & padding never exceeds drawer - 0.5 mm and preserves body on padding moves", () => {
    const rng = mulberry32(20261221);
    for (let i = 0; i < 40; i++) {
      const largePlate = rng() < 0.5;
      const puzzle = rng() < 0.3;
      const base: GridfinityShapeFields = {
        ...gridfinitySize("baseplate", { x: 2, z: 2, y: 1 }, false, GRIDFINITY_GRID),
        gridfinityType: "baseplate",
        gridfinityLargePlate: largePlate || undefined,
        gridfinityHalfCells: rng() < 0.35 ? true : undefined,
        gridfinityPuzzle: puzzle || undefined,
        ...(puzzle ? { gridfinityPuzzleSides: pick(rng, [["left"], ["right", "front"], WALLS]) } : {}),
      };
      const maxD = gridfinityDrawerMax(base);
      const drawerW = randFloat(rng, 42.5, maxD + 40, 2);
      const drawerD = randFloat(rng, 42.5, maxD + 40, 2);

      const p1 = { ...base, ...gridfinityDrawerPatch(base, "x", drawerW) };
      const p2 = { ...p1, ...gridfinityDrawerPatch(p1, "z", drawerD) };
      const pad = gridfinityPadding(p2);
      const u = gridfinityUnits(p2);
      const bodyW = u.x * GRIDFINITY_GRID + pad.left + pad.right;
      const bodyD = u.z * GRIDFINITY_GRID + pad.back + pad.front;

      expect(bodyW).toBeLessThanOrEqual(drawerW - GRIDFINITY_DRAWER_CLEARANCE + 0.015);
      expect(bodyD).toBeLessThanOrEqual(drawerD - GRIDFINITY_DRAWER_CLEARANCE + 0.015);
      if (drawerW <= maxD) expect(Math.abs(drawerW - GRIDFINITY_DRAWER_CLEARANCE - bodyW)).toBeLessThan(0.02);
      if (drawerD <= maxD) expect(Math.abs(drawerD - GRIDFINITY_DRAWER_CLEARANCE - bodyD)).toBeLessThan(0.02);

      const ds = gridfinityDrawerSize(p2);
      expect(Math.abs(ds.width - (bodyW + GRIDFINITY_DRAWER_CLEARANCE))).toBeLessThan(0.02);
      expect(Math.abs(ds.depth - (bodyD + GRIDFINITY_DRAWER_CLEARANCE))).toBeLessThan(0.02);

      const moved = gridfinityPaddingKeepDrawerPatch(p2, pick(rng, WALLS), randFloat(rng, 0, 41, 2));
      if (moved) {
        const p3 = { ...p2, ...moved };
        const pad3 = gridfinityPadding(p3);
        const u3 = gridfinityUnits(p3);
        expect(u3.x * GRIDFINITY_GRID + pad3.left + pad3.right).toBeCloseTo(bodyW, 2);
        expect(u3.z * GRIDFINITY_GRID + pad3.back + pad3.front).toBeCloseTo(bodyD, 2);
      }
      const room = gridfinityDrawerRoom(p2);
      if (room.x) expect(pad.left + pad.right).toBeGreaterThanOrEqual(GRIDFINITY_GRID - 1e-9);
      if (room.z) expect(pad.back + pad.front).toBeGreaterThanOrEqual(GRIDFINITY_GRID - 1e-9);
    }
  });

  it("seeded random plate splits (regular, staggered, strips, puzzle, clips) reassemble to the unsplit plate", () => {
    const rng = mulberry32(20261222);
    for (let i = 0; i < 40; i++) {
      const largePlate = rng() < 0.7;
      const ux = randInt(rng, 2, largePlate ? 10 : 6);
      const uz = randInt(rng, 2, largePlate ? 10 : 6);
      const padL = rng() < 0.4 ? randFloat(rng, 0, 41, 2) : 0;
      const padR = rng() < 0.4 ? randFloat(rng, 0, 41, 2) : 0;
      const padB = rng() < 0.4 ? randFloat(rng, 0, 41, 2) : 0;
      const padF = rng() < 0.4 ? randFloat(rng, 0, 41, 2) : 0;
      const joinMode = pick(rng, ["swallowtail", "clips", "puzzle", "plain"] as const);
      const staggered = rng() < 0.35;
      const strips = rng() < 0.35;
      const bed = { width: randInt(rng, 110, 240), depth: randInt(rng, 110, 240) };

      const raw: GridfinityShapeFields = {
        width: 84,
        depth: 84,
        height: 5,
        gridfinityType: "baseplate",
        gridfinityLargePlate: largePlate || undefined,
        gridfinityPaddingLeft: padL || undefined,
        gridfinityPaddingRight: padR || undefined,
        gridfinityPaddingBack: padB || undefined,
        gridfinityPaddingFront: padF || undefined,
        gridfinitySwallowtail: joinMode === "swallowtail" || undefined,
        gridfinityClipNotches: joinMode === "clips" || undefined,
        gridfinityPuzzle: joinMode === "puzzle" || undefined,
      };
      const sz = gridfinitySize("baseplate", { x: ux, z: uz, y: 1 }, false, GRIDFINITY_GRID, gridfinityGrowth(raw), raw.gridfinitySwallowtail === true, false);
      const plate: WorkplaneShape = {
        id: "p0",
        name: "Plate",
        kind: "gridfinity",
        x: 0,
        z: 0,
        elevation: 0,
        size: Math.max(sz.width, sz.depth),
        rotation: 0,
        color: "#4f7fa8",
        ...raw,
        ...sz,
      } as WorkplaneShape;

      const pieces = gridfinityPlateSplit(plate, bed, staggered, strips);
      if (!pieces) continue;
      let seq = 0;
      const nextId = () => `id_${++seq}`;
      const pieceShapes = gridfinityPlatePieces(plate, pieces, "Piece", nextId, () => []);
      const stripList = strips ? gridfinityPaddingStrips(plate, pieces, bed, staggered) : [];
      const stripShapes = strips ? gridfinityPaddingStripShapes(plate, stripList, "Strip", nextId, () => []) : [];

      const platePlan = gridfinityPlan(plate);
      const rects = [...pieceShapes, ...stripShapes].map((s) => {
        const pl = gridfinityPlan(s);
        const cx = s.x + pl.offset.x;
        const cz = s.z + pl.offset.z;
        return { x0: cx - pl.size.width / 2, x1: cx + pl.size.width / 2, z0: cz - pl.size.depth / 2, z1: cz + pl.size.depth / 2 };
      });

      expect(Math.min(...rects.map((r) => r.x0))).toBeCloseTo(platePlan.offset.x - platePlan.size.width / 2, 1);
      expect(Math.max(...rects.map((r) => r.x1))).toBeCloseTo(platePlan.offset.x + platePlan.size.width / 2, 1);
      expect(Math.min(...rects.map((r) => r.z0))).toBeCloseTo(platePlan.offset.z - platePlan.size.depth / 2, 1);
      expect(Math.max(...rects.map((r) => r.z1))).toBeCloseTo(platePlan.offset.z + platePlan.size.depth / 2, 1);

      const area = rects.reduce((sum, r) => sum + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
      expect(Math.abs(area - platePlan.size.width * platePlan.size.depth)).toBeLessThan(0.5);
    }
  });
});
