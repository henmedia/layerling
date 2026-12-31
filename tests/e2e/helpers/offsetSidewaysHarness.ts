import { expect } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { meshForShape } from "@/lib/editorMeshCore";
import { orientedFaceNormal } from "@/lib/cadShell";
import { isPlanarFace } from "@/lib/cadOutwardEdge";

export async function initOffsetSidewaysKernel(): Promise<OcctKernel> {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  return OcctKernel.init({ wasm });
}

export function headShape(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "test-head",
    name: "Head",
    kind: "head",
    x: 0,
    z: 0,
    elevation: 0,
    size: 150,
    width: 150,
    depth: 190,
    height: 230,
    rotation: 0,
    color: "#d9a066",
    headCrown: 0.45,
    headJaw: 0.72,
    headNeck: 0.62,
    headTop: 0,
    ...extra,
  } as WorkplaneShape;
}

export function buildProfileShape(cad: OcctKernel, source: WorkplaneShape): ShapeHandle {
  const profile = cadModifierProfileForShape(source);
  expect(profile).not.toBeNull();
  const mesh = meshForShape(source);
  const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
  const part = { ...(profile as CadModifierProfilePart), expected };
  const local = profileExtrusionSolid(cad, part);
  const transform = part.transform;
  const solid = !transform
    ? local
    : cadTransformRequiresGeneralTransform(transform)
      ? cad.generalTransform(local, transform)
      : cad.transform(local, transform);
  if (solid !== local) cad.release(local);
  return solid;
}

export function buildHead(cad: OcctKernel, extra: Partial<WorkplaneShape> = {}): ShapeHandle {
  return buildProfileShape(cad, headShape(extra));
}

export function yUp(cad: OcctKernel, shape: ShapeHandle): ShapeHandle {
  const rotated = cad.rotate(shape, { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, -Math.PI / 2);
  cad.release(shape);
  return rotated;
}

/** Exact Y bounds via distance to external slabs (guards against loose OCCT boxes on trimmed spheres/B-splines). */
export function exactY(cad: OcctKernel, solid: ShapeHandle) {
  const b = cad.getBoundingBox(solid, false);
  const low = cad.makeBoxFromCorners({ x: b.xmin - 2, y: b.ymin - 2, z: b.zmin - 2 }, { x: b.xmax + 2, y: b.ymin - 1, z: b.zmax + 2 });
  const high = cad.makeBoxFromCorners({ x: b.xmin - 2, y: b.ymax + 1, z: b.zmin - 2 }, { x: b.xmax + 2, y: b.ymax + 2, z: b.zmax + 2 });
  const ymin = b.ymin - 1 + cad.distanceBetween(solid, low);
  const ymax = b.ymax + 1 - cad.distanceBetween(solid, high);
  cad.release(low);
  cad.release(high);
  return { ymin, ymax };
}

/** Total area of upward-facing horizontal planar faces near `targetY`. */
export function flatAreaAtY(cad: OcctKernel, solid: ShapeHandle, targetY: number, sign: 1 | -1 = 1) {
  const faces = cad.getSubShapes(solid, "face");
  let total = 0;
  try {
    for (const face of faces) {
      if (!isPlanarFace(cad, face)) continue;
      const c = cad.getSurfaceCenterOfMass(face);
      const n = orientedFaceNormal(cad, face, c);
      if (n.y * sign > 0.999 && Math.abs(c.y - targetY) < 0.05) {
        total += cad.getSurfaceArea(face);
      }
    }
    return total;
  } finally {
    faces.forEach((f) => cad.release(f));
  }
}

export function makeDomeOnPlate(cad: OcctKernel): ShapeHandle {
  const plate = cad.makeBoxFromCorners({ x: -30, y: 0, z: -30 }, { x: 30, y: 10, z: 30 });
  const rawSphere = cad.makeSphere(15);
  const sphere = cad.translate(rawSphere, 0, 10, 0);
  const clip = cad.makeBoxFromCorners({ x: -20, y: 10, z: -20 }, { x: 20, y: 30, z: 20 });
  const dome = cad.common(sphere, clip);
  const body = cad.fuse(plate, dome);
  [plate, rawSphere, sphere, clip, dome].forEach((h) => cad.release(h));
  return body;
}

/** Faceted cap with a flat bottom at y = 0 and a low-tilt (2 deg) four-sided hip roof whose faces pass |ny| > 0.999. */
export function makeFacetedDome(cad: OcctKernel): ShapeHandle {
  const tilt = (2 * Math.PI) / 180;
  const ny = Math.cos(tilt);
  const nx = Math.sin(tilt);
  const apexY = 10 + 20 * Math.tan(tilt);
  const apex = { x: 0, y: apexY, z: 0 };
  let body = cad.makeBoxFromCorners({ x: -20, y: 0, z: -20 }, { x: 20, y: 15, z: 20 });
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const hs = cad.halfSpace(apex, { x: -dx * nx, y: -ny, z: -dz * nx });
    const next = cad.common(body, hs);
    cad.release(body);
    cad.release(hs);
    body = next;
  }
  return body;
}
