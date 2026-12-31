import { cylinderInstead, freeformShare, isSlightCone, type MeshSegmentation, segmentMesh, weldMesh } from "@/lib/meshSurfaceSegments";

/*
 * The part of Make exact's offer that runs in its worker. It lives apart from makeExactOffer.ts, which starts that
 * worker: if the worker imported the file that starts it, webpack would see a chunk cycle between the two.
 */

/** The check stops after this long, without an offer: on free-form meshes and rings it can take minutes. */
export const EXACT_OFFER_CHECK_MS = 5_000;

/** A slightly tapered face is drawn with up to 800 triangles (a 4 mm hole, 10 mm deep): with fewer than this to each, the exact body would be no lighter. */
const TRIANGLES_PER_SLIGHT_CONE = 1_000;

/**
 * Whether a mesh comes apart into few clean faces: next to nothing in doubt, and many triangles to a face. It runs for
 * as long as it needs, so the page asks through exactOfferFitsOffThread.
 *
 * Holes and posts that taper by less than half a degree come out as strips and facets at first. As in Make exact
 * (withSlightCones), a mesh is looked at again for them only where one was seen and no more than half of it is in doubt,
 * and taken only where no cylinder would do for such a cone; and here only in what is left of the time.
 */
export function exactOfferFits(positions: ArrayLike<number>) {
  const startedAt = Date.now();
  const welded = weldMesh(positions, undefined, true);
  const clean = (seg: MeshSegmentation | null) => Boolean(seg && freeformShare(seg) <= 0.01 && seg.regions.length * 20 <= welded.triangles.length);
  const seg = segmentMesh(welded, { budgetMs: EXACT_OFFER_CHECK_MS, noteSlightCones: true });
  if (clean(seg)) return true;
  const left = EXACT_OFFER_CHECK_MS - (Date.now() - startedAt);
  if (!seg?.slightConeSeen || seg.timedOut || left <= 0 || freeformShare(seg) > 0.5) return false;
  const again = segmentMesh(welded, { budgetMs: left, freeNumbers: true, slightCones: true });
  if (!again || !clean(again)) return false;
  const cones = again.regions.flatMap(({ surface, triangles }) => (isSlightCone(surface) ? [{ surface, triangles }] : []));
  if (cones.length * TRIANGLES_PER_SLIGHT_CONE > welded.triangles.length) return false;
  const { points, triangles: corners } = again.mesh;
  return !cones.some(({ surface, triangles }) => cylinderInstead(surface, [...new Set(triangles.flatMap((t) => corners[t]))].map((v) => points[v]), again.tolerance * 2));
}

export type ExactOfferRequest = { positions: Float32Array };
export type ExactOfferResponse = { fits: boolean };
