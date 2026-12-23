import type { ManifoldToplevel, Rect } from "manifold-3d";
import { bodyWithCavities, cavitiesOf } from "@/lib/clearanceCheck";
import type { ManifoldSolid } from "@/lib/manifoldSplit";

/*
 * Which bodies of a design the layer check holds against themselves. Two parts printed in place with a gap between them
 * do not carry each other: beside a slope, the layer below of the part next to it lies just as near as the slope's own.
 * So each part is looked at apart from those near it. Parts are what does not touch: a body with the hollows inside it,
 * joined with all it touches, and a support rib with the part it was built for (lib/supportRibMark.ts).
 */

/** Parts no further apart than this, mm, touch: the check names the owner of a place with the same measure. */
export const LAYER_CHECK_TOUCH = 0.02;
/** How far from a rib, mm, the shell it holds is looked for. */
const RIB_SEARCH = 5;

/**
 * A part of the design: its shells, the hollows turned inside out, and the box round them seen from above (z up).
 * `solids` gives its bodies with their hollows cut out.
 */
export type LayerPart = { shells: ManifoldSolid[]; box: Rect; solids: () => ManifoldSolid[] };

function apartBy(a: Rect, b: Rect, margin: number) {
  return a.min[0] - margin > b.max[0] || b.min[0] - margin > a.max[0] || a.min[1] - margin > b.max[1] || b.min[1] - margin > a.max[1];
}

/** All pairs whose boxes seen from above lie within `margin`. */
function nearPairs(boxes: readonly Rect[], margin: number) {
  const order = boxes.map((_, index) => index).sort((a, b) => boxes[a].min[0] - boxes[b].min[0]);
  const pairs: Array<[number, number]> = [];
  order.forEach((one, at) => {
    for (let next = at + 1; next < order.length && boxes[order[next]].min[0] - margin <= boxes[one].max[0]; next += 1) {
      if (!apartBy(boxes[one], boxes[order[next]], margin)) pairs.push([one, order[next]]);
    }
  });
  return pairs;
}

const flat = ({ min, max }: ReturnType<ManifoldSolid["boundingBox"]>): Rect => ({ min: [min[0], min[1]], max: [max[0], max[1]] });

/**
 * The parts of a design from its shells (z up): `bodies` the outer ones, `cavities` those turned inside out. `ribs` are
 * pairs of a rib and the solid it holds: one part though a gap parts them, but only with the shell nearest to the rib.
 */
export function layerPartsOf(
  runtime: ManifoldToplevel,
  bodies: readonly ManifoldSolid[],
  cavities: readonly ManifoldSolid[],
  ribs: ReadonlyArray<readonly [ManifoldSolid, ManifoldSolid]>,
  keep: <T extends { delete?: () => void }>(value: T) => T,
): LayerPart[] {
  const holes = cavities.length && bodies.length > 1 ? cavitiesOf(bodies, cavities) : null;
  const shells = bodies.map((body) => [body, ...(holes ? holes.get(body) ?? [] : cavities)]);
  const boxes = bodies.map((body) => body.boundingBox());
  const root = bodies.map((_, index) => index);
  const find = (index: number): number => {
    let top = index;
    while (root[top] !== top) top = root[top];
    root[index] = top;
    return top;
  };
  const join = (a: number, b: number) => {
    const one = find(a), other = find(b);
    root[Math.max(one, other)] = Math.min(one, other);
  };
  const solids = new Map<number, ManifoldSolid>();
  // With its hollows cut out, as a body inside one touches nothing there. Composing the shells would fill them: the
  // kernel joins what it composes.
  const solidOf = (index: number) => {
    let solid = solids.get(index);
    if (!solid) {
      const made: ManifoldSolid[] = [];
      solid = shells[index].length === 1 ? shells[index][0] : bodyWithCavities(runtime, shells[index][0], shells[index].slice(1), made);
      made.forEach(keep);
      solids.set(index, solid);
    }
    return solid;
  };
  for (const [a, b] of nearPairs(boxes.map(flat), LAYER_CHECK_TOUCH)) {
    if (boxes[a].min[2] - LAYER_CHECK_TOUCH > boxes[b].max[2] || boxes[b].min[2] - LAYER_CHECK_TOUCH > boxes[a].max[2] || find(a) === find(b)) continue;
    if (solidOf(a).minGap(solidOf(b), LAYER_CHECK_TOUCH * 2) <= LAYER_CHECK_TOUCH) join(a, b);
  }
  for (const pair of ribs) {
    const [rib, held] = pair.map((solid) => {
      const box = solid.boundingBox();
      return bodies.map((_, index) => index).filter((index) => [0, 1, 2].every((axis) => boxes[index].min[axis] <= box.max[axis] && boxes[index].max[axis] >= box.min[axis])
        && keep(solidOf(index).intersect(solid)).volume() > 1e-6);
    });
    for (const one of rib) {
      if (held.length < 2) held.forEach((other) => join(one, other));
      else {
        const gaps = held.map((other) => (find(one) === find(other) ? 0 : solidOf(one).minGap(solidOf(other), RIB_SEARCH)));
        join(one, held[gaps.indexOf(Math.min(...gaps))]);
      }
    }
  }
  const parts = new Map<number, LayerPart & { members: number[] }>();
  bodies.forEach((_, index) => {
    const box = flat(boxes[index]);
    const part = parts.get(find(index));
    if (!part) {
      const members = [index];
      parts.set(find(index), { shells: [...shells[index]], box, members, solids: () => members.map(solidOf) });
      return;
    }
    part.members.push(index);
    part.shells.push(...shells[index]);
    part.box = {
      min: [Math.min(part.box.min[0], box.min[0]), Math.min(part.box.min[1], box.min[1])],
      max: [Math.max(part.box.max[0], box.max[0]), Math.max(part.box.max[1], box.max[1])],
    };
  });
  return [...parts.values()];
}

/**
 * The parts sorted into sets in which no two come nearer than `margin` seen from above, so a cut through one set tells
 * by the box which part an island belongs to: one set for parts standing side by side, two for a ball in its socket.
 */
export function layerPartSets(parts: readonly LayerPart[], margin: number): LayerPart[][] {
  const near = parts.map((): number[] => []);
  for (const [a, b] of nearPairs(parts.map(({ box }) => box), margin)) {
    near[a].push(b);
    near[b].push(a);
  }
  const setOf: number[] = [];
  const sets: LayerPart[][] = [];
  parts.forEach((part, index) => {
    const taken = new Set(near[index].map((other) => setOf[other]));
    let set = 0;
    while (taken.has(set)) set += 1;
    setOf[index] = set;
    (sets[set] ??= []).push(part);
  });
  return sets;
}
