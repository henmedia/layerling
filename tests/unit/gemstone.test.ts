import { describe, expect, it } from "vitest";
import {
  DEFAULT_GEM_CROWN,
  DEFAULT_GEM_CUT,
  DEFAULT_GEM_FLAT_BACK,
  DEFAULT_GEM_GIRDLE,
  DEFAULT_GEM_TABLE,
  GEM_CUTS,
  GEM_CUT_ASPECT,
  MIN_GEM_GIRDLE,
  gemstoneDefaultDimensions,
  gemstoneFaces,
  gemstoneLayout,
  gemstoneSizeForCut,
  type GemCut,
  type GemPoint,
} from "@/lib/gemstone";
import { createGemstoneGeometry } from "@/lib/gemstoneGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { stepSourceForShape } from "@/lib/stepExport";
import type { WorkplaneShape } from "@/types/layerling";

function keyOf(p: GemPoint): string {
  return `${Math.round(p.x * 1e6)},${Math.round(p.y * 1e6)},${Math.round(p.z * 1e6)}`;
}

function assertClosedWatertightFaces(faces: GemPoint[][], label: string) {
  const directedEdges = new Map<string, number>();
  let signedVolume6 = 0;

  for (const face of faces) {
    expect(face.length, `${label} face corner count`).toBeGreaterThanOrEqual(3);
    // Exact planarity check for every polygon with >= 4 corners
    const [a, b, c] = face;
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
    const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const nLen = Math.hypot(nx, ny, nz);
    expect(nLen, `${label} non-degenerate face normal`).toBeGreaterThan(1e-9);
    const uxn = nx / nLen, uyn = ny / nLen, uzn = nz / nLen;
    for (let i = 3; i < face.length; i += 1) {
      const p = face[i];
      const dist = Math.abs((p.x - a.x) * uxn + (p.y - a.y) * uyn + (p.z - a.z) * uzn);
      expect(dist, `${label} facet planarity`).toBeLessThan(1e-9);
    }

    for (let i = 0; i < face.length; i += 1) {
      const from = keyOf(face[i]);
      const to = keyOf(face[(i + 1) % face.length]);
      expect(from, `${label} zero-length edge`).not.toBe(to);
      const edgeKey = `${from}>${to}`;
      directedEdges.set(edgeKey, (directedEdges.get(edgeKey) ?? 0) + 1);
    }

    for (let i = 1; i + 1 < face.length; i += 1) {
      const p0 = face[0], p1 = face[i], p2 = face[i + 1];
      signedVolume6 +=
        p0.x * (p1.y * p2.z - p1.z * p2.y) +
        p0.y * (p1.z * p2.x - p1.x * p2.z) +
        p0.z * (p1.x * p2.y - p1.y * p2.x);
    }
  }

  for (const [edge, count] of directedEdges) {
    expect(count, `${label} edge ${edge} multiplicity`).toBe(1);
    const [from, to] = edge.split(">");
    expect(directedEdges.get(`${to}>${from}`), `${label} twin of ${edge}`).toBe(1);
  }
  expect(signedVolume6 / 6, `${label} positive signed volume`).toBeGreaterThan(0);
}

function assertClosedBufferGeometry(geometry: ReturnType<typeof createGemstoneGeometry>, width: number, height: number, depth: number, label: string) {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  expect(Math.abs(box.min.x + width / 2), `${label} min.x`).toBeLessThan(1e-3);
  expect(Math.abs(box.max.x - width / 2), `${label} max.x`).toBeLessThan(1e-3);
  expect(Math.abs(box.min.y), `${label} min.y`).toBeLessThan(1e-3);
  expect(Math.abs(box.max.y - height), `${label} max.y`).toBeLessThan(1e-3);
  expect(Math.abs(box.min.z + depth / 2), `${label} min.z`).toBeLessThan(1e-3);
  expect(Math.abs(box.max.z - depth / 2), `${label} max.z`).toBeLessThan(1e-3);

  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  const pt = (i: number): GemPoint => ({ x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) });
  const edges = new Map<string, number>();
  let vol6 = 0;
  for (let t = 0; t < triCount; t += 1) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    const p0 = pt(i0), p1 = pt(i1), p2 = pt(i2);
    vol6 +=
      p0.x * (p1.y * p2.z - p1.z * p2.y) +
      p0.y * (p1.z * p2.x - p1.x * p2.z) +
      p0.z * (p1.x * p2.y - p1.y * p2.x);
    const ks = [keyOf(p0), keyOf(p1), keyOf(p2)];
    for (let k = 0; k < 3; k += 1) {
      const a = ks[k], b = ks[(k + 1) % 3];
      if (a === b) continue;
      edges.set(`${a}>${b}`, (edges.get(`${a}>${b}`) ?? 0) + 1);
    }
  }
  for (const [edge, count] of edges) {
    const [a, b] = edge.split(">");
    expect(count, `${label} mesh edge ${edge}`).toBe(1);
    expect(edges.get(`${b}>${a}`), `${label} mesh twin ${edge}`).toBe(1);
  }
  expect(vol6 / 6, `${label} mesh positive volume`).toBeGreaterThan(0);
}

describe("gemstone shape", () => {
  it("builds closed, watertight, strictly planar polyhedra for every faceted cut (flat back, full, and stretched)", () => {
    const faceted: GemCut[] = ["round", "emerald", "princess", "pear", "marquise"];
    for (const cut of faceted) {
      for (const flatBack of [true, false]) {
        for (const dims of [
          gemstoneDefaultDimensions(cut),
          { width: 22, depth: 11, height: 9 },
          { width: 8, depth: 24, height: 4 },
        ]) {
          const spec = { ...dims, gemCut: cut, gemFlatBack: flatBack };
          const faces = gemstoneFaces(spec);
          expect(faces, `${cut} flatBack=${flatBack}`).not.toBeNull();
          assertClosedWatertightFaces(faces!, `${cut} flatBack=${flatBack} ${dims.width}x${dims.depth}x${dims.height}`);
          const geom = createGemstoneGeometry(spec);
          assertClosedBufferGeometry(geom, dims.width, dims.height, dims.depth, `${cut} flatBack=${flatBack}`);
        }
      }
    }
  });

  it("builds a closed smooth cabochon mesh matching its bounding frame (round and oval)", () => {
    for (const dims of [
      { width: 10, depth: 10, height: 6 },
      { width: 14, depth: 20, height: 5 },
    ]) {
      expect(gemstoneFaces({ ...dims, gemCut: "cabochon" })).toBeNull();
      const geom = createGemstoneGeometry({ ...dims, gemCut: "cabochon", gemGirdle: 0.6 });
      assertClosedBufferGeometry(geom, dims.width, dims.height, dims.depth, `cabochon ${dims.width}x${dims.depth}x${dims.height}`);
    }
  });

  it("stays closed and planar at extreme parameter bounds", () => {
    for (const cut of GEM_CUTS) {
      for (const spec of [
        { width: 10, depth: 10 * GEM_CUT_ASPECT[cut], height: 6, gemCut: cut, gemTable: 0.1, gemCrown: 0.05, gemGirdle: 0.01, gemFlatBack: false },
        { width: 10, depth: 10 * GEM_CUT_ASPECT[cut], height: 6, gemCut: cut, gemTable: 0.99, gemCrown: 0.95, gemGirdle: 99, gemFlatBack: false },
        { width: 10, depth: 10 * GEM_CUT_ASPECT[cut], height: 0.3, gemCut: cut, gemGirdle: 0.4, gemFlatBack: true },
      ]) {
        const layout = gemstoneLayout(spec);
        expect(layout.girdle).toBeGreaterThan(0);
        expect(layout.crownHeight).toBeGreaterThan(0);
        if (!layout.flatBack) expect(layout.pavilionHeight).toBeGreaterThan(0);
        const faces = gemstoneFaces(spec);
        if (faces) assertClosedWatertightFaces(faces, `${cut} extreme`);
        const geom = createGemstoneGeometry(spec);
        assertClosedBufferGeometry(geom, layout.width, layout.height, layout.depth, `${cut} extreme`);
      }
    }
  });

  it("starts elongated cuts with matching aspect ratios and adjusts depth when switching cuts", () => {
    expect(gemstoneDefaultDimensions("round")).toEqual({ width: 10, depth: 10, height: 6 });
    expect(gemstoneDefaultDimensions("emerald")).toEqual({ width: 10, depth: 14, height: 6 });
    expect(gemstoneDefaultDimensions("pear")).toEqual({ width: 10, depth: 15, height: 6 });
    expect(gemstoneDefaultDimensions("marquise")).toEqual({ width: 10, depth: 20, height: 6 });

    expect(gemstoneSizeForCut("round", "emerald", 10, 10)).toEqual({ width: 10, depth: 14 });
    expect(gemstoneSizeForCut("emerald", "marquise", 10, 14)).toEqual({ width: 10, depth: 20 });
    expect(gemstoneSizeForCut("marquise", "round", 10, 20)).toEqual({ width: 10, depth: 10 });
  });

  it("round-trips through .lyl, saved defaults, Scale by percent, and reports exact STEP support", async () => {
    const asset = toolbarShapeAssets.find((item) => item.kind === "gemstone");
    expect(asset).toBeDefined();
    const shape = makeShapeFromAsset(asset!, undefined, {
      gemCut: "pear",
      gemTable: 0.62,
      gemCrown: 0.35,
      gemGirdle: 0.6,
      gemFlatBack: false,
    });
    expect(shape.kind).toBe("gemstone");
    expect(shape.width).toBe(10);
    expect(shape.depth).toBe(15);
    expect(shape.height).toBe(6);
    expect(stepSourceForShape(shape)).toBe("profile");

    const saved = shapeDefaultsFromShape(shape);
    expect(saved).toMatchObject({
      gemCut: "pear",
      gemTable: 0.62,
      gemCrown: 0.35,
      gemGirdle: 0.6,
      gemFlatBack: false,
    });

    // .lyl project round-trip
    const lyl = await exportLylProject({
      projectName: "Gem Test",
      shapes: [shape],
      notes: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      assets: [],
      customFonts: [],
    });
    const parsed = await importLylProject(lyl);
    expect(parsed.shapes).toHaveLength(1);
    const restored = parsed.shapes[0] as WorkplaneShape;
    expect(restored.kind).toBe("gemstone");
    expect(restored.gemCut).toBe("pear");
    expect(restored.gemTable).toBe(0.62);
    expect(restored.gemCrown).toBe(0.35);
    expect(restored.gemGirdle).toBe(0.6);
    expect(restored.gemFlatBack).toBe(false);

    // Scale by percent scales girdle with height
    const scaled = scaleShapesByPercent([shape], 200, "each", () => 500);
    expect(scaled.ok).toBe(true);
    if (scaled.ok) {
      expect(scaled.patches[0].patch.height).toBeCloseTo(12, 4);
      expect(scaled.patches[0].patch.gemGirdle).toBeCloseTo(1.2, 4);
    }

    // Default fields sanity
    expect(DEFAULT_GEM_CUT).toBe("round");
    expect(DEFAULT_GEM_TABLE).toBe(0.57);
    expect(DEFAULT_GEM_CROWN).toBe(0.3);
    expect(DEFAULT_GEM_GIRDLE).toBe(0.4);
    expect(DEFAULT_GEM_FLAT_BACK).toBe(true);
    expect(MIN_GEM_GIRDLE).toBe(0.2);
  });
});
