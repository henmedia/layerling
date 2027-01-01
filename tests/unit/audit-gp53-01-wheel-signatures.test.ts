import { describe, expect, it } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import { shapeGeometrySignature, tapeShapeTopologyText } from "@/components/workplane/viewportShapeObjects";
import { WHEEL_KEYS } from "@/lib/modelWheel";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp53-01: wheel signatures and equality", () => {
  it("detects changes to every wheel setting in signatures and equality", () => {
    const tyreAsset = toolbarShapeAssets.find((a) => a.kind === "tyre")!;
    const rimAsset = toolbarShapeAssets.find((a) => a.kind === "rim")!;
    const tyre = makeShapeFromAsset(tyreAsset, { x: 0, z: 0, elevation: 0 });
    const rim = makeShapeFromAsset(rimAsset, { x: 0, z: 0, elevation: 0 });

    expect(workplaneShapesEqual(tyre, { ...tyre })).toBe(true);
    expect(workplaneShapesEqual(rim, { ...rim })).toBe(true);
    expect(shapeGeometrySignature(tyre)).toBe(shapeGeometrySignature({ ...tyre }));
    expect(tapeShapeTopologyText(tyre)).toBe(tapeShapeTopologyText({ ...tyre }));
    expect(shapeGeometrySignature(rim)).toBe(shapeGeometrySignature({ ...rim }));
    expect(tapeShapeTopologyText(rim)).toBe(tapeShapeTopologyText({ ...rim }));

    for (const key of WHEEL_KEYS) {
      const target = key.startsWith("rim") ? rim : tyre;
      const current = target[key];
      const nextValue = typeof current === "boolean"
        ? !current
        : typeof current === "number"
          ? current + 1
          : typeof current === "string"
            ? `${current}x`
            : "changed";
      const modified = { ...target, [key]: nextValue } as WorkplaneShape;
      expect(workplaneShapesEqual(target, modified), `equal for ${key}`).toBe(false);
      expect(shapeGeometrySignature(modified), `sig for ${key}`).not.toBe(shapeGeometrySignature(target));
      expect(tapeShapeTopologyText(modified), `tape for ${key}`).not.toBe(tapeShapeTopologyText(target));
    }
  });

  it("omits wheel payload for non-wheel shapes", () => {
    for (const kind of ["box", "gear", "thread", "gridfinity"] as const) {
      const asset = toolbarShapeAssets.find((a) => a.kind === kind)!;
      const shape = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
      expect(shapeGeometrySignature(shape)).not.toContain("wheelPreset");
      expect(tapeShapeTopologyText(shape)).not.toContain("wheelPreset");
      expect(workplaneShapesEqual(shape, { ...shape })).toBe(true);
    }
  });
});
