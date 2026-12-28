import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { meshForShape } from "@/lib/editorMeshCore";
import { CORRUGATED_TYPES, corrugatedStartFields, type CorrugatedType } from "@/lib/corrugatedSheet";

/*
 * The corrugated sheet (Discussion #2824) as an exact body: one outline pushed straight along its length, so a wave is
 * made of true cylinders and every other sheet of planes, and holes, fillets and the STEP file take it as it is.
 */

function sheet(type: CorrugatedType, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: `test-${type}`, name: type, kind: "corrugatedSheet", x: 0, z: 0, elevation: 0, size: 60, width: 60, depth: 60, height: 3,
    rotation: 0, color: "#ff8800", ...corrugatedStartFields(type, extra.height ?? 3), ...extra,
  } as WorkplaneShape;
}

describe("corrugated sheet as an exact body", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  function body(source: WorkplaneShape) {
    const profile = cadModifierProfileForShape(source);
    expect(profile).not.toBeNull();
    const mesh = meshForShape(source);
    const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
    const part = { ...(profile as CadModifierProfilePart), expected };
    const local = profileExtrusionSolid(cad, part);
    const transform = part.transform;
    const solid = !transform ? local : cadTransformRequiresGeneralTransform(transform) ? cad.generalTransform(local, transform) : cad.transform(local, transform);
    expect(cad.isSolid(solid)).toBe(true);
    expect(cad.isValid(solid)).toBe(true);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    return { solid, expected };
  }

  const count = (solid: ShapeHandle, kind: string) => cad.getSubShapes(solid, "face").filter((face) => cad.surfaceType(face) === kind).length;

  // Flat faces with the two ends and the two edges, and round ones: 8 waves, 3 ribs, 2 of the wide R and Ag panel, or 4 seams in 60 mm.
  const FACES: Record<CorrugatedType, [number, number]> = { wave: [4, 34], trapezoid: [4 + 2 * 13, 0], rib: [4 + 2 * 37, 0], rPanel: [4 + 2 * 25, 0], agPanel: [4 + 2 * 33, 0], seam: [4 + 1 + 17, 0] };

  it("builds each sheet from planes and cylinders, also turned and mirrored", () => {
    for (const type of CORRUGATED_TYPES) {
      for (const extra of [{}, { rotation: 35, rotationX: 90, mirrorX: true, elevation: 4 }]) {
        const { solid, expected } = body(sheet(type, extra));
        expect([count(solid, "plane"), count(solid, "cylinder")], type).toEqual(FACES[type]);
        expect(Math.abs(cad.getVolume(solid) / expected.volume - 1), type).toBeLessThan(0.003);
      }
    }
  });

  it("stays a valid body at the limits: steep, as thick as it gets, H0 size and one corrugation", () => {
    for (const type of CORRUGATED_TYPES) {
      for (const extra of [
        { height: 20, corrugatedPitch: 10, corrugatedThickness: 1 },
        { height: 10, corrugatedPitch: 4, corrugatedThickness: 99 },
        { width: 40, height: 1.2 },
        { width: 8, corrugatedPitch: 99 },
        { width: 300, height: 1, corrugatedPitch: 3 },
      ]) body(sheet(type, extra));
    }
  });

  it("takes a screw hole through it and a fillet along one of its edges", () => {
    for (const type of CORRUGATED_TYPES) {
      const { solid } = body(sheet(type));
      const drilled = cad.cut(solid, cad.translate(cad.rotate(cad.makeCylinder(1.5, 20), { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, -Math.PI / 2), 1, -5, 10));
      expect(cad.isValid(drilled), type).toBe(true);
      expect(cad.getVolume(drilled), type).toBeLessThan(cad.getVolume(solid));
      const corners = cad.getSubShapes(solid, "edge").filter((edge) => {
        const box = cad.getBoundingBox(edge);
        return box.zmax - box.zmin > 59 && Math.abs(box.xmax - 30) < 1e-3 && Math.abs(box.xmin - 30) < 1e-3;
      });
      expect(corners, type).toHaveLength(2);
      const rounded = cad.fillet(solid, corners, 0.2);
      expect(cad.isValid(rounded), type).toBe(true);
      expect(cad.getVolume(rounded), type).toBeLessThan(cad.getVolume(solid));
    }
  });
});
