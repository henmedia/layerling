import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { mcpPolygonTrapezohedronPatch } from "@/lib/mcpShapeSettings";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { meshForShape } from "@/lib/editorMeshCore";
import { regularPolygonAspect, polygonFlatAngle } from "@/lib/regularPolygonFootprint";
import { trapezohedronSizeForSides } from "@/lib/trapezohedronShape";

const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function meshVolume(shape: ReturnType<typeof canonicalizeShape>) {
  const mesh = meshForShape(shape);
  let vol6 = 0;
  for (const [i0, i1, i2] of mesh.faces) {
    const v0 = mesh.vertices[i0], v1 = mesh.vertices[i1], v2 = mesh.vertices[i2];
    vol6 += v0[0] * (v1[1] * v2[2] - v1[2] * v2[1])
      + v0[1] * (v1[2] * v2[0] - v1[0] * v2[2])
      + v0[2] * (v1[0] * v2[1] - v1[1] * v2[0]);
  }
  return Math.abs(vol6) / 6;
}

describe("Audit gp8-04: MCP update_object keeps equal sides on polygon and trapezohedron", () => {
  it("scales polygon width/depth when sides or polygonFlat changes without explicit size", () => {
    const polyAsset = toolbarShapeAssets.find((a) => a.kind === "polygon")!;
    const base = makeShapeFromAsset(polyAsset, { x: 0, z: 0, elevation: 0 });
    const patchSides = mcpPolygonTrapezohedronPatch(base, { sides: 3 }, { sides: 3 });
    const updated = canonicalizeShape({ ...base, sides: 3, ...patchSides });
    const aspect3 = regularPolygonAspect(3, polygonFlatAngle(3, false));
    const aspect6 = regularPolygonAspect(6, polygonFlatAngle(6, false));
    expect(shapeWidth(updated)).toBeCloseTo((shapeWidth(base) / aspect6.width) * aspect3.width, 4);
    expect(shapeDepth(updated)).toBeCloseTo((shapeDepth(base) / aspect6.depth) * aspect3.depth, 4);
    expect(meshVolume(updated)).toBeCloseTo(2598.08, 1);

    const patchFlat = mcpPolygonTrapezohedronPatch(base, { polygonFlat: true }, { polygonFlat: true });
    const rotated = canonicalizeShape({ ...base, ...patchFlat });
    expect(shapeWidth(rotated)).toBeCloseTo(shapeDepth(base), 4);
    expect(shapeDepth(rotated)).toBeCloseTo(shapeWidth(base), 4);
    expect(meshVolume(rotated)).toBeCloseTo(meshVolume(base), 1);

    // Explicit width/depth/size overrides automatic aspect follow
    expect(mcpPolygonTrapezohedronPatch(base, { sides: 3, width: 30 }, { sides: 3, width: 30 })).toEqual({});

    // Turned into a roof profile, or a roof already: width and depth are its own measures.
    expect(mcpPolygonTrapezohedronPatch(base, { polygonRoof: true, sides: 3, polygonFlat: false }, { polygonRoof: true })).toEqual({});
    expect(mcpPolygonTrapezohedronPatch({ ...base, polygonRoof: true, sides: 3 }, { sides: 6 }, { sides: 6 })).toEqual({});
  });

  it("scales trapezohedron footprint when sides changes without explicit size", () => {
    const trapAsset = toolbarShapeAssets.find((a) => a.kind === "trapezohedron")!;
    const base = makeShapeFromAsset(trapAsset, { x: 0, z: 0, elevation: 0 });
    const patch = mcpPolygonTrapezohedronPatch(base, { sides: 3 }, { sides: 3 });
    const expected = trapezohedronSizeForSides(5, 3, shapeWidth(base), shapeDepth(base), 0.01);
    expect(patch.width).toBeCloseTo(expected.width, 4);
    expect(patch.depth).toBeCloseTo(expected.depth, 4);
    expect(editorSource).toContain("mcpPolygonTrapezohedronPatch(target, patch, params)");
  });

  it("normalizes trapezohedronTopFlat and trapezohedronBottomFlat via MCP update_object", () => {
    const trapAsset = toolbarShapeAssets.find((a) => a.kind === "trapezohedron")!;
    const base = makeShapeFromAsset(trapAsset, { x: 0, z: 0, elevation: 0 });
    const patch = mcpPolygonTrapezohedronPatch(
      base,
      { trapezohedronTopFlat: 55, trapezohedronBottomFlat: 120 },
      { trapezohedronTopFlat: 55, trapezohedronBottomFlat: 120 },
    );
    expect(patch.trapezohedronTopFlat).toBe(55);
    expect(patch.trapezohedronBottomFlat).toBe(100);
    const updated = canonicalizeShape({ ...base, ...patch });
    expect(meshVolume(updated)).toBeGreaterThan(meshVolume(base));
  });
});
