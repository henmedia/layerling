import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { hasMissingGrade2BrailleCells } from "@/lib/brailleEdit";
import {
  exportBundleOriginOf,
  exportPatternPairOf,
  groupedShape,
  splitShapesByPlane,
  visibleExportShapes,
} from "@/lib/editorBooleans";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeAsset(id: string, x = 0, z = 0, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((a) => a.id === id)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x, z, elevation: 0 }), ...extra });
}

function makeBundle(parts: WorkplaneShape[], name = "bundle", extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const g = groupedShape(parts, { name, groupOperation: "bundle" });
  return canonicalizeShape({ ...g, groupOperation: "bundle", ...extra });
}

function stretchShape(shape: WorkplaneShape, sx: number, sy: number, sz: number): WorkplaneShape {
  const w = shapeWidth(shape) * sx;
  const h = shape.height * sy;
  const d = shapeDepth(shape) * sz;
  return canonicalizeShape({ ...shape, width: w, height: h, depth: d, size: Math.max(w, d) });
}

function signedVolume(mesh: MeshData): number {
  let vol = 0;
  for (const [a, b, c] of mesh.faces) {
    const v0 = mesh.vertices[a]!;
    const v1 = mesh.vertices[b]!;
    const v2 = mesh.vertices[c]!;
    vol +=
      (v0[0] * (v1[1] * v2[2] - v1[2] * v2[1]) +
        v0[1] * (v1[2] * v2[0] - v1[0] * v2[2]) +
        v0[2] * (v1[0] * v2[1] - v1[1] * v2[0])) /
      6;
  }
  return vol;
}

function countLeakedOrigins(shapes: readonly WorkplaneShape[]): number {
  let count = 0;
  for (const shape of shapes) {
    if (exportBundleOriginOf(shape) !== undefined) count += 1;
    if (shape.groupedShapes?.length) count += countLeakedOrigins(shape.groupedShapes);
  }
  return count;
}

describe("audit gp48-48: exportBundleOrigin scoping and resized bundle fast path", () => {
  it("omits exportBundleOrigin on non-keepExact visibleExportShapes while keeping exportPatternPair", () => {
    const bundle = stretchShape(
      makeBundle([makeAsset("tube", -15, 0), makeAsset("box", 15, 0)], "textured", {
        surfaceTexture: { pattern: "stripes", depth: 0.6, scale: 4, patternPart: true } as WorkplaneShape["surfaceTexture"],
      }),
      1.3,
      1.0,
      0.8,
    );
    const { visible } = visibleExportShapes([bundle]);
    expect(visible.length).toBe(2);
    for (const part of visible) {
      expect(exportBundleOriginOf(part)).toBeUndefined();
      expect(exportPatternPairOf(part)).toBe(bundle.id);
    }

    const { visible: exact } = visibleExportShapes([bundle], { keepExact: true });
    expect(exact.length).toBe(2);
    for (const part of exact) {
      expect(exportBundleOriginOf(part)).toBeDefined();
      expect(exportPatternPairOf(part)).toBe(bundle.id);
    }
  });

  it("does not leak exportBundleOrigin into scene parts returned by splitShapesByPlane on a resized bundle", async () => {
    const bundle = stretchShape(
      makeBundle([makeAsset("tube", -20, 0), makeAsset("tube", 20, 0)], "splitBundle"),
      1.3,
      1.3,
      1.3,
    );
    const outcome = await splitShapesByPlane(
      [bundle],
      { normal: [1, 0, 0], position: 0 },
      () => true,
      undefined,
      undefined,
      undefined,
      async (group, parts) => ({ ...group, groupedShapes: parts }),
    );
    expect(outcome.status).toBe("done");
    if (outcome.status === "done") {
      const allPieces = [...outcome.replacements.values()].flat();
      expect(allPieces.length).toBeGreaterThan(0);
      expect(countLeakedOrigins(allPieces)).toBe(0);
    }
  });

  it("keeps unrotated boxes parametric and exact under uneven bundle stretch", () => {
    const bundle = stretchShape(
      makeBundle([makeAsset("box", -15, 0), makeAsset("box", 15, 0)], "unevenBoxes"),
      1.4,
      1.0,
      0.7,
    );
    const { visible } = visibleExportShapes([bundle]);
    expect(visible.map((s) => s.kind)).toEqual(["box", "box"]);
    expect(countLeakedOrigins(visible)).toBe(0);
    const shownVol = signedVolume(meshForShape(bundle));
    const expVol = visible.reduce((sum, s) => sum + signedVolume(meshForShape(s)), 0);
    expect(Math.abs(expVol - shownVol) / shownVol).toBeLessThan(1e-6);
  });

  it("backfills Grade 2 Braille before visibleExportShapes in all four export paths", () => {
    const g2 = makeAsset("braille", 0, 0, { brailleText: "and", brailleGrade: "grade2", brailleCells: undefined });
    const resized = stretchShape(makeBundle([g2, makeAsset("box", 60, 0)], "brailleBundle"), 1.5, 1.5, 1.5);
    expect(hasMissingGrade2BrailleCells([resized])).toBe(true);
    // visibleExportShapes bakes deviating resized braille into a mesh, so backfill must run before it.
    expect(hasMissingGrade2BrailleCells(visibleExportShapes([resized]).visible)).toBe(false);

    const src = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const blocks: Array<[string, string]> = [
      ["const scoped = ids.length ? selectionExportShapes", 'if (format === "step")'],
      ["let rawExportInput = source.shapes;", "const exportable = sourceShapes.filter"],
      ["const buildDrawing = useCallback", "const { generateDrawing } ="],
      ["const exportStepDesign = useCallback", "if (sourceShapes.length === 0 && hiddenNote)"],
    ];
    for (const [start, end] of blocks) {
      const s = src.indexOf(start);
      expect(s).toBeGreaterThan(-1);
      const e = src.indexOf(end, s + start.length);
      expect(e).toBeGreaterThan(s);
      const block = src.slice(s, e);
      const fillAt = block.indexOf("fillMissingGrade2BrailleCells");
      const expandAt = block.indexOf("visibleExportShapes");
      expect(fillAt).toBeGreaterThan(-1);
      expect(expandAt).toBeGreaterThan(fillAt);
    }
  });
});
