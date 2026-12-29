import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { planarFaces } from "@/lib/faceCentre";
import { pivotAfterJoin, planarFaceCentroid, planarFaceTriangles, shapePivotFromWorld, shapePivotWorld } from "@/lib/rotationPivot";
import type { WorkplaneShape } from "@/types/layerling";

function transformedBox(
  width: number,
  height: number,
  depth: number,
  rotDeg: [number, number, number],
  mirror: [number, number, number],
  offset: [number, number, number],
  asFloat32: boolean,
  subdiv = 2,
): Float32Array | Float64Array {
  const geom = new THREE.BoxGeometry(width, height, depth, subdiv, 1, subdiv);
  const nonIndexed = geom.toNonIndexed();
  const pos = nonIndexed.getAttribute("position");
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(rotDeg[0]),
      THREE.MathUtils.degToRad(rotDeg[1]),
      THREE.MathUtils.degToRad(rotDeg[2]),
      "YXZ",
    ),
  );
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...offset), q, new THREE.Vector3(...mirror));
  const out = asFloat32 ? new Float32Array(pos.count * 3) : new Float64Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(matrix);
    out[i * 3] = v.x;
    out[i * 3 + 1] = v.y;
    out[i * 3 + 2] = v.z;
  }
  geom.dispose();
  nonIndexed.dispose();
  return out;
}

function steppedPlate(rotDeg: [number, number, number], mirror: [number, number, number], stepHeight: number, asFloat32 = false) {
  const a = transformedBox(200, 1, 100, [0, 0, 0], [1, 1, 1], [0, 0, -50], false, 2);
  const b = transformedBox(200, 1, 100, [0, 0, 0], [1, 1, 1], [0, stepHeight, 50], false, 2);
  const combined = asFloat32 ? new Float32Array(a.length + b.length) : new Float64Array(a.length + b.length);
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(rotDeg[0]),
      THREE.MathUtils.degToRad(rotDeg[1]),
      THREE.MathUtils.degToRad(rotDeg[2]),
      "YXZ",
    ),
  );
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(12, -25, 8), q, new THREE.Vector3(...mirror));
  const v = new THREE.Vector3();
  let hitStepA = -1;
  for (let srcIdx = 0; srcIdx < 2; srcIdx += 1) {
    const src = srcIdx === 0 ? a : b;
    const base = srcIdx === 0 ? 0 : a.length;
    for (let i = 0; i < src.length; i += 3) {
      v.set(src[i], src[i + 1], src[i + 2]).applyMatrix4(matrix);
      combined[base + i] = v.x;
      combined[base + i + 1] = v.y;
      combined[base + i + 2] = v.z;
    }
  }
  // Find a top-face triangle of step A (before transform: all 3 corners at y = 0.5).
  for (let tri = 0; tri < a.length / 9; tri += 1) {
    const o = tri * 9;
    if (Math.abs(a[o + 1] - 0.5) < 1e-6 && Math.abs(a[o + 4] - 0.5) < 1e-6 && Math.abs(a[o + 7] - 0.5) < 1e-6) {
      hitStepA = tri;
      break;
    }
  }
  const expectedCentre = new THREE.Vector3(0, 0.5, -50).applyMatrix4(matrix);
  return { positions: combined, hitStepA, expectedCentre };
}

describe("fittedPlane on stepped plates with nearby parallel faces", () => {
  it("finds the full face on a 200 mm plate with a 0.03 mm parallel step in both planarFaceTriangles and faceCentre.planarFaces", () => {
    const { positions, hitStepA, expectedCentre } = steppedPlate([0, 0, 0], [1, 1, 1], 0.03, false);
    const face = planarFaceTriangles(positions, hitStepA);
    expect(face).not.toBeNull();
    expect(face!.triangles.length).toBe(8);
    const area = face!.triangles.reduce((sum, idx) => sum + face!.areas[idx], 0);
    expect(area).toBeCloseTo(20_000, 3);
    const centroid = planarFaceCentroid(positions, hitStepA)!;
    expect(Math.hypot(centroid.x - expectedCentre.x, centroid.y - expectedCentre.y, centroid.z - expectedCentre.z)).toBeLessThan(1e-4);

    // Twin caller: faceCentre.ts planarFaces uses fittedPlane with planeTolerance * 20.
    const faces = planarFaces(positions, null)!;
    const region = faces.faceOf(hitStepA)!;
    expect(faces.trianglesOf(hitStepA).length).toBe(8);
    expect(Math.hypot(region.centre[0] - expectedCentre.x, region.centre[1] - expectedCentre.y, region.centre[2] - expectedCentre.z)).toBeLessThan(1e-4);
  });

  it("finds the full face on a turned (37/23/11 deg) and mirrored stepped plate in Float32", () => {
    const { positions, hitStepA, expectedCentre } = steppedPlate([37, 23, 11], [-1, 1, 1], 0.03, true);
    const face = planarFaceTriangles(positions, hitStepA);
    expect(face).not.toBeNull();
    expect(face!.triangles.length).toBe(8);
    const area = face!.triangles.reduce((sum, idx) => sum + face!.areas[idx], 0);
    expect(Math.abs(area - 20_000)).toBeLessThan(0.5);
    const centroid = planarFaceCentroid(positions, hitStepA)!;
    expect(Math.hypot(centroid.x - expectedCentre.x, centroid.y - expectedCentre.y, centroid.z - expectedCentre.z)).toBeLessThan(1e-2);
  });

  it("keeps ordinary turned and mirrored 200 mm thin plates and pivot round-trips exact", () => {
    const positions = transformedBox(200, 0.2, 200, [37, 23, 11], [-1, 1, 1], [15, -30, 25], true, 4);
    let foundTop = false;
    for (let t = 0; t < positions.length / 9; t += 1) {
      const face = planarFaceTriangles(positions, t);
      if (!face) continue;
      const area = face.triangles.reduce((sum, idx) => sum + face.areas[idx], 0);
      if (area > 30_000) {
        expect(Math.abs(area - 40_000)).toBeLessThan(0.5);
        const o = t * 9;
        const a = new THREE.Vector3(positions[o], positions[o + 1], positions[o + 2]);
        const b = new THREE.Vector3(positions[o + 3], positions[o + 4], positions[o + 5]);
        const c = new THREE.Vector3(positions[o + 6], positions[o + 7], positions[o + 8]);
        const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
        const mid = a.clone().add(b).add(c).multiplyScalar(1 / 3);
        const joined = pivotAfterJoin({ x: 999, y: 999, z: 999 }, { point: mid, normal }, positions);
        const expected = planarFaceCentroid(positions, t)!;
        expect(Math.hypot(joined.x - expected.x, joined.y - expected.y, joined.z - expected.z)).toBeLessThan(1e-4);
        foundTop = true;
        break;
      }
    }
    expect(foundTop).toBe(true);

    const shape = {
      id: "plate", kind: "box", name: "Plate",
      x: 17.5, z: -22.3, elevation: -15.4,
      width: 200, height: 0.2, depth: 200,
      rotation: 23, rotationX: 37, rotationZ: 11,
      mirrorX: true, mirrorY: false, mirrorZ: true, color: "#cccccc",
    } as WorkplaneShape;
    const world = { x: 42.1, y: -12.7, z: 8.9 };
    const stored = shapePivotFromWorld(shape, world);
    const back = shapePivotWorld({ ...shape, rotationPivot: stored })!;
    expect(Math.hypot(back.x - world.x, back.y - world.y, back.z - world.z)).toBeLessThan(1e-10);
  });
});
