import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import { sharedShapeMaterialCache } from "@/components/workplane/ViewportOverlays";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { DEFAULT_PAINT_TOOL } from "@/lib/paint";
import { paintStrokeAt } from "@/lib/paintMesh";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Follow-up to a89671f990 (Antigravity, second round, gap 1): paint lit a round body by normals of its own, creased at
 * 30°. A flat lens got an edge round its middle, a ten-sided cylinder its facets, a flat cone lost its tip, and a body of
 * the CAD kernel with a slight edge had it blurred. With paint a body is lit exactly as without.
 */

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

type Face = { corners: THREE.Vector3[]; normals: THREE.Vector3[]; facing: THREE.Vector3 };

/** A body's drawn faces with the normal at each corner, in the world. */
function drawnFaces(shape: WorkplaneShape): Face[] {
  const faces: Face[] = [];
  const object = createShapeObject(shape, false);
  object.updateMatrixWorld(true);
  object.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.userData.shapeSurface) return;
    mesh.updateWorldMatrix(true, false);
    const turn = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const { position, normal } = mesh.geometry.attributes;
    const index = mesh.geometry.index;
    for (let at = 0; at + 2 < (index?.count ?? position.count); at += 3) {
      const of = [at, at + 1, at + 2].map((corner) => index?.getX(corner) ?? corner);
      const corners = of.map((corner) => new THREE.Vector3().fromBufferAttribute(position, corner).applyMatrix4(mesh.matrixWorld));
      const facing = new THREE.Triangle(...corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3]).getNormal(new THREE.Vector3());
      if (facing.lengthSq() < 0.5) continue;
      faces.push({ corners, facing, normals: of.map((corner) => new THREE.Vector3().fromBufferAttribute(normal, corner).applyNormalMatrix(turn)) });
    }
  });
  return faces;
}

/** The most degrees a corner of a painted face is lit another way than the body without paint there. */
function furthestOff(shape: WorkplaneShape) {
  const plain = drawnFaces({ ...shape, paint: undefined });
  let furthest = 0;
  let missed = 0;
  const point = new THREE.Vector3();
  const near = new THREE.Vector3();
  for (const face of drawnFaces(shape)) {
    const middle = face.corners.reduce((sum, corner) => sum.add(corner), new THREE.Vector3()).divideScalar(3);
    face.corners.forEach((corner, at) => {
      // A little inside the face, to be on the side of an edge the face is on.
      point.copy(corner).lerp(middle, 0.01);
      let best = 0.05;
      let here: Face | null = null;
      for (const other of plain) {
        if (other.facing.dot(face.facing) < 0.95) continue;
        const distance = new THREE.Triangle(...other.corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3]).closestPointToPoint(point, near).distanceTo(point);
        if (distance < best) { best = distance; here = other; }
      }
      if (!here) { missed += 1; return; }
      const [a, b, c] = here.corners;
      const share = THREE.Triangle.getBarycoord(point, a, b, c, new THREE.Vector3())!;
      const wanted = here.normals[0].clone().multiplyScalar(share.x).addScaledVector(here.normals[1], share.y).addScaledVector(here.normals[2], share.z);
      const own = face.normals[at].clone().multiplyScalar(0.99);
      for (const other of face.normals) own.addScaledVector(other, 0.01 / 3);
      furthest = Math.max(furthest, THREE.MathUtils.radToDeg(own.angleTo(wanted)));
    });
  }
  return { furthest, missed };
}

const body = (kind: string, width: number, depth: number, height: number, more: Partial<WorkplaneShape> = {}) => {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind);
  return { ...(asset ? makeShapeFromAsset(asset) : { name: kind, color: "#d41721", rotation: 0 }), kind, id: `${kind}-${width}-${depth}-${height}-${JSON.stringify(more).length}`, x: 0, z: 0, elevation: 0, width, depth, height, size: Math.max(width, depth), ...more } as WorkplaneShape;
};

function meshBody(id: string, geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeBoundingBox();
  const box = flat.boundingBox!;
  flat.translate(0, -box.min.y, 0);
  const size = box.getSize(new THREE.Vector3());
  const positions = [...flat.getAttribute("position").array];
  return { ...body("box", size.x, size.z, size.y), kind: "mesh", id, importedMesh: { positions, normals: [...flat.getAttribute("normal").array], triangleCount: positions.length / 9, baseWidth: size.x, baseDepth: size.z, baseHeight: size.y, sourceFormat: "obj" } } as unknown as WorkplaneShape;
}

/** With a round spot where a ray from the outside meets it, cut into its faces. */
function spotted(shape: WorkplaneShape, from: THREE.Vector3, more: Partial<typeof DEFAULT_PAINT_TOOL> = {}) {
  const middle = new THREE.Vector3(0, shape.height / 2, 0);
  const ray = new THREE.Ray(from, middle.clone().sub(from).normalize());
  let hit: { point: THREE.Vector3; facing: THREE.Vector3; distance: number } | null = null;
  for (const { corners, facing } of drawnFaces(shape)) {
    const point = ray.intersectTriangle(corners[0], corners[1], corners[2], true, new THREE.Vector3());
    if (point && (!hit || point.distanceTo(from) < hit.distance)) hit = { point, facing, distance: point.distanceTo(from) };
  }
  const stroke = paintStrokeAt(shape, hit!.point, hit!.facing, { ...DEFAULT_PAINT_TOOL, mode: "circle", diameter: 6, color: "#2f9e44", ...more })!;
  return { ...shape, id: `${shape.id}-spot`, paint: [stroke] } as WorkplaneShape;
}

/** A bar with a slight edge along its top (two flat sides 20° apart) and one long edge rounded, lit as the CAD kernel gives it. */
function gable() {
  const outline = new THREE.Shape();
  const rise = 10 * Math.tan(THREE.MathUtils.degToRad(10));
  outline.moveTo(-10, 0); outline.lineTo(6, 0); outline.absarc(6, 4, 4, -Math.PI / 2, 0, false); outline.lineTo(10, 10); outline.lineTo(0, 10 + rise); outline.lineTo(-10, 10); outline.closePath();
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: 30, bevelEnabled: false, curveSegments: 12 }).toNonIndexed();
  geometry.translate(0, 0, -15);
  geometry.computeVertexNormals();
  // Only the rounding is lit round.
  const { position, normal } = geometry.attributes;
  for (let at = 0; at < position.count; at += 1) {
    const x = position.getX(at) - 6, y = position.getY(at) - 4;
    if (Math.abs(normal.getZ(at)) < 0.5 && Math.abs(Math.hypot(x, y) - 4) < 1e-4 && normal.getX(at) > 0.01 && normal.getY(at) < -0.01) normal.setXYZ(at, x / 4, y / 4, 0);
  }
  return meshBody("gable", geometry);
}

const CASES: Array<[string, () => WorkplaneShape, THREE.Vector3]> = [
  ["a sphere pressed flat to a lens", () => body("sphere", 80, 80, 10), new THREE.Vector3(60, 20, 12)],
  ["a sphere", () => body("sphere", 20, 20, 20), new THREE.Vector3(60, 20, 12)],
  ["a tiny sphere", () => body("sphere", 0.6, 0.6, 0.6), new THREE.Vector3(60, 20, 12)],
  ["a narrow ellipse", () => body("ellipse", 80, 10, 20), new THREE.Vector3(80, 12, 3)],
  ["a very narrow ellipse", () => body("ellipse", 80, 6, 20), new THREE.Vector3(80, 12, 2)],
  ["a cylinder of ten sides", () => body("cylinder", 20, 20, 20, { sides: 10 }), new THREE.Vector3(60, 14, 12)],
  ["a cylinder of three sides", () => body("cylinder", 20, 20, 20, { sides: 3 }), new THREE.Vector3(60, 14, 30)],
  ["a cylinder painted over its rim", () => body("cylinder", 20, 20, 20), new THREE.Vector3(30, 40, 4)],
  ["a flat cone, painted on its tip", () => body("cone", 40, 40, 5, { baseRadius: 20, topRadius: 0 }), new THREE.Vector3(1, 60, 0.4)],
  ["a cylinder that leans", () => body("cylinder", 20, 20, 20, { extrudeTopOffsetX: 6 }), new THREE.Vector3(60, 14, 12)],
  ["a tapered cylinder", () => body("cylinder", 20, 20, 20, { taperTopScale: 0.5 }), new THREE.Vector3(60, 14, 12)],
  ["a body of the CAD kernel with a slight edge", gable, new THREE.Vector3(1, 60, 2)],
  ["an OBJ of ten sides with its own smooth normals", () => meshBody("obj10", new THREE.CylinderGeometry(10, 10, 20, 10)), new THREE.Vector3(60, 14, 12)],
  ["an imported ball that leans", () => ({ ...meshBody("leaning", new THREE.SphereGeometry(10, 24, 16)), extrudeTopOffsetX: 5 }), new THREE.Vector3(60, 14, 12)],
  ["a mirrored lens", () => body("sphere", 80, 80, 10, { mirrorX: true }), new THREE.Vector3(60, 20, 12)],
  ["a mirrored cylinder of ten sides", () => body("cylinder", 20, 20, 20, { sides: 10, mirrorY: true }), new THREE.Vector3(60, 14, 12)],
  ["an imported ball that leans, mirrored", () => ({ ...meshBody("leaning-m", new THREE.SphereGeometry(10, 24, 16)), extrudeTopOffsetX: 5, mirrorX: true }), new THREE.Vector3(60, 14, 12)],
  ["a knot", () => body("scribble", 30, 30, 30), new THREE.Vector3(60, 14, 12)],
];

describe("a painted body is lit exactly as without its paint", () => {
  it.each(CASES)("%s", (name, make, from) => {
    const shape = make();
    const painted = spotted(shape, from, name.includes("tiny") ? { diameter: 0.2 } : {});
    expect(drawnFaces(painted).length, "the spot is cut in").toBeGreaterThan(drawnFaces(shape).length);
    const { furthest, missed } = furthestOff(painted);
    expect(missed).toBe(0);
    expect(furthest).toBeLessThan(1.5);
  }, 60_000);

  it("the paint of an OBJ, whole faces and nothing cut, leaves its normals too", () => {
    const shape = meshBody("obj10-faces", new THREE.CylinderGeometry(10, 10, 20, 10));
    const filled = spotted(shape, new THREE.Vector3(60, 14, 12), { mode: "fill", angle: 5 });
    expect(furthestOff(filled)).toEqual({ furthest: expect.closeTo(0, 1), missed: 0 });
  });

  it("keeps its material when the material cache is full: the body drawn once without paint cleared it out", () => {
    const lens = spotted(body("sphere", 81, 81, 10), new THREE.Vector3(60, 20, 12));
    lens.color = "#123456";
    // As many bodies in the view as the cache holds, each with a colour of its own.
    const others = [...sharedShapeMaterialCache.values()];
    others.forEach((entry) => { entry.users += 1; });
    const filled: string[] = [];
    while (sharedShapeMaterialCache.size < 128) {
      filled.push(`filled ${sharedShapeMaterialCache.size}`);
      sharedShapeMaterialCache.set(filled.at(-1)!, { material: new THREE.MeshStandardMaterial(), users: 1 });
    }
    try {
      const used: THREE.Material[] = [];
      createShapeObject(lens, false).traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (mesh.isMesh && mesh.userData.shapeSurface) used.push(...[mesh.material].flat());
      });
      const kept = new Map([...sharedShapeMaterialCache.values()].map((entry) => [entry.material as THREE.Material, entry.users]));
      expect(used.length).toBeGreaterThan(1);
      expect(used.filter((material) => material.userData.cached).map((material) => (kept.get(material) ?? 0) > 0)).not.toContain(false);
    } finally {
      filled.forEach((key) => sharedShapeMaterialCache.delete(key));
      others.forEach((entry) => { entry.users -= 1; });
    }
  });
});
