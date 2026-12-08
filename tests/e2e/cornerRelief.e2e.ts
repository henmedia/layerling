import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierPrimitiveForAnalyticShape } from "@/lib/cadBakeMetadata";
import { meshForShape } from "@/lib/editorMeshCore";
import { stepSourceForShape } from "@/lib/stepExport";

/*
 * Corner relief (Discussion #2296): a box set as a hole with a small circle on each corner, as an exact body
 * against the real kernel - lines and three-quarter arcs pushed up, matching the display mesh.
 */

function box(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "relief", name: "Box", kind: "box", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#ff8800", hole: true, cornerRelief: 0.5, ...extra } as WorkplaneShape;
}

describe("corner relief with the real OCCT kernel (Discussion #2296)", () => {
  let cad: OcctKernel;
  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  const surfaceTypes = (solid: ShapeHandle) => {
    const faces = cad.getSubShapes(solid, "face");
    const types = faces.map((face) => cad.surfaceType(face));
    faces.forEach((face) => cad.release(face));
    return types.sort();
  };

  function exact(source: WorkplaneShape) {
    const part = cadModifierProfileForShape(source);
    expect(part).not.toBeNull();
    const mesh = meshForShape(source);
    const profile = { ...(part as CadModifierProfilePart), expected: cadProfileExpectation(mesh.vertices, mesh.faces) };
    const local = profileExtrusionSolid(cad, profile);
    const solid = profile.transform ? cad.transform(local, profile.transform) : local;
    expect(cad.isSolid(solid)).toBe(true);
    expect(cad.isValid(solid)).toBe(true);
    expect(cadProfileSolidMismatch(cad, solid, profile.expected)).toBeNull();
    return { solid, meshVolume: profile.expected.volume };
  }

  it("is the rectangle with three quarters of a circle on each corner: four round faces, the box's planes", () => {
    const { solid, meshVolume } = exact(box({ x: 3, z: -2, elevation: 1 }));
    expect(surfaceTypes(solid)).toEqual(["cylinder", "cylinder", "cylinder", "cylinder", "plane", "plane", "plane", "plane", "plane", "plane"]);
    const r = 0.25;
    const volume = (20 * 10 + 3 * Math.PI * r * r) * 5;
    expect(cad.getVolume(solid)).toBeCloseTo(volume, 3);
    expect(Math.abs(meshVolume - volume) / volume).toBeLessThan(0.005);
    const bounds = cad.getBoundingBox(solid);
    // The circles sit on the corners, centred on them: they reach the radius past each side.
    expect(bounds.xmin).toBeCloseTo(3 - 10 - r, 3);
    expect(bounds.xmax).toBeCloseTo(3 + 10 + r, 3);
    expect(bounds.zmin).toBeCloseTo(-2 - 5 - r, 3);
    expect(bounds.zmax).toBeCloseTo(-2 + 5 + r, 3);
    expect(bounds.ymin).toBeCloseTo(1, 4);
    expect(bounds.ymax).toBeCloseTo(6, 4);
  });

  it("follows the turn of the box", () => {
    const { solid } = exact(box({ rotation: 30, rotationX: 10, cornerRelief: 1 }));
    expect(cad.isValid(solid)).toBe(true);
  });

  it("goes past the cuboid paths: no box primitive, and STEP takes the outline", () => {
    expect(cadModifierPrimitiveForAnalyticShape(box())).toBeNull();
    expect(stepSourceForShape(box())).toBe("profile");
    // Without relief, or as a solid, it is the plain box again.
    expect(cadModifierPrimitiveForAnalyticShape(box({ cornerRelief: undefined }))?.kind).toBe("box");
    expect(cadModifierPrimitiveForAnalyticShape(box({ hole: false }))?.kind).toBe("box");
    expect(stepSourceForShape(box({ hole: false }))).toBe("primitive");
  });

  it("keeps the circles apart on a narrow box", () => {
    const { solid } = exact(box({ width: 4, depth: 2, cornerRelief: 5 }));
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.subShapeCount(solid, "face")).toBe(10);
  });
});
