import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree } from "three-mesh-bvh";
import { ownerCoveringTriangle } from "@/lib/partColorCover";

const REF_DIRECTION = new THREE.Vector3(0.5774, 0.5773, 0.5775).normalize();
const REF_SAMPLES: Array<[number, number]> = (() => {
  const samples: Array<[number, number]> = [];
  const steps = 6;
  for (let i = 0; i <= steps; i += 1) {
    for (let j = 0; j <= steps - i; j += 1) samples.push([(i + 0.15) / (steps + 0.45), (j + 0.15) / (steps + 0.45)]);
  }
  return samples;
})();

function referenceOwnerCoveringTriangle<T extends { probe: THREE.Mesh; box: THREE.Box3 }>(
  candidates: T[],
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  faceNormal: THREE.Vector3,
  inset: number,
  raycaster: THREE.Raycaster,
  order: (left: T, right: T) => number,
): T {
  const counts = new Map<T, number>(candidates.map((candidate) => [candidate, 0]));
  const point = new THREE.Vector3();
  for (const [u, v] of REF_SAMPLES) {
    point.copy(a).multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v).addScaledVector(faceNormal, -inset);
    for (const candidate of candidates) {
      if (!candidate.box.containsPoint(point)) continue;
      raycaster.set(point, REF_DIRECTION);
      if (raycaster.intersectObject(candidate.probe, false).length % 2 === 1) counts.set(candidate, (counts.get(candidate) ?? 0) + 1);
    }
  }
  return candidates.reduce((best, candidate) => {
    const difference = (counts.get(candidate) ?? 0) - (counts.get(best) ?? 0);
    return difference > 0 || (difference === 0 && order(candidate, best) < 0) ? candidate : best;
  });
}

function makeProbe(geometry: THREE.BufferGeometry, idx: number) {
  const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
  nonIndexed.computeBoundingBox();
  computeBoundsTree.call(nonIndexed, { targetLeafSize: 12 });
  const probe = new THREE.Mesh(nonIndexed, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.raycast = acceleratedRaycast;
  return { probe, box: nonIndexed.boundingBox!, idx };
}

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("audit gp22-07: ownerCoveringTriangle exact parity", () => {
  it("matches reference bit-for-bit across 600 random triangles, unsorted candidates, ties, small and mirrored meshes", () => {
    const boxA = new THREE.BoxGeometry(100, 10, 100);
    boxA.translate(50, 5, 50);
    const boxB = new THREE.BoxGeometry(60, 10, 60);
    boxB.translate(50, 5, 50);
    // Small mesh (4 triangles: tetrahedron)
    const tetra = new THREE.TetrahedronGeometry(30);
    tetra.translate(40, 5, 40);
    // Mirrored / negatively scaled box
    const mirroredBox = new THREE.BoxGeometry(50, 10, 50);
    mirroredBox.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1));
    mirroredBox.translate(65, 5, 65);

    const probes = [
      makeProbe(boxA, 0),
      makeProbe(boxB, 1),
      makeProbe(tetra, 2),
      makeProbe(mirroredBox, 3),
    ];
    const rand = mulberry32(20261220);
    const raycaster = new THREE.Raycaster();
    const normal = new THREE.Vector3(0, 1, 0);
    const order = (l: (typeof probes)[0], r: (typeof probes)[0]) => l.idx - r.idx;
    const tiedOrder = (l: (typeof probes)[0], r: (typeof probes)[0]) => Math.floor(l.idx / 2) - Math.floor(r.idx / 2);

    let diffs = 0;
    for (let i = 0; i < 600; i += 1) {
      const x = rand() * 90;
      const z = rand() * 90;
      const a = new THREE.Vector3(x, 10, z);
      const b = new THREE.Vector3(x + 2 + rand() * 25, 10, z + (rand() - 0.5) * 10);
      const c = new THREE.Vector3(x + (rand() - 0.5) * 20, 10, z + 2 + rand() * 25);
      // Alternate sorted, reverse-sorted, shuffled, and tied orders
      const list = i % 3 === 0 ? probes : i % 3 === 1 ? [...probes].reverse() : [probes[2], probes[0], probes[3], probes[1]];
      const cmp = i % 5 === 0 ? tiedOrder : order;
      const expected = referenceOwnerCoveringTriangle(list, a, b, c, normal, 0.02, raycaster, cmp);
      const actual = ownerCoveringTriangle(list, a, b, c, normal, 0.02, raycaster, cmp);
      if (actual !== expected) diffs += 1;
    }
    expect(diffs).toBe(0);
    // Single-candidate fast return
    expect(ownerCoveringTriangle([probes[2]], new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), normal, 0.02, raycaster, order)).toBe(probes[2]);

    probes.forEach((p) => {
      p.probe.geometry.dispose();
      (p.probe.material as THREE.Material).dispose();
    });
  });
});
