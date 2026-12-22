import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { createArrowGeometry } from "@/lib/arrowShape";

/*
 * The arrow (Discussion #2961) as an exact body against the real kernel: a valid solid with flat sides for the
 * straight one, two cylinder walls for the curved one, in the place and size of its display mesh.
 */

type Vec3 = [number, number, number];

function shape(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "arrow", name: "arrow", kind: "arrow", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 20, height: 3, rotation: 0, color: "#ff8800", ...extra } as WorkplaneShape;
}

function mesh(source: WorkplaneShape) {
  const geometry = createArrowGeometry(source);
  const position = geometry.getAttribute("position");
  const vertices: Vec3[] = [];
  for (let i = 0; i < position.count; i += 1) vertices.push([position.getX(i) + source.x, position.getY(i) + (source.elevation ?? 0), position.getZ(i) + source.z]);
  const faces: Vec3[] = [];
  for (let i = 0; i < position.count; i += 3) faces.push([i, i + 1, i + 2]);
  return { vertices, faces };
}

describe("the arrow as an exact body with the real OCCT kernel", () => {
  let cad: OcctKernel;
  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  function exact(source: WorkplaneShape) {
    const part = cadModifierProfileForShape(source);
    expect(part).not.toBeNull();
    const shown = mesh(source);
    const profile = { ...(part as CadModifierProfilePart), expected: cadProfileExpectation(shown.vertices, shown.faces) };
    const local = profileExtrusionSolid(cad, profile);
    const solid = profile.transform ? cad.transform(local, profile.transform) : local;
    expect(cad.isSolid(solid)).toBe(true);
    expect(cad.isValid(solid)).toBe(true);
    expect(cadProfileSolidMismatch(cad, solid, profile.expected)).toBeNull();
    return solid;
  }

  const surfaces = (solid: ShapeHandle) => {
    const faces = cad.getSubShapes(solid, "face");
    const types = faces.map((face) => cad.surfaceType(face));
    faces.forEach((face) => cad.release(face));
    return types.sort();
  };

  it("straight: flat faces only, filling its box, with one head and with two", () => {
    const one = exact(shape());
    // seven sides of the outline, floor and ceiling
    expect(cad.subShapeCount(one, "face")).toBe(9);
    expect(new Set(surfaces(one))).toEqual(new Set(["plane"]));
    const box = cad.getBoundingBox(one);
    expect([box.xmin, box.xmax, box.ymin, box.ymax, box.zmin, box.zmax].map((v) => Math.round(v * 1000) / 1000)).toEqual([-20, 20, 0, 3, -10, 10]);
    // head 12 x 20 / 2, shaft (40 - 12) x 8, 3 high
    expect(cad.getVolume(one)).toBeCloseTo((12 * 20 / 2 + 28 * 8) * 3, 1);
    const two = exact(shape({ arrowDouble: true }));
    expect(cad.subShapeCount(two, "face")).toBe(12);
    expect(cad.getVolume(two)).toBeCloseTo((12 * 20 + 16 * 8) * 3, 1);
  });

  for (const [name, extra] of [
    ["one head", {}],
    ["two heads", { arrowDouble: true }],
    ["anticlockwise", { arrowReverse: true }],
    ["a small angle", { arrowAngle: 40 }],
    ["a wide angle with two heads", { arrowAngle: 340, arrowDouble: true }],
    ["stretched into an oval", { depth: 25 }],
  ] as Array<[string, Partial<WorkplaneShape>]>) {
    it(`curved, ${name}: two round walls and flat ends`, () => {
      const source = shape({ arrowStyle: "curved", width: 40, depth: 40, arrowShaft: 5, arrowHead: 8, arrowHeadWidth: 10, arrowAngle: 270, ...extra });
      const solid = exact(source);
      const types = surfaces(solid);
      expect(types.filter((type) => type !== "plane")).toHaveLength(2);
      if (source.depth === source.width) expect(types.filter((type) => type === "cylinder")).toHaveLength(2);
      const box = cad.getBoundingBox(solid);
      expect(box.ymin).toBeCloseTo(0, 3);
      expect(box.ymax).toBeCloseTo(3, 3);
      expect(box.xmax - box.xmin).toBeLessThanOrEqual(40.001);
    });
  }

  it("rounds its edges", () => {
    const solid = exact(shape());
    const edges = cad.getSubShapes(solid, "edge");
    const rounded = cad.fillet(solid, edges, 0.4);
    expect(cad.isValid(rounded)).toBe(true);
    edges.forEach((edge) => cad.release(edge));
  });
});
