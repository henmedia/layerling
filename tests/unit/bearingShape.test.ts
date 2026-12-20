import { describe, expect, it, beforeAll } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import * as THREE from "three";
import manifoldModule from "manifold-3d";
import {
  BEARING_PRESETS,
  DEFAULT_BEARING_BORE,
  DEFAULT_BEARING_CLEARANCE,
  DEFAULT_BEARING_OUTER_DIAMETER,
  DEFAULT_BEARING_RIDGE_DEPTH,
  DEFAULT_BEARING_WIDTH,
  MIN_BEARING_SHOULDER,
  MIN_BEARING_WALL,
  bearingExactVolumes,
  bearingFootprint,
  bearingMeasures,
  bearingRingProfiles,
  createBearingGeometry,
} from "@/lib/bearingGeometry";
import { checkClearance } from "@/lib/clearanceCheck";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, libraryShapeAssets } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import { withPrinterPlay } from "@/lib/printerPlay";
import { pulleySizedPatch } from "@/lib/pulleyGeometry";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { propertyUsesLengthUnit } from "@/components/workplane/ShapeInspector";
import type { WorkplaneShape } from "@/types/layerling";

let manifoldRuntime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(resolve("apps/web/public") + "/").href);
  manifoldRuntime = await manifoldModule();
  manifoldRuntime.setup();
  rememberManifoldRuntime(manifoldRuntime);
});

function makeBearing(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === "bearing");
  if (!asset) throw new Error("bearing asset missing from libraryShapeAssets");
  const shape = makeShapeFromAsset(asset, undefined, {
    bearingBore: overrides.bearingBore,
    bearingOuterDiameter: overrides.bearingOuterDiameter,
    bearingWidth: overrides.bearingWidth,
    bearingClearance: overrides.bearingClearance,
    bearingRidgeDepth: overrides.bearingRidgeDepth,
  });
  return { ...shape, ...overrides };
}

function triangleMeshVolume(geometry: THREE.BufferGeometry): number {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cross = new THREE.Vector3();
  let sum = 0;
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  for (let i = 0; i < triCount; i += 1) {
    const ia = idx ? idx.getX(i * 3) : i * 3;
    const ib = idx ? idx.getX(i * 3 + 1) : i * 3 + 1;
    const ic = idx ? idx.getX(i * 3 + 2) : i * 3 + 2;
    a.fromBufferAttribute(pos, ia);
    b.fromBufferAttribute(pos, ib);
    c.fromBufferAttribute(pos, ic);
    cross.crossVectors(b, c);
    sum += a.dot(cross) / 6;
  }
  return sum;
}

describe("print-in-place bearing (Discussion #2894)", () => {
  it("defaults to standard 608 dimensions (8 x 22 x 7 mm) and lives under Mechanics", () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "bearing");
    expect(asset).toBeDefined();
    expect(asset?.kind).toBe("bearing");

    const mechanics = SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "mechanics");
    expect(mechanics?.shapes).toContain("bearing");

    expect(SHAPE_KEYWORDS.bearing).toEqual(expect.arrayContaining(["bearing", "lager", "608", "kugellager"]));

    for (const key of ["bearingBore", "bearingOuterDiameter", "bearingWidth", "bearingClearance", "bearingRidgeDepth"]) {
      expect(propertyUsesLengthUnit(key), key).toBe(true);
    }

    const shape = makeBearing();
    expect(shape.bearingBore).toBe(DEFAULT_BEARING_BORE);
    expect(shape.bearingOuterDiameter).toBe(DEFAULT_BEARING_OUTER_DIAMETER);
    expect(shape.bearingWidth).toBe(DEFAULT_BEARING_WIDTH);
    expect(shape.bearingClearance).toBe(DEFAULT_BEARING_CLEARANCE);
    expect(shape.bearingRidgeDepth).toBe(DEFAULT_BEARING_RIDGE_DEPTH);
    expect(shape.width).toBe(22);
    expect(shape.depth).toBe(22);
    expect(shape.height).toBe(7);

    const preset608 = BEARING_PRESETS.find((p) => p.id === "608");
    expect(preset608).toEqual({ id: "608", bore: 8, outerDiameter: 22, width: 7 });
  });

  it("adopts workspace printer play for clearance when measured, otherwise falls back to 0.4 mm", () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "bearing")!;
    const withPlay = makeShapeFromAsset(asset, undefined, withPrinterPlay("bearing", undefined, 0.25));
    expect(withPlay.bearingClearance).toBe(0.25);

    const withoutPlay = makeShapeFromAsset(asset, undefined, withPrinterPlay("bearing", undefined, null));
    expect(withoutPlay.bearingClearance).toBe(0.4);
  });

  it("keeps both rings valid, watertight, and support-free (overhang <= 45 deg) across normal and extreme sizes", async () => {
    const runtime = manifoldRuntime;
    const cases = [
      { label: "608 default", input: {} },
      { label: "625", input: { bearingBore: 5, bearingOuterDiameter: 16, bearingWidth: 5 } },
      { label: "6001", input: { bearingBore: 12, bearingOuterDiameter: 28, bearingWidth: 8, bearingClearance: 0.3, bearingRidgeDepth: 1.5 } },
      { label: "tiny extreme", input: { bearingBore: 1, bearingOuterDiameter: 6, bearingWidth: 1, bearingClearance: 3, bearingRidgeDepth: 10 } },
      { label: "large thin", input: { bearingBore: 190, bearingOuterDiameter: 200, bearingWidth: 3, bearingClearance: 0.2, bearingRidgeDepth: 2 } },
    ];

    for (const { label, input } of cases) {
      const m = bearingMeasures(input);
      expect(m.wallInner, `${label} wallInner`).toBeGreaterThanOrEqual(MIN_BEARING_WALL - 1e-6);
      expect(m.wallOuter, `${label} wallOuter`).toBeGreaterThanOrEqual(MIN_BEARING_WALL - 1e-6);
      expect(m.yGrooveStart, `${label} yGrooveStart`).toBeGreaterThanOrEqual(MIN_BEARING_SHOULDER - 1e-6);
      expect(m.yGrooveEnd, `${label} yGrooveEnd`).toBeLessThanOrEqual(m.width - MIN_BEARING_SHOULDER + 1e-6);
      expect(m.rBore, `${label} rBore < rInnerBase`).toBeLessThan(m.rInnerBase);
      expect(m.rInnerBase, `${label} rInnerBase < rOuterBase`).toBeLessThan(m.rOuterBase);
      expect(m.rInnerPeak, `${label} rInnerPeak < rOuterGroove`).toBeLessThan(m.rOuterGroove);
      expect(m.rOuterGroove, `${label} rOuterGroove < rOuter`).toBeLessThan(m.rOuter);

      // Verify 45-degree V-ridge and V-groove flanks (no overhang steeper than 45 degrees).
      const { inner, outer } = bearingRingProfiles(m);
      for (const ring of [inner, outer]) {
        for (let i = 0; i < ring.length; i += 1) {
          const [r0, y0] = ring[i];
          const [r1, y1] = ring[(i + 1) % ring.length];
          const dr = r1 - r0;
          const dy = y1 - y0;
          const len = Math.hypot(dr, dy);
          if (len < 1e-9) continue;
          // Outward normal in (r, y) for CCW profile is (dy, -dr) / len.
          const ny = -dr / len;
          // A downward-facing face (ny < -1e-6) must either sit flat on the build plate (y0 = y1 = 0)
          // or have overhang angle <= 45 degrees from vertical (ny >= -cos(45 deg) = -SQRT1_2).
          if (ny < -1e-6) {
            const onBuildPlate = Math.abs(y0) < 1e-6 && Math.abs(y1) < 1e-6;
            if (!onBuildPlate) {
              expect(ny, `${label} overhang normal y`).toBeGreaterThanOrEqual(-Math.SQRT1_2 - 1e-5);
            }
          }
        }
      }

      const geo = createBearingGeometry(input);
      geo.computeBoundingBox();
      const box = geo.boundingBox!;
      expect(box.min.y, `${label} min.y`).toBeCloseTo(0, 4);
      expect(box.max.y, `${label} max.y`).toBeCloseTo(m.width, 4);
      expect(box.max.x - box.min.x, `${label} width`).toBeCloseTo(m.outerDiameter, 2);
      expect(box.max.z - box.min.z, `${label} depth`).toBeCloseTo(m.outerDiameter, 2);

      // Verify watertightness and 2 separate parts in Manifold.
      const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
      const posAttr = nonIndexed.getAttribute("position");
      const vertCount = posAttr.count;
      // Weld vertices per triangle by position so Manifold sees two closed shells.
      const map = new Map<string, number>();
      const verts: number[] = [];
      const tris: number[] = [];
      for (let i = 0; i < vertCount; i += 1) {
        const x = posAttr.getX(i);
        const y = posAttr.getY(i);
        const z = posAttr.getZ(i);
        const key = `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
        let id = map.get(key);
        if (id === undefined) {
          id = verts.length / 3;
          map.set(key, id);
          verts.push(x, y, z);
        }
        tris.push(id);
      }
      const mesh = new runtime.Mesh({
        numProp: 3,
        vertProperties: new Float32Array(verts),
        triVerts: new Uint32Array(tris),
      });
      mesh.merge();
      const solid = new runtime.Manifold(mesh);
      expect(solid.status(), `${label} manifold status`).toBe("NoError");
      const parts = solid.decompose();
      expect(parts, `${label} separate parts`).toHaveLength(2);
      for (const part of parts) {
        expect(part.volume(), `${label} part volume`).toBeGreaterThan(0);
        part.delete();
      }
      const expectedVol = bearingExactVolumes(m).totalVolume;
      const meshVol = triangleMeshVolume(geo);
      expect(meshVol / expectedVol, `${label} volume ratio`).toBeGreaterThan(0.99);
      expect(meshVol / expectedVol, `${label} volume ratio`).toBeLessThan(1.01);

      solid.delete();
      if (nonIndexed !== geo) nonIndexed.dispose();
      geo.dispose();
    }
  });

  it("clearance check (splitParts) sees the two rings as separate parts with the configured clearance", async () => {
    for (const clearance of [0.25, 0.4, 0.6]) {
      const bearing = makeBearing({ bearingClearance: clearance });
      const result = await checkClearance([bearing], { threshold: clearance + 0.2, splitParts: true });
      expect(result.tooFew).toBe(false);
      expect(result.parts).toHaveLength(2);
      expect(result.overlaps).toHaveLength(0);
      expect(result.touching).toHaveLength(0);
      expect(result.tight).toHaveLength(1);
      // True 3D gap between the two rings matches the configured radial clearance (within polygon chord tolerance).
      expect(result.tight[0].gapMm).toBeGreaterThan(clearance - 0.03);
      expect(result.tight[0].gapMm).toBeLessThan(clearance + 0.03);
    }
  });

  it("round-trips cleanly through .lyl project save/load and viewport resize", async () => {
    const bearing = makeBearing({
      bearingBore: 10,
      bearingOuterDiameter: 26,
      bearingWidth: 8,
      bearingClearance: 0.35,
      bearingRidgeDepth: 1.4,
    });
    const bytes = await exportLylProject({
      projectId: "bearing-test",
      projectName: "Bearing Test",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [bearing],
      history: [editorHistoryEntry([bearing], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const loaded = await importLylProject(bytes);
    const restored = loaded.shapes[0];
    expect(restored.kind).toBe("bearing");
    expect(restored.bearingBore).toBe(10);
    expect(restored.bearingOuterDiameter).toBe(26);
    expect(restored.bearingWidth).toBe(8);
    expect(restored.bearingClearance).toBe(0.35);
    expect(restored.bearingRidgeDepth).toBe(1.4);

    // Resizing via bounding-box handle keeps circular footprint and updates bearingOuterDiameter/bearingWidth.
    const resized = pulleySizedPatch(restored, { width: 30, depth: 26, height: 9 });
    expect(resized.bearingOuterDiameter).toBe(30);
    expect(resized.bearingWidth).toBe(9);
    expect(resized.width).toBe(30);
    expect(resized.depth).toBe(30);
    expect(resized.height).toBe(9);
    expect(bearingFootprint(resized)).toEqual({ width: 30, depth: 30, height: 9 });
  });
});
