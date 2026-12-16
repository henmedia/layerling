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
import { shellSolid } from "@/lib/cadShell";
import { trapezohedronDefaultDimensions } from "@/lib/trapezohedronShape";

/*
 * The trapezohedron (Discussion #2741) as an exact CAD solid: 2n planar kite faces,
 * volume matching the display mesh, placement and rotation, fillet, hollow and boolean cut.
 */

function trapezohedron(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const sides = extra.sides ?? 5;
  const dims = trapezohedronDefaultDimensions(sides);
  return {
    id: "test-trapezohedron",
    name: "Trapezohedron",
    kind: "trapezohedron",
    x: 0,
    z: 0,
    elevation: 0,
    size: dims.width,
    width: dims.width,
    depth: dims.depth,
    height: dims.height,
    rotation: 0,
    color: "#e6a817",
    sides,
    ...extra,
  } as WorkplaneShape;
}

describe("trapezohedron as an exact CAD body", () => {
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
    return { solid, expected };
  }

  it("has 2n plane faces and matches its display mesh volume across side counts and stretched sizes", () => {
    for (const sides of [3, 4, 5, 15, 24]) {
      const source = trapezohedron({ sides });
      const { solid, expected } = body(source);
      const faces = cad.getSubShapes(solid, "face");
      expect(faces, `sides=${sides}`).toHaveLength(2 * sides);
      for (const face of faces) {
        expect(cad.surfaceType(face), `sides=${sides}`).toBe("plane");
      }
      expect(cadProfileSolidMismatch(cad, solid, expected), `sides=${sides}`).toBeNull();
      expect(cad.getVolume(solid) / expected.volume, `sides=${sides}`).toBeCloseTo(1, 4);
    }

    const stretched = trapezohedron({ sides: 5, width: 30, depth: 18, height: 24 });
    const { solid, expected } = body(stretched);
    const faces = cad.getSubShapes(solid, "face");
    expect(faces).toHaveLength(10);
    for (const face of faces) expect(cad.surfaceType(face)).toBe("plane");
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    expect(cad.getVolume(solid) / expected.volume).toBeCloseTo(1, 4);
  });

  it("places and rotates to match the display mesh", () => {
    const placed = trapezohedron({
      sides: 5,
      x: 17,
      z: -11,
      elevation: 4,
      rotation: 37,
      rotationX: 15,
      rotationZ: -20,
    });
    const { solid, expected } = body(placed);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    const box = cad.getBoundingBox(solid);
    expect(box.xmin).toBeCloseTo(expected.bounds[0], 2);
    expect(box.ymin).toBeCloseTo(expected.bounds[1], 2);
    expect(box.zmin).toBeCloseTo(expected.bounds[2], 2);
    expect(box.xmax).toBeCloseTo(expected.bounds[3], 2);
    expect(box.ymax).toBeCloseTo(expected.bounds[4], 2);
    expect(box.zmax).toBeCloseTo(expected.bounds[5], 2);
  });

  it("supports fillet, hollow and boolean cut", () => {
    const { solid } = body(trapezohedron({ sides: 5 }));
    const originalVolume = cad.getVolume(solid);

    // Fillet on the equatorial zigzag edges (those that do not touch the top/bottom tips).
    const edges = cad.getSubShapes(solid, "edge");
    const equatorial = edges.filter((edge) => {
      const b = cad.getBoundingBox(edge, false);
      return b.ymin > 1 && b.ymax < 19;
    });
    expect(equatorial.length).toBe(10);
    const filleted = cad.fillet(solid, equatorial, 0.8);
    expect(cad.isValid(filleted)).toBe(true);
    expect(cad.getVolume(filleted)).toBeGreaterThan(0);
    expect(cad.getVolume(filleted)).toBeLessThan(originalVolume);

    // Hollow (closed shell with wall thickness 1.5 mm).
    const shelled = shellSolid(cad, solid, 1.5, "none") as ShapeHandle;
    expect(shelled).not.toBeNull();
    expect(cad.isValid(shelled)).toBe(true);
    expect(cad.getVolume(shelled)).toBeGreaterThan(0);
    expect(cad.getVolume(shelled)).toBeLessThan(originalVolume * 0.75);

    // Boolean cut: a cylinder bored straight through the axis.
    const bore = cad.translate(
      cad.transform(cad.makeCylinder(3, 30), [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]),
      0,
      -5,
      0,
    );
    const cut = cad.cut(solid, bore);
    const pieces = cad.isSolid(cut) ? [cut] : cad.getSubShapes(cut, "solid");
    expect(pieces).toHaveLength(1);
    expect(cad.isValid(pieces[0])).toBe(true);
    expect(cad.getVolume(pieces[0])).toBeLessThan(originalVolume);
    expect(cad.getVolume(pieces[0])).toBeGreaterThan(originalVolume * 0.5);
  });
});
