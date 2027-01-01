import { describe, expect, it } from "vitest";
import {
  clearPaintedMeshCache,
  fillStrokesThatPaint,
  forgetPaintFillAreas,
  paintFillArea,
  paintStrokeAt,
  paintedBodyMesh,
} from "@/lib/paintMesh";
import { DEFAULT_PAINT_TOOL } from "@/lib/paint";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { MeshData, WorkplaneShape } from "@/types/layerling";

/** Builds a closed faceted prism with `facets * subPerFacet * heightSegs * 2 + facets * subPerFacet * 2` triangles. */
function makeFacetedPrism(facets: number, subPerFacet: number, heightSegs: number, radius = 20, height = 40): MeshData {
  const radial = facets * subPerFacet;
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (let j = 0; j <= heightSegs; j++) {
    const y = (j / heightSegs) * height;
    for (let f = 0; f < facets; f++) {
      const a0 = (f / facets) * Math.PI * 2;
      const a1 = ((f + 1) / facets) * Math.PI * 2;
      const x0 = Math.cos(a0) * radius, z0 = Math.sin(a0) * radius;
      const x1 = Math.cos(a1) * radius, z1 = Math.sin(a1) * radius;
      for (let s = 0; s < subPerFacet; s++) {
        const t = s / subPerFacet;
        vertices.push([x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t]);
      }
    }
  }
  const bottomCenter = vertices.length;
  vertices.push([0, 0, 0]);
  const topCenter = vertices.length;
  vertices.push([0, height, 0]);
  for (let j = 0; j < heightSegs; j++) {
    const row0 = j * radial;
    const row1 = (j + 1) * radial;
    for (let i = 0; i < radial; i++) {
      const iNext = (i + 1) % radial;
      faces.push([row0 + i, row1 + iNext, row0 + iNext], [row0 + i, row1 + i, row1 + iNext]);
    }
  }
  for (let i = 0; i < radial; i++) {
    const iNext = (i + 1) % radial;
    faces.push([bottomCenter, i, iNext]);
  }
  const topRow = heightSegs * radial;
  for (let i = 0; i < radial; i++) {
    const iNext = (i + 1) % radial;
    faces.push([topCenter, topRow + iNext, topRow + i]);
  }
  return { name: "faceted-prism", vertices, faces };
}

function meshShape(id: string, mesh: MeshData): WorkplaneShape {
  const positions: number[] = [];
  for (const [a, b, c] of mesh.faces) {
    positions.push(...mesh.vertices[a], ...mesh.vertices[b], ...mesh.vertices[c]);
  }
  return canonicalizeShape({
    id,
    name: id,
    kind: "mesh",
    x: 0,
    z: 0,
    width: 40,
    height: 40,
    depth: 40,
    rotation: 0,
    color: "#cccccc",
    importedMesh: {
      positions,
      baseWidth: 40,
      baseHeight: 40,
      baseDepth: 40,
      triangleCount: mesh.faces.length,
      sourceFormat: "stl",
    },
  });
}

describe("audit gp54-01: FillGrid spatial lookup matches paintedBodyMesh on meshes >= 4096 faces", () => {
  it("finds identical fill areas and filtered strokes on a 6,000+ triangle faceted prism", () => {
    forgetPaintFillAreas();
    clearPaintedMeshCache();
    // 12 facets * 5 sub * 50 heightSegs * 2 + 120 caps = 6,120 triangles (triggers FillGrid).
    const mesh = makeFacetedPrism(12, 5, 50);
    expect(mesh.faces.length).toBeGreaterThanOrEqual(4096);
    const shape = meshShape("grid-prism", mesh);

    const sampleAt = (f: number, y = 20) => {
      const a = ((f + 0.5) / 12) * Math.PI * 2;
      const r = 20 * Math.cos(Math.PI / 12);
      return {
        point: { x: Math.cos(a) * r, y, z: Math.sin(a) * r },
        normal: { x: Math.cos(a), y: 0, z: Math.sin(a) },
      };
    };

    // Each side facet has 5 * 50 * 2 = 500 triangles (1500 face indices).
    for (let f = 0; f < 12; f++) {
      const s = sampleAt(f);
      const area = paintFillArea(shape, s.point, s.normal, 20);
      expect(area).not.toBeNull();
      expect(area!.faces.length).toBe(500 * 3);
      // Same area again returns the exact cached object.
      expect(paintFillArea(shape, sampleAt(f, 10).point, s.normal, 20)).toBe(area);
    }

    // Top cap (large fan triangles in overflow) has 60 triangles.
    const topCap = paintFillArea(shape, { x: 0, y: 40, z: 0 }, { x: 0, y: 1, z: 0 }, 20);
    expect(topCap).not.toBeNull();
    expect(topCap!.faces.length).toBe(60 * 3);

    // Point far outside reach returns null.
    expect(paintFillArea(shape, { x: 200, y: 20, z: 0 }, { x: 1, y: 0, z: 0 }, 20)).toBeNull();

    // fillStrokesThatPaint matches paintedBodyMesh (which uses linear seedFace without FillGrid).
    const strokes = [
      paintStrokeAt(shape, sampleAt(0).point, sampleAt(0).normal, { ...DEFAULT_PAINT_TOOL, mode: "fill", angle: 20, color: "#e03131" }),
      paintStrokeAt(shape, sampleAt(0, 30).point, sampleAt(0, 30).normal, { ...DEFAULT_PAINT_TOOL, mode: "fill", angle: 20, color: "#e03131" }),
      paintStrokeAt(shape, sampleAt(3).point, sampleAt(3).normal, { ...DEFAULT_PAINT_TOOL, mode: "fill", angle: 20, color: "#e03131" }),
      paintStrokeAt(shape, { x: 200, y: 20, z: 0 }, { x: 1, y: 0, z: 0 }, { ...DEFAULT_PAINT_TOOL, mode: "fill", angle: 20, color: "#e03131" }),
    ];
    const kept = fillStrokesThatPaint(shape, strokes);
    expect(kept).toHaveLength(2);
    const painted = paintedBodyMesh({ ...shape, paint: kept });
    expect(painted).not.toBeNull();
    expect(painted!.colors.filter((c) => c === "#e03131")).toHaveLength(1000);
  });
});
