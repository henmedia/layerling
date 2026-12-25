import { ringsInCorners, stepsInside, type CadSketchRegion, type OrderedCadSketchPath, type OrderedCadSketchStep } from "@/lib/sketchCadProfile";

/** Two corners nearer than this, in mm, are one point to the kernel. */
const SAME_POINT = 1e-7;

type Steps = readonly OrderedCadSketchStep[];

const together = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.abs(a.x - b.x) <= SAME_POINT && Math.abs(a.z - b.z) <= SAME_POINT;
const rotated = <T>(steps: readonly T[], start: number) => [...steps.slice(start), ...steps.slice(0, start)];
const turned = (steps: Steps) => steps.map(({ segment, from, to }) => ({ segment, from: to, to: from })).reverse();

/** Twice the area the steps take round, with the sign of the way they run; a curve counts with its handles' true share. */
function signedArea(steps: Steps) {
  const cross = (a: { x: number; z: number }, b: { x: number; z: number }) => a.x * b.z - b.x * a.z;
  return steps.reduce((sum, { segment, from, to }) => {
    const forward = segment.startId === from.id;
    const first = forward ? from.handleOut : from.handleIn;
    const second = forward ? to.handleIn : to.handleOut;
    if ((segment.kind ?? "line") === "line" || !first || !second) return sum + cross(from, to);
    return sum + (6 * cross(from, first) + 3 * cross(from, second) + cross(from, to) + 3 * cross(first, second) + 3 * cross(first, to) + 6 * cross(second, to)) / 10;
  }, 0);
}

/** Which way a step leaves its first corner, as an angle; `back` for the way it came into its last one. */
function heading({ segment, from, to }: OrderedCadSketchStep, back = false) {
  const forward = segment.startId === from.id;
  const first = forward ? from.handleOut : from.handleIn;
  const second = forward ? to.handleIn : to.handleOut;
  const [corner, handle, other] = back ? [to, second, from] : [from, first, to];
  const towards = (segment.kind ?? "line") !== "line" && first && second && !together(handle!, corner) ? handle! : other;
  return Math.atan2(towards.z - corner.z, towards.x - corner.x);
}

/**
 * An outline and holes that each meet it in one corner of their own, as one wire: round the outline, at such a corner
 * round its holes the other way, and on. The kernel takes no hole with a corner of its outline, and a wire that begins
 * in that corner comes out broken too, so it begins in one that is passed once. Several holes in one corner are taken in
 * the order they lie round it, from the side the outline comes in. The holes that meet the outline in no corner, or in
 * more than one, are left over; null when all are.
 */
function wireWithHoles(outer: OrderedCadSketchPath, outline: Steps, holes: readonly Steps[]): { outer: OrderedCadSketchPath; left: Steps[] } | null {
  const around = signedArea(outline);
  const joined = new Map<number, OrderedCadSketchStep[][]>();
  const left: Steps[] = [];
  for (const hole of holes) {
    const met = outline.flatMap((step, at) => hole.flatMap((other, holeAt) => (together(step.from, other.from) ? [{ at, holeAt }] : [])));
    if (met.length !== 1) {
      left.push(hole);
      continue;
    }
    const ring = rotated(hole, met[0].holeAt);
    joined.set(met[0].at, [...(joined.get(met[0].at) ?? []), signedArea(ring) * around > 0 ? turned(ring) : ring]);
  }
  if (joined.size === 0) return null;
  joined.forEach((rings, at) => {
    const comesIn = heading(outline[(at + outline.length - 1) % outline.length], true);
    const away = (ring: Steps) => {
      const angle = (comesIn - heading(ring[0])) * Math.sign(around);
      const round = angle - Math.floor(angle / (2 * Math.PI)) * 2 * Math.PI;
      // Along the outline's own edge, but for the last digits of a handle: first, not all the way round.
      return round > 2 * Math.PI - 1e-9 ? 0 : round;
    };
    rings.sort((a, b) => away(a) - away(b));
  });
  const walk = outline.flatMap((step, at) => [...(joined.get(at) ?? []).flat(), step]);
  const passedOnce = (step: OrderedCadSketchStep) => walk.every((other) => other === step || !together(other.from, step.from));
  const first = outline.find((_, at) => !joined.has(at)) ?? walk.find(passedOnce);
  if (!first) return null;
  const steps = rotated(walk, walk.indexOf(first));
  return { outer: { ...outer, points: steps.map((step) => step.from), steps }, left };
}

/**
 * The regions with every hole that shares one corner with its outline in the outline's wire, and an island in such a hole
 * as a region of its own. Null where there is none, or where one fits in nowhere.
 */
export function regionsWithHolesInCorners(regions: readonly CadSketchRegion[]): CadSketchRegion[] | null {
  let changed = false;
  const next: CadSketchRegion[] = [];
  for (const region of regions) {
    const rings = ringsInCorners(region.outer.steps);
    const own = (rings ?? []).filter((ring) => ring.depth % 2 === 1).map((ring) => ring.steps);
    // Innermost first, so a hole goes to the island it lies in and not to the outline round both.
    const outlines = rings ? rings.filter((ring) => ring.depth % 2 === 0).sort((a, b) => b.depth - a.depth).map((ring) => ring.steps) : [region.outer.steps];
    const open: Steps[] = [...own, ...region.holes.map((hole) => hole.steps)];
    const holesOf = new Map<Steps, Steps[]>(outlines.map((outline) => [outline, []]));
    for (const hole of open) holesOf.get(outlines.find((outline) => stepsInside(hole, outline)) ?? outlines[outlines.length - 1])!.push(hole);
    for (const outline of outlines.reverse()) {
      const holes = holesOf.get(outline)!;
      const wire = wireWithHoles(region.outer, outline, holes);
      const left = wire?.left ?? holes;
      if (left.some((hole) => own.some((ring) => ring === hole))) return null;
      if (wire || rings) changed = true;
      next.push({
        outer: wire?.outer ?? (rings ? { ...region.outer, points: outline.map((step) => step.from), steps: [...outline] } : region.outer),
        holes: region.holes.filter((hole) => left.includes(hole.steps)),
      });
    }
  }
  return changed ? next : null;
}
