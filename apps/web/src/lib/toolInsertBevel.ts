import type { ManifoldToplevel } from "manifold-3d";
import type { TracePoint } from "@/lib/pictureTrace";
import { pocketRingPoints, type PocketOutline } from "@/lib/toolInsert";

/** How high one step of a pocket's bevel is, in mm: one usual print layer, so the printer lays it as drawn. */
export const POCKET_BEVEL_STEP = 0.2;
/** The rounds a pocket's outline gets where it is grown round a corner: as many to a full turn. */
const BEVEL_ROUND_SEGMENTS = 48;

/**
 * The bevel round the top of a tool insert's pockets, as the body that cuts it: the pockets' outlines grown step by step,
 * by `chamfer` at the top, so each pocket widens towards the top at 45° and a tool drops in more easily. It stands from 0
 * up to `chamfer + overshoot` (y up), x across and z to the front from `centre` as the pockets' sketch is measured, as
 * triangles of nine numbers each. The kernel that cuts the pockets cannot bevel their traced outlines reliably, so the
 * bevel is built in steps of a print layer, each grown as far as the bevel reaches at its top; each step reaches up to
 * the top, so they overlap and join into one body. Null without a bevel or a pocket.
 */
export function pocketBevelPositions(runtime: ManifoldToplevel, outline: Pick<PocketOutline, "rings">, centre: TracePoint, chamfer: number, overshoot: number): Float32Array | null {
  if (!(chamfer > 0)) return null;
  const loops = outline.rings.map((ring) => pocketRingPoints(ring).map((point) => [point.x - centre.x, point.y - centre.y] as [number, number])).filter((loop) => loop.length >= 3);
  if (!loops.length) return null;
  const made: Array<{ delete(): void }> = [];
  const keep = <T extends { delete(): void }>(item: T) => {
    made.push(item);
    return item;
  };
  try {
    const region = keep(new runtime.CrossSection(loops, "EvenOdd"));
    const steps = Math.max(1, Math.ceil(chamfer / POCKET_BEVEL_STEP - 1e-9));
    const rise = chamfer / steps;
    const top = chamfer + overshoot;
    // Each intermediate step only needs to reach slightly into the next wider step above it; extruding every step all
    // the way to `top` stacks up to 25 coplanar top faces at `z = top` and makes Manifold.union >10x slower.
    const overlap = Math.min(0.05, rise * 0.25);
    const pieces = [];
    for (let step = 1; step <= steps; step += 1) {
      const grown = keep(region.offset((chamfer * step) / steps, "Round", 2, BEVEL_ROUND_SEGMENTS));
      const bottom = rise * (step - 1);
      const height = step === steps ? top - bottom : rise + overlap;
      pieces.push(keep(keep(grown.extrude(height)).translate([0, 0, bottom])));
    }
    const mesh = keep(runtime.Manifold.union(pieces)).getMesh();
    const positions = new Float32Array(mesh.triVerts.length * 3);
    // The section lies in x and the sketch's z, the extrusion runs along z: y up is (x, extrusion, sketch z). Swapping two
    // axes mirrors the body, so each triangle is walked the other way round to keep facing out.
    for (let index = 0; index < mesh.triVerts.length; index += 3) {
      [mesh.triVerts[index], mesh.triVerts[index + 2], mesh.triVerts[index + 1]].forEach((vertex, corner) => {
        const at = (index + corner) * 3;
        positions[at] = mesh.vertProperties[vertex * mesh.numProp];
        positions[at + 1] = mesh.vertProperties[vertex * mesh.numProp + 2];
        positions[at + 2] = mesh.vertProperties[vertex * mesh.numProp + 1];
      });
    }
    return positions.length ? positions : null;
  } finally {
    new Set(made).forEach((item) => item.delete());
  }
}
