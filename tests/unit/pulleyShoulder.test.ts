import { describe, expect, it } from "vitest";
import { shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";
import { createPulleyGeometry, MIN_PULLEY_WALL, PULLEY_BEARING_SPECS, pulleyMeasures } from "@/lib/pulleyGeometry";
import { clipboardShape, libraryShapeAssets, makeShapeFromAsset, type ShapeCustomization } from "@/lib/shapeCatalog";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const pulley = libraryShapeAssets.find((entry) => entry.id === "pulley")!;
const ropePulley = libraryShapeAssets.find((entry) => entry.id === "ropePulley")!;

/** Shoulder of the inner ring (outside) and of the outer ring (inside) of each bearing, in mm, from the makers' data sheets. */
const RINGS: Record<string, { inner: number; outer: number }> = {
  623: { inner: 5.2, outer: 8.2 },
  625: { inner: 8.4, outer: 13.2 },
  688: { inner: 10.2, outer: 13.8 },
  608: { inner: 12.1, outer: 19.2 },
  6001: { inner: 17, outer: 24.7 },
};

const GROOVES: Array<[string, typeof pulley, ShapeCustomization]> = [
  ["GT2", pulley, { teeth: 60, pulleyBeltWidth: 16 }],
  ["V", pulley, { pulleyGroove: "v", pulleyDiameter: 40, pulleyGrooveWidth: 16 }],
  ["round", ropePulley, { pulleyDiameter: 40, pulleyRopeDiameter: 14 }],
];

function old(shape: WorkplaneShape): WorkplaneShape {
  const { pulleyV2: _dropped, ...rest } = shape;
  return canonicalizeShape(rest as WorkplaneShape);
}

/** The smallest radius of the mesh's corners at a height: the hole there. */
function holeRadius(shape: WorkplaneShape, y: number) {
  const position = createPulleyGeometry(shape).getAttribute("position");
  let radius = Infinity;
  for (let i = 0; i < position.count; i += 1) if (Math.abs(position.getY(i) - y) < 1e-4) radius = Math.min(radius, Math.hypot(position.getX(i), position.getZ(i)));
  return radius;
}

describe("the shoulder of a new pulley's bearing seat holds the outer ring only", () => {
  for (const spec of PULLEY_BEARING_SPECS) {
    for (const [groove, asset, custom] of GROOVES) {
      for (const pulleyBearingCount of [1, 2] as const) {
        for (const pulleyHubHeight of [0, 6]) {
          it(`${spec.id}, ${groove}, ${pulleyBearingCount} bearing(s), hub ${pulleyHubHeight}`, () => {
            const shape = makeShapeFromAsset(asset, { x: 0, z: 0 }, { ...custom, pulleyBearing: spec.id, pulleyBearingCount, pulleyHubHeight });
            expect(shape.pulleyV2).toBe(true);
            const m = pulleyMeasures(shape);
            expect(m.bearingFit).toBe("ok");
            expect(m.bearing!.hasShoulder).toBe(true);
            expect(m.bearing!.bothEnds).toBe(pulleyBearingCount === 2);
            const hole = 2 * m.bearing!.throughRadius;
            expect(hole).toBeGreaterThan(RINGS[spec.id].inner + 0.8);
            expect(hole).toBeLessThan(RINGS[spec.id].outer - 0.8);
            // The drawn mesh has that hole at the seat's end, and the hub keeps its wall round it.
            expect(holeRadius(shape, m.bearing!.depth)).toBeCloseTo(hole / 2, 4);
            if (pulleyHubHeight > 0) expect(m.hubRadius).toBeGreaterThanOrEqual(hole / 2 + MIN_PULLEY_WALL - 1e-9);
            // The box is the same with either shoulder.
            const before = old(shape);
            expect([before.width, before.depth, before.height]).toEqual([shape.width, shape.depth, shape.height]);
            expect(2 * pulleyMeasures(before).bearing!.throughRadius).toBe(spec.bore + 2);
          });
        }
      }
    }
  }

  it("a pulley saved before keeps its hole, also when it is edited, copied or given its bearing later", () => {
    const fresh = makeShapeFromAsset(pulley, { x: 0, z: 0 }, { teeth: 60, pulleyBearing: "608" });
    const saved = old(fresh);
    expect(saved.pulleyV2).toBeUndefined();
    expect(clipboardShape(saved)?.pulleyV2).toBeUndefined();
    expect(clipboardShape(fresh)?.pulleyV2).toBe(true);
    expect(pulleyMeasures(canonicalizeShape({ ...saved, teeth: 80, pulleyBearing: "6001" })).bearing!.throughRadius).toBe(7);
    expect(shapeGeometrySignature(saved)).not.toBe(shapeGeometrySignature(fresh));
    expect(workplaneShapesEqual(saved, fresh)).toBe(false);
  });
});
