import * as THREE from "three";

/** The direction of the inside test: oblique, so a ray rarely runs along an edge or a face. */
const COVER_PROBE_DIRECTION = new THREE.Vector3(0.5774, 0.5773, 0.5775).normalize();

/** Where in a triangle the covering test looks: its corners pulled in a little, its edges and its inside. */
const COVER_SAMPLES: Array<[number, number]> = (() => {
  const samples: Array<[number, number]> = [];
  const steps = 6;
  for (let i = 0; i <= steps; i += 1) {
    for (let j = 0; j <= steps - i; j += 1) samples.push([(i + 0.15) / (steps + 0.45), (j + 0.15) / (steps + 0.45)]);
  }
  return samples;
})();

/**
 * Of the parts a triangle's middle lies in, the one whose inside reaches the most of the triangle, sampled just
 * behind its face; between parts that reach all of it, the one higher in the Objects list. The view and the 3MF
 * export ask the same (Issue #2212).
 */
export function ownerCoveringTriangle<T extends { probe: THREE.Mesh; box: THREE.Box3 }>(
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
  for (const [u, v] of COVER_SAMPLES) {
    point.copy(a).multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v).addScaledVector(faceNormal, -inset);
    for (const candidate of candidates) {
      if (!candidate.box.containsPoint(point)) continue;
      raycaster.set(point, COVER_PROBE_DIRECTION);
      if (raycaster.intersectObject(candidate.probe, false).length % 2 === 1) counts.set(candidate, (counts.get(candidate) ?? 0) + 1);
    }
  }
  return candidates.reduce((best, candidate) => {
    const difference = (counts.get(candidate) ?? 0) - (counts.get(best) ?? 0);
    return difference > 0 || (difference === 0 && order(candidate, best) < 0) ? candidate : best;
  });
}
