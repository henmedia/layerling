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

const COVER_POINTS: THREE.Vector3[] = COVER_SAMPLES.map(() => new THREE.Vector3());
const COVER_HITS: THREE.Intersection[] = [];

const PROBE_INVERSE = new THREE.Matrix4();
const PROBE_DIRECTION = new THREE.Vector3();

/**
 * Whether the point a ray starts at lies in the body it met `hits` times, by which way it passes each of the faces. Where
 * shells of one body lie in each other, the parts of a plain group that is a part itself, the ray leaves it once for each:
 * the number of hits alone took such a place for outside.
 */
export function startsInside(hits: readonly THREE.Intersection[], probe: THREE.Mesh, direction: THREE.Vector3): boolean {
  if (hits.length % 2 === 1) return true;
  if (!hits.length) return false;
  PROBE_DIRECTION.copy(direction).transformDirection(PROBE_INVERSE.copy(probe.matrixWorld).invert());
  let out = 0;
  for (const { face } of hits) if (face) out += face.normal.dot(PROBE_DIRECTION) > 0 ? 1 : -1;
  return out !== 0;
}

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
  if (candidates.length <= 1) return candidates[0];
  let ordered = candidates;
  for (let index = 1; index < candidates.length; index += 1) {
    if (order(candidates[index - 1], candidates[index]) > 0) {
      ordered = candidates.slice().sort(order);
      break;
    }
  }
  const sampleCount = COVER_SAMPLES.length;
  for (let sample = 0; sample < sampleCount; sample += 1) {
    const [u, v] = COVER_SAMPLES[sample];
    COVER_POINTS[sample].copy(a).multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v).addScaledVector(faceNormal, -inset);
  }
  let best = ordered[0];
  let bestCount = -1;
  try {
    for (let index = 0; index < ordered.length; index += 1) {
      const candidate = ordered[index];
      let count = 0;
      if (candidate.probe.layers.test(raycaster.layers)) {
        for (let sample = 0; sample < sampleCount; sample += 1) {
          if (count + (sampleCount - sample) <= bestCount) break;
          const point = COVER_POINTS[sample];
          if (!candidate.box.containsPoint(point)) continue;
          raycaster.set(point, COVER_PROBE_DIRECTION);
          COVER_HITS.length = 0;
          candidate.probe.raycast(raycaster, COVER_HITS);
          if (startsInside(COVER_HITS, candidate.probe, COVER_PROBE_DIRECTION)) count += 1;
        }
      }
      if (count > bestCount) {
        best = candidate;
        bestCount = count;
        if (bestCount === sampleCount) break;
      }
    }
  } finally {
    COVER_HITS.length = 0;
  }
  return best;
}
