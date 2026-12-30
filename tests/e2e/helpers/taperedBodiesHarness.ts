import { beforeAll, expect } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { createPrismGeometry } from "@/lib/prismGeometry";
import { createBooleanHollowCylinderGeometry } from "@/lib/roundBodyGeometry";
import { roundSideCount } from "@/lib/roundSideCount";
import { createSlotGeometry } from "@/lib/slotGeometry";
import { createStarGeometry } from "@/lib/starGeometry";
import { createHeartGeometry } from "@/lib/heartGeometry";
import { createCrescentGeometry } from "@/lib/crescentGeometry";
import { createHoneycombGeometry } from "@/lib/honeycombGeometry";
import { createWindowFrameGeometry } from "@/lib/windowFrameGeometry";
import { createDovetailGeometry } from "@/lib/dovetailGeometry";
import { createRoundedBoxGeometry } from "@/lib/roundedBoxGeometry";
import { createKnurlGeometry } from "@/lib/knurlGeometry";
import { createSectorGeometry } from "@/lib/sectorGeometry";
import { shapeCylinderSlice } from "@/lib/cylinderAngle";
import { meshForTwist } from "@/lib/heightSlices";
import { deformsAboutOrigin, meshYawDegrees, mirrorSign, shapeExtrudeDeformAt, shapeHasExtrudeDeform, shapeHasTaper, shapeTaperScaleAt } from "@/lib/workplaneShapes";

export type Vec3 = [number, number, number];

export let cad: OcctKernel;

beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
});

export function shape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: `t-${kind}`, name: kind, kind, x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, color: "#ff8800", ...extra } as WorkplaneShape;
}

function localGeometry(source: WorkplaneShape) {
  const { width, depth, height } = source;
  switch (source.kind) {
    case "box": return new THREE.BoxGeometry(width, height, depth);
    case "cylinder":
      if (shapeCylinderSlice(source) !== undefined) {
        return createSectorGeometry({ width, depth, height, sectorAngle: shapeCylinderSlice(source) });
      }
      return createPrismGeometry(width, height, depth, roundSideCount(source.sides, width, depth), source.segments ?? 1);
    case "ellipse": return createPrismGeometry(width, height, depth, roundSideCount(source.sides, width, depth), source.segments ?? 1);
    case "polygon": return createPrismGeometry(width, height, depth, source.sides ?? 6);
    case "tube":
    case "ring": return createBooleanHollowCylinderGeometry(width, height, depth, source.bevel ?? 4, roundSideCount(source.sides, width, depth));
    case "slot": return createSlotGeometry({ width, depth, height, sides: source.sides });
    case "star": return createStarGeometry({ width, depth, height });
    case "heart": return createHeartGeometry({ width, depth, height });
    case "crescent": return createCrescentGeometry({ width, depth, height });
    case "honeycomb": return createHoneycombGeometry({ width, depth, height });
    case "windowFrame": return createWindowFrameGeometry({ ...source, width, depth, height });
    case "roof": {
      // createBooleanRoofGeometry (editorMeshCore.ts), which it keeps to itself.
      const [w, d] = [width / 2, depth / 2];
      const roof = new THREE.BufferGeometry();
      roof.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-w, 0, -d, w, 0, -d, 0, height, -d, -w, 0, d, w, 0, d, 0, height, d]), 3));
      roof.setIndex([0, 2, 1, 3, 4, 5, 0, 1, 4, 0, 4, 3, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 4]);
      return roof;
    }
    case "dovetail": return createDovetailGeometry({ width, depth, height });
    case "roundedBox": return createRoundedBoxGeometry({ width, depth, height, topBottomFillet: source.topBottomFillet });
    case "knurl": return createKnurlGeometry({ width, height, knurlPattern: source.knurlPattern, knurlCount: source.knurlCount, knurlDepth: source.knurlDepth, knurlChamfer: source.knurlChamfer });
    default: throw new Error(`no mesh for ${source.kind}`);
  }
}

/** geometryMeshForShape's lift onto y = 0, then transformMesh with its taper, twist and lean. */
export function worldMesh(source: WorkplaneShape) {
  const geometry = localGeometry(source);
  const prepared = geometry.index ? geometry.toNonIndexed() : geometry;
  prepared.computeBoundingBox();
  const lift = prepared.boundingBox?.min.y ?? 0;
  const position = prepared.getAttribute("position");
  let raw: Vec3[] = [];
  for (let i = 0; i < position.count; i += 1) raw.push([position.getX(i), position.getY(i) - lift, position.getZ(i)]);
  let rawFaces: Array<[number, number, number]> = [];
  for (let i = 0; i + 2 < raw.length; i += 3) rawFaces.push([i, i + 1, i + 2]);
  // A twist turns the mesh cut into bands with short edges, as transformMesh does.
  if (Math.abs(source.extrudeTwist ?? 0) > 1e-6) {
    const ys = raw.map((v) => v[1]);
    const cut = meshForTwist(raw, rawFaces, Math.min(...ys), Math.max(...ys), source.extrudeTwist ?? 0);
    raw = cut.vertices;
    rawFaces = cut.faces;
  }
  const tapered = shapeHasTaper(source);
  const deformed = shapeHasExtrudeDeform(source);
  const minY = Math.min(...raw.map((v) => v[1]));
  const maxY = Math.max(...raw.map((v) => v[1]));
  const span = Math.max(1e-6, maxY - minY);
  // Taper and twist work towards the middle of the mesh's extent (a star is not centred on its origin).
  // A star turns about its own middle instead (#476).
  const cx = deformsAboutOrigin(source) ? 0 : (Math.min(...raw.map((v) => v[0])) + Math.max(...raw.map((v) => v[0]))) / 2;
  const cz = deformsAboutOrigin(source) ? 0 : (Math.min(...raw.map((v) => v[2])) + Math.max(...raw.map((v) => v[2]))) / 2;
  const centerY = source.height / 2;
  const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(source.rotationX ?? 0), THREE.MathUtils.degToRad(meshYawDegrees(source)), THREE.MathUtils.degToRad(source.rotationZ ?? 0), "XYZ"));
  const vertices = raw.map(([x, y, z]) => {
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
    return [v.x + source.x, v.y + (source.elevation ?? 0) + centerY, v.z + source.z] as Vec3;
  });
  return { vertices, faces: rawFaces };
}

/** Volume of a section of area `area` scaled linearly from (a0, c0) to (a1, c1) over `height`; a lean shears and keeps it. */
export function taperedVolume(area: number, height: number, a0: number, c0: number, a1: number, c1: number) {
  return area * height * (a0 * c0 + (a0 * (c1 - c0) + c0 * (a1 - a0)) / 2 + ((a1 - a0) * (c1 - c0)) / 3);
}

export function body(source: WorkplaneShape, kind: "loft" | "extrusion" = "loft") {
  const profile = cadModifierProfileForShape(source);
  expect(profile?.kind).toBe(kind);
  const mesh = worldMesh(source);
  const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
  const part = { ...(profile as CadModifierProfilePart), expected };
  const local = profileExtrusionSolid(cad, part);
  const t = part.transform;
  const solid = !t ? local : cadTransformRequiresGeneralTransform(t) ? cad.generalTransform(local, t) : cad.transform(local, t);
  expect(cad.isSolid(solid)).toBe(true);
  expect(cad.isValid(solid)).toBe(true);
  return { solid, expected };
}

export function trueBounds(solid: ShapeHandle) {
  const copy = cad.copy(solid);
  const { positions } = cad.tessellate(copy, { linearDeflection: 0.005, angularDeflection: 0.2 });
  cad.release(copy);
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) for (let a = 0; a < 3; a += 1) { box[a] = Math.min(box[a], positions[i + a]); box[a + 3] = Math.max(box[a + 3], positions[i + a]); }
  return box;
}
