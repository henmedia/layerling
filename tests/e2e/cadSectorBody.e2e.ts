import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { CAD_PROFILE_SHAPE_KINDS, cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { createSectorGeometry } from "@/lib/sectorGeometry";
import { deformsAboutOrigin, meshYawDegrees, mirrorSign, shapeExtrudeDeformAt, shapeHasExtrudeDeform, shapeHasTaper, shapeTaperScaleAt } from "@/lib/workplaneShapes";

type Vec3 = [number, number, number];

function makeSector(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "t-sector",
    name: "Sector",
    kind: "sector",
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 40,
    height: 10,
    rotation: 0,
    color: "#2f9e6e",
    ...extra,
  } as WorkplaneShape;
}

function worldMesh(source: WorkplaneShape) {
  const geometry = createSectorGeometry({
    width: source.width,
    depth: source.depth,
    height: source.height,
    sectorAngle: source.sectorAngle,
    sectorInnerDiameter: source.sectorInnerDiameter,
    sectorEndRadius: source.sectorEndRadius,
  });
  const position = geometry.getAttribute("position");
  const raw: Vec3[] = [];
  for (let i = 0; i < position.count; i += 1) raw.push([position.getX(i), position.getY(i), position.getZ(i)]);
  const rawFaces: [number, number, number][] = [];
  for (let i = 0; i + 2 < raw.length; i += 3) rawFaces.push([i, i + 1, i + 2]);
  const minY = Math.min(...raw.map((v) => v[1]));
  const maxY = Math.max(...raw.map((v) => v[1]));
  const span = Math.max(1e-6, maxY - minY);
  const cx = deformsAboutOrigin(source) ? 0 : (Math.min(...raw.map((v) => v[0])) + Math.max(...raw.map((v) => v[0]))) / 2;
  const cz = deformsAboutOrigin(source) ? 0 : (Math.min(...raw.map((v) => v[2])) + Math.max(...raw.map((v) => v[2]))) / 2;
  const centerY = source.height / 2;
  const tapered = shapeHasTaper(source);
  const deformed = shapeHasExtrudeDeform(source);
  const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(source.rotationX ?? 0),
    THREE.MathUtils.degToRad(meshYawDegrees(source)),
    THREE.MathUtils.degToRad(source.rotationZ ?? 0),
    "XYZ",
  ));
  const vertices: Vec3[] = raw.map(([x, y, z]) => {
    const t = (y - minY) / span;
    let lx = (x - cx) * (tapered ? shapeTaperScaleAt(source, t, "width") : 1);
    let lz = (z - cz) * (tapered ? shapeTaperScaleAt(source, t, "depth") : 1);
    if (deformed) {
      const d = shapeExtrudeDeformAt(source, t);
      const c = Math.cos(d.twistRadians);
      const s = Math.sin(d.twistRadians);
      [lx, lz] = [lx * c - lz * s + d.offsetX, lx * s + lz * c + d.offsetZ];
    }
    lx += cx;
    lz += cz;
    const v = new THREE.Vector3(lx * mirrorSign(source.mirrorX), (y - centerY) * mirrorSign(source.mirrorY), lz * mirrorSign(source.mirrorZ)).applyMatrix4(matrix);
    return [v.x + source.x, v.y + (source.elevation ?? 0) + centerY, v.z + source.z];
  });
  geometry.dispose();
  return { vertices, faces: rawFaces };
}

describe("sector exact CAD body", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  }, 60_000);

  function buildAndCheck(source: WorkplaneShape, expectedKind: "extrusion" | "loft" = "extrusion") {
    const profile = cadModifierProfileForShape(source);
    expect(profile).not.toBeNull();
    expect(profile?.kind).toBe(expectedKind);
    const mesh = worldMesh(source);
    const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
    const part = { ...(profile as CadModifierProfilePart), expected };
    const local = profileExtrusionSolid(cad, part);
    const t = part.transform;
    const solid = !t ? local : cadTransformRequiresGeneralTransform(t) ? cad.generalTransform(local, t) : cad.transform(local, t);
    expect(cad.isValid(solid)).toBe(true);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    const tess = cad.tessellate(solid, 0.1, 0.25);
    const bounds: [number, number, number, number, number, number] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < tess.positions.length; i += 3) {
      bounds[0] = Math.min(bounds[0], tess.positions[i]);
      bounds[1] = Math.min(bounds[1], tess.positions[i + 1]);
      bounds[2] = Math.min(bounds[2], tess.positions[i + 2]);
      bounds[3] = Math.max(bounds[3], tess.positions[i]);
      bounds[4] = Math.max(bounds[4], tess.positions[i + 1]);
      bounds[5] = Math.max(bounds[5], tess.positions[i + 2]);
    }
    bounds.forEach((value, index) => expect(Math.abs(value - expected.bounds[index])).toBeLessThan(0.15));
    return { solid, expected, bounds };
  }

  it("is registered in CAD_PROFILE_SHAPE_KINDS", () => {
    expect(CAD_PROFILE_SHAPE_KINDS.has("sector")).toBe(true);
  });

  it("matches the display mesh for full disc, full ring, partial slice, and rounded ring segment", () => {
    const cases: Array<[string, Partial<WorkplaneShape>]> = [
      ["full disc", { sectorAngle: 360, sectorInnerDiameter: 0, sectorEndRadius: 0 }],
      ["full ring", { sectorAngle: 360, sectorInnerDiameter: 20, sectorEndRadius: 0 }],
      ["partial solid sector", { sectorAngle: 110, sectorInnerDiameter: 0, sectorEndRadius: 0 }],
      ["partial solid sector with rounded ends", { sectorAngle: 120, sectorInnerDiameter: 0, sectorEndRadius: 3 }],
      ["partial hollow ring segment", { sectorAngle: 140, sectorInnerDiameter: 20, sectorEndRadius: 0 }],
      ["partial hollow ring segment with rounded ends", { sectorAngle: 135, sectorInnerDiameter: 20, sectorEndRadius: 4 }],
      ["oval partial hollow ring segment", { width: 50, depth: 32, sectorAngle: 150, sectorInnerDiameter: 24, sectorEndRadius: 3 }],
    ];
    for (const [, overrides] of cases) {
      buildAndCheck(makeSector({ x: 12, z: -7, elevation: 4, rotation: 30, ...overrides }));
    }
  });

  it("builds a tapered partial sector centred on origin matching the display mesh", () => {
    const source = makeSector({
      width: 60,
      depth: 60,
      height: 20,
      sectorAngle: 75,
      sectorInnerDiameter: 0,
      sectorEndRadius: 0,
      taperTopWidth: 30,
      taperTopDepth: 30,
    });
    const { solid } = buildAndCheck(source, "loft");
    // The wedge's apex stays on the circle's middle (0, 0) at both bottom and top.
    const vertices = cad.getSubShapes(solid, "vertex").map((vertex: ShapeHandle) => cad.vertexPosition(vertex));
    expect(vertices.some((v) => Math.hypot(v.x, v.z) < 1e-4 && Math.abs(v.y) < 1e-4)).toBe(true);
    expect(vertices.some((v) => Math.hypot(v.x, v.z) < 1e-4 && Math.abs(v.y - 20) < 1e-4)).toBe(true);

    // Tapered partial hollow ring segment with rounded ends also stays centred on origin.
    buildAndCheck(makeSector({
      width: 60,
      depth: 60,
      height: 18,
      sectorAngle: 120,
      sectorInnerDiameter: 24,
      sectorEndRadius: 3,
      taperTopWidth: 42,
      taperTopDepth: 42,
    }), "loft");
  });
});
