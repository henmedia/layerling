import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import type { ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierHirthForShape, cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { hirthPartSolid } from "@/lib/hirthSolid";
import { createHirthGeometry, hirthMeasures, hirthSurfaceY } from "@/lib/hirthGeometry";
import { createPulleyGeometry, pulleyMeasures } from "@/lib/pulleyGeometry";
import { gearShaftBore, gearSettings } from "@/lib/gearGeometry";
import { shaftBoreCutter } from "@/lib/shaftBoreSolid";
import { shaftBore, shaftBoreArea, shaftBoreRadiusAt, type ShaftBore } from "@/lib/shaftBore";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { cad, gear, placer, displayMesh as gearMesh, body as gearBody } from "./helpers/gearHarness";
import type { Vec3 } from "./helpers/gearHarness";

/*
 * The bore for a motor shaft (Discussion #2436) in the exact bodies of the pulley, the gears and the Hirth
 * joint, against their display meshes: the flats leave exactly the material between them and the round bore,
 * no more and no less, and stand on +x as the mesh draws them.
 */

function placed(shape: WorkplaneShape, geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = flat.getAttribute("position");
  const place = placer(shape);
  const vertices: Vec3[] = [];
  for (let i = 0; i < position.count; i += 1) vertices.push(place(position.getX(i), position.getY(i), position.getZ(i)));
  const faces: Vec3[] = [];
  const flip = [shape.mirrorX, shape.mirrorY, shape.mirrorZ].filter(Boolean).length % 2 === 1;
  for (let i = 0; i + 2 < vertices.length; i += 3) faces.push(flip ? [i, i + 2, i + 1] : [i, i + 1, i + 2]);
  return cadProfileExpectation(vertices, faces);
}

function place(local: ShapeHandle, transform: number[] | undefined) {
  return !transform ? local : cadTransformRequiresGeneralTransform(transform) ? cad.generalTransform(local, transform) : cad.transform(local, transform);
}

function pulley(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "p", name: "Pulley", kind: "pulley", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0,
    width: 1, depth: 1, size: 1, height: 1,
    teeth: 20, pulleyBeltWidth: 7, pulleyFlange: 1, pulleyFlangeRise: 1.5, pulleyHubHeight: 6, pulleyHubDiameter: 12, centerHoleSize: 5,
    ...extra,
  } as WorkplaneShape);
}

function pulleyBody(shape: WorkplaneShape) {
  const part = cadModifierProfileForShape(shape)!;
  return place(profileExtrusionSolid(cad, part), part.transform);
}

function hirth(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "h", name: "Hirth", kind: "hirth", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0,
    width: 40, depth: 40, size: 40, height: 10, teeth: 24, toothSize: 2.6, centerHoleSize: 10,
    ...extra,
  } as WorkplaneShape;
}

function hirthBody(shape: WorkplaneShape) {
  const part = cadModifierHirthForShape(shape)!;
  return place(hirthPartSolid(cad, part), part.transform);
}

/** The material between a bore's flats and its round wall: the area the flats keep, in the shape's frame. */
function flatsArea(bore: ShaftBore) {
  return Math.PI * bore.radius ** 2 - shaftBoreArea(bore);
}

/** Under the Hirth joint's toothed top, the volume over the flats' material: summed on a fine grid. */
function hirthFlatsVolume(shape: WorkplaneShape) {
  const m = hirthMeasures(shape, shape.width, shape.depth ?? shape.width);
  const bore = m.bore!;
  const step = bore.radius / 400;
  let total = 0;
  for (let x = -bore.radius + step / 2; x < bore.radius; x += step) {
    for (let z = -bore.radius + step / 2; z < bore.radius; z += step) {
      const r = Math.hypot(x, z);
      if (r >= bore.radius || r < shaftBoreRadiusAt(bore, Math.atan2(z, x))) continue;
      total += Math.min(m.height, hirthSurfaceY(m, x, z)) * step * step;
    }
  }
  return total;
}

describe("a bore for a motor shaft in the exact bodies (Discussion #2436)", () => {
  it.each<[string, Partial<WorkplaneShape>]>([
    ["pulley with a D bore for a NEMA 17", { boreForm: "d", boreFlat: 4.5 }],
    ["pulley with a double D bore for a 28BYJ-48", { boreForm: "doubleD", boreFlat: 3 }],
    ["pulley with a D bore and clearance", { boreForm: "d", boreFlat: 4.5, boreClearance: 0.15 }],
    ["pulley with a D bore, turned, tipped and mirrored", { boreForm: "d", boreFlat: 4.5, rotation: 30, rotationX: 90, mirrorX: true, x: 5 }],
  ])("builds the %s as drawn", (_name, extra) => {
    const shape = pulley(extra);
    const solid = pulleyBody(shape);
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.getSubShapes(solid, "solid").length).toBe(1);
    expect(cadProfileSolidMismatch(cad, solid, placed(shape, createPulleyGeometry(shape)))).toBeNull();
    const m = pulleyMeasures(shape);
    const round = pulleyBody(pulley({ ...extra, boreForm: undefined, boreFlat: undefined }));
    expect(cad.getVolume(solid) - cad.getVolume(round)).toBeCloseTo(m.height * flatsArea(m.bore!), 4);
  });

  it.each<[string, Partial<WorkplaneShape>]>([
    ["helical gear", {}],
    ["herringbone gear", { gearType: "herringbone" }],
    ["bevel gear", { gearType: "bevel" }],
    ["involute spur gear", { gearType: "spur", width: 28, depth: 28, size: 28, gearProfile: "involute", gearPressureAngle: 20, gearBacklash: 0.2 }],
    ["round spur gear", { gearType: "spur", width: 26.4, depth: 26.4, size: 26.4, gearProfile: "round", gearBacklash: 0.2 }],
    ["involute helical gear, turned and mirrored", { width: 28, depth: 28, size: 28, gearProfile: "involute", gearPressureAngle: 20, gearBacklash: 0.2, helixAngle: 20, rotation: 30, mirrorZ: true }],
  ])("builds a %s with a D and a double D bore as drawn", (_name, extra) => {
    for (const bore of [{ boreForm: "d" as const, boreFlat: 5.4 }, { boreForm: "doubleD" as const, boreFlat: 4, boreClearance: 0.1 }]) {
      const shape = gear({ centerHoleSize: 6, ...extra, ...bore });
      const solid = gearBody(shape);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getSubShapes(solid, "solid").length).toBe(1);
      expect(cadProfileSolidMismatch(cad, solid, gearMesh(shape))).toBeNull();
      const cut = gearShaftBore(shape, shape.width, shape.depth ?? shape.width, gearSettings(shape))!;
      const round = gearBody(gear({ centerHoleSize: 6, ...extra, boreClearance: bore.boreClearance }));
      expect(cad.getVolume(solid) - cad.getVolume(round)).toBeCloseTo(shape.height * flatsArea(cut), 3);
    }
  });

  it.each<[string, Partial<WorkplaneShape>]>([
    ["Hirth joint", {}],
    ["Hirth joint on an oval footprint", { width: 50, depth: 30, size: 50 }],
    ["Hirth joint with saw teeth", { hirthSteepFlank: 90 }],
  ])("builds a %s with a D and a double D bore as drawn", (_name, extra) => {
    for (const bore of [{ boreForm: "d" as const, boreFlat: 8 }, { boreForm: "doubleD" as const, boreFlat: 6, boreClearance: 0.2 }]) {
      const shape = hirth({ ...extra, ...bore });
      const solid = hirthBody(shape);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getSubShapes(solid, "solid").length).toBe(1);
      expect(cadProfileSolidMismatch(cad, solid, placed(shape, createHirthGeometry(shape.width, shape.height, shape.depth ?? shape.width, shape)))).toBeNull();
      const round = hirthBody(hirth({ ...extra, boreClearance: bore.boreClearance }));
      const added = cad.getVolume(solid) - cad.getVolume(round);
      expect(Math.abs(added - hirthFlatsVolume(shape)) / added).toBeLessThan(0.01);
    }
  });

  // Splined for a servo's shaft (Discussion #1681): grooves with room between them, and ones down to a point.
  it.each<[string, Partial<WorkplaneShape>]>([
    ["25 splines", { centerHoleSize: 5.92, boreForm: "spline", boreFlat: 5.32, boreTeeth: 25 }],
    ["25 splines with clearance", { centerHoleSize: 5.92, boreForm: "spline", boreFlat: 5.32, boreTeeth: 25, boreClearance: 0.1 }],
    ["splines down to points", { centerHoleSize: 5.92, boreForm: "spline", boreFlat: 5.32, boreTeeth: 25, boreClearance: 0.2 }],
  ])("builds the gears, pulleys and the Hirth joint with %s as drawn", (_name, bore) => {
    const one = (solid: Parameters<typeof cad.isValid>[0]) => {
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getSubShapes(solid, "solid").length).toBe(1);
    };
    for (const extra of [{}, { gearType: "herringbone" }, { gearType: "bevel" }, { gearType: "spur", gearProfile: "involute", gearPressureAngle: 20 }, { gearType: "spur", gearProfile: "round", gearBacklash: 0.2 }] as Array<Partial<WorkplaneShape>>) {
      const shape = gear({ ...extra, ...bore });
      const solid = gearBody(shape);
      one(solid);
      expect(cadProfileSolidMismatch(cad, solid, gearMesh(shape))).toBeNull();
      const cut = gearShaftBore(shape, shape.width, shape.depth ?? shape.width, gearSettings(shape))!;
      const round = gearBody(gear({ ...extra, centerHoleSize: bore.centerHoleSize, boreClearance: bore.boreClearance }));
      expect(cad.getVolume(solid) - cad.getVolume(round)).toBeCloseTo(shape.height * flatsArea(cut), 3);
    }
    for (const extra of [{}, { pulleyGroove: "v" }, { pulleyGroove: "round" }] as Array<Partial<WorkplaneShape>>) {
      const shape = pulley({ ...extra, ...bore });
      const solid = pulleyBody(shape);
      one(solid);
      expect(cadProfileSolidMismatch(cad, solid, placed(shape, createPulleyGeometry(shape)))).toBeNull();
      const round = pulleyBody(pulley({ ...extra, centerHoleSize: bore.centerHoleSize, boreClearance: bore.boreClearance }));
      const m = pulleyMeasures(shape);
      expect(cad.getVolume(solid) - cad.getVolume(round)).toBeCloseTo(m.height * flatsArea(m.bore!), 3);
    }
    const joint = hirth({ ...bore });
    const body = hirthBody(joint);
    one(body);
    expect(cadProfileSolidMismatch(cad, body, placed(joint, createHirthGeometry(joint.width, joint.height, joint.depth ?? joint.width, joint)))).toBeNull();
  });

  it("cuts a splined bore whose ridges are about to come to a point (Antigravity)", () => {
    for (const eps of [1e-9, 1e-8, 2e-7, 1e-6, 1e-4]) {
      const bore = shaftBore(5.92, { boreForm: "spline", boreFlat: 5.32, boreTeeth: 25, boreClearance: 1 }, 6.053869440964 - eps)!;
      const cutter = shaftBoreCutter(cad, bore.radius, bore.flat, 5);
      expect(cad.getVolume(cutter) / (7 * shaftBoreArea(bore))).toBeCloseTo(1, 5);
    }
  });
});
