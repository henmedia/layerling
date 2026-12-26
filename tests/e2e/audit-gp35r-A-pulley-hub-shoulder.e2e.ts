import { describe, expect, it } from "vitest";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { createPulleyGeometry, pulleyMeasures } from "@/lib/pulleyGeometry";
import { libraryShapeAssets, makeShapeFromAsset, type ShapeCustomization } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";
import { cad, placer, type Vec3 } from "./helpers/gearHarness";

const asset = (id: "pulley" | "ropePulley") => libraryShapeAssets.find((entry) => entry.id === id)!;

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

describe("GP35-RA: exact OCCT pulley stays one valid solid when bearing shoulder sits inside the hub", () => {
  const cases: Array<[string, "pulley" | "ropePulley", ShapeCustomization]> = [
    ["6001 GT2 fl=1 band=6 (exact depth)", "pulley", { teeth: 54, pulleyBeltWidth: 6, pulleyFlange: 1, pulleyHubHeight: 6, pulleyHubDiameter: 18, pulleyBearing: "6001" }],
    ["688 GT2 fl=0 band=5 (exact depth)", "pulley", { teeth: 32, pulleyBeltWidth: 5, pulleyFlange: 0, pulleyHubHeight: 4, pulleyHubDiameter: 12, pulleyBearing: "688" }],
    ["608 GT2 fl=1 band=5 (exact depth)", "pulley", { teeth: 44, pulleyBeltWidth: 5, pulleyFlange: 1, pulleyHubHeight: 5, pulleyHubDiameter: 14, pulleyBearing: "608" }],
    ["608 V fl=1 band=5 (exact depth)", "pulley", { pulleyGroove: "v", pulleyDiameter: 30, pulleyGrooveWidth: 5, pulleyGrooveDepth: 2, pulleyFlange: 1, pulleyHubHeight: 5, pulleyHubDiameter: 14, pulleyBearing: "608" }],
    ["625 V fl=0 band=5 (exact depth)", "pulley", { pulleyGroove: "v", pulleyDiameter: 24, pulleyGrooveWidth: 5, pulleyGrooveDepth: 2, pulleyFlange: 0, pulleyHubHeight: 4, pulleyHubDiameter: 10, pulleyBearing: "625" }],
    ["608 round fl=1 rope=5 (0.5mm web)", "ropePulley", { pulleyGroove: "round", pulleyDiameter: 30, pulleyRopeDiameter: 5, pulleyFlange: 1, pulleyHubHeight: 5, pulleyHubDiameter: 14, pulleyBearing: "608" }],
  ];

  for (const [label, id, custom] of cases) {
    it(label, () => {
      const shape = makeShapeFromAsset(asset(id), { x: 0, z: 0 }, custom);
      const { bearing, height } = pulleyMeasures(shape);
      const solid = exactBody(shape);
      try {
        expect(cad.isValid(solid)).toBe(true);
        const volume = cad.getVolume(solid);
        expect(Math.abs(meshVolume(shape) - volume) / volume).toBeLessThan(0.005);
        // Through-hole above the seat passes a smaller pin and stops a wider one.
        const from = bearing!.depth + 0.2;
        const to = height - 0.2;
        const pin = (radius: number) => cad.translate(cad.transform(cad.makeCylinder(radius, to - from), [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]), 0, from, 0);
        const innerPin = pin(bearing!.throughRadius - 0.01);
        const outerPin = pin(bearing!.throughRadius + 0.01);
        const seatWallPin = pin(bearing!.seatRadius + 0.4);
        const innerHit = cad.common(solid, innerPin);
        const outerHit = cad.common(solid, outerPin);
        const seatWallHit = cad.common(solid, seatWallPin);
        expect(Math.abs(cad.getVolume(innerHit))).toBeLessThan(1e-6);
        const ring = Math.PI * ((bearing!.throughRadius + 0.01) ** 2 - bearing!.throughRadius ** 2) * (to - from);
        expect(cad.getVolume(outerHit)).toBeCloseTo(ring, 3);
        const wallRing = Math.PI * ((bearing!.seatRadius + 0.4) ** 2 - bearing!.throughRadius ** 2) * (to - from);
        expect(cad.getVolume(seatWallHit)).toBeCloseTo(wallRing, 1);
        cad.release(innerPin);
        cad.release(outerPin);
        cad.release(seatWallPin);
        cad.release(innerHit);
        cad.release(outerHit);
        cad.release(seatWallHit);
      } finally {
        cad.release(solid);
      }
    });
  }
});
