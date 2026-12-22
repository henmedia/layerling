import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { BentTubeSegment, WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { uChannelLidFields } from "@/lib/bentTubeLid";
import { bentTubeNaturalDimensions, bentTubeProfileRadii, bentTubeSelfIntersects, bentTubeSettings, createBentTubeGeometry, normalizedBentTubeFields } from "@/lib/bentTubeGeometry";
import { meshYawDegrees } from "@/lib/workplaneShapes";

/*
 * The U channel and its snap-on lid as exact bodies (Discussion #2929): each built by the kernel, valid, and matching
 * the display mesh it replaces, through tight bends, an S and a turn out of the plane. Copied helpers from
 * cadBentTube.e2e.ts.
 *
 * The bent tube's exact body - its section pushed along the straight runs and
 * turned through the bends - against the display mesh it replaces, built by
 * createBentTubeGeometry and placed the way transformMesh places it.
 */

type Vec3 = [number, number, number];

function tube(fields: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const normalized = normalizedBentTubeFields(fields);
  const natural = bentTubeNaturalDimensions(normalized);
  return {
    id: "test-bent-tube", name: "Bent tube", kind: "bentTube", x: 0, z: 0, elevation: 0, rotation: 0, color: "#ff8800",
    ...fields, ...normalized, width: natural.width, depth: natural.depth, height: natural.height, size: natural.size,
  } as WorkplaneShape;
}

/** createBentTubeGeometry, then transformMesh written out: turned about the centre, mirrored, lifted. */
function worldMesh(source: WorkplaneShape) {
  const geometry = createBentTubeGeometry({ ...source, width: source.width, depth: source.depth, height: source.height });
  const prepared = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = prepared.getAttribute("position");
  const centerY = source.height / 2;
  const rotation = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(source.rotationX ?? 0),
    THREE.MathUtils.degToRad(meshYawDegrees(source)),
    THREE.MathUtils.degToRad(source.rotationZ ?? 0),
    "XYZ",
  ));
  const m: Vec3 = [source.mirrorX ? -1 : 1, source.mirrorY ? -1 : 1, source.mirrorZ ? -1 : 1];
  const vertices: Vec3[] = [];
  for (let i = 0; i < position.count; i += 1) {
    const v = new THREE.Vector3(position.getX(i) * m[0], (position.getY(i) - centerY) * m[1], position.getZ(i) * m[2]).applyMatrix4(rotation);
    vertices.push([v.x + source.x, v.y + (source.elevation ?? 0) + centerY, v.z + source.z]);
  }
  const faces: Vec3[] = [];
  for (let i = 0; i + 2 < position.count; i += 3) faces.push([i, i + 1, i + 2]);
  return { vertices, faces };
}

/** Area of the section: outer minus inner, round or regular polygon by its circumradius. */
function sectionArea(profile: string, circumradius: number, quality: number) {
  if (profile === "round") return Math.PI * circumradius * circumradius;
  const sides = profile === "square" ? 4 : profile === "hexagon" ? 6 : profile === "octagon" ? 8 : quality;
  return (sides / 2) * circumradius * circumradius * Math.sin((2 * Math.PI) / sides);
}

function pathLength(segments: BentTubeSegment[]) {
  return segments.reduce((total, segment) => total + segment.length + (Math.abs(segment.bendAngle) * Math.PI / 180) * segment.bendRadius, 0);
}

describe("bent tube, U channel and its lid (Discussion #2929): exact bodies", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  function body(source: WorkplaneShape) {
    const profile = cadModifierProfileForShape(source);
    expect(profile?.kind).toBe("sweep");
    const mesh = worldMesh(source);
    const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
    const part = { ...(profile as CadModifierProfilePart), expected };
    const local = profileExtrusionSolid(cad, part);
    const transform = part.transform;
    const solid = !transform ? local : cadTransformRequiresGeneralTransform(transform) ? cad.generalTransform(local, transform) : cad.transform(local, transform);
    expect(cad.isSolid(solid)).toBe(true);
    expect(cad.isValid(solid)).toBe(true);
    return { solid, expected, mesh };
  }

  /** Bounds from a fine mesh of a copy: the kernel's own box is loose on turned faces. */
  function trueBounds(solid: ShapeHandle) {
    const copy = cad.copy(solid);
    const { positions } = cad.tessellate(copy, { linearDeflection: 0.005, angularDeflection: 0.2 });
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

  const s = (length: number, bendAngle: number, bendRadius: number, roll = 0): BentTubeSegment => ({ length, bendAngle, bendRadius, roll });
  const channel = (segments: BentTubeSegment[], width = 20, size = 10, wall = 1.5): Partial<WorkplaneShape> => ({ bentTubeProfile: "uChannel", bentTubeProfileWidth: width, bentTubeSize: size, bentTubeWall: wall, bentTubeSegments: segments });
  const cases: Array<[string, Partial<WorkplaneShape>]> = [
    ["a straight channel", channel([s(60, 0, 20)])],
    ["a channel through its tightest bend", channel([s(20, 90, 0), s(20, 0, 0)])],
    ["an S at the tightest bends", channel([s(10, 90, 0), s(5, 90, 0, 180), s(10, 0, 0)])],
    ["a letter S, two half turns", channel([s(5, 180, 0), s(0, 180, 0, 180), s(5, 0, 0)], 12, 8, 1.2)],
    ["a channel turning out of its plane", channel([s(15, 60, 0, 90), s(10, -60, 0), s(15, 0, 0)])],
  ];

  it.each(cases)("builds %s and its lid: valid solids that match the display", (_name, fields) => {
    const source = tube(fields);
    expect(bentTubeSelfIntersects(source)).toBe(false);
    const built = body(source);
    expect(cadProfileSolidMismatch(cad, built.solid, built.expected)).toBeNull();
    const lid = tube({ ...fields, ...uChannelLidFields(source, 0.2) });
    expect(bentTubeSelfIntersects(lid)).toBe(false);
    const lidBuilt = body(lid);
    expect(cadProfileSolidMismatch(cad, lidBuilt.solid, lidBuilt.expected)).toBeNull();
    expect(bentTubeSettings(lid).lidPlay).toBe(0.2);
    expect(bentTubeProfileRadii(bentTubeSettings(lid)).inner).toBeNull();
    expect(createBentTubeGeometry).toBeTypeOf("function");
  });
});
