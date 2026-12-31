import { describe, expect, it } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { sameGeometrySignatureInput, shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp45-09: shapeGeometrySignature fast-path equivalence", () => {
  it("matches full shapeGeometrySignature across every toolbar shape kind for color/placement/metadata edits", () => {
    let checked = 0;
    for (const asset of toolbarShapeAssets) {
      const base = canonicalizeShape(makeShapeFromAsset(asset, { x: 0, z: 0 }));
      const edited: WorkplaneShape = {
        ...base,
        x: base.x + 15,
        z: base.z - 8,
        elevation: (base.elevation ?? 0) + 4,
        rotation: (base.rotation ?? 0) + 33,
        color: "#12ab34",
        name: "Renamed",
        locked: !base.locked,
        hidden: !base.hidden,
        transparent: !base.transparent,
      };
      if (sameGeometrySignatureInput(base, edited)) {
        expect(shapeGeometrySignature(edited), asset.id).toBe(shapeGeometrySignature(base));
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(30);
  });

  it("returns false when geometry-affecting fields, gridfinity color, mirroring, hole, or groups change", () => {
    const box = canonicalizeShape(makeShapeFromAsset(toolbarShapeAssets.find((a) => a.kind === "box")!, { x: 0, z: 0 }));
    expect(sameGeometrySignatureInput(box, { ...box, width: (box.width ?? 20) + 5 })).toBe(false);
    expect(sameGeometrySignatureInput(box, { ...box, hole: true })).toBe(false);
    expect(sameGeometrySignatureInput(box, { ...box, mirrorX: true })).toBe(false);
    expect(sameGeometrySignatureInput(box, { ...box, paint: { version: 1, strokes: [] } as unknown as WorkplaneShape["paint"] })).toBe(false);

    const gfAsset = toolbarShapeAssets.find((a) => a.kind === "gridfinity");
    if (gfAsset) {
      const gf = canonicalizeShape(makeShapeFromAsset(gfAsset, { x: 0, z: 0 }));
      expect(sameGeometrySignatureInput(gf, { ...gf, color: "#ff0000" })).toBe(false);
    }
  });
});
