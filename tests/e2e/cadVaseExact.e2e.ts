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
import { deleteFacesSolid } from "@/lib/cadDeleteFaces";

/*
 * The plain round vase as an exact body (Discussion #1007), against the display mesh it replaces: the worker's
 * plausibility check lets it through, solid and hollow, with a preset or a drawn body shape, stretched, turned and
 * lifted; the volume is the mesh's to a fraction of a percent (the mesh's facets lie inside the true wall), and Delete
 * face and the edge tool take its faces.
 */

function vase(settings: Record<string, unknown> = {}, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "test-vase", name: "Vase", kind: "vase", x: 0, z: 0, elevation: 0, size: 90, width: 90, depth: 90, height: 180, rotation: 0, color: "#ff8800", vase: settings, ...extra } as WorkplaneShape;
}

describe("the vase as an exact body", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  /** The body as the worker builds and places it, and what the display mesh expects of it. */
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

  /** Bounds measured on a fine mesh of a copy: the kernel's own box is loose on a turned curved face. */
  function trueBounds(solid: ShapeHandle) {
    const copy = cad.copy(solid);
    const { positions } = cad.tessellate(copy, { linearDeflection: 0.01, angularDeflection: 0.2 });
    cad.release(copy);
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let index = 0; index < positions.length; index += 3) {
      for (let axis = 0; axis < 3; axis += 1) {
        box[axis] = Math.min(box[axis], positions[index + axis]);
        box[axis + 3] = Math.max(box[axis + 3], positions[index + axis]);
      }
    }
    return box;
  }

  /** The body against its display mesh: the same box, and the volume of the true curve the facets lie just inside. */
  function matchesMesh(source: WorkplaneShape) {
    const { solid, expected } = body(source);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    // The outer facets lie inside the true wall and the inner ones inside the hollow, so the two differ a little
    // either way, by far less than the worker's check allows.
    const ratio = cad.getVolume(solid) / expected.volume;
    expect(ratio).toBeGreaterThan(0.995);
    expect(ratio).toBeLessThan(1.005);
    trueBounds(solid).forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.05));
    return solid;
  }

  it("builds a new vase, solid for the slicer's vase mode, as its true turned body", () => {
    const solid = matchesMesh(vase());
    const faces = cad.getSubShapes(solid, "face").map((face) => cad.surfaceType(face));
    // The bottom, the top and one turned face for each piece of the bottle's body shape.
    expect(faces.filter((type) => type === "plane")).toHaveLength(2);
    expect(faces.length).toBe(2 + 7);
  });

  it("builds hollow vases with their wall and bottom, and one without a bottom", () => {
    matchesMesh(vase({ body: "hohl", wall: 2, bottom: 3, profile: "bauchig" }));
    matchesMesh(vase({ body: "hohl", wall: 1.2, bottom: 2, profile: "schale", innerShape: "rund" }));
    matchesMesh(vase({ body: "hohl", wall: 2.4, bottom: 0, profile: "trichter" }, { width: 120, depth: 120, height: 100 }));
    // A cylinder: two straight lines turned, outside and in.
    const cylinder = matchesMesh(vase({ body: "hohl", wall: 2, bottom: 2, profile: "zylinder" }, { width: 60, depth: 60, height: 80 }));
    expect(cad.getVolume(cylinder)).toBeCloseTo(Math.PI * (30 * 30 * 80 - 28 * 28 * 78), 0);
  });

  it("builds a drawn body shape with a corner and a handle", () => {
    matchesMesh(vase({ profile: "gezeichnet", body: "hohl", profilePoints: [[0, 0.6], [0.35, 1, 1], [0.7, 0.7, 2, -0.4], [1, 0.8]] }));
    // Bent lines: a handle with a slope of its own on each side, or straight on one.
    matchesMesh(vase({ profile: "gezeichnet", body: "hohl", profilePoints: [[0, 0.6], [0.35, 1, 2, -0.8, null], [0.7, 0.7, 2, 0.6, -0.4], [1, 0.8]] }));
  });

  it("stays in the frame when stretched, turned and lifted", () => {
    matchesMesh(vase({ body: "hohl", profile: "fass" }, { width: 100, depth: 70, rotation: 35, rotationX: 20, elevation: 6, x: 12, z: -8 }));
  });

  it("keeps the vase on its display mesh where it is not the same all round", () => {
    const meshOnly: Array<Record<string, unknown>> = [
      { section: "vieleck" },
      { effect: "rillen" },
      { body: "hohl", cutout: "waben" },
      { body: "hohl", lidMode: "schraube" },
      { body: "hohl", drainHoles: 3 },
      { rimEdge: "rund" },
      { legMode: "angeformt" },
      { body: "hohl", purpose: "lampe", lamp: "haengend" },
    ];
    meshOnly.forEach((settings) => expect(cadModifierProfileForShape(vase(settings)), JSON.stringify(settings)).toBeNull());
  });

  it("lets Delete face take off a vase where it sticks out of a box", () => {
    // The case of #1007 with the vase: a 30 mm box with a slim vase standing in it and reaching 60 mm above it,
    // joined, and the vase's faces above the box deleted; the box's top closes over the gap and the box is whole again.
    const block = cad.translate(cad.makeBox(30, 20, 30), -15, 0, -15);
    const slim = body(vase({ profile: "trichter" }, { width: 16, depth: 16, height: 80 })).solid;
    const joined = cad.fuse(block, slim);
    expect(cad.getVolume(joined)).toBeGreaterThan(18000);
    const above = cad.getSubShapes(joined, "face").filter((face) => cad.getBoundingBox(face).ymin >= 20 - 1e-6 && cad.getBoundingBox(face).ymax > 20.01);
    expect(above.length).toBeGreaterThan(0);
    const result = deleteFacesSolid(cad, joined, above);
    expect(cad.isValid(result)).toBe(true);
    expect(cad.getVolume(result)).toBeCloseTo(18000, 3);
  });

  it("takes a fillet on its rim and on the edge of its bottom", () => {
    const { solid } = body(vase({ body: "hohl", profile: "bauchig" }));
    const rim = cad.getSubShapes(solid, "edge").filter((edge) => cad.getBoundingBox(edge).ymin > 180 - 1e-3);
    const foot = cad.getSubShapes(solid, "edge").filter((edge) => cad.getBoundingBox(edge).ymax < 1e-3);
    expect(rim.length).toBeGreaterThan(0);
    expect(foot.length).toBeGreaterThan(0);
    for (const [edges, size] of [[rim, 0.6], [foot, 2]] as const) {
      const rounded = cad.fillet(solid, [...edges], size);
      expect(cad.isValid(rounded)).toBe(true);
      expect(cad.getVolume(rounded)).toBeLessThan(cad.getVolume(solid));
    }
  });

});
