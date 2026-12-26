import { describe, expect, it } from "vitest";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { createPulleyGeometry, PULLEY_BEARING_SPECS, pulleyMeasures } from "@/lib/pulleyGeometry";
import { libraryShapeAssets, makeShapeFromAsset, type ShapeCustomization } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";
import { cad, placer, type Vec3 } from "./helpers/gearHarness";

/* A new pulley's wider shoulder hole, drawn and exact: the same volume and a cylinder of that radius in the body. */

const asset = (id: string) => libraryShapeAssets.find((entry) => entry.id === id)!;

function meshVolume(shape: WorkplaneShape) {
  const position = createPulleyGeometry(shape).getAttribute("position");
  const place = placer(shape);
  const vertices: Vec3[] = [];
  for (let i = 0; i < position.count; i += 1) vertices.push(place(position.getX(i), position.getY(i), position.getZ(i)));
  return cadProfileExpectation(vertices, Array.from({ length: vertices.length / 3 }, (_, i): Vec3 => [3 * i, 3 * i + 1, 3 * i + 2])).volume;
}

function exactBody(shape: WorkplaneShape) {
  const part = cadModifierProfileForShape(shape)!;
  const local = profileExtrusionSolid(cad, part);
  return !part.transform ? local : cadTransformRequiresGeneralTransform(part.transform) ? cad.generalTransform(local, part.transform) : cad.transform(local, part.transform);
}

describe("a new pulley's shoulder is the same drawn and exact", () => {
  const grooves: Array<[string, string, ShapeCustomization]> = [
    ["GT2", "pulley", { teeth: 60, pulleyBeltWidth: 16 }],
    ["V", "pulley", { pulleyGroove: "v", pulleyDiameter: 40, pulleyGrooveWidth: 16 }],
    ["round", "ropePulley", { pulleyDiameter: 40, pulleyRopeDiameter: 14 }],
  ];
  for (const [groove, id, custom] of grooves) {
    for (const spec of PULLEY_BEARING_SPECS) {
      for (const pulleyBearingCount of [1, 2] as const) {
        it(`${groove}, ${spec.id}, ${pulleyBearingCount} bearing(s)`, () => {
          const shape = makeShapeFromAsset(asset(id), { x: 0, z: 0 }, { ...custom, pulleyBearing: spec.id, pulleyBearingCount });
          const { bearing, height } = pulleyMeasures(shape);
          const solid = exactBody(shape);
          expect(cad.isValid(solid)).toBe(true);
          const volume = cad.getVolume(solid);
          expect(Math.abs(meshVolume(shape) - volume) / volume).toBeLessThan(0.005);
          // Probe the hole between the seats: a pin just thinner passes, one just wider touches the shoulder.
          const from = bearing!.depth + 0.2;
          const to = (pulleyBearingCount === 2 ? height - bearing!.depth : height) - 0.2;
          const pin = (radius: number) => cad.translate(cad.transform(cad.makeCylinder(radius, to - from), [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]), 0, from, 0);
          expect(Math.abs(cad.getVolume(cad.common(solid, pin(bearing!.throughRadius - 0.01))))).toBeLessThan(1e-6);
          const ring = Math.PI * ((bearing!.throughRadius + 0.01) ** 2 - bearing!.throughRadius ** 2) * (to - from);
          expect(cad.getVolume(cad.common(solid, pin(bearing!.throughRadius + 0.01)))).toBeCloseTo(ring, 3);
        });
      }
    }
  }
});
