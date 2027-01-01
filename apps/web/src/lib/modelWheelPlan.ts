import type { CadModifierProfileLoop } from "@/lib/cadModifierTypes";
import { wheelSettings, type TyreTread, type WheelFields, type WheelSettings } from "@/lib/modelWheel";
import {
  wheelArc,
  wheelChainAt,
  wheelChainDistance,
  wheelChainLength,
  wheelChainPlace,
  wheelChainPoints,
  wheelClosedLoop,
  wheelCrossing, wheelShareOf,
  wheelLargestFillet,
  wheelLeft,
  wheelLine,
  wheelMirroredChain,
  wheelOffsetSegment,
  wheelPoint,
  wheelReversedChain,
  wheelSegmentLength,
  wheelSegmentTangent,
  wheelSubChain,
  WHEEL_TURN_STEPS,
  type WheelPoint,
  type WheelSegment,
} from "@/lib/modelWheelProfile";

/**
 * What a tyre and a rim are made of (modelWheel.ts, Discussion #2875), worked out from their settings: the cross-sections
 * that are turned round the axle, and the pieces that stand on them or are cut from them. The mesh (modelWheelGeometry.ts)
 * and the exact body (modelWheelSolid.ts) are both built from this plan, so they are the same body.
 *
 * A cross-section lies in the plane through the axle: `u` along the axle, 0 in the middle of the tyre and of the rim's
 * barrel, the wheel's outer side at +u; `r` is the distance from the axle. In space the axle is y, and a point of the
 * cross-section turned by the angle a lies at (r cos a, u, r sin a).
 *
 * The tread is a ring of the tread's depth on the tyre's body, and what of that ring lies inside the pattern's blocks:
 * each block is a straight prism standing on the tyre, so its walls are planes and its top is the ring's own face.
 * Rings, the ribbed ring and the writing on the sidewalls are made the same way from a thin ring on the sidewall.
 *
 * Only arithmetic: no three.js, no kernel.
 */

type Vec3 = [number, number, number];

/**
 * A straight prism: a convex outline in the plane of `across` and `along` through `origin`, pushed along `normal` from
 * `from` to `to`. With `keep` only what of it lies on the side of each plane the plane's normal points to: a block's
 * underside sloped for printing, and cut off level with what the tyre lies on.
 */
export type WheelPlane = { point: Vec3; normal: Vec3 };
export type WheelPrism = { origin: Vec3; across: Vec3; along: Vec3; normal: Vec3; outline: [number, number][]; from: number; to: number; keep?: WheelPlane[] };

/**
 * A ring turned from a closed cross-section. With `tools` only what of the ring lies inside those prisms is kept, and
 * that `repeat` times round the axle. With `text` (the ring on the outer sidewall) what lies inside the letters is kept,
 * and the same turned half round the axle for the second line and, where asked for, half round z for the inner sidewall.
 */
export type WheelRing = {
  loop: WheelSegment[];
  /** Where it stands on the tyre's outline: from and to, measured along it from the crown. */
  span: [number, number];
  /** Its outer side alone: from the outline at `span[0]` up, along its top and down to the outline at `span[1]`. */
  top: WheelSegment[];
  tools?: WheelPrism[];
  repeat?: number;
  text?: boolean;
};

export type TyreWarning = "rimTooLarge" | "widened" | "noHollow" | "sidewallOverhang" | "hollowOverhang" | "tooManyBlocks" | "textShortened" | "sidewallFull";

/**
 * A letter of the sidewall's writing (modelWheelText.ts): its outline and the outlines of its holes in the tyre's face, x and z,
 * as seen from the tyre's outer side. Drawn in straight pieces only, so a letter's walls are planes.
 */
export type TyreGlyph = CadModifierProfileLoop[];

/** The corners of a letter's outline. */
export function tyreGlyphPoints(loop: CadModifierProfileLoop): [number, number][] {
  const out: [number, number][] = [[loop.x, loop.z], ...loop.segments.map((segment): [number, number] => [segment.x, segment.z])];
  // The last piece closes the outline on its first corner: once is enough.
  if (out.length > 1 && Math.hypot(out[out.length - 1][0] - loop.x, out[out.length - 1][1] - loop.z) < 1e-9) out.pop();
  return out;
}

/** Where the writing stands on a sidewall: letters of the height `size` on the circle of radius `radius`, between two heights along the axle. */
export type TyreTextBand = { text: string; radius: number; size: number; from: number; to: number; twice: boolean; inner: boolean };

export type TyrePlan = {
  settings: WheelSettings;
  /** The tyre's body: one closed cross-section, `outline` and then `inside`. */
  body: WheelSegment[];
  /** The body's outer outline from the left bead over the crown to the right bead, its left side the outside, and where the crown lies along it. */
  outline: WheelSegment[];
  crown: number;
  /** From the right bead back to the left: the bore, and on a hollow tyre the feet and the inside of the wall. */
  inside: WheelSegment[];
  /** How thick a skin of the body under a ring may be taken as: thinner than any wall. */
  skin: number;
  /** The tread, the sidewall's rings, its ribbed ring and its writing. */
  rings: WheelRing[];
  text: TyreTextBand | null;
  /** How many blocks stand on the tyre in all. */
  blocks: number;
  /** The box: across the tyre and along the axle, and how high the tyre's middle lies above the box's floor. */
  diameter: number;
  height: number;
  middle: number;
  warnings: TyreWarning[];
};

/** How far a ring reaches into the body it stands on, so that the two are joined and not only touching. */
const SINK = 0.06;

/**
 * The same for a tyre of this size. A mesh is turned round the axle in flat steps, and a ring turned to its place has
 * its corners where the body has its flats: on a wheel of two metres the flats lie further under the true circle than
 * the ring is sunk, and the blocks stood a hair over the body in places. So the largest wheels sink their rings deeper.
 */
function sinkOf(s: WheelSettings): number {
  return Math.max(SINK, 1.6 * (s.wheelDiameter / 2) * (1 - Math.cos(Math.PI / WHEEL_TURN_STEPS)));
}
/** The least height a tyre keeps between its rim and its tread. */
const MIN_SECTION = 1.2;

/**
 * The least height of a tyre's section over its rim. A car's tyre at 1:87 is lower than the 1.2 mm a larger tyre needs,
 * and is still that car's tyre: below nine millimetres across, the least is its share of the tyre.
 */
function leastSection(outer: number) {
  return Math.min(MIN_SECTION, 0.28 * outer);
}
/** At most this many blocks are built, tread and sidewall together: more would stall the editor. */
export const TYRE_MAX_BLOCKS = 1600;
/**
 * At most this many blocks, and letters in a line of writing, are joined into the exact body: the kernel builds one
 * pitch of the tread and sews the tyre from its faces, which takes it some seconds and a STEP file of tens of megabytes
 * even so. A finer tread or a longer line keeps its mesh in STEP files and for the edge tools.
 */
export const TYRE_EXACT_MAX_BLOCKS = 600;
export const TYRE_EXACT_MAX_LETTERS = 16;

/** Whether a tyre keeps its mesh: too many blocks, or too long a line of writing, for the exact body to be built in good time. */
export function tyreMeshOnly(plan: Pick<TyrePlan, "blocks" | "text">): boolean {
  return plan.blocks > TYRE_EXACT_MAX_BLOCKS || [...(plan.text?.text ?? "")].length > TYRE_EXACT_MAX_LETTERS;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const DEG = Math.PI / 180;

function cross(a: WheelPoint, b: WheelPoint) {
  return a.u * b.r - a.r * b.u;
}

/**
 * A chain moved sideways by `by` (to the left of its direction: outwards on the tyre's outline). Where it opens at a
 * corner it is closed with an arc about the corner, where it overlaps the two pieces are cut at their crossing, and an
 * arc with no radius left is dropped.
 */
export function wheelOffsetChain(chain: readonly WheelSegment[], by: number): WheelSegment[] {
  const moved: { segment: WheelSegment; corner: WheelPoint }[] = [];
  let lost: WheelPoint | null = null;
  for (const segment of chain) {
    const made = wheelOffsetSegment(segment, by);
    if (!made || wheelSegmentLength(made) < 1e-7) {
      if (segment.kind === "arc") lost = segment.c;
      continue;
    }
    moved.push({ segment: made, corner: lost ?? segment.a });
    lost = null;
  }
  const out: WheelSegment[] = [];
  moved.forEach(({ segment, corner }, index) => {
    const before = out[out.length - 1];
    if (!before || index === 0) {
      out.push(segment);
      return;
    }
    const gap = Math.hypot(segment.a.u - before.b.u, segment.a.r - before.b.r);
    if (gap < 1e-6) {
      out.push(segment);
      return;
    }
    const turn = cross(wheelSegmentTangent(before, 1), wheelSegmentTangent(segment, 0));
    // A corner that turns away from the side moved to opens: an arc about it closes it. Where the outline only bends a
    // little, as between the straight pieces of a crown, the two pieces are run on to their crossing instead, which
    // leaves no sliver of an arc.
    if (turn * by < 0 && Math.abs(by) > 1e-9 && Math.abs(turn) > Math.sin(30 * DEG)) {
      out.push(wheelArc(before.b, segment.a, corner, by < 0));
      out.push(segment);
      return;
    }
    // Moved inwards by more than a corner's own rounding, the pieces round it overlap by more than their neighbours:
    // a piece wholly beyond the crossing is left out, and the crossing is looked for with the piece before it.
    for (;;) {
      const last = out[out.length - 1];
      const at = wheelCrossing(last, segment, { u: (last.b.u + segment.a.u) / 2, r: (last.b.r + segment.a.r) / 2 });
      if (!at) {
        out.push(wheelLine(last.b, segment.a), segment);
        return;
      }
      // Nothing of the new piece is left: the next one meets the same piece again.
      if (wheelShareOf(segment, at) > 1 - 1e-9) return;
      if (wheelShareOf(last, at) < 1e-9) {
        out.pop();
        if (out.length) continue;
        // The chain's first piece lies wholly beyond the crossing too: the chain begins with the new piece, as it ends
        // with the last one that is left. Kept, the first piece ran backwards and folded the chain over itself.
        out.push(segment);
        return;
      }
      out[out.length - 1] = last.kind === "line" ? wheelLine(last.a, at) : wheelArc(last.a, at, last.c, last.ccw);
      out.push(segment.kind === "line" ? wheelLine(at, segment.b) : wheelArc(at, segment.b, segment.c, segment.ccw));
      return;
    }
  });
  return out.filter((segment) => wheelSegmentLength(segment) > 1e-7);
}

/**
 * What a tyre and its rim agree on, so that they fit whatever is asked for: how high the rim's edges stand over the seat
 * (no more than four tenths of the tyre's section, on both), and how wide the seat is between the feet of their slopes.
 * The rim's width is measured halfway up the slopes, as a real rim's is between its edges, so the seat is narrower than
 * it by one edge's height.
 */
function wheelFit(s: WheelSettings, seat = s.wheelRim / 2) {
  const section = s.wheelDiameter / 2 - seat - s.wheelPlay;
  // A rim asked for larger than its tyre is built as asked: nothing is known of the tyre's section then.
  // (The tyre built on a smaller rim than asked has exactly the least section: a hair under it counts as that.)
  const flange = Math.min(s.wheelFlange, seat, section > leastSection(s.wheelDiameter / 2) - 1e-6 ? 0.4 * section : Infinity);
  return { flange, half: Math.max(0.3, s.wheelRimWidth / 2 - flange / 2) };
}

type TyreSection = {
  settings: WheelSettings;
  warnings: TyreWarning[];
  /** The outline from the left bead over the crown to the right bead; its left side is the outside. */
  chain: WheelSegment[];
  /** The crown's place along the chain, and from it: where the tread ends, the sidewall is widest and the bead begins. */
  crown: number;
  tread: number;
  shoulder: number;
  widest: number;
  beadTop: number;
  depth: number;
  width: number;
  bore: number;
  /** The bead's heel and how far its foot reaches in on a hollow tyre. */
  heel: number;
  hollow: { wall: number; foot: number; inner: WheelSegment[] } | null;
};

/**
 * The tyre's outline without its tread, from lines and arcs: the crown, the rounded shoulder, the sidewall with its
 * widest point, and the bead that sits on the rim's seat and leans against the flange's slope.
 */
function tyreSection(fields: WheelFields): TyreSection {
  const s = wheelSettings(fields);
  const warnings: TyreWarning[] = [];
  const outer = s.wheelDiameter / 2;
  const play = s.wheelPlay;
  let seat = s.wheelRim / 2;
  if (outer - (seat + play) < leastSection(outer) - 1e-9) {
    seat = Math.max(0.5, outer - play - leastSection(outer));
    warnings.push("rimTooLarge");
  }
  const bore = seat + play;
  const section = outer - bore;
  const fit = wheelFit(s, seat);
  const flange = fit.flange;
  const depth = Math.min(s.tyreTreadDepth, 0.35 * section);
  // The bead: its heel on the seat, its face along the flange's slope of 45 degrees, its top level with the flange's.
  const heel = Math.max(0.3, fit.half - play);
  const beadTop = { u: heel + Math.max(0.05, flange - play), r: seat + flange };
  let width = s.wheelWidth;
  if (width / 2 < beadTop.u) {
    width = 2 * beadTop.u;
    warnings.push("widened");
  }
  const half = width / 2;
  const top = outer - depth;
  const treadHalf = Math.max(0.2 * half, Math.min(half, (s.tyreTreadWidth / 100) * half));
  // The crown: an arc about a point on the tyre's middle, the flatter the less round it is asked for; straight at 0.
  let crownRadius = s.tyreCrown > 0.5 ? Math.max(treadHalf * 1.02, half / (s.tyreCrown / 100)) : Infinity;
  const free = Math.max(0.2, 0.1 * section);
  /** The right half of the outline, with the sidewall's two straight stretches meeting at `reach` from the tyre's middle. */
  const halfOutline = (reach: number) => {
    let edge = wheelPoint(treadHalf, top);
    let widest = wheelPoint(reach, 0);
    for (let turn = 0; turn < 60; turn += 1) {
      const drop = Number.isFinite(crownRadius) ? crownRadius - Math.sqrt(Math.max(0, crownRadius * crownRadius - treadHalf * treadHalf)) : 0;
      edge = wheelPoint(treadHalf, top - drop);
      widest = wheelPoint(reach, beadTop.r + 0.5 * (edge.r - beadTop.r));
      if (!Number.isFinite(crownRadius)) break;
      // The shoulder must stay a corner that turns outwards: a crown too round for a low tyre is flattened until it does.
      const leaving = Math.asin(Math.min(1, treadHalf / crownRadius));
      const down = Math.atan2(edge.r - widest.r, Math.max(1e-9, reach - treadHalf));
      if (edge.r - beadTop.r >= free && down > leaving + 2 * DEG) break;
      crownRadius = crownRadius > 50 * half ? Infinity : crownRadius * 1.25;
    }
    const middle = wheelPoint(0, top);
    const crown: WheelSegment = Number.isFinite(crownRadius) ? wheelArc(middle, edge, wheelPoint(0, top - crownRadius), false) : wheelLine(middle, edge);
    let upper: WheelSegment = wheelLine(edge, widest);
    let lower: WheelSegment = wheelLine(widest, wheelPoint(beadTop.u, beadTop.r));
    const bead = wheelLine(wheelPoint(beadTop.u, beadTop.r), wheelPoint(heel, bore));
    const right: WheelSegment[] = [];
    // The shoulder's rounding may take the crown up to the tyre's middle and half of the sidewall above its widest point.
    const cornered = wheelSegmentLength(upper) > 1e-6;
    let crownPart: WheelSegment = crown;
    let shoulderArc: WheelSegment | null = null;
    if (cornered) {
      const most = wheelLargestFillet(crown, upper, 4 * width, -1, 0.02, 0.5);
      const mostRadius = most?.arc.kind === "arc" ? most.arc.radius : 0;
      const made = mostRadius > 0.05 ? wheelLargestFillet(crown, upper, Math.max(0.05, (s.tyreShoulder / 100) * mostRadius), -1, 0.02, 0.5) : null;
      if (made && made.arc.kind === "arc") {
        crownPart = made.first;
        shoulderArc = made.arc;
        upper = made.second;
      }
    }
    let widestArc: WheelSegment | null = null;
    const before = cornered ? upper : crownPart;
    if (wheelSegmentLength(lower) > 1e-6 && Math.abs(cross(wheelSegmentTangent(before, 1), wheelSegmentTangent(lower, 0))) > 1e-4) {
      const most = wheelLargestFillet(before, lower, 4 * width, -1, 0.02, 0.9);
      const mostRadius = most?.arc.kind === "arc" ? most.arc.radius : 0;
      const made = mostRadius > 0.05 ? wheelLargestFillet(before, lower, Math.max(0.05, (s.tyreSidewall / 100) * mostRadius), -1, 0.02, 0.9) : null;
      if (made && made.arc.kind === "arc") {
        if (cornered) upper = made.first;
        else crownPart = made.first;
        widestArc = made.arc;
        lower = made.second;
      }
    }
    // Where blocks or letters stand on the tyre, its outline is drawn in straight pieces, none further than 0.02 mm from
    // the arc it stands for: turned round the axle each is a cone, which the exact kernel cuts with a block's flat wall
    // exactly and at once. The cut of a wall with a torus is only approximated, and bodies made from such cuts did not
    // join. A crown whose arc is wider than its distance from the axle is drawn so on every tyre: turned, it is no torus
    // but a surface the kernel has no simple form for.
    const straight = (segment: WheelSegment, always: boolean): WheelSegment[] => {
      if (segment.kind !== "arc" || !(always || (Math.abs(segment.c.r) > 1e-9 && Math.abs(segment.c.r) < segment.radius))) return [segment];
      const points = wheelChainPoints([segment]);
      return points.slice(0, -1).map((point, index) => wheelLine(point, points[index + 1]));
    };
    const faceted = (s.tyreTread !== "slick" && s.tyreTread !== "rib") || s.tyreRibs > 0 || s.tyreText.trim() !== "";
    right.push(...straight(crownPart, faceted));
    const shoulderAt = wheelChainLength(right);
    if (shoulderArc) right.push(...straight(shoulderArc, faceted));
    if (cornered) right.push(upper);
    const widestPieces = widestArc ? straight(widestArc, faceted) : [];
    const widestAt = wheelChainLength(right) + wheelChainLength(widestPieces) / 2;
    right.push(...widestPieces);
    right.push(lower);
    const beadAt = wheelChainLength(right);
    right.push(bead);
    const live = right.filter((segment) => wheelSegmentLength(segment) > 1e-7);
    return { live, shoulderAt, widestAt, beadAt };
  };
  // Rounding the sidewall's widest corner takes the corner itself away: the stretches are set to meet a little further
  // out, until the rounded sidewall is as wide as the tyre is asked to be.
  let reach = half;
  let built = halfOutline(reach);
  let before: { reach: number; widest: number } | null = null;
  for (let turn = 0; turn < 12; turn += 1) {
    const widestNow = Math.max(...wheelChainPoints(built.live, 0.002).map((point) => point.u));
    if (Math.abs(half - widestNow) < 1e-4) break;
    // By what the last step gained where two are known, which gets there in a few steps on a round sidewall too.
    const gain = before && Math.abs(widestNow - before.widest) > 1e-9 ? (reach - before.reach) / (widestNow - before.widest) : 1;
    before = { reach, widest: widestNow };
    reach += (half - widestNow) * clamp(gain, 0.5, 8);
    built = halfOutline(reach);
  }
  const { live, shoulderAt, widestAt, beadAt } = built;
  const chain = [...wheelReversedChain(wheelMirroredChain(live)), ...live];
  // A round tyre's shoulder begins on its middle: the tread reaches a third of the way to the widest place all the same,
  // or a balloon tyre asked for no reach over the shoulder had all its blocks on a strip two tenths wide.
  const tread = Math.max(shoulderAt + (s.tyreTreadWrap / 100) * (widestAt - shoulderAt), 0.35 * widestAt);
  let hollow: TyreSection["hollow"] = null;
  if (s.tyreHollow) {
    const wall = s.tyreWall;
    const foot = Math.min(1.5 * wall, heel - 0.3);
    // A wall thicker than the tyre has room for leaves nothing to hollow.
    const inner = foot >= wall * 0.9 && half - wall > heel - foot + 0.2 && top - wall > beadTop.r + 0.2 ? hollowInside(chain, wall) : null;
    if (inner) hollow = { wall, foot, inner };
    else warnings.push("noHollow");
  }
  return { settings: s, warnings, chain, crown: wheelChainLength(chain) / 2, tread: Math.max(0.1, tread), shoulder: shoulderAt, widest: widestAt, beadTop: beadAt, depth, width, bore, heel, hollow };
}

/**
 * A ring's cross-section on the tyre's outline between two places along it (measured from the crown): `height` high,
 * sunk a little into the body, its ends sloped over the lengths `rampFrom` and `rampTo`.
 */
function bandLoop(section: TyreSection, from: number, to: number, height: number, rampFrom: number, rampTo: number): Pick<WheelRing, "loop" | "span" | "top"> | null {
  const length = to - from;
  if (!(length > 0.02) || !(height > 0.01)) return null;
  const ramps = rampFrom + rampTo;
  const shrink = ramps > 0.8 * length ? (0.8 * length) / ramps : 1;
  const [a, b] = [section.crown + from, section.crown + to];
  const top = wheelOffsetChain(wheelSubChain(section.chain, a + rampFrom * shrink, b - rampTo * shrink), height);
  const under = wheelOffsetChain(wheelSubChain(section.chain, a, b), -sinkOf(section.settings));
  if (!top.length || !under.length) return null;
  const [start, end] = [wheelChainAt(section.chain, a).point, wheelChainAt(section.chain, b).point];
  const outer = [wheelLine(start, top[0].a), ...top, wheelLine(top[top.length - 1].b, end)];
  return { loop: wheelClosedLoop([outer, [wheelLine(end, under[under.length - 1].b)], wheelReversedChain(under), [wheelLine(under[0].a, start)]]), span: [from, to], top: outer };
}

/**
 * The inside of a hollow tyre's wall: the outline between the beads moved in by the wall's thickness. Null where that
 * leaves no true wall: moved in by more than the shoulder's rounding, the pieces of the outline run through each other,
 * and what was left of them stood far nearer the outside than the wall asked for, on one side only, or broke out of
 * the tyre (an RC buggy's tyre with a wall of 6 to 8.5 mm). Such a tyre stays solid, and says so.
 */
function hollowInside(chain: readonly WheelSegment[], wall: number): WheelSegment[] | null {
  const total = wheelChainLength(chain);
  const beadLength = wheelSegmentLength(chain[chain.length - 1]);
  const outside = wheelSubChain(chain, beadLength, total - beadLength);
  const inner = wheelOffsetChain(outside, -wall);
  if (!inner.length) return null;
  const [first, last] = [inner[0].a, inner[inner.length - 1].b];
  // As far left as right, and nowhere nearer the outside than the wall is thick.
  if (Math.abs(first.u + last.u) > 1e-6 || Math.abs(first.r - last.r) > 1e-6) return null;
  const least = 0.97 * wall - 0.02;
  return wheelChainPoints(inner, 0.02).every((point) => -wheelChainDistance(outside, point) >= least) ? inner : null;
}

/**
 * What closes the tyre's body from the right bead back to the left: the bore of a solid tyre, or on a hollow one the
 * two feet and the inside of the wall.
 */
function insideChain(section: TyreSection): WheelSegment[] {
  const { chain, bore, heel, hollow } = section;
  if (!hollow) return [wheelLine(wheelPoint(heel, bore), wheelPoint(-heel, bore))];
  const inner = hollow.inner;
  const foot = heel - hollow.foot;
  const end = inner[inner.length - 1].b;
  // The foot rises straight from the bore and then leans out to the wall, so that it prints without a ledge.
  const rise = Math.max(0.05, Math.min(0.5 * (end.r - bore), end.r - bore - 0.1));
  // Closed against the outline's two ends, then taken without them.
  const closed = wheelClosedLoop([
    [wheelLine(wheelPoint(heel, bore + 1), wheelPoint(heel, bore))],
    [wheelLine(wheelPoint(heel, bore), wheelPoint(foot, bore)), wheelLine(wheelPoint(foot, bore), wheelPoint(foot, bore + rise))],
    wheelReversedChain(inner),
    [wheelLine(wheelPoint(-foot, bore + rise), wheelPoint(-foot, bore)), wheelLine(wheelPoint(-foot, bore), wheelPoint(-heel, bore))],
  ]);
  return closed.slice(1, -1);
}

type Flat = [number, number];

/** What of a convex outline lies on the side of a straight edge where `keep` is positive. */
function clipped(outline: Flat[], keep: (point: Flat) => number): Flat[] {
  const out: Flat[] = [];
  outline.forEach((point, index) => {
    const next = outline[(index + 1) % outline.length];
    const [here, there] = [keep(point), keep(next)];
    if (here >= 0) out.push(point);
    if ((here > 0 && there < 0) || (here < 0 && there > 0)) {
      const t = here / (here - there);
      out.push([point[0] + (next[0] - point[0]) * t, point[1] + (next[1] - point[1]) * t]);
    }
  });
  return out;
}

function flatArea(outline: Flat[]) {
  let twice = 0;
  outline.forEach((point, index) => {
    const next = outline[(index + 1) % outline.length];
    twice += point[0] * next[1] - next[0] * point[1];
  });
  return twice / 2;
}

/** A convex outline cut into strips no longer than `step` along one of its two directions, each a hair longer than its share so neighbours overlap. */
function strips(outline: Flat[], axis: 0 | 1, step: number): Flat[][] {
  const values = outline.map((point) => point[axis]);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const count = Math.max(1, Math.ceil((high - low) / Math.max(step, 1e-6) - 1e-6));
  if (count === 1) return [outline];
  const out: Flat[][] = [];
  const lap = 0.05;
  for (let index = 0; index < count; index += 1) {
    const from = low + ((high - low) * index) / count - (index > 0 ? lap : 0);
    const to = low + ((high - low) * (index + 1)) / count + (index + 1 < count ? lap : 0);
    const piece = clipped(clipped(outline, (point) => point[axis] - from), (point) => to - point[axis]);
    if (piece.length >= 3 && Math.abs(flatArea(piece)) > 1e-6) out.push(piece);
  }
  return out;
}

/** The blocks of one pitch of a tread pattern, each a convex outline: x along the tread (0 to the pitch), s across it from the tyre's middle. */
function treadBlocks(pattern: TyreTread, pitch: number, half: number, groove: number, rowsAsked: number, angle: number): { blocks: Flat[][]; bands: [number, number][]; ramp: number } {
  const blocks: Flat[][] = [];
  const bands: [number, number][] = [];
  const slant = Math.tan(angle * DEG);
  /** A block between two places across the tread, leaning with the pattern's angle about its own middle. */
  const leaning = (x0: number, x1: number, s0: number, s1: number, lean: number, cut = 0): Flat[] => {
    const middle = (s0 + s1) / 2;
    const at = (x: number, s: number): Flat => [x + lean * (s - middle), s];
    if (!(cut > 0)) return [at(x0, s0), at(x1, s0), at(x1, s1), at(x0, s1)];
    const c = Math.min(cut, 0.45 * (x1 - x0), 0.45 * (s1 - s0));
    return [at(x0 + c, s0), at(x1 - c, s0), at(x1, s0 + c), at(x1, s1 - c), at(x1 - c, s1), at(x0 + c, s1), at(x0, s1 - c), at(x0, s0 + c)];
  };
  const shifted = (outline: Flat[], by: number): Flat[] => outline.map(([x, s]) => [x + by, s]);
  if (pattern === "slick") {
    bands.push([-half, half]);
    return { blocks, bands, ramp: 1.5 };
  }
  if (pattern === "rib" || pattern === "road" || pattern === "allTerrain" || pattern === "knobs") {
    const rows = Math.max(1, rowsAsked);
    // Grooves along the tyre never take more than half of the tread.
    const between = rows > 1 ? Math.min(groove, half / (rows - 1)) : 0;
    const rowWidth = (2 * half - (rows - 1) * between) / rows;
    for (let row = 0; row < rows; row += 1) {
      const s0 = -half + row * (rowWidth + between);
      const s1 = s0 + rowWidth;
      const side = (s0 + s1) / 2 < -1e-9 ? -1 : (s0 + s1) / 2 > 1e-9 ? 1 : 0;
      const outerRow = row === 0 || row === rows - 1;
      if (pattern === "rib") {
        bands.push([s0, s1]);
      } else if (pattern === "road") {
        if (side === 0) {
          // The rib in the middle runs round unbroken: a block a little longer than the pitch, so each joins the next.
          blocks.push([[-0.05, s0], [pitch + 0.05, s0], [pitch + 0.05, s1], [-0.05, s1]]);
          continue;
        }
        // Shoulder blocks with grooves nearly across, the ribs between them cut by slanted sipes that point one way.
        const sipe = clamp((outerRow ? 0.7 : 0.5) * groove, 0.2, 0.35 * pitch);
        const block = leaning(sipe / 2, pitch - sipe / 2, s0, s1, -side * slant * (outerRow ? 0.35 : 1));
        blocks.push(shifted(block, row % 2 ? pitch / 2 : 0));
      } else if (pattern === "allTerrain") {
        const gap = clamp(groove, 0.2, 0.6 * pitch);
        const lean = -side * slant;
        const cut = 0.22 * Math.min(pitch - gap, rowWidth);
        if (outerRow && rows > 1) {
          // Two shoulder blocks to a pitch, one of them shorter: the scalloped edge of an off-road tyre.
          const short = 0.82 * rowWidth;
          const [in0, in1] = row === 0 ? [s1 - rowWidth, s1 - short] : [s0 + short, s0 + rowWidth];
          const halfPitch = pitch / 2;
          blocks.push(leaning(gap / 2, halfPitch - gap / 2, s0, s1, lean, cut));
          blocks.push(shifted(leaning(gap / 2, halfPitch - gap / 2, row === 0 ? in1 : s0, row === 0 ? s1 : in0, lean, cut), halfPitch));
        } else {
          blocks.push(shifted(leaning(gap / 2, pitch - gap / 2, s0, s1, lean, cut), row % 2 ? pitch / 2 : 0));
        }
      } else {
        const gap = clamp(groove, 0.2, 0.85 * pitch);
        const cut = 0.2 * Math.min(pitch - gap, rowWidth);
        blocks.push(shifted(leaning(gap / 2, pitch - gap / 2, s0, s1, 0, cut), row % 2 ? pitch / 2 : 0));
      }
    }
    return { blocks, bands, ramp: pattern === "knobs" ? 0.4 : pattern === "allTerrain" ? 1 : 1.5 };
  }
  if (pattern === "mud") {
    // Six-sided blocks in rows that reach into each other, so the grooves between the rows run in a zigzag.
    const rows = Math.max(1, rowsAsked);
    const rowPitch = (2 * half) / rows;
    const gap = clamp(groove, 0.2, 0.7 * pitch);
    const halfLength = (pitch - gap) / 2;
    const point = Math.min(rowPitch / 3, halfLength * Math.tan(40 * DEG));
    const edge = Math.hypot(halfLength, point);
    const across = clamp((gap * edge - (point * gap) / 2) / halfLength, 0.1, 0.8 * rowPitch);
    // Many rows with wide grooves leave a block less height than its two points take: drawn so, its sides crossed
    // each other, and the kernel made crumbs and loose blocks of it. The points are no higher than the block has room for.
    const tip = Math.min(point, 0.95 * (rowPitch - across));
    const height = rowPitch + tip - across;
    for (let row = 0; row < rows; row += 1) {
      const middle = -half + (row + 0.5) * rowPitch;
      const [low, high] = [row === 0 ? -half : middle - height / 2, row === rows - 1 ? half : middle + height / 2];
      const [x0, xm, x1] = [gap / 2, pitch / 2, pitch - gap / 2];
      const outline: Flat[] = [];
      // The edge rows end straight at the tread's edge and so reach over the shoulder as lugs.
      if (row === 0) outline.push([x0, low], [x1, low]);
      else outline.push([xm, low], [x1, low + tip]);
      if (row === rows - 1) outline.push([x1, high], [x0, high]);
      else outline.push([x1, high - tip], [xm, high], [x0, high - tip]);
      if (row !== 0) outline.push([x0, low + tip]);
      const lean = slant * 0.5;
      blocks.push(shifted(outline.map(([x, s]): Flat => [x + lean * (s - middle), s]), row % 2 ? pitch / 2 : 0));
    }
    return { blocks, bands, ramp: 0.4 };
  }
  // Lugs that run from the tyre's middle out to its edge at an angle, those of one side half a pitch after the other's:
  // whole on a tractor's tyre, cut into blocks for the chevron of blocks.
  const whole = pattern === "tractor";
  const lean = slant === 0 ? Math.tan(1 * DEG) : slant;
  const gap = clamp(groove, 0.2, 0.86 * pitch);
  const thick = pitch - gap;
  const reach = whole ? 0.08 * half : 0;
  const pieces = whole ? 1 : Math.max(1, Math.round(rowsAsked / 2));
  const between = whole ? 0 : Math.min(groove, (0.5 * half) / pieces);
  for (const side of [1, -1] as const) {
    const start = whole ? -reach : between / 2;
    const run = (half - start - (pieces - 1) * between) / pieces;
    for (let piece = 0; piece < pieces; piece += 1) {
      const s0 = start + piece * (run + between);
      const s1 = s0 + run;
      // A tractor's lug grows a little wider towards the shoulder.
      const [w0, w1] = whole ? [thick, thick * 1.2] : [thick, thick];
      const x = (s: number) => pitch / 2 + lean * s;
      const outline: Flat[] = [[x(s0) - w0 / 2, s0], [x(s0) + w0 / 2, s0], [x(s1) + w1 / 2, s1], [x(s1) - w1 / 2, s1]];
      blocks.push(outline.map(([px, ps]): Flat => [px + (side < 0 ? pitch / 2 : 0), side * ps]));
    }
  }
  return { blocks, bands, ramp: 0.4 };
}

/** The point of the tyre's outline at `s` from the crown, lifted by `height`, turned round the axle by `turn`. */
function surfaceFrame(section: TyreSection, turn: number, s: number, height: number) {
  const at = wheelChainAt(section.chain, section.crown + s);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const point = { u: at.point.u + at.left.u * height, r: at.point.r + at.left.r * height };
  const lift = (v: WheelPoint): Vec3 => [v.r * cos, v.u, v.r * sin];
  return { origin: lift(point), across: [-sin, 0, cos] as Vec3, along: lift(at.tangent), normal: lift(at.left) };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Where the slope under a block begins, for printing with the axle up: at the lowest and outermost point of the outline
 * between the two places across the tread (from the crown) that the block stands between.
 */
function blockFoot(section: TyreSection, low: number, high: number): number {
  let foot = Infinity;
  // Over the lower shoulder the lowest point lies between the block's corners: looked for along the whole block.
  for (let step = 0; step <= 16; step += 1) {
    const at = wheelChainAt(section.chain, section.crown + low + ((high - low) * step) / 16).point;
    foot = Math.min(foot, at.u - at.r);
  }
  // The outline is drawn in straight pieces, so the lowest point is one of their corners: on a tyre a metre across
  // it lay further under the points looked at than the cone begins under the foot.
  let along = -section.crown;
  for (const piece of section.chain) {
    if (along > low && along < high) foot = Math.min(foot, piece.a.u - piece.a.r);
    along += wheelSegmentLength(piece);
  }
  return foot;
}

/**
 * The cone a sloped block is cut by begins a hair under its foot: through the foot itself it only touched the body
 * there, and what it left between itself and the body ran out into faces of no width that the kernel could not close.
 */
function slopeUnder(foot: number, height: number) {
  return foot - Math.SQRT2 * Math.min(0.03, 0.15 * height);
}

/**
 * The prisms of blocks drawn flat (x along the ring at the radius `radius`, s across it from the crown) on a ring of
 * the height `height`: each block is cut into pieces short enough to follow the tyre round and over the shoulder, and
 * each piece stands along the tyre's normal in its own middle.
 */
function blockPrisms(section: TyreSection, blocks: Flat[][], radius: number, height: number, mirror: boolean, chamfer = false): WheelPrism[] {
  const out: WheelPrism[] = [];
  const turnStep = 11 * DEG * radius;
  for (const block of blocks) {
    // For printing with the axle up: nothing of a block lies under the cone that rises at 45 degrees from the lowest and
    // outermost point of its own foot, so its underside slopes and never hangs free. The foot itself stays whole.
    const across = block.map((point) => point[1]);
    const foot = chamfer ? blockFoot(section, Math.min(...across), Math.max(...across)) : Infinity;
    for (const strip of strips(block, 0, turnStep)) {
      const span = strip.map((point) => point[1]);
      const [low, high] = [Math.min(...span), Math.max(...span)];
      const normals = [low, high].map((s) => wheelChainAt(section.chain, section.crown + s).left);
      const bend = Math.acos(clamp(normals[0].u * normals[1].u + normals[0].r * normals[1].r, -1, 1));
      const parts = Math.max(1, Math.ceil(bend / (32 * DEG)));
      for (const piece of strips(strip, 1, (high - low) / parts + 1e-9)) {
        const centre: Flat = [piece.reduce((sum, point) => sum + point[0], 0) / piece.length, piece.reduce((sum, point) => sum + point[1], 0) / piece.length];
        const sign = mirror ? -1 : 1;
        const frame = surfaceFrame(section, (sign * centre[0]) / radius, centre[1], height);
        let deepest = 0;
        const outline = piece.map(([x, s]): [number, number] => {
          const at = surfaceFrame(section, (sign * x) / radius, s, height).origin;
          const from: Vec3 = [at[0] - frame.origin[0], at[1] - frame.origin[1], at[2] - frame.origin[2]];
          deepest = Math.max(deepest, -dot(from, frame.normal));
          return [dot(from, frame.across), dot(from, frame.along)];
        });
        // Corners that fell together where a block was cut would leave the kernel an edge with no length.
        const corners = outline.filter((point, index) => {
          const before = outline[(index + outline.length - 1) % outline.length];
          return Math.hypot(point[0] - before[0], point[1] - before[1]) > 1e-4;
        });
        if (corners.length < 3 || Math.abs(flatArea(corners)) < 1e-5) continue;
        if (flatArea(corners) < 0) corners.reverse();
        // The cone is a plane to each piece: the one that touches it at the piece's own place round the axle.
        const [cos, sin] = [Math.cos((sign * centre[0]) / radius), Math.sin((sign * centre[0]) / radius)];
        const under = slopeUnder(foot, height);
        const keep = chamfer ? [{ point: [-under * cos, 0, -under * sin] as Vec3, normal: [-cos * Math.SQRT1_2, Math.SQRT1_2, -sin * Math.SQRT1_2] as Vec3 }] : undefined;
        out.push({ ...frame, outline: corners, from: -(height + deepest + 4 * sinkOf(section.settings) + 0.3), to: 0.3, ...(keep ? { keep } : {}) });
      }
    }
  }
  return out;
}

/** The place along the outline, from the crown towards the right bead, where it is `radius` from the axle. */
function placeAtRadius(section: TyreSection, radius: number): number {
  let [low, high] = [0, section.beadTop];
  for (let step = 0; step < 48; step += 1) {
    const middle = (low + high) / 2;
    if (wheelChainAt(section.chain, section.crown + middle).point.r > radius) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/**
 * How far a ring of blocks reaches: points of its outer side that the blocks surely take in, `cover` being the stretches
 * across the tread (from the crown) that the blocks stand on. Where the tread is taken far round a round sidewall, the
 * ring's own lowest point can lie in a groove between two rows of blocks: a tyre measured by the whole ring stood a
 * little above the floor of its box. Of a block sloped for printing only what its slope leaves counts.
 */
function blocksReach(section: TyreSection, ring: WheelRing, cover: readonly [number, number][], height: number, sloped: boolean): WheelPoint[] {
  const top = wheelChainPoints(ring.top, 0.01).map((point) => ({ point, place: wheelChainPlace(section.chain, point) - section.crown }));
  const out: WheelPoint[] = [];
  for (const [from, to] of cover) {
    const under = sloped ? slopeUnder(blockFoot(section, from, to), height) : -Infinity;
    /** The point itself, or where the slope cuts the way up to it from the outline. */
    const kept = (point: WheelPoint, place: number): WheelPoint => {
      if (point.u - point.r >= under) return point;
      const foot = wheelChainAt(section.chain, section.crown + place).point;
      const [low, high] = [foot.u - foot.r, point.u - point.r];
      const share = low > high ? clamp((low - under) / (low - high), 0, 1) : 0;
      return wheelPoint(foot.u + (point.u - foot.u) * share, foot.r + (point.r - foot.r) * share);
    };
    for (const { point, place } of top) if (place >= from - 1e-6 && place <= to + 1e-6) out.push(kept(point, place));
    // And where a block ends between two corners of the ring: there its end wall, square to the tyre, meets the ring's outer side.
    for (const place of [from, to]) {
      if (place < ring.span[0] - 1e-6 || place > ring.span[1] + 1e-6) continue;
      const at = wheelChainAt(section.chain, section.crown + place);
      const up = wheelPoint(at.point.u + at.left.u * (height + 1), at.point.r + at.left.r * (height + 1));
      const wall = wheelLine(at.point, up);
      let nearest: WheelPoint | null = null;
      for (const piece of ring.top) {
        const met = wheelCrossing(wall, piece, up);
        if (!met || wheelShareOf(piece, met) < -1e-9 || wheelShareOf(piece, met) > 1 + 1e-9 || wheelShareOf(wall, met) < -1e-9 || wheelShareOf(wall, met) > 1 + 1e-9) continue;
        if (!nearest || wheelShareOf(wall, met) < wheelShareOf(wall, nearest)) nearest = met;
      }
      if (nearest) out.push(kept(nearest, place));
    }
  }
  return out;
}

/** Everything a tyre is made of. */
export function tyrePlan(fields: WheelFields): TyrePlan {
  const section = tyreSection(fields);
  const { settings: s, warnings, depth } = section;
  const rings: WheelRing[] = [];
  let blocks = 0;
  let treadBlocksRing: WheelRing | null = null;
  let treadCover: [number, number][] = [];
  const top = s.wheelDiameter / 2;
  // The tread: its pattern drawn flat on the tread's own length round the tyre, then stood on the body.
  const count = s.tyreTreadCount;
  const pitch = (2 * Math.PI * top) / count;
  const pattern = treadBlocks(s.tyreTread, pitch, section.tread, s.tyreGroove, s.tyreTreadRows, s.tyreTreadAngle);
  const ramp = pattern.ramp * depth;
  for (const [from, to] of pattern.bands) {
    // A rib's lower side slopes at 45 degrees for printing, as a block's does.
    const band = bandLoop(section, from, to, depth, Math.max(from <= -section.tread + 1e-6 ? ramp : 0, s.tyreTreadChamfer ? depth : 0), to >= section.tread - 1e-6 ? ramp : 0);
    if (band) rings.push(band);
  }
  if (pattern.blocks.length) {
    const band = bandLoop(section, -section.tread, section.tread, depth, ramp, ramp);
    const tools = blockPrisms(section, pattern.blocks, top, depth, s.tyreTreadFlip, s.tyreTreadChamfer);
    if (band && tools.length) {
      // A pattern too fine to build leaves the tread smooth, so the tyre keeps its size.
      if (tools.length * count > TYRE_MAX_BLOCKS) {
        warnings.push("tooManyBlocks");
        rings.push(band);
      } else {
        treadBlocksRing = { ...band, tools, repeat: count };
        treadCover = pattern.blocks.map((block) => [Math.min(...block.map((point) => point[1])), Math.max(...block.map((point) => point[1]))]);
        rings.push(treadBlocksRing);
        blocks += tools.length * count;
      }
    }
  }
  // The sidewall between the bead and the tread, by its distance from the axle: rings, a ribbed ring and the writing.
  const relief = s.tyreRelief;
  const inner = wheelChainAt(section.chain, section.crown + section.beadTop).point.r + 0.25;
  const outerPlace = Math.min(section.beadTop, section.tread + Math.max(0.3, 1.5 * relief));
  const outer = wheelChainAt(section.chain, section.crown + outerPlace).point.r - 0.1;
  const room = outer - inner;
  let text: TyreTextBand | null = null;
  let [ribbed, ringsLeft] = [false, s.tyreRings];
  const taken: [number, number][] = [];
  // What stands on the sidewall stands out of it square to it, and low on a sidewall that leans in to the bead that is
  // towards the axle: a high ring near the bead reached into the edge of the rim the tyre sits on. Nothing of it may
  // come nearer the axle than the top of the rim's edge, by a hair; what would is left out, and that is said.
  const rimTop = inner - 0.25 + Math.max(0.1, sinkOf(s));
  const clearOfRim = <T extends Pick<WheelRing, "top">>(band: T | null): T | null => (band && wheelChainPoints(band.top, 0.01).every((point) => point.r >= rimTop) ? band : null);
  if (room > 0.8) {
    const sideBand = (from: number, to: number, slope: number) => {
      const [a, b] = [placeAtRadius(section, to), placeAtRadius(section, from)];
      // The outer sidewall's, and with it the inner one's: lying on the plate, that one stays plain unless asked for.
      return [clearOfRim(bandLoop(section, a, b, relief, slope, slope)), s.tyreInnerSide ? clearOfRim(bandLoop(section, -b, -a, relief, slope, slope)) : null];
    };
    if (s.tyreRibs > 0 && room > 1.6) {
      // The ribbed ring lies near the shoulder: short ribs side by side, each as wide as the gap beside it.
      const [from, to] = [inner + 0.8 * room, inner + 0.95 * room];
      taken.push([from - 0.02 * room, to + 0.02 * room]);
      const middle = placeAtRadius(section, (from + to) / 2);
      const radius = (from + to) / 2;
      const width = (Math.PI * radius) / s.tyreRibs;
      const reach = (placeAtRadius(section, from) - placeAtRadius(section, to)) / 2 + 0.2;
      sideBand(from, to, 0).forEach((band, index) => {
        if (!band) return;
        const place = index === 0 ? middle : -middle;
        const tools = blockPrisms(section, [[[-width / 2, place - reach], [width / 2, place - reach], [width / 2, place + reach], [-width / 2, place + reach]]], radius, relief, false);
        if (blocks + tools.length * s.tyreRibs > TYRE_MAX_BLOCKS) return;
        rings.push({ ...band, tools, repeat: s.tyreRibs });
        blocks += tools.length * s.tyreRibs;
        ribbed = true;
      });
    }
    const wanted = s.tyreText.trim();
    if (wanted) {
      const free = (taken.length ? taken[0][0] : outer) - inner;
      const size = Math.min(s.tyreTextSize, 0.7 * free);
      if (size >= 0.4) {
        if (size < s.tyreTextSize - 1e-6) warnings.push("textShortened");
        const base = inner + (free - size) / 2;
        // The ring the letters are cut from reaches a little past them, for letters that hang below the line, but never out of its room.
        const margin = Math.min(0.3 * size, (free - size) / 2 - 0.05);
        taken.push([base - margin - 0.05, base + size + margin + 0.05]);
        const [low, high] = [placeAtRadius(section, base + size + margin), placeAtRadius(section, base - margin)];
        // Every point of the band, not its two ends alone: a round sidewall stands out furthest between them.
        const us = wheelChainPoints(wheelSubChain(section.chain, section.crown + Math.min(low, high), section.crown + Math.max(low, high))).map((point) => point.u);
        const reach = { from: Math.min(...us) - relief - 0.5, to: Math.max(...us) + relief + 0.5 };
        const band = clearOfRim(bandLoop(section, low, high, relief, 0, 0));
        if (band) {
          rings.push({ ...band, text: true });
          // Twice round, as on a real tyre, where one line takes less than half of the circle also in its widest letters
          // (a W is 1.4 times as wide as it is high): two lines that ran into each other were cut where they met.
          text = { text: wanted, radius: base, size, from: reach.from, to: reach.to, twice: [...wanted].length * size * 1.4 < 0.48 * 2 * Math.PI * base, inner: s.tyreInnerSide };
        }
      }
    }
    if (s.tyreRings > 0) {
      const width = clamp(0.05 * room, 0.3, 1.2);
      let left = s.tyreRings;
      for (const share of [0.05, 0.97, 0.13, 0.89, 0.21, 0.74]) {
        const at = inner + share * room;
        // A ring keeps clear of the writing, the ribbed ring and the rings before it.
        if (left <= 0 || at - width / 2 < inner || at + width / 2 > outer || taken.some(([from, to]) => at + width > from && at - width < to)) continue;
        const bands = sideBand(at - width / 2, at + width / 2, 0.3 * relief);
        // A place that has no room for the ring is passed over: the ring goes to the next one.
        if (!bands[0]) continue;
        taken.push([at - width / 2, at + width / 2]);
        left -= 1;
        ringsLeft = left;
        for (const band of bands) {
          if (!band) continue;
          rings.push(band);
        }
      }
    }
  }
  // What was asked for on the sidewall and found no room there is said, not left out in silence.
  if ((s.tyreText.trim() && !text) || (s.tyreRibs > 0 && !ribbed) || ringsLeft > 0) warnings.push("sidewallFull");
  // Lying flat, the tyre rests on the widest ring of its sidewall, and the sidewall rises from there to the shoulder and
  // to the bead. Said when more than a few layers of it lean further than 50 degrees over the bed.
  const lowest = -section.width / 2;
  let hanging = 0;
  for (let step = 0; step <= 120; step += 1) {
    const here = wheelChainAt(section.chain, section.crown - (section.beadTop * step) / 120);
    if (Math.abs(here.tangent.r) > Math.abs(here.tangent.u) * Math.tan(50 * DEG)) hanging = Math.max(hanging, here.point.u - lowest);
  }
  if (hanging > 0.6) warnings.push("sidewallOverhang");
  if (section.hollow) warnings.push("hollowOverhang");
  // The box: the tread stands out over the body where it reaches round the shoulder, the sidewall's relief on both sides.
  // The body as it is drawn: a rounded sidewall in straight pieces is a hair narrower than asked.
  const drawn = wheelChainPoints(section.chain).map((point) => point.u);
  let [high, low, reachR] = [Math.max(...drawn), Math.min(...drawn), top];
  // Along the axle a ring of blocks reaches as far as its blocks do, which can be less than the ring they are cut from.
  let [ringLow, ringHigh, blocksLow, blocksHigh] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const ring of rings) {
    const whole = wheelChainPoints(ring.loop, 0.01);
    for (const point of whole) reachR = Math.max(reachR, point.r);
    if (ring === treadBlocksRing) {
      for (const point of whole) [ringLow, ringHigh] = [Math.min(ringLow, point.u), Math.max(ringHigh, point.u)];
      for (const point of blocksReach(section, ring, treadCover, depth, s.tyreTreadChamfer)) [blocksLow, blocksHigh] = [Math.min(blocksLow, point.u), Math.max(blocksHigh, point.u)];
      continue;
    }
    for (const point of whole) {
      high = Math.max(high, point.u);
      // The writing's ring stands for the one on the other sidewall too.
      low = Math.min(low, ring.text && s.tyreInnerSide ? -Math.abs(point.u) : point.u);
    }
  }
  if (treadBlocksRing?.tools) {
    const levels: WheelPlane[] = [];
    // Sloped for printing, the blocks are cut off level with what the tyre lies on: it rests on its sidewall, not on the
    // tips of the blocks under its lower shoulder. Left square, it rests on those tips.
    if (!s.tyreTreadChamfer) low = Math.min(low, blocksLow);
    high = Math.max(high, blocksHigh);
    // The end of a block leans a little past the place it is measured at, and the ring's own furthest point can lie in
    // a groove: whatever of a block passed the tyre's box is cut off level with it, so the tyre is as high as its box.
    if (ringLow < low - 1e-9) levels.push({ point: [0, low, 0], normal: [0, 1, 0] });
    if (ringHigh > high + 1e-9) levels.push({ point: [0, high, 0], normal: [0, -1, 0] });
    if (levels.length) treadBlocksRing.tools = treadBlocksRing.tools.map((tool) => ({ ...tool, keep: [...(tool.keep ?? []), ...levels] }));
  }
  const skin = Math.max(2 * sinkOf(s), Math.min(0.5, 0.4 * (section.hollow?.wall ?? Infinity), 0.2 * (s.wheelDiameter / 2 - section.bore)));
  const inside = insideChain(section);
  return { settings: s, body: [...section.chain, ...inside], outline: section.chain, crown: section.crown, inside, skin, rings, text, blocks, diameter: 2 * reachR, height: high - low, middle: -low, warnings };
}

export type RimWarning = "spokesTooWide" | "boltsOutside" | "axleTooLarge" | "boreTooLarge" | "needsSupports";

/** Something pushed along the axle from an outline in the wheel's face (u is x, r is z): cut from the rim or raised on it, `count` times round. */
export type RimFeature = { outline: WheelSegment[]; from: number; to: number; count: number; turn: number; cut: boolean };

export type RimPlan = {
  settings: WheelSettings;
  /** The barrel, the face, the hub and the ring: closed cross-sections turned round the axle and joined. */
  body: WheelSegment[][];
  features: RimFeature[];
  /** The box: across the flanges and along the axle; `middle` is how high the barrel's middle lies above the box's floor. */
  diameter: number;
  height: number;
  middle: number;
  warnings: RimWarning[];
};

/** A whole circle in the wheel's face as four arcs. */
function circleOutline(x: number, z: number, radius: number): WheelSegment[] {
  const at = (index: number) => wheelPoint(x + radius * Math.cos((index * Math.PI) / 2), z + radius * Math.sin((index * Math.PI) / 2));
  return [0, 1, 2, 3].map((index) => wheelArc(at(index), at(index + 1), wheelPoint(x, z), true));
}

/** A regular outline with `sides` corners about a point, `across` between opposite flats. */
function flatsOutline(x: number, z: number, across: number, sides: number): WheelSegment[] {
  const radius = across / 2 / Math.cos(Math.PI / sides);
  const at = (index: number) => wheelPoint(x + radius * Math.cos((2 * Math.PI * (index + 0.5)) / sides), z + radius * Math.sin((2 * Math.PI * (index + 0.5)) / sides));
  return Array.from({ length: sides }, (_, index) => wheelLine(at(index), at(index + 1)));
}

/** A closed outline of lines and arcs with its corners rounded as far as its sides allow. */
function roundedOutline(outline: WheelSegment[], radius: number): WheelSegment[] {
  let rest = outline.slice();
  const out: WheelSegment[] = [];
  // Each corner takes at most 45 % of either side, so two corners never meet on one.
  for (let index = 0; index < outline.length; index += 1) {
    const [first, second] = [rest[index], rest[(index + 1) % rest.length]];
    const made = wheelLargestFillet(first, second, radius, 1, 0.55, 0.45);
    if (made && made.arc.kind === "arc") {
      rest[index] = made.first;
      rest[(index + 1) % rest.length] = made.second;
      out[index] = made.arc;
    }
  }
  rest = rest.flatMap((segment, index) => (out[index] ? [segment, out[index]] : [segment]));
  return wheelClosedLoop([rest]);
}

/** The least wall a hub keeps round its centre hole. */
const HUB_WALL = 0.2;

/** Everything a rim is made of. */
export function rimPlan(fields: WheelFields): RimPlan {
  const s = wheelSettings(fields);
  const warnings: RimWarning[] = [];
  const features: RimFeature[] = [];
  const body: WheelSegment[][] = [];
  const seat = s.wheelRim / 2;
  const { flange, half } = wheelFit(s);
  const land = Math.max(0.5, 0.35 * flange);
  const edge = Math.min(0.3, 0.4 * land, 0.4 * flange);
  const front = half + flange + land;
  const top = seat + flange;
  const inner = Math.max(0, seat - s.rimWall);
  const p = wheelPoint;
  const polygon = (points: WheelPoint[]) => wheelClosedLoop([points.map((point, index) => wheelLine(point, points[(index + 1) % points.length]))]);
  // The barrel: the seat between the flanges, whose slopes of 45 degrees hold the tyre's beads and print without a ledge.
  const frontFlange = [p(half, seat), p(front - land, top), p(front - edge, top), p(front, top - edge), p(front, inner)];
  const backFlange = s.rimFlange === "both" ? [p(-front, inner), p(-front, top - edge), p(-front + edge, top), p(-front + land, top), p(-half, seat)] : [p(-front, inner), p(-front, seat)];
  if (inner > 0.05) body.push(polygon([...backFlange, ...frontFlange]));
  else body.push(polygon([p(-front, 0), ...backFlange.slice(1), ...frontFlange.slice(0, -1), p(front, 0)]));
  // The face: a disc of even thickness from the barrel to the hub, set back from the front by the dish and rising to the hub by the cone.
  const thickness = Math.min(s.rimFace, 2 * front);
  const faceFront = front - clamp(s.rimDish, 0, 2 * front - thickness);
  // A hub that leaves no room for a face between itself and the barrel reaches into the barrel, or it would lie loose.
  const asked = Math.min(s.rimHub / 2, Math.max(0.3, inner));
  const hub = inner - asked > 0.2 || inner <= 0.05 ? asked : inner + 0.05;
  const hasFace = inner - hub > 0.2;
  // Without a face there is nothing a cone could rise along: the hub stays in the barrel.
  const hubFront = faceFront + (hasFace ? s.rimCone : 0);
  // The face's height at a distance from the axle: level with the hub's front over the hub, with the barrel's end of it beyond.
  const faceAt = (radius: number) => (hasFace ? faceFront + (s.rimCone * (inner - clamp(radius, hub, inner))) / (inner - hub) : hubFront);
  if (hasFace) body.push(polygon([p(faceFront - thickness, inner + 0.05), p(faceFront, inner + 0.05), p(hubFront, hub - 0.05), p(hubFront - thickness, hub - 0.05)]));
  // The hub, with a domed cap on its front where one is asked for.
  const hubLength = Math.max(s.rimHubLength, thickness);
  const hubBack = hubFront - hubLength;
  const cap = Math.min(s.rimCap / 2, hub);
  const capHeight = 0.35 * cap;
  const sphere = cap > 0.2 ? (cap * cap + capHeight * capHeight) / (2 * capHeight) : 0;
  if (cap > 0.2) {
    body.push(wheelClosedLoop([[wheelLine(p(hubBack, 0), p(hubBack, hub)), wheelLine(p(hubBack, hub), p(hubFront, hub)), wheelLine(p(hubFront, hub), p(hubFront, cap)), wheelArc(p(hubFront, cap), p(hubFront + capHeight, 0), p(hubFront + capHeight - sphere, 0), false)]]));
  } else body.push(polygon([p(hubBack, 0), p(hubBack, hub), p(hubFront, hub), p(hubFront, 0)]));
  // A centre hole takes the top of the cap away: the cap is as high as its rim round the hole.
  const bored = s.rimBore > 0.05 && s.rimBore / 2 <= hub - HUB_WALL ? s.rimBore / 2 : 0;
  // A centre hole as wide as the hub would leave nothing of it, and one a hair narrower a wall that falls apart: it is
  // left out, and that is said.
  if (s.rimBore > 0.05 && bored === 0) warnings.push("boreTooLarge");
  /** How high the cap stands over the hub's front at a distance from the axle. */
  const capAt = (radius: number) => (cap > 0.2 && radius < cap ? capHeight - (sphere - Math.sqrt(sphere * sphere - radius * radius)) : 0);
  // The axle's seat, cut into the hub from behind. A seat wider than the hub would cut the rim apart: it is left out.
  const axleSize = s.rimAxleSize + s.rimAxlePlay;
  const axleReach = s.rimAxle === "hex" ? axleSize / 2 / Math.cos(Math.PI / 6) : s.rimAxle === "square" ? axleSize / Math.SQRT2 : axleSize / 2;
  const seated = s.rimAxle !== "none" && axleReach <= hub - 0.4;
  // The seat's nearest side to the axle: a D's flat, half the size across on the others.
  const axleFlat = (5 / 6) * s.rimAxleSize + s.rimAxlePlay - axleSize / 2;
  const axleNear = s.rimAxle === "d" ? Math.min(axleSize / 2, Math.abs(axleFlat)) : axleSize / 2;
  // A seat as deep as the hub and as the cap stands round it comes out at the front: it is cut through the cap's top
  // too. Stopped inside the cap, it left the cap's top over the seat as a lid that hung in the air.
  const seatThrough = seated && s.rimAxleDepth >= hubLength + capAt(axleNear) - 0.05;
  // What is cut through the hub takes the cap's top with it: the cap is as high as its rim round the widest such cut.
  const capTop = capAt(Math.max(bored, seatThrough ? axleNear : 0));
  const capPeak = hubFront + (cap > 0.2 ? capHeight : 0);
  let highest = Math.max(front, hubFront + capTop);
  // A ring on the front flange with its bolts: a beadlock ring, or a truck rim's locking ring.
  if (s.rimRing) {
    const rise = clamp(0.35 * flange, 0.4, 3);
    // Clear of the flange's two corners by a hair: a ring that ended exactly on them left the kernel slivers of faces,
    // which a stretched rim did not survive.
    const [low, high] = [Math.max(inner, seat - flange), top - edge];
    const clear = Math.min(0.08, 0.1 * (high - low));
    const [from, to] = [low + clear, high - clear];
    const slope = Math.min(0.3 * rise, 0.3 * (to - from));
    if (to - from > 0.4) {
      body.push(polygon([p(front - 0.05, from), p(front + rise, from + slope), p(front + rise, to - slope), p(front - 0.05, to)]));
      highest = Math.max(highest, front + rise);
      if (s.rimRingBolts > 0) {
        const size = Math.min(0.55 * (to - from - 2 * slope), (2 * Math.PI * ((from + to) / 2)) / s.rimRingBolts / 1.6);
        if (size > 0.25) {
          features.push({ outline: flatsOutline((from + to) / 2, 0, size, 6), from: front + rise - 0.05, to: front + rise + 0.6 * size, count: s.rimRingBolts, turn: 0, cut: false });
          highest = Math.max(highest, front + rise + 0.6 * size);
        }
      }
    }
  }
  const lowest = Math.min(-front, hubBack);
  const through: [number, number] = [lowest - 1, highest + 1];
  // Where the face is cut open, by distance from the axle: nothing may stand there.
  let open: [number, number] | null = null;
  if (hasFace) {
    const [faceLow, faceHigh] = [Math.min(faceFront, hubFront) - thickness - 0.5, Math.max(faceFront, hubFront) + 0.5];
    const lip = Math.max(0.5, 0.06 * inner);
    const [rIn, rOut] = [hub + Math.max(0.3, 0.03 * inner), inner - lip];
    if (s.rimStyle === "spokes" && rOut - rIn > 0.6) {
      // The windows between the spokes: each bounded by the sides of two spokes and by arcs round the hub and inside the barrel.
      const count = s.rimSpokes;
      const step = (2 * Math.PI) / count;
      const twist = s.rimSpokeTwist * DEG;
      const [rootWidth, tipWidth] = [s.rimSpokeWidth, (s.rimSpokeWidth * s.rimSpokeTaper) / 100];
      const polar = (radius: number, angle: number) => p(radius * Math.cos(angle), radius * Math.sin(angle));
      /** A spoke's side as an endless line: `side` 1 towards the next spoke, -1 towards the one before. */
      const flank = (spoke: number, side: 1 | -1) => {
        const [root, tip] = [polar(rIn, spoke * step), polar(rOut, spoke * step + twist)];
        const run = Math.hypot(tip.u - root.u, tip.r - root.r) || 1;
        const sideways = { u: (-(tip.r - root.r) / run) * side, r: ((tip.u - root.u) / run) * side };
        return wheelLine(p(root.u + (sideways.u * rootWidth) / 2, root.r + (sideways.r * rootWidth) / 2), p(tip.u + (sideways.u * tipWidth) / 2, tip.r + (sideways.r * tipWidth) / 2));
      };
      const onCircle = (line: WheelSegment, radius: number, near: WheelPoint) => wheelCrossing(line, wheelArc(p(radius, 0), p(0, radius), p(0, 0), true), near);
      const [left, right] = [flank(0, 1), flank(1, -1)];
      const outerLeft = onCircle(left, rOut, left.b);
      const outerRight = onCircle(right, rOut, right.b);
      const innerLeft = onCircle(left, rIn, left.a);
      const innerRight = onCircle(right, rIn, right.a);
      const angleOf = (point: WheelPoint) => Math.atan2(point.r, point.u);
      const between = (from: WheelPoint, to: WheelPoint) => {
        let sweep = angleOf(to) - angleOf(from);
        while (sweep < -Math.PI) sweep += 2 * Math.PI;
        while (sweep > Math.PI) sweep -= 2 * Math.PI;
        return sweep;
      };
      const arcs = (radius: number, from: WheelPoint, to: WheelPoint, ccw: boolean): WheelSegment[] => {
        const sweep = between(from, to);
        const parts = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2)));
        const start = angleOf(from);
        return Array.from({ length: parts }, (_, index) => wheelArc(index === 0 ? from : polar(radius, start + (sweep * index) / parts), index === parts - 1 ? to : polar(radius, start + (sweep * (index + 1)) / parts), p(0, 0), ccw));
      };
      const rounding = Math.min(0.12 * (rOut - rIn), 2.5);
      let windows = false;
      // A spoke and the window beside it share one step round the circle, at the barrel and at the hub: where the
      // sides of a wide or much twisted spoke meet the circle elsewhere, the window reached over its neighbours, and all
      // of them together cut the hub loose.
      const ownRight = onCircle(flank(0, -1), rOut, flank(0, -1).b);
      const shares = (spokeFrom: WheelPoint | null, spokeTo: WheelPoint | null, windowTo: WheelPoint | null) =>
        spokeFrom !== null && spokeTo !== null && windowTo !== null && between(spokeFrom, spokeTo) > 0 && between(spokeTo, windowTo) > 0.02 && Math.abs(between(spokeFrom, spokeTo) + between(spokeTo, windowTo) - step) < 1e-6;
      if (outerLeft && outerRight && shares(ownRight, outerLeft, outerRight)) {
        let outline: WheelSegment[] | null = null;
        if (innerLeft && innerRight && shares(onCircle(flank(0, -1), rIn, flank(0, -1).a), innerLeft, innerRight)) {
          outline = [wheelLine(innerLeft, outerLeft), ...arcs(rOut, outerLeft, outerRight, true), wheelLine(outerRight, innerRight), ...arcs(rIn, innerRight, innerLeft, false)];
        } else {
          // Spokes that meet before the hub: the window comes to a point between them.
          const meet = wheelCrossing(left, right, polar(rIn, step / 2));
          const from = meet ? Math.hypot(meet.u, meet.r) : 0;
          if (meet && from > rIn - 1e-6 && from < rOut - 0.5) outline = [wheelLine(meet, outerLeft), ...arcs(rOut, outerLeft, outerRight, true), wheelLine(outerRight, meet)];
        }
        if (outline) {
          features.push({ outline: roundedOutline(outline, rounding), from: faceLow, to: faceHigh, count, turn: 0, cut: true });
          open = [rIn, rOut];
          windows = true;
        } else warnings.push("spokesTooWide");
      } else warnings.push("spokesTooWide");
      // Spokes that leave no window between them are one closed face: there is no spoke to split, and the windows cut
      // into them all the same ran into each other round the hub and cut it loose from the barrel.
      if (windows && s.rimSpokeSplit > 0 && tipWidth > 1.2) {
        // A split spoke: a window in the spoke itself that opens towards the barrel, leaving two branches.
        const branch = Math.max(0.5, 0.28 * tipWidth);
        const [root, tip] = [polar(rIn, 0), polar(rOut, twist)];
        const from = 1 - s.rimSpokeSplit / 100;
        const apex = p(root.u + (tip.u - root.u) * from, root.r + (tip.r - root.r) * from);
        const run = Math.hypot(tip.u - root.u, tip.r - root.r) || 1;
        const sideways = { u: -(tip.r - root.r) / run, r: (tip.u - root.u) / run };
        const opening = tipWidth / 2 - branch;
        const corner = (side: 1 | -1) => onCircle(wheelLine(apex, p(tip.u + sideways.u * opening * side, tip.r + sideways.r * opening * side)), rOut, tip);
        const [a, b] = [corner(-1), corner(1)];
        // The window lies inside its own spoke: its two corners on the barrel's side between the ends of the spoke's
        // two sides, in that order, with a branch left on either hand. On a wide or much twisted spoke the corners
        // fell outside it or changed places, and the window was the whole face.
        const ownLeft = outerLeft;
        const least = 0.3 / rOut;
        const inside = a && b && ownRight && ownLeft && between(ownRight, a) > least && between(a, b) > least && between(b, ownLeft) > least && between(ownRight, ownLeft) > 0 && between(ownRight, a) + between(a, b) + between(b, ownLeft) < Math.PI;
        const deep = (run * s.rimSpokeSplit) / 100;
        if (opening > 0.3 && deep > 0.6 && inside && a && b) features.push({ outline: roundedOutline([wheelLine(apex, a), ...arcs(rOut, a, b, true), wheelLine(b, apex)], Math.min(rounding, 0.4 * opening)), from: faceLow, to: faceHigh, count, turn: 0, cut: true });
      }
    }
    if (s.rimStyle === "disc" && s.rimHoles > 0) {
      // Ventilation holes in the disc, nearer the barrel than the hub: round, or slots that follow the circle.
      const at = hub + 0.62 * (inner - hub);
      // Neighbours are apart by the straight line between their middles, which on a few large holes is clearly less
      // than the stretch of the circle between them: measured along the circle, such holes ran into each other and cut
      // the hub loose.
      const apart = s.rimHoles > 1 ? 2 * at * Math.sin(Math.PI / s.rimHoles) : Infinity;
      const size = Math.min(s.rimHoleSize, 0.7 * (inner - hub), apart - 0.4);
      if (size > 0.3) {
        open = [at - size / 2, at + size / 2];
        if (s.rimHoleShape === "round") features.push({ outline: circleOutline(at, 0, size / 2), from: faceLow, to: faceHigh, count: s.rimHoles, turn: 0, cut: true });
        else {
          // A slot's round end is seen from the axle under the angle whose sine is its radius over the circle's.
          const reach = Math.min(size / at, Math.PI / s.rimHoles - Math.asin(Math.min(1, (size / 2 + 0.3) / at)));
          if (reach > 0.02) {
            const polar = (radius: number, angle: number) => p(radius * Math.cos(angle), radius * Math.sin(angle));
            const [outerR, innerR] = [at + size / 2, at - size / 2];
            /** A slot's round end: half a circle about the end of its middle line, bulging on along the circle. */
            const end = (angle: number, from: number, to: number) => {
              const centre = polar(at, angle);
              const way = Math.sign(angle);
              const tip = p(centre.u - (Math.sin(angle) * way * size) / 2, centre.r + (Math.cos(angle) * way * size) / 2);
              return [wheelArc(polar(from, angle), tip, centre, true), wheelArc(tip, polar(to, angle), centre, true)];
            };
            features.push({ outline: wheelClosedLoop([[wheelArc(polar(outerR, -reach), polar(outerR, reach), p(0, 0), true), ...end(reach, outerR, innerR), wheelArc(polar(innerR, reach), polar(innerR, -reach), p(0, 0), false), ...end(-reach, innerR, outerR)]]), from: faceLow, to: faceHigh, count: s.rimHoles, turn: 0, cut: true });
          } else features.push({ outline: circleOutline(at, 0, size / 2), from: faceLow, to: faceHigh, count: s.rimHoles, turn: 0, cut: true });
        }
      }
    }
  }
  // The bolt circle: holes through, or the heads of bolts standing on the hub or the face.
  if (s.rimBolts > 0) {
    const circle = s.rimBoltCircle / 2;
    const size = Math.min(s.rimBoltSize, (2 * Math.PI * circle) / s.rimBolts / 1.9);
    // Bolts stand on the hub or on the closed face: among the windows between spokes, or on the holes of a disc, a head
    // would hang in the air and a hole would be cut into nothing.
    const reach = s.rimBoltStyle === "heads" ? 0.85 * size : size / 2;
    const inOpening = open !== null && circle + reach > open[0] && circle - reach < open[1];
    // Nor wholly inside a seat that is cut through the hub: heads there were cut away with it, and counted into the
    // rim's height all the same.
    const gone = seatThrough && circle + (s.rimBoltStyle === "heads" ? size : size / 2) <= axleNear;
    if (circle + size > inner || circle - size / 2 < bored || gone || inOpening || size <= 0.2) warnings.push("boltsOutside");
    else {
      const onHub = circle + size <= hub;
      const stands = onHub ? hubFront : Math.min(faceAt(circle - size), faceAt(circle + size));
      if (s.rimBoltStyle === "heads") {
        const head = 1.7 * size;
        const upTo = (onHub ? hubFront : Math.max(faceAt(circle - size), faceAt(circle + size))) + 0.7 * size;
        features.push({ outline: flatsOutline(circle, 0, Math.min(head, (2 * Math.PI * circle) / s.rimBolts - 0.2), 6), from: stands - Math.min(0.3, 0.4 * thickness), to: upTo, count: s.rimBolts, turn: Math.PI / s.rimBolts, cut: false });
        highest = Math.max(highest, upTo);
      } else features.push({ outline: circleOutline(circle, 0, size / 2), from: through[0], to: through[1] + 2 * size, count: s.rimBolts, turn: Math.PI / s.rimBolts, cut: true });
    }
  }
  // The centre hole, and the axle's seat cut into the hub from behind: round, a D, a square or a hexagon, with its play.
  // Through the cap's top as well: cut only as high as the cap's edge round the hole, a high cap kept a lid over it
  // that hung in the air.
  if (bored > 0) features.push({ outline: circleOutline(0, 0, bored), from: through[0], to: Math.max(highest, capPeak) + 1, count: 1, turn: 0, cut: true });
  // A seat wider than the hub is left out, and the panel says so.
  if (s.rimAxle !== "none" && !seated) warnings.push("axleTooLarge");
  else if (s.rimAxle !== "none") {
    const size = axleSize;
    const deep = seatThrough ? Math.max(highest, capPeak) + 1 : hubBack + s.rimAxleDepth;
    let outline: WheelSegment[];
    if (s.rimAxle === "hex") outline = flatsOutline(0, 0, size, 6);
    else if (s.rimAxle === "square") outline = flatsOutline(0, 0, size, 4);
    else if (s.rimAxle === "d") {
      // A D: the round shaft with one flat, five sixths of the diameter across, as on small motors.
      const radius = size / 2;
      const flat = axleFlat;
      const halfChord = Math.sqrt(Math.max(0, radius * radius - flat * flat));
      const [a, b] = [p(flat, halfChord), p(flat, -halfChord)];
      const far = [p(0, radius), p(-radius, 0), p(0, -radius)];
      outline = wheelClosedLoop([[wheelArc(a, far[0], p(0, 0), true), wheelArc(far[0], far[1], p(0, 0), true), wheelArc(far[1], far[2], p(0, 0), true), wheelArc(far[2], b, p(0, 0), true), wheelLine(b, a)]]);
    } else outline = circleOutline(0, 0, size / 2);
    features.push({ outline, from: through[0], to: deep, count: 1, turn: 0, cut: true });
  }
  // Front down, a rim prints without supports when its face lies on the bed and nothing stands out beyond the front.
  // Front down it prints without supports only with a flat face flush with the front edge and nothing standing out of it.
  if (faceFront < front - 0.05 || highest > front + 0.01 || (hasFace && Math.abs(s.rimCone) > 0.05)) warnings.push("needsSupports");
  return { settings: s, body, features, diameter: 2 * top, height: highest - lowest, middle: -lowest, warnings };
}

/** The box a tyre or a rim takes from its settings: as wide and deep as it is across, as high as it is along the axle. */
export function wheelNaturalSize(kind: "tyre" | "rim", fields: WheelFields) {
  const { diameter, height } = kind === "tyre" ? tyrePlan(fields) : rimPlan(fields);
  return { width: diameter, depth: diameter, height };
}

/** How high the middle of the tyre, or of the rim's barrel, lies above the floor of its box: where the two meet. */
export function wheelMiddleHeight(kind: "tyre" | "rim", fields: WheelFields): number {
  return kind === "tyre" ? tyrePlan(fields).middle : rimPlan(fields).middle;
}

export { wheelLeft };
