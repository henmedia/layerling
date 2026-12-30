import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { createEggGeometry } from "@/lib/eggGeometry";
import { eggHalfTransform, eggOpenWallPlan, eggOpenWallZones } from "@/lib/eggOpenWall";
import {
  DEFAULT_EGG_OPEN_WALL_CELL, DEFAULT_EGG_OPEN_WALL_WEB, EGG_OPEN_WALL_EXACT_MAX_CELLS, EGG_OPEN_WALL_MAX_CELL, EGG_OPEN_WALL_MAX_CELLS, EGG_OPEN_WALL_MAX_SEED, EGG_OPEN_WALL_MAX_WEB, EGG_OPEN_WALL_MIN_CELL, EGG_OPEN_WALL_MIN_WEB,
  eggPlan, eggScaledPatch, type EggFields, type EggParts,
} from "@/lib/eggPlan";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { SHELL_OPEN_WALL_MAX_CELL, SHELL_OPEN_WALL_MAX_CELLS, SHELL_OPEN_WALL_MAX_SEED, SHELL_OPEN_WALL_MAX_WEB, SHELL_OPEN_WALL_MIN_CELL, SHELL_OPEN_WALL_MIN_WEB } from "@/lib/shellOpenWall";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const HALVES_KINDS: readonly EggParts[] = ["hinge", "screw", "slip", "click", "broken"];

function eggShape(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({ ...makeShapeFromAsset(shapeDefaultsAsset("egg")!, { x: 0, z: 0, elevation: 0 }), id: "egg", ...patch } as WorkplaneShape);
}

/** Converts a BufferGeometry into a Manifold solid and inspects open edges, components and volume. */
function analyzeGeometry(runtime: ManifoldToplevel, geometry: THREE.BufferGeometry) {
  const pos = geometry.getAttribute("position");
  const idx = geometry.index;
  const count = idx ? idx.count : pos.count;
  const vertProperties = new Float32Array(pos.array);
  const triVerts = idx ? new Uint32Array(idx.array) : Uint32Array.from({ length: count }, (_, i) => i);
  const ids = new Map<string, number>();
  const vid = (k: number) => {
    const i = idx ? idx.getX(k) : k;
    const key = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const edges = new Map<string, number>();
  for (let k = 0; k < count; k += 3) {
    const t = [vid(k), vid(k + 1), vid(k + 2)];
    if (new Set(t).size < 3) continue;
    for (let e = 0; e < 3; e += 1) {
      const a = t[e], b = t[(e + 1) % 3];
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1));
    }
  }
  const openEdges = [...edges.values()].filter((c) => c !== 0).length;
  const mMesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts });
  mMesh.merge();
  const solid = runtime.Manifold.ofMesh(mMesh);
  const status = solid.status();
  const volume = solid.volume();
  const parts = solid.decompose();
  const partCount = parts.length;
  parts.forEach((p) => p.delete());
  return { openEdges, status, volume, partCount, solid };
}

/** Tests whether a ray segment `(origin + t * dir, t in [tMin, tMax])` hits any triangle of `geometry`. */
function rayHitsGeometry(geometry: THREE.BufferGeometry, origin: THREE.Vector3, dir: THREE.Vector3, tMin: number, tMax: number): boolean {
  const pos = geometry.getAttribute("position");
  const idx = geometry.index;
  const count = idx ? idx.count : pos.count;
  const ray = new THREE.Ray(origin, dir.clone().normalize());
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), hit = new THREE.Vector3();
  for (let k = 0; k < count; k += 3) {
    const ia = idx ? idx.getX(k) : k;
    const ib = idx ? idx.getX(k + 1) : k + 1;
    const ic = idx ? idx.getX(k + 2) : k + 2;
    a.fromBufferAttribute(pos, ia);
    b.fromBufferAttribute(pos, ib);
    c.fromBufferAttribute(pos, ic);
    if (ray.intersectTriangle(a, b, c, false, hit) || ray.intersectTriangle(a, c, b, false, hit)) {
      const dist = hit.distanceTo(origin);
      if (dist >= tMin && dist <= tMax) return true;
    }
  }
  return false;
}

describe("egg open Voronoi wall", () => {
  let runtime: ManifoldToplevel;
  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("matches Hollow's ranges and stays inactive on whole and cracked eggs", () => {
    expect(EGG_OPEN_WALL_MIN_CELL).toBe(SHELL_OPEN_WALL_MIN_CELL);
    expect(EGG_OPEN_WALL_MAX_CELL).toBe(SHELL_OPEN_WALL_MAX_CELL);
    expect(EGG_OPEN_WALL_MIN_WEB).toBe(SHELL_OPEN_WALL_MIN_WEB);
    expect(EGG_OPEN_WALL_MAX_WEB).toBe(SHELL_OPEN_WALL_MAX_WEB);
    expect(EGG_OPEN_WALL_MAX_SEED).toBe(SHELL_OPEN_WALL_MAX_SEED);
    expect(EGG_OPEN_WALL_MAX_CELLS).toBe(SHELL_OPEN_WALL_MAX_CELLS);
    expect(eggPlan({ eggParts: "whole", eggOpenWall: true }).openWall).toBeNull();
    expect(eggPlan({ eggParts: "crack", eggOpenWall: true }).openWall).toBeNull();
    const on = eggPlan({ eggParts: "hinge", eggOpenWall: true }).openWall!;
    expect(on).toEqual({ cell: DEFAULT_EGG_OPEN_WALL_CELL, web: DEFAULT_EGG_OPEN_WALL_WEB, seed: 1, supportFree: true });
  });

  it("produces bit-identical meshes when open-wall fields are absent", () => {
    for (const parts of HALVES_KINDS) {
      const before = createEggGeometry({ eggParts: parts, eggWidth: 45, eggHeight: 60 });
      const withOff = createEggGeometry({ eggParts: parts, eggWidth: 45, eggHeight: 60, eggOpenWall: false });
      expect(Array.from(before.getAttribute("position").array)).toEqual(Array.from(withOff.getAttribute("position").array));
      before.dispose();
      withOff.dispose();
    }
  });

  it("keeps the same seed layout for the same seed and independent of sides, and changes with another seed", () => {
    const base: EggFields = { eggParts: "hinge", eggWidth: 45, eggHeight: 60, eggOpenWall: true, eggPointedCeiling: false, eggOpenWallSeed: 3 };
    const planA = eggOpenWallPlan(eggPlan({ ...base, sides: 64 }));
    const planB = eggOpenWallPlan(eggPlan({ ...base, sides: 160 }));
    const planOther = eggOpenWallPlan(eggPlan({ ...base, eggOpenWallSeed: 4 }));
    expect(planA.lower.map((c) => c.seed.point)).toEqual(planB.lower.map((c) => c.seed.point));
    expect(planA.upper.map((c) => c.seed.point)).toEqual(planB.upper.map((c) => c.seed.point));
    expect(planA.upper.map((c) => c.seed.point)).not.toEqual(planOther.upper.map((c) => c.seed.point));
  });

  describe.each(HALVES_KINDS)("kind %s", (kind) => {
    const variants: Array<[string, Partial<EggFields>]> = [
      ["plain round hollow", { eggPointedCeiling: false }],
      ["pointed ceiling", { eggPointedCeiling: true }],
      ["flat base", { eggBase: 0.4, eggPointedCeiling: false }],
      ["string hole", { eggHole: 4, eggPointedCeiling: false }],
      ["base + hole + pointed ceiling", { eggBase: 0.4, eggHole: 4, eggPointedCeiling: true }],
    ];

    it.each(variants)("%s: two closed manifold halves, smaller volume, clear rays through cells (including near tips), untouched seam/joint zone", (_label, extra) => {
      const fields: EggFields = {
        eggParts: kind, eggWidth: 45, eggHeight: 60,
        eggOpenWall: true, eggOpenWallCell: 10, eggOpenWallWeb: 2, eggOpenWallSeed: 1, eggOpenWallSupportFree: true,
        ...extra,
      };
      const plan = eggPlan(fields);
      const ow = eggOpenWallPlan(plan);
      expect(ow.status).toBe("ok");
      expect(ow.lower.length).toBeGreaterThan(0);
      expect(ow.upper.length).toBeGreaterThan(0);

      const openGeom = createEggGeometry(fields);
      const closedGeom = createEggGeometry({ ...fields, eggOpenWall: false });
      const openInfo = analyzeGeometry(runtime, openGeom);
      const closedInfo = analyzeGeometry(runtime, closedGeom);
      try {
        // Two closed bodies, one component per half, zero open edges.
        expect(openInfo.openEdges).toBe(0);
        expect(openInfo.status).toBe("NoError");
        expect(openInfo.partCount).toBe(2);
        // Volume clearly smaller than the closed egg.
        expect(openInfo.volume).toBeLessThan(closedInfo.volume * 0.88);

        // Rays through the middle of cells (including nearest the tip on both halves) meet no material through the wall.
        const checkRays = (cells: typeof ow.lower, half: "lower" | "upper") => {
          const xf = eggHalfTransform(plan, half);
          // Sort by closed-egg distance to tip so we definitely check near the tip as well as mid-wall.
          const ordered = [...cells].sort((a, b) => (half === "lower" ? a.seed.point[1] - b.seed.point[1] : b.seed.point[1] - a.seed.point[1]));
          const sample = ordered.slice(0, Math.min(4, ordered.length));
          let clearCount = 0;
          for (const cell of sample) {
            // Compute centroid of the cell's outer-wall vertices so the ray goes through the cell's actual opening (not a pointed-top-clipped seed).
            const pts = cell.faces.flat();
            const centroid: [number, number, number] = [0, 0, 0];
            for (const p of pts) { centroid[0] += p[0]; centroid[1] += p[1]; centroid[2] += p[2]; }
            centroid[0] /= pts.length; centroid[1] /= pts.length; centroid[2] /= pts.length;
            const p0 = xf(centroid);
            const pOut = xf([centroid[0] + cell.seed.normal[0] * 10, centroid[1] + cell.seed.normal[1] * 10, centroid[2] + cell.seed.normal[2] * 10]);
            const dir = new THREE.Vector3(p0[0] - pOut[0], p0[1] - pOut[1], p0[2] - pOut[2]).normalize();
            const start = new THREE.Vector3(pOut[0], pOut[1], pOut[2]);
            // Ray from 10 mm outside the centroid to 1 mm past the centroid (passing right through the wall opening).
            if (!rayHitsGeometry(openGeom, start, dir, 0.5, 11.0)) clearCount += 1;
          }
          expect(clearCount).toBeGreaterThanOrEqual(Math.min(2, sample.length));
        };
        checkRays(ow.lower, "lower");
        checkRays(ow.upper, "upper");

        // Keep-out zone (seam ring, neck, socket, hinge knuckles/bores/tab, teeth) has identical material to closed egg.
        const zones = eggOpenWallZones(plan);
        const lowerKeepPrintMaxY = plan.lowerFoot - zones.lowerKeepY - 0.1;
        const upperKeepPrintMaxY = zones.upperKeepY - plan.upperFoot - 0.1;
        const lowerBand = runtime.Manifold.cube([plan.frame.width, Math.max(0.5, lowerKeepPrintMaxY), plan.frame.depth * 2], false)
          .translate([-plan.frame.width / 2, -0.5, -plan.frame.depth]);
        // Restrict lower band to lower half's X range, upper band to upper half's X range.
        const midX = (plan.lowerX + plan.upperX) / 2;
        const lowerBox = runtime.Manifold.cube([midX - (-plan.frame.width / 2 - 2), Math.max(0.5, lowerKeepPrintMaxY + 0.5), plan.frame.depth * 2], false)
          .translate([-plan.frame.width / 2 - 2, -0.5, -plan.frame.depth]);
        const upperBox = runtime.Manifold.cube([plan.frame.width / 2 + 2 - midX, Math.max(0.5, upperKeepPrintMaxY + 0.5), plan.frame.depth * 2], false)
          .translate([midX, -0.5, -plan.frame.depth]);
        const keepZone = lowerBox.add(upperBox);
        const openKeep = openInfo.solid.intersect(keepZone);
        const closedKeep = closedInfo.solid.intersect(keepZone);
        const symDiff = openKeep.subtract(closedKeep).add(closedKeep.subtract(openKeep));
        expect(symDiff.volume()).toBeLessThan(1.0);
        symDiff.delete(); openKeep.delete(); closedKeep.delete(); keepZone.delete(); lowerBox.delete(); upperBox.delete(); lowerBand.delete();

        // Halves still fit together when reassembled into the closed egg's frame (no overlap between halves!).
        const openParts = openInfo.solid.decompose();
        const lowerHalf = openParts[0].boundingBox().min[0] < openParts[1].boundingBox().min[0] ? openParts[0] : openParts[1];
        const upperHalf = lowerHalf === openParts[0] ? openParts[1] : openParts[0];
        // Undo print transforms back to closed egg: lower was (x + lowerX, lowerFoot - y, -z), upper was (x + upperX, y - upperFoot, z).
        const lowerClosed = lowerHalf.translate([-plan.lowerX, -plan.lowerFoot, 0]).rotate([180, 0, 0]);
        const upperClosed = upperHalf.translate([-plan.upperX, plan.upperFoot, 0]);
        const overlap = lowerClosed.intersect(upperClosed);
        // Jointed eggs have clearance gap > 0 (zero overlap); broken eggs meet cleanly along the crack (< 2 mm³ numerical grazing).
        expect(overlap.volume()).toBeLessThan(kind === "broken" ? 2.0 : 0.5);
        overlap.delete(); lowerClosed.delete(); upperClosed.delete();
        openParts.forEach((p) => p.delete());
      } finally {
        openInfo.solid.delete();
        closedInfo.solid.delete();
        openGeom.dispose();
        closedGeom.dispose();
      }
    });
  });

  it("keeps cell overhangs in print orientation no flatter than 45 degrees when supportFree is on (except near flat tips)", () => {
    const fields: EggFields = {
      eggParts: "hinge", eggWidth: 45, eggHeight: 60, eggPointedCeiling: false,
      eggOpenWall: true, eggOpenWallCell: 10, eggOpenWallWeb: 2, eggOpenWallSeed: 1, eggOpenWallSupportFree: true,
    };
    const plan = eggPlan(fields);
    const ow = eggOpenWallPlan(plan);
    const checkHalf = (cells: typeof ow.lower, half: "lower" | "upper") => {
      const xf = eggHalfTransform(plan, half);
      for (const cell of cells) {
        // Wall normal in print orientation: skip cells near the flat pole where pointedCellTop intentionally leaves the wall alone (run < 0.25).
        const nPrint = half === "lower"
          ? [cell.seed.normal[0], -cell.seed.normal[1], -cell.seed.normal[2]]
          : [cell.seed.normal[0], cell.seed.normal[1], cell.seed.normal[2]];
        if (Math.hypot(nPrint[0], nPrint[2]) < 0.26) continue;
        // Every side/roof face of the cutout block (excluding its inward back cap and outer air cap) that faces UP in print orientation
        // becomes a CEILING inside the wall; its upward normal component must be <= cos(45°) + tolerance.
        for (const face of cell.faces) {
          const pts = face.map(xf);
          if (pts.length < 3) continue;
          const u = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]];
          const v = [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]];
          const nx = u[1] * v[2] - u[2] * v[1];
          const ny = u[2] * v[0] - u[0] * v[2];
          const nz = u[0] * v[1] - u[1] * v[0];
          const len = Math.hypot(nx, ny, nz);
          if (len < 1e-7) continue;
          const fn = [nx / len, ny / len, nz / len];
          // Ignore the outer air cap and inner cavity cap (aligned with ±nPrint), which do not lie inside the wall.
          const alignWall = Math.abs(fn[0] * nPrint[0] + fn[1] * nPrint[1] + fn[2] * nPrint[2]);
          if (alignWall > 0.92) continue;
          // For any face pointing upward on the cutout block (a ceiling of the hole in print orientation): slope >= 45° => fn[1] <= cos(45°) = 0.7071.
          if (fn[1] > 0.01) {
            expect(fn[1]).toBeLessThanOrEqual(Math.SQRT1_2 + 0.03);
          }
        }
      }
    };
    checkHalf(ow.lower, "lower");
    checkHalf(ow.upper, "upper");
  });

  it("handles extreme sizes gracefully: leaves wall closed with noRoom or tooMany when limits are hit", () => {
    const tiny = eggPlan({ eggParts: "hinge", eggWidth: 20, eggHeight: 30, eggOpenWall: true, eggOpenWallCell: 60, eggOpenWallWeb: 15 });
    expect(eggOpenWallPlan(tiny).status).toBe("noRoom");

    const dense = eggPlan({ eggParts: "slip", eggWidth: 180, eggHeight: 240, eggOpenWall: true, eggOpenWallCell: 4, eggOpenWallWeb: 0.8 });
    const densePlan = eggOpenWallPlan(dense);
    expect(densePlan.status).toBe("tooMany");
    expect(densePlan.seedCount).toBeGreaterThan(EGG_OPEN_WALL_MAX_CELLS);
  });

  it("marks default open-wall eggs exact for CAD and falls back cleanly to mesh above EGG_OPEN_WALL_EXACT_MAX_CELLS", () => {
    const normal = eggShape({ eggParts: "hinge", eggWidth: 45, eggHeight: 60, eggOpenWall: true, eggPointedCeiling: false });
    const normalPlan = eggOpenWallPlan(eggPlan(normal));
    expect(normalPlan.lower.length + normalPlan.upper.length).toBeLessThanOrEqual(EGG_OPEN_WALL_EXACT_MAX_CELLS);
    expect(cadModifierEnclosureForShape(normal)).not.toBeNull();

    const large = eggShape({ eggParts: "slip", eggWidth: 100, eggHeight: 150, eggOpenWall: true, eggPointedCeiling: false, eggOpenWallCell: 10, eggOpenWallWeb: 2 });
    const largePlan = eggOpenWallPlan(eggPlan(large));
    expect(largePlan.lower.length + largePlan.upper.length).toBeGreaterThan(EGG_OPEN_WALL_EXACT_MAX_CELLS);
    expect(cadModifierEnclosureForShape(large)).toBeNull();
  });

  it("round-trips through .lyl save/load, shape defaults, and keeps cell/web in mm on percent scaling", async () => {
    const shape = eggShape({
      eggParts: "hinge", eggWidth: 50, eggHeight: 70, eggPointedCeiling: false,
      eggOpenWall: true, eggOpenWallCell: 11, eggOpenWallWeb: 2.2, eggOpenWallSeed: 7, eggOpenWallSupportFree: false,
    });
    const bytes = await exportLylProject({
      projectId: "test-egg", projectName: "Voronoi Egg", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: [shape], history: [editorHistoryEntry([shape], [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const loaded = await importLylProject(bytes);
    const back = loaded.shapes[0];
    expect(back.eggOpenWall).toBe(true);
    expect(back.eggOpenWallCell).toBe(11);
    expect(back.eggOpenWallWeb).toBe(2.2);
    expect(back.eggOpenWallSeed).toBe(7);
    expect(back.eggOpenWallSupportFree).toBe(false);
    expect(back.eggPointedCeiling).toBe(false);

    // Save as default preserves open-wall settings.
    const savedDefault = shapeDefaultsFromShape(shape, {});
    expect(savedDefault).toMatchObject({
      eggParts: "hinge", eggOpenWall: true, eggOpenWallCell: 11, eggOpenWallWeb: 2.2, eggOpenWallSeed: 7, eggOpenWallSupportFree: false,
    });

    // Percent scaling scales eggWidth and eggHeight while keeping cell and web in mm.
    const scaled = canonicalizeShape({ ...shape, ...eggScaledPatch(shape, 1.5) });
    expect(scaled.eggWidth).toBeCloseTo(75, 4);
    expect(scaled.eggHeight).toBeCloseTo(105, 4);
    expect(scaled.eggOpenWallCell).toBe(11);
    expect(scaled.eggOpenWallWeb).toBe(2.2);
  });
});
