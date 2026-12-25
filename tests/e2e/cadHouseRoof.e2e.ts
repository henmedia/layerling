import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { shellSolid } from "@/lib/cadShell";
import { meshForShape } from "@/lib/editorMeshCore";
import { HOUSE_ROOF_TYPES, houseRoofFaces } from "@/lib/houseRoof";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/** The house roof (Discussion #2924) as an exact CAD body: plane faces only, the same body as its mesh, and hollowed from below. */
describe("the house roof as an exact CAD body", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  const asset = libraryShapeAssets.find((entry) => entry.kind === "houseRoof")!;
  const roof = (fields: Partial<WorkplaneShape>, placed: Partial<WorkplaneShape> = {}) => ({ ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, fields as never), ...placed });

  function body(source: WorkplaneShape) {
    const profile = cadModifierProfileForShape(source) as CadModifierProfilePart;
    expect(profile).not.toBeNull();
    const mesh = meshForShape(source);
    const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
    const local = profileExtrusionSolid(cad, { ...profile, expected });
    const transform = profile.transform;
    const solid = !transform ? local : cadTransformRequiresGeneralTransform(transform) ? cad.generalTransform(local, transform) : cad.transform(local, transform);
    expect(cad.isSolid(solid)).toBe(true);
    expect(cad.isValid(solid)).toBe(true);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    expect(cad.getVolume(solid) / expected.volume).toBeCloseTo(1, 4);
    return solid;
  }

  it("has one plane face for each face of the mesh, for every type, turned, square and without an edge at the eaves", () => {
    for (const houseRoofType of HOUSE_ROOF_TYPES) {
      for (const [fields, placed] of [
        [{}, {}],
        [{ houseRoofEdge: 0 }, { x: 12, z: -7, elevation: 40, rotation: 33, rotationX: 15 }],
        [{ width: 60, depth: 60 }, {}],
        [{ width: 30, depth: 110, height: 24 }, {}],
      ] as [Partial<WorkplaneShape>, Partial<WorkplaneShape>][]) {
        const source = roof({ houseRoofType, ...fields }, placed);
        const faces = cad.getSubShapes(body(source), "face");
        expect(faces, houseRoofType).toHaveLength(houseRoofFaces(source, { width: source.width!, depth: source.depth!, height: source.height }).length);
        for (const face of faces) expect(cad.surfaceType(face)).toBe("plane");
      }
    }
  });

  it("is hollowed with its underside open, for a light in the house", () => {
    for (const houseRoofType of HOUSE_ROOF_TYPES) {
      const solid = body(roof({ houseRoofType }));
      const shelled = shellSolid(cad, solid, 1.6, "bottom") as ShapeHandle;
      expect(cad.isValid(shelled), houseRoofType).toBe(true);
      expect(cad.getVolume(shelled), houseRoofType).toBeGreaterThan(0);
      expect(cad.getVolume(shelled) / cad.getVolume(solid), houseRoofType).toBeLessThan(0.5);
    }
  });
});
