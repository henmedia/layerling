import type { Manifold, ManifoldToplevel } from "manifold-3d";
import type { Point2 } from "@/lib/holePattern";
import { freeManifold, loadedManifoldRuntime, noteManifoldFault, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { registerSessionCacheCleanup } from "@/lib/sessionCacheRelease";

/*
 * The workpiece round a drilling jig (drillJig.ts): the picked face says where the holes go, but the stops, a pin or a rim
 * meet the body beside and below it - past a chamfer, a rounded edge or the foot of an upright. The kernel cuts the body
 * into the part that lies beside the jig and tells its outline from above.
 */

type Vec = { x: number; y: number; z: number };
/** The jig's frame on the workpiece: a to the right and b down along the face, y out of it. */
export type JigBodyFrame = { origin: Vec; a: Vec; b: Vec; y: Vec };

export type JigBody = {
  /** What there is of the body between two heights over the face, seen from above: outer loops and the openings in them. */
  seen: (from: number, to: number) => JigLoops[];
  /** How far the part of the body inside a solid reaches along the frame, or null where they do not meet. */
  within: (shape: (solids: JigSolids) => Manifold) => JigReach | null;
};
/** Solids in the jig's frame to ask with. What they make is freed with the rest. */
export type JigSolids = {
  block: (a: readonly [number, number], b: readonly [number, number], y: readonly [number, number]) => Manifold;
  /** A cylinder along b, its axis `y` high. */
  lying: (radius: number, b: readonly [number, number], y: number) => Manifold;
  less: (solid: Manifold, ...others: Manifold[]) => Manifold;
};
export type JigLoops = { outer: Point2[]; openings: Point2[][] };
export type JigReach = { a: [number, number]; b: [number, number]; y: [number, number]; volume: number };

/** The last body asked for, as the kernel holds it: the settings change far more often than the body. */
let kept: { body: Float64Array; runtime: ManifoldToplevel; solid: Manifold | null } | null = null;
registerSessionCacheCleanup(() => {
  if (!kept) return;
  freeManifold(kept.solid);
  kept = null;
});

function solidOf(runtime: ManifoldToplevel, body: Float64Array): Manifold | null {
  if (kept?.body === body && kept.runtime === runtime) return kept.solid;
  if (kept?.runtime === runtime) freeManifold(kept.solid);
  kept = null;
  let solid: Manifold | null = null;
  try {
    const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(body), triVerts: Uint32Array.from({ length: Math.floor(body.length / 9) * 3 }, (_, index) => index) });
    mesh.merge();
    solid = runtime.Manifold.ofMesh(mesh);
    if (solid.status() !== "NoError" || solid.isEmpty()) {
      freeManifold(solid);
      solid = null;
    }
  } catch (error) {
    // An open mesh is no solid: the jig goes by the face alone then.
    if (!noteManifoldFault(error)) freeManifold(solid);
    solid = null;
  }
  kept = { body, runtime, solid };
  return solid;
}

const area = (loop: readonly Point2[]) => loop.reduce((sum, p, index) => {
  const q = loop[(index + 1) % loop.length];
  return sum + p.u * q.v - q.u * p.v;
}, 0) / 2;
export function insideLoop(loop: readonly Point2[], u: number, v: number) {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [p, q] = [loop[i], loop[j]];
    if (p.v > v !== q.v > v && u < ((q.u - p.u) * (v - p.v)) / (q.v - p.v) + p.u) inside = !inside;
  }
  return inside;
}

/**
 * Asks something of the body in the jig's frame; null where there is no kernel yet (it is asked for) or the mesh is no
 * closed solid. Whatever is made on the way is freed.
 */
export function askJigBody<T>(body: Float64Array | undefined, frame: JigBodyFrame, ask: (body: JigBody) => T): T | null {
  if (!body?.length) return null;
  const runtime = loadedManifoldRuntime();
  if (!runtime) {
    requestManifoldRuntime();
    return null;
  }
  const solid = solidOf(runtime, body);
  if (!solid) return null;
  const made: { delete: () => void }[] = [];
  const keep = <V extends { delete: () => void }>(value: V) => { made.push(value); return value; };
  const { origin: o, a, b, y } = frame;
  const into = (d: Vec) => -(o.x * d.x + o.y * d.y + o.z * d.z);
  // The kernel's y runs up the face, against b.
  const solids: JigSolids = {
    block: (as, bs, ys) => keep(keep(runtime.Manifold.cube([as[1] - as[0], bs[1] - bs[0], ys[1] - ys[0]])).translate([as[0], -bs[1], ys[0]])),
    lying: (radius, bs, height) => keep(keep(keep(runtime.Manifold.cylinder(bs[1] - bs[0], radius, radius, 128)).rotate([90, 0, 0])).translate([0, -bs[0], height])),
    less: (solid, ...others) => others.reduce((left, other) => keep(left.subtract(other)), solid),
  };
  try {
    // The kernel's axes are a, up the face (-b) and out of it, which is right-handed; column by column.
    const here = keep(solid.transform([a.x, -b.x, y.x, 0, a.y, -b.y, y.y, 0, a.z, -b.z, y.z, 0, into(a), -into(b), into(y), 1]));
    return ask({
      seen(from, to) {
        const above = keep(here.trimByPlane([0, 0, 1], from));
        const slab = keep(above.trimByPlane([0, 0, -1], -to));
        if (slab.isEmpty()) return [];
        const shadow = keep(keep(slab.project()).simplify(1e-3));
        const loops = shadow.toPolygons().map((loop) => loop.map(([u, v]) => ({ u, v: -v }))).filter((loop) => Math.abs(area(loop)) > 0.01);
        // Turned over by the change of sign: outer loops run the other way round than openings.
        const outers = loops.filter((loop) => area(loop) < 0);
        const openings = loops.filter((loop) => area(loop) > 0);
        const size = (loop: Point2[]) => Math.abs(area(loop));
        const owner = openings.map((loop) => outers.filter((outer) => insideLoop(outer, loop[0].u, loop[0].v)).sort((p, q) => size(p) - size(q))[0]);
        return outers.map((outer) => ({ outer, openings: openings.filter((_, index) => owner[index] === outer) }));
      },
      within(shape) {
        const met = keep(here.intersect(shape(solids)));
        if (met.isEmpty()) return null;
        const { min, max } = met.boundingBox();
        return { a: [min[0], max[0]], b: [-max[1], -min[1]], y: [min[2], max[2]], volume: met.volume() };
      },
    });
  } catch (error) {
    noteManifoldFault(error);
    return null;
  } finally {
    made.reverse().forEach(freeManifold);
  }
}
