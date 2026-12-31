import type { ManifoldToplevel } from "manifold-3d";
import type { ManifoldSolid } from "@/lib/editorMeshCore";

/**
 * A lid's hinge without a pin (Discussion #2924), for small boxes, where a printed pin with clips over it is fiddly and
 * breaks: a half-round dot on each of the box's two outer parts, facing inwards, and a hollow for it in each end of the
 * lid's part between them. The lid is pressed down between the two until the dots click into the hollows, and it turns
 * on them.
 *
 * To let the lid's part past, each outer part has to give way by as much as its dot reaches into it. A knuckle standing
 * a few mm out of a wall cannot: bent that far it cracks. So each outer part is slit from the top down, and what stands
 * on its inner side is a leaf, free of the box's wall as well, that carries the dot and bends like a spring. A leaf as
 * long as L and T thick whose end is pushed D aside is strained by 1.5 T D / L² where it starts, and L is chosen so that
 * this is LID_HINGE_DOT_STRAIN (worked out with finite elements, box wall and all, it comes to 1 to 1.4 % at the
 * worst spot). The leaf stands upright as the box prints, so it is bent across its layers, where PLA breaks at about 1.5
 * to 2 %. What is left of the outer part behind the slit is joined to the wall and does not bend: the leaf comes to rest
 * on it when it is bent half as far again as the dot asks for.
 *
 * Everything prints without support: the dots and the hollows are cones at 45 degrees with a round tip, and the outer
 * parts stand on a 45 degree slope from the wall, or on the print bed beside a box too low for that.
 *
 * Here x runs along the hinge, y out of the box's back and z up, as in lidTool.ts.
 */

/** How far a dot reaches into the lid's part past the gap, in mm: 0 for as far as suits the box, else between these. */
export const DEFAULT_LID_HINGE_DOT_REACH = 0;
export const MIN_LID_HINGE_DOT_REACH = 0.3;
export const MAX_LID_HINGE_DOT_REACH = 1.2;
/** What `DEFAULT_LID_HINGE_DOT_REACH` starts from; on a low or a narrow box it goes down from there in these steps. */
const AUTO_REACH = 0.6;
const AUTO_REACH_STEP = 0.05;

/** How far the leaf is strained at its root as the lid clicks in: PLA breaks at about 0.015 to 0.02 across its layers. */
export const LID_HINGE_DOT_STRAIN = 0.01;
/** The slit behind a leaf is this many times as wide as its dot reaches in: there the leaf comes to rest. */
const SLIT_SHARE = 1.5;
/** What is left of an outer part behind the slit, along the hinge, in mm: four lines of a 0.4 mm nozzle. */
const STOP_WIDTH = 1.6;
/** A leaf is no thinner than two lines of a 0.4 mm nozzle; where there is room for a longer one, it is up to four, or twice what the dot reaches in. */
const MIN_LEAF = 0.8;
const FULL_LEAF = 1.6;
const LEAF_STEP = 0.05;
/** The dot's round tip, as a share of the dot's height. */
const TIP_SHARE = 0.6;
/** What the lid's part keeps round the mouth of a hollow, and between its two hollows, in mm. */
const HOLLOW_WALL = 1.2;
/** How far a leaf stays clear of the box's wall, in mm, so the two do not print as one. */
export const LID_HINGE_DOT_WALL_GAP = 0.5;
/** How thick an outer part is below its slit where its slope begins, and at least where it stands on the print bed, in mm. */
const SLOPE_ROOT = 1;
const BED_ROOT = 1.6;
/** How far the outer parts reach into the wall, so they join it, in mm, and how high their slope starts above the bed at least. */
const WALL_REACH = 0.4;
const SLOPE_CLEAR = 0.4;
/** How many sides a dot's, a hollow's and a part's circle has. */
const SIDES = 48;

/** A dot hinge's sizes, in mm. */
export type LidHingeDots = {
  /** How far each dot reaches into the lid's part past the gap: how far its leaf bends as the lid clicks in. */
  reach: number;
  /** How far the dot stands out of its leaf, how wide it is there, and its tip's radius. */
  height: number;
  base: number;
  tip: number;
  /** The leaf's thickness along the hinge and its length from its root up to the dot, and the slit's width behind it. */
  leaf: number;
  length: number;
  slit: number;
  /** The radius of the lid's part, and of the round tops of the outer parts. */
  radius: number;
  /** How wide each outer part is along the hinge: leaf, slit and what is left behind it. */
  width: number;
  /** How wide the lid's part has to be at least: a hollow in each end and a wall between the two. */
  between: number;
  /** The gap between an outer part and the lid's on each side, and the hollows' play round the dots. */
  gap: number;
  play: number;
};

/** Kept to what the hinge can do: 0 for as far as suits the box, else MIN_LID_HINGE_DOT_REACH at least. */
export function normalizeLidHingeDotReach(value: number) {
  if (!(value > 0)) return 0;
  return Math.min(MAX_LID_HINGE_DOT_REACH, Math.max(MIN_LID_HINGE_DOT_REACH, value));
}

/** How long a leaf this thick is, in mm, so that bending its end by `reach` strains its root by LID_HINGE_DOT_STRAIN. */
export function lidHingeDotLeafLength(leaf: number, reach: number) {
  return Math.sqrt((1.5 * leaf * reach) / LID_HINGE_DOT_STRAIN);
}

/** The thinnest leaf that still holds a dot reaching in this far, in mm. */
const thinnestLeaf = (reach: number) => Math.max(MIN_LEAF, (4 / 3) * reach);

/** The sizes of a dot hinge with dots reaching in this far on leaves this thick. */
export function lidHingeDotSizes(reach: number, leaf: number, gap: number, play: number): LidHingeDots {
  const height = reach + gap;
  const tip = TIP_SHARE * height;
  // A cone at 45 degrees that goes over into the ball at its tip: the ball's middle is `height - tip` up, and the cone
  // that touches it is tip * √2 wide there.
  const base = height + (Math.SQRT2 - 1) * tip;
  const slit = SLIT_SHARE * reach;
  return { reach, height, base, tip, leaf, length: lidHingeDotLeafLength(leaf, reach), slit, radius: base + play - gap + HOLLOW_WALL, width: leaf + slit + STOP_WIDTH, between: 2 * (reach + play) + HOLLOW_WALL, gap, play };
}

/** The radius of the lid's part for dots that reach in as far as asked for, with 0 the largest it may come to, in mm. */
export function lidHingeDotRadius(asked: number, gap: number, play: number) {
  return lidHingeDotSizes(asked > 0 ? asked : AUTO_REACH, MIN_LEAF, gap, play).radius;
}

/**
 * The dot hinges worth trying on a box, the best first: dots that reach in as far as asked for, or with 0 by AUTO_REACH
 * and then by less and less, each on the thickest leaf the height allows (a thicker one holds more and has to be
 * longer), then on the thinnest, for a side too short for that. `room` says how far down from the hinge's axis the box
 * goes, for a part of that radius. Empty when even the shortest leaf is too long.
 */
export function lidHingeDotChoices(asked: number, gap: number, play: number, room: (radius: number) => number): LidHingeDots[] {
  const reaches = asked > 0
    ? [asked]
    : Array.from({ length: Math.round((AUTO_REACH - MIN_LID_HINGE_DOT_REACH) / AUTO_REACH_STEP) + 1 }, (_, index) => Math.round((AUTO_REACH - index * AUTO_REACH_STEP) * 100) / 100);
  return reaches.flatMap((reach) => {
    const least = thinnestLeaf(reach);
    const longest = room(lidHingeDotRadius(reach, gap, play)) - BED_ROOT;
    if (longest < lidHingeDotLeafLength(least, reach) - 1e-9) return [];
    const thickest = Math.min(Math.max(FULL_LEAF, 2 * reach), (LID_HINGE_DOT_STRAIN * longest ** 2) / (1.5 * reach));
    const leaf = Math.max(least, Math.floor(thickest / LEAF_STEP + 1e-6) * LEAF_STEP);
    return [...(leaf > least + 1e-9 ? [lidHingeDotSizes(reach, leaf, gap, play)] : []), lidHingeDotSizes(reach, least, gap, play)];
  });
}

/** How far down from the hinge's axis a box has to go at least for dots that reach in this far, in mm (0: for the smallest). */
export function lidHingeDotRoom(asked: number) {
  const reach = asked > 0 ? asked : MIN_LID_HINGE_DOT_REACH;
  return lidHingeDotLeafLength(thinnestLeaf(reach), reach) + BED_ROOT;
}

/**
 * How low the outer parts reach down the back wall, their axis `out` behind it at the height `axisZ`: a 45 degree slope
 * from there to their outer face, or down to the print bed (`bottom`) where the box is too low for one.
 */
export function lidHingeDotLow(dots: LidHingeDots, axisZ: number, out: number, bottom: number) {
  const slope = axisZ - dots.length - SLOPE_ROOT - (out + dots.radius);
  return slope < bottom + SLOPE_CLEAR ? bottom : slope;
}

/** A dot hinge's sizes as layerling_make_lid tells them: all in mm, but for the strain at a leaf's root in percent. */
export function lidHingeDotAnswer(dots: LidHingeDots) {
  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    reach: round(dots.reach), diameter: round(2 * dots.base), height: round(dots.height), knuckleDiameter: round(2 * dots.radius),
    spring: { thickness: round(dots.leaf), length: round(dots.length), slit: round(dots.slit), strainPercent: round(LID_HINGE_DOT_STRAIN * 100) },
  };
}

export type LidHingeDotPlan = { axisY: number; axisZ: number; backY: number; low: number; segments: readonly (readonly [number, number])[] };

/** What is made along the way is kept to be deleted with the rest. */
type Keep = <T extends { delete?: () => void }>(value: T) => T;

/** The two dots, or with `play` the hollows for them: each on the inner face of an outer part, reaching towards the other. */
function dotSolids(runtime: ManifoldToplevel, dots: LidHingeDots, plan: LidHingeDotPlan, play: number, back: number, keep: Keep) {
  const [left, , right] = plan.segments;
  return ([[left[1], 1], [right[0], -1]] as const).map(([face, way]) => {
    const disc = keep(keep(runtime.Manifold.cylinder(back, dots.base + play, dots.base + play, SIDES)).rotate([0, 90, 0]));
    const foot = keep(disc.translate([way > 0 ? face - back : face, plan.axisY, plan.axisZ]));
    const tip = keep(keep(runtime.Manifold.sphere(dots.tip, SIDES)).translate([face + way * (dots.height - dots.tip + play), plan.axisY, plan.axisZ]));
    return keep(runtime.Manifold.hull([foot, tip]));
  });
}

/** What is cut out of the lid's part: a hollow in each end, as the dot is but for the play all round it. */
export function lidHingeDotHollows(runtime: ManifoldToplevel, dots: LidHingeDots, plan: LidHingeDotPlan, keep: Keep): ManifoldSolid[] {
  return dotSolids(runtime, dots, plan, dots.play, 0.1, keep);
}

/**
 * The box's two outer parts with their dots, standing as the box does. `wallAt` says how far back the wall's face lies
 * at a height, the furthest in it is beside the hinge: a part reaches in to it, however the wall leans or curves. Beside
 * the lid's plate (from `clearFrom` up) a part keeps the gap to its edge; `top` is as high as anything of the lid.
 */
export function lidHingeDotParts(
  runtime: ManifoldToplevel,
  dots: LidHingeDots,
  plan: LidHingeDotPlan,
  room: { bottom: number; wallTop: number; clearFrom: number; top: number; wallAt: (z: number, from: number, to: number) => number; wallReach?: number },
  keep: Keep,
): ManifoldSolid[] {
  const box = (from: readonly [number, number, number], to: readonly [number, number, number]) =>
    keep(keep(runtime.Manifold.cube([to[0] - from[0], to[1] - from[1], to[2] - from[2]])).translate([from[0], from[1], from[2]]));
  const root = plan.axisZ - dots.length;
  const outer = plan.axisY + dots.radius;
  const inner = plan.axisY - dots.radius;
  const high = Math.max(room.top, plan.axisZ + dots.radius) + 1;
  const onBed = plan.low <= room.bottom + 1e-9;
  const wallReach = room.wallReach ?? WALL_REACH;
  const [left, , right] = plan.segments;
  const solids = dotSolids(runtime, dots, plan, 0, Math.min(0.5, dots.leaf / 2), keep);
  return ([[left, left[1], -1], [right, right[0], 1]] as const).map(([[from, to], face, away], index) => {
    // The underside rises at 45 degrees from the wall to the outer face, through (backY, low): it starts where the wall is.
    const slopeAt = (y: number) => plan.low + (y - plan.backY);
    const at = (z: number) => room.wallAt(Math.max(room.bottom, z), from, to) - wallReach;
    const foot = onBed ? at(root) : at(slopeAt(at(plan.low)));
    const head = at(room.wallTop);
    const footZ = onBed ? room.bottom : slopeAt(foot);
    const profile: [number, number][] = [
      [foot, Math.max(room.bottom, footZ)],
      ...(!onBed && footZ < room.bottom ? [[plan.backY + (room.bottom - plan.low), room.bottom] as [number, number]] : []),
      [outer, onBed ? room.bottom : slopeAt(outer)],
      [outer, plan.axisZ],
      [head, Math.max(room.wallTop, room.bottom)],
    ];
    // Drawn out along its own z and turned so that z runs along x: x becomes -z, and y stays.
    const plate = keep(runtime.CrossSection.hull([profile.map(([y, z]): [number, number] => [-z, y])]));
    const side = keep(keep(keep(plate.extrude(to - from)).rotate([0, 90, 0])).translate([from, 0, 0]));
    const round = keep(keep(keep(runtime.Manifold.cylinder(to - from, dots.radius, dots.radius, SIDES)).rotate([0, 90, 0])).translate([from, plan.axisY, plan.axisZ]));
    let part = keep(runtime.Manifold.hull([side, round]));
    if (!onBed) part = keep(part.trimByPlane([0, 0, 1], room.bottom));
    // Clear of the plate's back edge, which lies beside it as the lid closes.
    part = keep(part.subtract(box([from - 1, plan.backY - 60, room.clearFrom], [to + 1, plan.backY + dots.gap, high])));
    // The slit, and the room between the leaf and the wall: from the leaf's root up.
    const behind = face + away * dots.leaf;
    const stop = behind + away * dots.slit;
    const slit = box([Math.min(behind, stop), foot - 60, root], [Math.max(behind, stop), outer + 1, high]);
    const front = box([Math.min(face - away, stop), foot - 60, root], [Math.max(face - away, stop), inner, high]);
    part = keep(keep(part.subtract(slit)).subtract(front));
    return keep(part.add(solids[index]));
  });
}
