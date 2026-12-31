import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import type { ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierHirthForShape, cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { hirthPartSolid } from "@/lib/hirthSolid";
import { createHirthGeometry } from "@/lib/hirthGeometry";
import { createPulleyGeometry, pulleyMeasures } from "@/lib/pulleyGeometry";
import { gearSettings, gearShaftBore } from "@/lib/gearGeometry";
import { shaftBoreCutter } from "@/lib/shaftBoreSolid";
import { shaftBore, shaftBoreArea } from "@/lib/shaftBore";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { cad, gear, placer, displayMesh as gearMesh, body as gearBody } from "./helpers/gearHarness";
import type { Vec3 } from "./helpers/gearHarness";

/* A bore with a keyway in the exact bodies of the pulley, the gears and the Hirth joint, against their display meshes. */

const KEYS: Partial<WorkplaneShape>[] = [
  { boreForm: "keyway" },
  { boreForm: "keyway", boreClearance: 0.15, boreRotation: 50 },
  { boreForm: "keyway", boreKeyWidth: 3, boreFlat: 0.8 },
];

function placed(shape: WorkplaneShape, geometry: THREE.BufferGeometry) {
  const position = (geometry.index ? geometry.toNonIndexed() : geometry).getAttribute("position");
  const place = placer(shape);
  const vertices: Vec3[] = [];
  for (let i = 0; i < position.count; i += 1) vertices.push(place(position.getX(i), position.getY(i), position.getZ(i)));
  const faces: Vec3[] = [];
  for (let i = 0; i + 2 < vertices.length; i += 3) faces.push(shape.mirrorX ? [i, i + 2, i + 1] : [i, i + 1, i + 2]);
  return cadProfileExpectation(vertices, faces);
}

function place(local: ShapeHandle, transform: number[] | undefined) {
  return !transform ? local : cadTransformRequiresGeneralTransform(transform) ? cad.generalTransform(local, transform) : cad.transform(local, transform);
}

function checked(solid: ShapeHandle, mesh: ReturnType<typeof cadProfileExpectation>) {
  expect(cad.isValid(solid)).toBe(true);
  expect(cad.getSubShapes(solid, "solid").length).toBe(1);
  expect(cadProfileSolidMismatch(cad, solid, mesh)).toBeNull();
}

describe("a bore with a keyway in the exact bodies", () => {
  it("cuts exactly the bore's outline", () => {
    for (const fields of KEYS) {
      const bore = shaftBore(12, fields)!;
      const cutter = shaftBoreCutter(cad, bore.radius, bore.flat, 10);
      expect(cad.isValid(cutter)).toBe(true);
      expect(cad.getVolume(cutter)).toBeCloseTo(12 * shaftBoreArea(bore), 4);
      const box = cad.getBoundingBox(cutter);
      // The slot points to +x, turned towards +z.
      expect(box.xmax).toBeGreaterThan(-box.xmin + 0.1);
      expect(fields.boreRotation ? box.zmax + box.zmin > 0.1 : Math.abs(box.zmax + box.zmin) < 1e-3).toBe(true);
    }
  });

  it.each<[string, Partial<WorkplaneShape>]>([
    ["GT2 pulley", {}],
    ["HTD 5M pulley, turned, tipped and mirrored", { pulleyGroove: "htd5", teeth: 24, rotation: 30, rotationX: 90, mirrorX: true, x: 5 }],
    ["V-groove pulley", { pulleyGroove: "v", pulleyDiameter: 30 }],
    ["rope pulley with thrust rings", { pulleyGroove: "round", pulleyDiameter: 30, pulleyThrustRing: true }],
  ])("builds a %s as drawn", (_name, extra) => {
    for (const fields of KEYS) {
      const shape = canonicalizeShape({
        id: "p", name: "Pulley", kind: "pulley", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, width: 1, depth: 1, size: 1, height: 1,
        teeth: 40, pulleyBeltWidth: 7, pulleyFlange: 1, pulleyHubHeight: 6, pulleyHubDiameter: 18, centerHoleSize: 8, ...extra, ...fields,
      } as WorkplaneShape);
      const part = cadModifierProfileForShape(shape)!;
      const solid = place(profileExtrusionSolid(cad, part), part.transform);
      checked(solid, placed(shape, createPulleyGeometry(shape)));
      expect(pulleyMeasures(shape).bore?.flat?.keyway).toBeDefined();
    }
  });

  it.each<[string, Partial<WorkplaneShape>]>([
    ["helical gear", {}],
    ["herringbone gear", { gearType: "herringbone" }],
    ["bevel gear", { gearType: "bevel" }],
    ["involute spur gear", { gearType: "spur", width: 28, depth: 28, size: 28, gearProfile: "involute", gearPressureAngle: 20, gearBacklash: 0.2 }],
  ])("builds a %s as drawn", (_name, extra) => {
    for (const fields of KEYS) {
      const shape = gear({ centerHoleSize: 8, ...extra, ...fields });
      const solid = gearBody(shape);
      checked(solid, gearMesh(shape));
      const bore = gearShaftBore(shape, shape.width, shape.depth ?? shape.width, gearSettings(shape))!;
      const full = gearBody(gear({ ...extra, centerHoleSize: 0 }));
      expect(cad.getVolume(full) - cad.getVolume(solid)).toBeCloseTo(shape.height * shaftBoreArea(bore), 2);
    }
  });

  it.each<[string, Partial<WorkplaneShape>]>([["Hirth joint", {}], ["Hirth joint on an oval footprint", { width: 50, depth: 30, size: 50 }]])("builds a %s as drawn", (_name, extra) => {
    for (const fields of KEYS) {
      const shape = { id: "h", name: "Hirth", kind: "hirth", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, width: 40, depth: 40, size: 40, height: 10, teeth: 24, toothSize: 2.6, centerHoleSize: 10, ...extra, ...fields } as WorkplaneShape;
      const part = cadModifierHirthForShape(shape)!;
      checked(place(hirthPartSolid(cad, part), part.transform), placed(shape, createHirthGeometry(shape.width, shape.height, shape.depth ?? shape.width, shape)));
    }
  });
});
