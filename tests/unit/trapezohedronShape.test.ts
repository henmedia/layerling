import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import {
  createTrapezohedronGeometry,
  DEFAULT_TRAPEZOHEDRON_FLAT,
  DEFAULT_TRAPEZOHEDRON_SIDES,
  MAX_TRAPEZOHEDRON_FLAT,
  MAX_TRAPEZOHEDRON_SIDES,
  MIN_TRAPEZOHEDRON_FLAT,
  MIN_TRAPEZOHEDRON_SIDES,
  normalizeTrapezohedronFlat,
  normalizeTrapezohedronSides,
  TRAPEZOHEDRON_CUBE_HEIGHT_RATIO,
  trapezohedronAspect,
  trapezohedronData,
  trapezohedronDefaultDimensions,
  trapezohedronFaces,
  trapezohedronSizeForSides,
} from "@/lib/trapezohedronShape";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The trapezohedron (Discussion #2741): 2n flat kite faces, closed outward-facing mesh,
 * exact frame fill, 3-sided cube on its corner, side-count normalisation, regularity on
 * side-count change, and .lyl round trip.
 */

const TEST_SIDES = [3, 4, 5, 15, 24] as const;

function signedMeshVolume(geometry: THREE.BufferGeometry): number {
  const pos = geometry.getAttribute("position");
  let sum = 0;
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
    const bx = pos.getX(i + 1), by = pos.getY(i + 1), bz = pos.getZ(i + 1);
    const cx = pos.getX(i + 2), cy = pos.getY(i + 2), cz = pos.getZ(i + 2);
    sum += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return sum / 6;
}

describe("trapezohedron geometry", () => {
  it("builds 2n strictly flat kite faces for regular and stretched sizes", () => {
    const cases: Array<[number, number, number, number]> = [];
    for (const sides of TEST_SIDES) {
      const def = trapezohedronDefaultDimensions(sides);
      cases.push([sides, def.width, def.height, def.depth]);
      cases.push([sides, 32, 14, 19]);
    }
    for (const [sides, width, height, depth] of cases) {
      const faces = trapezohedronFaces(width, height, depth, sides);
      expect(faces).toHaveLength(2 * sides);
      for (const face of faces) {
        expect(face).toHaveLength(4);
        const [a, b, c, d] = face;
        const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
        const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz);
        expect(len).toBeGreaterThan(1e-9);
        const dist = Math.abs((d.x - a.x) * nx + (d.y - a.y) * ny + (d.z - a.z) * nz) / len;
        expect(dist, `sides=${sides} ${width}x${height}x${depth}`).toBeLessThan(1e-12);
      }
    }
  });

  it("produces a closed, outward-facing mesh that fills its frame exactly", () => {
    const cases: Array<[number, number, number, number]> = [];
    for (const sides of TEST_SIDES) {
      const def = trapezohedronDefaultDimensions(sides);
      cases.push([sides, def.width, def.height, def.depth]);
      cases.push([sides, 28, 17, 13]);
    }
    for (const [sides, width, height, depth] of cases) {
      const { vertices, faces } = trapezohedronData(width, height, depth, sides);
      expect(vertices).toHaveLength(2 * sides + 2);
      // Every directed half-edge must have an exact opposite half-edge (closed manifold).
      const halfEdges = new Map<string, number>();
      for (const face of faces) {
        for (let i = 0; i < 4; i += 1) {
          const u = face[i];
          const v = face[(i + 1) % 4];
          const key = `${u}->${v}`;
          halfEdges.set(key, (halfEdges.get(key) ?? 0) + 1);
        }
      }
      expect(halfEdges.size).toBe(8 * sides);
      for (const [key, count] of halfEdges) {
        expect(count).toBe(1);
        const [u, v] = key.split("->");
        expect(halfEdges.get(`${v}->${u}`), `missing twin for ${key} at sides=${sides}`).toBe(1);
      }

      const geometry = createTrapezohedronGeometry(width, height, depth, sides);
      expect(signedMeshVolume(geometry)).toBeGreaterThan(0);

      // Every triangle normal points outward from the body centre (0, height/2, 0).
      const pos = geometry.getAttribute("position");
      const norm = geometry.getAttribute("normal");
      for (let i = 0; i + 2 < pos.count; i += 3) {
        const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
        const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3 - height / 2;
        const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
        const dot = cx * norm.getX(i) + cy * norm.getY(i) + cz * norm.getZ(i);
        expect(dot, `outward normal at sides=${sides}`).toBeGreaterThan(0);
      }

      // Bounding box fills [-width/2, width/2] x [0, height] x [-depth/2, depth/2] exactly.
      geometry.computeBoundingBox();
      const box = geometry.boundingBox!;
      expect(box.min.x).toBeCloseTo(-width / 2, 5);
      expect(box.max.x).toBeCloseTo(width / 2, 5);
      expect(box.min.y).toBeCloseTo(0, 5);
      expect(box.max.y).toBeCloseTo(height, 5);
      expect(box.min.z).toBeCloseTo(-depth / 2, 5);
      expect(box.max.z).toBeCloseTo(depth / 2, 5);
    }
  });

  it("forms an exact cube standing on its corner at 3 sides and height / width = 3 / (2 * sqrt(2))", () => {
    const width = 20;
    const aspect = trapezohedronAspect(3);
    const depth = (width * aspect.depth) / aspect.width;
    const height = width * TRAPEZOHEDRON_CUBE_HEIGHT_RATIO;
    const edgeLength = height / Math.sqrt(3);

    const faces = trapezohedronFaces(width, height, depth, 3);
    expect(faces).toHaveLength(6);
    for (const face of faces) {
      for (let i = 0; i < 4; i += 1) {
        const prev = face[(i + 3) % 4];
        const curr = face[i];
        const next = face[(i + 1) % 4];
        const len = Math.hypot(next.x - curr.x, next.y - curr.y, next.z - curr.z);
        expect(len).toBeCloseTo(edgeLength, 9);
        const ux = prev.x - curr.x, uy = prev.y - curr.y, uz = prev.z - curr.z;
        const vx = next.x - curr.x, vy = next.y - curr.y, vz = next.z - curr.z;
        const dot = ux * vx + uy * vy + uz * vz;
        expect(dot).toBeCloseTo(0, 9);
      }
    }

    const geometry = createTrapezohedronGeometry(width, height, depth, 3);
    expect(signedMeshVolume(geometry)).toBeCloseTo(edgeLength ** 3, 2);
  });

  it("normalises invalid and out-of-range side counts", () => {
    expect(normalizeTrapezohedronSides(undefined)).toBe(DEFAULT_TRAPEZOHEDRON_SIDES);
    expect(normalizeTrapezohedronSides(Number.NaN)).toBe(DEFAULT_TRAPEZOHEDRON_SIDES);
    expect(normalizeTrapezohedronSides(Number.POSITIVE_INFINITY)).toBe(DEFAULT_TRAPEZOHEDRON_SIDES);
    expect(normalizeTrapezohedronSides(-5)).toBe(MIN_TRAPEZOHEDRON_SIDES);
    expect(normalizeTrapezohedronSides(0)).toBe(MIN_TRAPEZOHEDRON_SIDES);
    expect(normalizeTrapezohedronSides(2)).toBe(MIN_TRAPEZOHEDRON_SIDES);
    expect(normalizeTrapezohedronSides(4.6)).toBe(5);
    expect(normalizeTrapezohedronSides(25)).toBe(MAX_TRAPEZOHEDRON_SIDES);
    expect(normalizeTrapezohedronSides(999)).toBe(MAX_TRAPEZOHEDRON_SIDES);
  });

  it("keeps a regular trapezohedron regular when sides change, and keeps a stretched one stretched", () => {
    let size = trapezohedronDefaultDimensions(5);
    let sides = 5;
    for (const nextSides of [4, 3, 15, 24, 5]) {
      const next = trapezohedronSizeForSides(sides, nextSides, size.width, size.depth);
      const aspect = trapezohedronAspect(nextSides);
      expect(next.width / next.depth).toBeCloseTo(aspect.width / aspect.depth, 9);
      size = { ...size, width: next.width, depth: next.depth };
      sides = nextSides;
    }

    // Stretched 1.5x along depth relative to regular
    const base = trapezohedronDefaultDimensions(5);
    const stretchedDepth = base.depth * 1.5;
    const after = trapezohedronSizeForSides(5, 4, base.width, stretchedDepth);
    const aspect4 = trapezohedronAspect(4);
    expect((after.depth / aspect4.depth) / (after.width / aspect4.width)).toBeCloseTo(1.5, 9);
  });

  it("survives a .lyl project round trip with its sides and dimensions intact", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.id === "trapezohedron");
    expect(asset).toBeDefined();
    const shape = makeShapeFromAsset(asset!, { x: 12, z: -8 }, { sides: 15 });
    expect(shape.kind).toBe("trapezohedron");
    expect(shape.sides).toBe(15);

    const bytes = await exportLylProject({
      projectName: "Trapezohedron Round Trip",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [shape],
      history: [editorHistoryEntry([shape], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const restored = await importLylProject(bytes);
    expect(restored.shapes).toHaveLength(1);
    const loaded = restored.shapes[0] as WorkplaneShape;
    expect(loaded.kind).toBe("trapezohedron");
    expect(loaded.sides).toBe(15);
    expect(loaded.width).toBeCloseTo(shape.width ?? 0, 6);
    expect(loaded.depth).toBeCloseTo(shape.depth ?? 0, 6);
    expect(loaded.height).toBeCloseTo(shape.height, 6);
  });

  it("starts regular for whatever side count it starts with", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.id === "trapezohedron")!;
    for (const sides of [3, 4, 7, 24]) {
      const shape = makeShapeFromAsset(asset, undefined, { sides });
      const aspect = trapezohedronAspect(sides);
      expect((shape.depth ?? 0) / (shape.width ?? 1), `sides=${sides}`).toBeCloseTo(aspect.depth / aspect.width, 3);
    }
  });

  it("normalises flat-end percentages and snaps endpoint slivers", () => {
    expect(normalizeTrapezohedronFlat(undefined)).toBe(DEFAULT_TRAPEZOHEDRON_FLAT);
    expect(normalizeTrapezohedronFlat(Number.NaN)).toBe(DEFAULT_TRAPEZOHEDRON_FLAT);
    expect(normalizeTrapezohedronFlat(-10)).toBe(MIN_TRAPEZOHEDRON_FLAT);
    expect(normalizeTrapezohedronFlat(0.05)).toBe(MIN_TRAPEZOHEDRON_FLAT);
    expect(normalizeTrapezohedronFlat(50)).toBe(50);
    expect(normalizeTrapezohedronFlat(99.95)).toBe(MAX_TRAPEZOHEDRON_FLAT);
    expect(normalizeTrapezohedronFlat(150)).toBe(MAX_TRAPEZOHEDRON_FLAT);
  });

  it("builds closed, planar, outward-facing meshes when flattened at top, bottom, or both ends", () => {
    const flatCases: Array<[number, number]> = [
      [50, 0],
      [0, 50],
      [45, 35],
      [100, 0],
      [0, 100],
      [100, 100],
      [1, 99],
    ];
    const sizeCases: Array<[number, number, number]> = [
      [20, 20, 20],
      [30, 1.5, 18],
      [12, 120, 16],
    ];
    for (const sides of TEST_SIDES) {
      for (const [topFlat, bottomFlat] of flatCases) {
        for (const [width, height, depth] of sizeCases) {
          const { vertices, faces } = trapezohedronData(width, height, depth, sides, topFlat, bottomFlat);
          const expectedFaces = 2 * sides + (topFlat > 0 ? 1 : 0) + (bottomFlat > 0 ? 1 : 0);
          expect(faces, `sides=${sides} flat=${topFlat}/${bottomFlat}`).toHaveLength(expectedFaces);

          // Every directed half-edge must have an exact opposite half-edge (watertight closed manifold).
          const halfEdges = new Map<string, number>();
          for (const face of faces) {
            expect(face.length).toBeGreaterThanOrEqual(3);
            for (let i = 0; i < face.length; i += 1) {
              const u = face[i];
              const v = face[(i + 1) % face.length];
              const key = `${u}->${v}`;
              halfEdges.set(key, (halfEdges.get(key) ?? 0) + 1);
            }
            // Every polygon face must be strictly planar.
            const a = vertices[face[0]];
            const b = vertices[face[1]];
            const c = vertices[face[2]];
            const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
            const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
            const nx = uy * vz - uz * vy;
            const ny = uz * vx - ux * vz;
            const nz = ux * vy - uy * vx;
            const len = Math.hypot(nx, ny, nz);
            expect(len).toBeGreaterThan(1e-9);
            for (let i = 3; i < face.length; i += 1) {
              const p = vertices[face[i]];
              const dist = Math.abs((p.x - a.x) * nx + (p.y - a.y) * ny + (p.z - a.z) * nz) / len;
              expect(dist, `planar sides=${sides} flat=${topFlat}/${bottomFlat}`).toBeLessThan(1e-11);
            }
          }
          for (const [key, count] of halfEdges) {
            expect(count).toBe(1);
            const [u, v] = key.split("->");
            expect(halfEdges.get(`${v}->${u}`), `twin for ${key} sides=${sides} flat=${topFlat}/${bottomFlat}`).toBe(1);
          }

          const geometry = createTrapezohedronGeometry(width, height, depth, sides, topFlat, bottomFlat);
          expect(signedMeshVolume(geometry)).toBeGreaterThan(0);

          // Every triangle normal points outward from an interior point (0, height / 2, 0).
          const pos = geometry.getAttribute("position");
          const norm = geometry.getAttribute("normal");
          for (let i = 0; i + 2 < pos.count; i += 3) {
            const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
            const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3 - height / 2;
            const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
            const dot = cx * norm.getX(i) + cy * norm.getY(i) + cz * norm.getZ(i);
            expect(dot, `outward sides=${sides} flat=${topFlat}/${bottomFlat}`).toBeGreaterThan(0);
          }

          // Bounding box fills [-width/2, width/2] x [0, height] x [-depth/2, depth/2] exactly.
          geometry.computeBoundingBox();
          const box = geometry.boundingBox!;
          expect(box.min.x).toBeCloseTo(-width / 2, 5);
          expect(box.max.x).toBeCloseTo(width / 2, 5);
          expect(box.min.y).toBeCloseTo(0, 5);
          expect(box.max.y).toBeCloseTo(height, 5);
          expect(box.min.z).toBeCloseTo(-depth / 2, 5);
          expect(box.max.z).toBeCloseTo(depth / 2, 5);
        }
      }
    }
  });

  it("leaves existing designs without flat-end fields identical to 0/0", () => {
    const legacy = trapezohedronData(20, 20, 19.02, 5);
    const explicitZero = trapezohedronData(20, 20, 19.02, 5, 0, 0);
    expect(legacy).toEqual(explicitZero);
  });

  it("survives a .lyl round trip with flat-end settings intact", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.id === "trapezohedron")!;
    const shape = makeShapeFromAsset(asset, { x: 4, z: -6 }, {
      sides: 8,
      trapezohedronTopFlat: 55,
      trapezohedronBottomFlat: 30,
    });
    expect(shape.trapezohedronTopFlat).toBe(55);
    expect(shape.trapezohedronBottomFlat).toBe(30);

    const bytes = await exportLylProject({
      projectName: "Flat Trapezohedron Round Trip",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [shape],
      history: [editorHistoryEntry([shape], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const restored = await importLylProject(bytes);
    const loaded = restored.shapes[0] as WorkplaneShape;
    expect(loaded.kind).toBe("trapezohedron");
    expect(loaded.sides).toBe(8);
    expect(loaded.trapezohedronTopFlat).toBe(55);
    expect(loaded.trapezohedronBottomFlat).toBe(30);
  });
});
