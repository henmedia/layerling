import type { ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import type { ManifoldSolid } from "@/lib/editorMeshCore";

type CrossSection = InstanceType<ManifoldToplevel["CrossSection"]>;

/**
 * A plaster mold for slip casting, in pieces the user chooses (or the best found): `sides` pieces round the vessel's
 * upright axis at equal angles, turned together by `turn` degrees, and a base piece below `baseSeam` mm if asked. The
 * cast comes out by each side piece being pulled straight outward along the middle of its angle, the base downward; one
 * side piece and no base is a drop-out mold, the cast lifted out of the top. A face of the vessel that its piece cannot
 * be pulled off (it faces against the pull, or something of the vessel stands in the way) would lock the cast: plaster
 * does not give. The vessel is cast hollow (drain casting), so the mold copies only its outside: the inside of an open
 * vessel is filled before anything else. A hollow under its bottom (it stands on a ring, so it does not rock) is the
 * base's alone, wherever the base's seam is: a side piece reaching into it could not be pulled outward past the ring.
 * Everything here is z up, in mm, the vessel standing with its opening up.
 */

/** An undercut smaller than this (mm²) is not worth a word: as the mold tool's other kinds. */
const TRIFLE_MM2 = 5;
/** A drop-out mold needs its walls at least this much off the pull (degrees): a cast with straight walls sticks. */
const DROP_OUT_DRAFT = 1;
/** Faces at a seam run along the pull by nature: a face is free of a side or base piece down to this dot product. */
const SEAM_TOLERANCE = -0.02;
/** Dry density of pottery plaster (USG No. 1 Pottery Plaster data sheet: 69 lb/ft³), g/cm³. */
export const SLIP_PLASTER_DRY_DENSITY = 1.105;
/** Room a key needs on each side of it in the plaster, mm. */
const KEY_ROOM = 6;
/** Each side of a seam between side pieces, the strip (radians round the axis) where a round face turns along the pull. */
const SEAM_STRIP = (6 * Math.PI) / 180;
/** Less draft than this (degrees) and a face comes off its piece, but drags along the plaster and wears it. */
export const SLIP_DRAFT = 2;
/** A piece is said to drag when this much of the vessel comes off it with too little draft, mm², and this share of its face. */
const DRAG_MM2 = 100;
const DRAG_SHARE = 0.01;
/** The groove round the plaster for a strap: wide enough for a 25 mm strap, mm. */
const STRAP_WIDE = 28;
/** The printed spout: how much wider than the rim all round, its flare (degrees from upright) and the ring it stands on, mm. */
const SPOUT_LIP = 2;
const SPOUT_FLARE = 20;
const SPOUT_FOOT = 8;

export type SlipConfig = { sides: number; base: boolean; baseSeam: number; turn: number };
export type SlipOptions = SlipConfig & {
  /** Place the seams for the vessel: the pieces given are kept where they come off, turned if need be; else the fewest that do. */
  auto?: boolean;
  /** Clay body shrinkage wet to fired, %, and the plaster's setting expansion, %. */
  clayShrinkage: number;
  plasterExpansion: number;
  /** Plaster round the vessel, the spare's height above the rim, the keys' diameter and their play, mm. */
  plaster: number;
  spare: number;
  keys: boolean;
  keySize: number;
  keyFit: number;
  /** What is made: printed cases the plaster is poured into (the default), or the plaster pieces themselves to look at. */
  make?: SlipMake;
  /** The cases' wall, mm, and what holds their panels together: printed clips (made as a part) or bulldog clips. */
  caseWall?: number;
  clips?: SlipClips;
  /** Also a small test of the joint (a stretch of two panels with their tongue, groove and flanges) to print first. */
  fitTest?: boolean;
  /** The printer's plate, width and depth, and how high it prints (0: not known), mm: panels larger are made in pieces. */
  plate?: [number, number, number];
  /** Play all round a tongue in its groove, and between the pieces of a panel made in pieces, mm. */
  play?: number;
  /** Grooves round the outside of the plaster for the straps that hold the mold shut while it casts. */
  straps?: boolean;
  /** A printed pour spout set on the plaster's top instead of the spare cast in it; `spare` is then the spout's height. */
  spout?: boolean;
  /** Thicken the base case plate (and its flange) so full base-seam keys stay inside it with no bosses or supports. */
  thickBase?: boolean;
};
export type SlipMake = "cases" | "plaster";
export type SlipClips = "printed" | "bulldog";
export const SLIP_MAKES: readonly SlipMake[] = ["cases", "plaster"];
export const SLIP_CLIPS: readonly SlipClips[] = ["printed", "bulldog"];

export type SlipPieceReport = {
  name: "side" | "base"; number: number; stuckMm2: number; from: number; to: number; dryKg: number;
  /** What of the vessel comes off this piece with less than `SLIP_DRAFT` degrees of draft (it drags), mm², and where. */
  dragMm2: number; dragFrom: number; dragTo: number; drags: boolean;
};
export type SlipFlag =
  | { kind: "locks"; piece: "side" | "base"; number: number; mm2: number; from: number; to: number }
  | { kind: "seamInFoot"; seam: number; foot: number }
  | { kind: "keysThin"; plaster: number; key: number }
  | { kind: "narrow"; degrees: number }
  | { kind: "noHollow" }
  | { kind: "clipsThick"; mm: number }
  /** A part that sticks out (a handle, a spout) at `angle` degrees lies beside a seam and locks; `turn` lays a seam through it. */
  | { kind: "offSeam"; angle: number; turn: number };
/** An angle this near (degrees) to one that lays a seam through a part that sticks out is taken as that one. */
const SNAP = 4;

/** Where the seams run on the vessel as it stands (z up, mm, before it is made larger), for the guides on the model. */
export type SlipGuide = { axis: [number, number]; bottom: number; top: number; reach: number; sticksOut: number[] };
export type SlipReport = {
  /** The pieces and seams the mold was made with: those asked for, or those `auto` found. */
  used?: SlipConfig;
  guide?: SlipGuide;
  /** The faces that lock, as triangles on the vessel as it stands, in the scene's frame (y up), to mark on the model. */
  stuckPositions?: number[];
  /** The scale the vessel was made larger by: 1 / ((1 - shrinkage) (1 + expansion)). */
  scale: number;
  pieces: SlipPieceReport[];
  flags: SlipFlag[];
  ok: boolean;
  /** The fewest pieces that come off the cast, as the menu's Optimal sets them; null when none of up to six sides and a base do. */
  optimal: SlipConfig | null;
  /** Whether Optimal's seams were turned onto the vessel's ridges or edges (a vessel round all about has none). */
  optimalOnRidges: boolean;
  /** The grooves for straps round the plaster, how many. */
  straps: number;
  /** How high the hollow under the vessel's bottom reaches (its foot), mm; 0 for a flat bottom. */
  foot: number;
  keys: number;
  /** The printed cases, when they are made: how many panels, the clips suggested and how thick two flanges together are (mm). */
  cases?: { panels: number; clips: number; perCase: number; clipKind: SlipClips; pair: number; sizes: SlipPanelSize[] };
};
/** A panel's size as it is laid on the bed, mm: to set against the printer's. */
export type SlipPanelSize = { name: SlipPartName; number: number; piece?: number; x: number; y: number; z: number };

/** What each part of a slip mold is: a plaster piece, or a panel of the case one is poured in, or the clips. */
export type SlipPartName = "side" | "base" | "frame" | "arc" | "floor" | "baseRing" | "basePlate" | "dropRing" | "dropPlate" | "clips" | "fitTest" | "spout";
export type SlipPart = {
  name: SlipPartName;
  number: number;
  solid: ManifoldSolid;
  /** Which plaster piece's case the panel belongs to (side 1, 2, ... ; the base after the sides): one row each when laid out. */
  row?: number;
  /**
   * Turned before it is laid out, as it prints best: degrees about X, then Y, then Z. A frame lies on its top or
   * its foot, whichever leaves less of it over air; a plate on the bed, the vessel's face up; each turned about the upright to lie square on the plate.
   */
  turn?: [number, number, number];
  /** A panel too large for the plate is made in pieces: which this is (from 1), else left out. */
  piece?: number;
};

type Kept = { delete?: () => void }[];
const keep = <T extends { delete?: () => void }>(created: Kept, value: T): T => (created.push(value), value);

/** What the vessel shuts in all round between its lowest and highest level: its inside, and a hollow under its bottom. */
function shutInBy(runtime: ManifoldToplevel, created: Kept, body: ManifoldSolid) {
  const box = body.boundingBox();
  const pad = 2;
  const around = keep(created, keep(created, keep(created, runtime.Manifold.cube([box.max[0] - box.min[0] + 2 * pad, box.max[1] - box.min[1] + 2 * pad, box.max[2] - box.min[2]]))
    .translate([box.min[0] - pad, box.min[1] - pad, box.min[2]])).subtract(body));
  const pieces = around.decompose().map((piece) => keep(created, piece)).filter((piece) => piece.volume() > 1);
  return pieces.filter((piece) => {
    const own = piece.boundingBox();
    return own.min[0] > box.min[0] - pad + 0.01 && own.max[0] < box.max[0] + pad - 0.01 && own.min[1] > box.min[1] - pad + 0.01 && own.max[1] < box.max[1] + pad - 0.01;
  });
}

/** The foot is looked for up to this share of the vessel's height. */
const FOOT_SHARE = 0.3;

/** A vessel's outline at a level with all it closes round filled, a little in from its outside. */
function filledOutline(runtime: ManifoldToplevel, created: Kept, vessel: ManifoldSolid, z: number): CrossSection {
  const outer = (keep(created, vessel.slice(z)).toPolygons() as unknown as [number, number][][]).filter((polygon) => polygon.reduce((sum, p, k) => {
    const q = polygon[(k + 1) % polygon.length];
    return sum + p[0] * q[1] - q[0] * p[1];
  }, 0) > 0);
  return keep(created, keep(created, new runtime.CrossSection(outer, "NonZero")).offset(-FOOT_SKIN, "Round", 2, 32));
}

/** The vessel's outside: its open inside (what is shut in round it below the rim) filled. */
export function slipEnvelope(runtime: ManifoldToplevel, created: Kept, body: ManifoldSolid): { envelope: ManifoldSolid; hollow: boolean } {
  const box = body.boundingBox();
  const inside = shutInBy(runtime, created, body).filter((piece) => piece.boundingBox().max[2] > box.max[2] - 0.01);
  if (!inside.length) return { envelope: body, hollow: false };
  // Through a drain hole the inside is one with a hollow under the bottom. The hole is filled, the hollow is not.
  let stopped = false;
  const filled = inside.flatMap((piece) => {
    if (piece.boundingBox().min[2] > box.min[2] + 0.01) return [piece];
    const hole = drainHole(piece, box.min[2], box.max[2]);
    if (!hole) return [piece];
    stopped = true;
    // A stopper a little wider than the hole, its sides inside the vessel: a fill cut off at a level part way along the
    // hole's wall would leave cracks as thin as nothing between the two. It stays inside the vessel's outside.
    const steps = Math.max(6, Math.min(40, Math.ceil(hole.to - hole.from)));
    const deep = (hole.to - hole.from) / steps;
    const stopper = Array.from({ length: steps }, (_, k) => {
      const z = hole.from + k * deep;
      const wide = keep(created, runtime.CrossSection.union([0.02, 0.98].map((share) => keep(created, piece.slice(z + share * deep)))));
      const tall = k === steps - 1 ? hole.over - z : deep + 0.01;
      const room = keep(created, runtime.CrossSection.intersection([0, 0.5, 1].map((share) => filledOutline(runtime, created, body, z + share * tall))));
      const step = keep(created, keep(created, keep(created, keep(created, wide.offset(FOOT_SKIN, "Round", 2, 32)).intersect(room)).simplify(0.01)).extrude(tall));
      return keep(created, step.translate([0, 0, z]));
    });
    return [keep(created, piece.trimByPlane([0, 0, 1], hole.cut)), keep(created, runtime.Manifold.union(stopper))];
  });
  const envelope = keep(created, runtime.Manifold.union([body, ...filled]));
  if (!stopped) return { envelope, hollow: true };
  // Cut anew, the inside's walls can miss the vessel's by a rounding: slits as thin as nothing, shut in all round. They
  // are no outside, and would count as places that lock.
  const solids = envelope.decompose().map((piece) => keep(created, piece)).filter((piece) => piece.volume() > 0);
  return { envelope: solids.length === 1 ? solids[0] : keep(created, runtime.Manifold.union(solids)), hollow: true };
}

/**
 * The drain hole between a hollow under a vessel's bottom and its inside: the level the hollow ends at, one the hole still
 * goes up to and one over it, in the inside, and one in the hole to cut the inside off at; null where the inside does not narrow to a hole and widen again. Low down
 * any narrowing counts; higher up, as under a shallow pot, only one to half the hollow's area: a tube with a waist is
 * open below, not hollowed out under a bottom. An inside that widens all at once, or a lot, above the very bottom has no
 * hollow below its hole: the hole opens in a flat bottom, and the narrowing is the vessel's neck. (A ring's rounded or
 * bevelled inner edge widens the hollow a little.) A hole that is a cone or has a step is the hole from where the hollow
 * drops to it to where it stops widening, in the inside.
 */
function drainHole(inside: ManifoldSolid, bottom: number, top: number): { from: number; cut: number; to: number; over: number } | null {
  const area = (z: number) => {
    const cut = inside.slice(z);
    const mm2 = cut.area();
    cut.delete?.();
    return mm2;
  };
  // Up level by level until the inside has narrowed and widened again: that is the hole passed, wherever it ends.
  const steps = Math.max(60, Math.min(400, Math.ceil((top - bottom) / 0.4)));
  const levels: number[] = [];
  const areas: number[] = [];
  let widest = 0;
  let least = Infinity;
  let past = -1;
  for (let k = 0; k < steps && past < 0; k += 1) {
    const z = bottom + 0.05 + (k * (top - bottom - 0.1)) / steps;
    const mm2 = area(z);
    levels.push(z);
    areas.push(mm2);
    if (mm2 * 1.2 < widest) least = Math.min(least, mm2);
    if (least === Infinity) widest = Math.max(widest, mm2);
    else if (mm2 > 1.2 * least) past = k;
  }
  if (past < 0) return null;
  const peak = areas.indexOf(widest);
  if (areas[0] * 2 < widest || areas.some((mm2, k) => k > 0 && k <= peak && mm2 > 1.3 * areas[k - 1])) return null;
  const narrowest = areas.findIndex((mm2, k) => k > peak && mm2 <= least * 1.02);
  // The first level the hollow drops to a hole at; what narrows on above it is the hole's own wall. A dome narrows faster
  // and faster up to its hole, so the drop is where that is over. The levels of a tall vessel lie further apart, and so do
  // the areas of a hollow that only slopes in.
  const sharp = 1.2 ** ((top - bottom - 0.1) / steps / 0.4);
  const fall = (k: number) => areas[k - 1] / Math.max(areas[k], 1e-9);
  const drop = areas.findIndex((mm2, k) => k > peak && k < narrowest && mm2 < widest * 0.3 && fall(k) > sharp && fall(k + 1) < fall(k));
  const at = drop > 0 ? drop : narrowest;
  const holed = drop > 0 ? (areas[at - 1] + areas[at]) / 2 : least * 1.02;
  // The inside is cut off within the hole's narrow part: the walls cut there are the hole's own, all behind the stopper.
  const narrow = levels[past - 1];
  // A hole that widens on its way up, or a floor that is a funnel, goes on to where the inside stops widening.
  for (let k = past + 1; k < steps; k += 1) {
    levels.push(bottom + 0.05 + (k * (top - bottom - 0.1)) / steps);
    areas.push(area(levels[k]));
    past = k;
    if (areas[k] <= areas[k - 1] * 1.02) break;
  }
  // Between the last level of the hollow and the first of the hole.
  let [below, above] = [levels[at - 1], levels[at]];
  for (let k = 0; k < 12; k += 1) {
    const middle = (below + above) / 2;
    if (area(middle) <= holed) above = middle;
    else below = middle;
  }
  const share = (above - bottom) / (top - bottom);
  if (share > FOOT_SHARE && (share > 0.6 || least > widest / 2)) return null;
  const to = levels[past - 1];
  return narrow > above ? { from: above, cut: (above + narrow) / 2, to, over: levels[past] } : null;
}

/** The hollow under a vessel's bottom as the base piece fills it: `solid`, and where a point is in it. */
type FootHollow = { solid: ManifoldSolid; top: number; holds: (x: number, y: number, z: number) => boolean };

/**
 * The hollow under the vessel's bottom, where the foot shuts it in all round. `solid` takes in the hollow and a little of
 * the vessel round it, in level steps, and goes on 1 mm below the bottom: its own faces all lie inside the vessel, so
 * what is cut with it and with the vessel has only the vessel's face there, and no slivers. Null for a flat bottom, and
 * for a hollow open at the side (a notched foot, three feet), which no piece fills without reaching past the foot.
 */
function footHollow(runtime: ManifoldToplevel, created: Kept, vessel: ManifoldSolid): FootHollow | null {
  const { min, max } = vessel.boundingBox();
  const bottom = min[2];
  const hollows = shutInBy(runtime, created, vessel).filter((piece) => {
    const own = piece.boundingBox();
    return own.min[2] < bottom + 0.01 && own.max[2] < max[2] - 0.01;
  });
  if (!hollows.length) return null;
  const all = hollows.length === 1 ? hollows[0] : keep(created, runtime.Manifold.union(hollows));
  const top = all.boundingBox().max[2];
  const tall = top - bottom;
  // Close steps at the very bottom, where a rounded ring is as thin as nothing, then even ones.
  const even = Math.max(4, Math.min(40, Math.ceil(tall / 0.75)));
  const heights = [0, ...[0.02, 0.05, 0.1, 0.2, 0.4].filter((z) => z < tall / even), ...Array.from({ length: even }, (_, k) => ((k + 1) * tall) / even)];
  const outlinesOf = (cut: CrossSection) => cut.toPolygons() as unknown as [number, number][][];
  const within = (z: number) => filledOutline(runtime, created, vessel, z);
  const steps: ManifoldSolid[] = [];
  const layers: { from: number; to: number; polygons: [number, number][][] }[] = [];
  type Step = { from: number; to: number; cut: CrossSection; room: CrossSection };
  let open: Step | null = null;
  const outlineOf = (step: Step) => {
    const wide = keep(created, step.cut.offset(FOOT_SKIN, "Round", 2, 32));
    const fits = keep(created, wide.subtract(step.room)).area() < 1e-3;
    return { fits, outline: fits ? wide : keep(created, wide.intersect(step.room)) };
  };
  /** How far past the hollow's top the last step can go and stay inside the vessel: not far where its outside steps in there. */
  const over = (outline: CrossSection) => {
    for (let mm = FOOT_SKIN; mm > 0.004; mm /= 2) {
      if ([0.5, 1].every((share) => keep(created, outline.subtract(within(top + share * mm))).area() < 1e-3)) return mm;
    }
    return 0;
  };
  const close = () => {
    if (!open) return;
    const outline = keep(created, outlineOf(open).outline.simplify(0.01));
    if (outline.isEmpty()) return;
    // Each runs on a hair into the next; the last on into the vessel, the first down out of it.
    const from = open.from <= bottom ? bottom - 1 : open.from;
    const last = open.to >= top - 1e-6;
    const to = last ? top + over(outline) : open.to;
    steps.push(keep(created, keep(created, outline.extrude(to + (last ? 0 : 0.01) - from)).translate([0, 0, from])));
    layers.push({ from, to, polygons: outlinesOf(outline) });
  };
  // As few steps as go: one goes on up as long as it stays inside the vessel all the way.
  for (let k = 0; k + 1 < heights.length; k += 1) {
    const from = bottom + heights[k];
    const to = bottom + heights[k + 1];
    const levels = [from + (to - from) * 0.02, (from + to) / 2, to - (to - from) * 0.02];
    const cut = keep(created, runtime.CrossSection.union(levels.map((z) => keep(created, all.slice(z)))));
    const room = keep(created, runtime.CrossSection.intersection(levels.map(within)));
    if (open) {
      const longer: Step = { from: open.from, to, cut: keep(created, open.cut.add(cut)), room: keep(created, open.room.intersect(room)) };
      if (outlineOf(longer).fits) {
        open = longer;
        continue;
      }
      close();
    }
    open = { from, to, cut, room };
  }
  close();
  if (!steps.length) return null;
  const holds = (x: number, y: number, z: number) => {
    const layer = layers.find((each) => z >= each.from && z < each.to);
    if (!layer) return false;
    let inside = false;
    for (const polygon of layer.polygons) polygon.forEach((p, k) => {
      const q = polygon[(k + 1) % polygon.length];
      if (p[1] > y !== q[1] > y && x < p[0] + ((y - p[1]) * (q[0] - p[0])) / (q[1] - p[1])) inside = !inside;
    });
    return inside;
  };
  return { solid: keep(created, runtime.Manifold.union(steps)), top, holds };
}
/** How far the hollow's solid reaches into the vessel round it, mm. */
const FOOT_SKIN = 0.2;

/** More parts than this standing out all round are the vessel's form (ribs, points), not handles. */
const STICKS_OUT_MOST = 6;

/**
 * The vessel's own axis and the directions (degrees) of what sticks out of its body: handles, spouts, lugs. Seen from
 * above, those are what goes when the outline is opened by a disc too large for them. The middle of the bounding box is
 * the axis of a vessel without any; a handle pulls that middle off the body's, so the axis is then the middle the body is
 * most nearly symmetric about: a seam even half a millimetre beside a round body's middle locks.
 */
export function slipAxis(runtime: ManifoldToplevel, created: Kept, vessel: ManifoldSolid): { axis: [number, number]; sticksOut: number[] } {
  const box = vessel.boundingBox();
  const boxAxis: [number, number] = [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2];
  const plan = keep(created, vessel.project());
  const outlines = (plan.toPolygons() as unknown as [number, number][][]).filter((polygon) => {
    let area = 0;
    polygon.forEach((p, k) => { const q = polygon[(k + 1) % polygon.length]; area += p[0] * q[1] - q[0] * p[1]; });
    return area > 0;
  });
  if (!outlines.length) return { axis: boxAxis, sticksOut: [] };
  const outline = keep(created, new runtime.CrossSection(outlines, "NonZero"));
  // The largest disc that fits in it.
  let inner = 0;
  let over = Math.min(box.max[0] - box.min[0], box.max[1] - box.min[1]) / 2 + 0.1;
  for (let step = 0; step < 10; step += 1) {
    const middle = (inner + over) / 2;
    if (keep(created, outline.offset(-middle, "Round", 2, 64)).isEmpty()) over = middle;
    else inner = middle;
  }
  const disc = inner * 0.4;
  if (disc < 0.5) return { axis: boxAxis, sticksOut: [] };
  const body = keep(created, keep(created, keep(created, outline.offset(-disc, "Round", 2, 64)).offset(disc, "Round", 2, 64)).simplify(0.005));
  const around = keep(created, body.offset(Math.max(4, inner * 0.2), "Round", 2, 64));
  const parts = keep(created, outline.subtract(body)).decompose().map((part) => keep(created, part))
    .filter((part) => keep(created, part.subtract(around)).area() > 1);
  if (!parts.length || parts.length > STICKS_OUT_MOST) return { axis: boxAxis, sticksOut: [] };
  const shared = (x: number, y: number) => {
    const turned = body.rotate(180);
    const moved = turned.translate([2 * x, 2 * y]);
    const both = body.intersect(moved);
    const area = both.area();
    [turned, moved, both].forEach((each) => each.delete());
    return area;
  };
  const bounds = body.bounds();
  let axis: [number, number] = [(bounds.min[0] + bounds.max[0]) / 2, (bounds.min[1] + bounds.max[1]) / 2];
  let most = shared(axis[0], axis[1]);
  for (let step = inner / 4; step > 0.004;) {
    const next = ([[step, 0], [-step, 0], [0, step], [0, -step]] as const)
      .map(([dx, dy]) => ({ at: [axis[0] + dx, axis[1] + dy] as [number, number], area: shared(axis[0] + dx, axis[1] + dy) }))
      .reduce((a, b) => (b.area > a.area ? b : a));
    if (next.area > most + 1e-6) {
      most = next.area;
      axis = next.at;
    } else step /= 2;
  }
  const sticksOut = parts.map((part) => {
    // Its middle, by area.
    let area = 0;
    let mx = 0;
    let my = 0;
    for (const polygon of part.toPolygons() as unknown as [number, number][][]) {
      polygon.forEach((p, k) => {
        const q = polygon[(k + 1) % polygon.length];
        const [px, py, qx, qy] = [p[0] - axis[0], p[1] - axis[1], q[0] - axis[0], q[1] - axis[1]];
        const cross = px * qy - qx * py;
        area += cross / 2;
        mx += ((px + qx) * cross) / 6;
        my += ((py + qy) * cross) / 6;
      });
    }
    return turnWithin((Math.atan2(my / area, mx / area) * 180) / Math.PI, 360);
  });
  return { axis, sticksOut };
}

/**
 * The seams as faces in the scene (y up), for the view: one from the axis out along each seam between side pieces, and a
 * level one at the base's seam. `up` points along the first seam, where the knob that turns them stands.
 */
export function slipSeamFaces(guide: SlipGuide, config: SlipConfig, scale: number) {
  const { axis, bottom, top, reach } = guide;
  const far = reach * 1.15;
  const over = (top - bottom) * 0.08;
  const at = (x: number, y: number, z: number): [number, number, number] => [x, z, -y];
  const faces: [number, number, number][][] = [];
  const way = (index: number) => {
    const angle = ((config.turn + (index * 360) / config.sides) * Math.PI) / 180;
    return [Math.cos(angle), Math.sin(angle)];
  };
  if (config.sides > 1) for (let index = 0; index < config.sides; index += 1) {
    const [dx, dy] = way(index);
    const [x, y] = [axis[0] + far * dx, axis[1] + far * dy];
    faces.push([at(axis[0], axis[1], bottom), at(x, y, bottom), at(x, y, top + over), at(axis[0], axis[1], top + over)]);
  }
  if (config.base) {
    // The seam is set on the vessel made larger; here it is on the vessel as it stands.
    const z = Math.min(bottom + config.baseSeam / scale, top);
    faces.push([at(axis[0] - far, axis[1] - far, z), at(axis[0] + far, axis[1] - far, z), at(axis[0] + far, axis[1] + far, z), at(axis[0] - far, axis[1] + far, z)]);
  }
  const [ux, uy] = way(0);
  return { faces, centre: at(axis[0], axis[1], (bottom + top) / 2), up: at(ux, uy, 0), reach };
}

/** The turn of the side seams with the first one towards `direction` in the scene, caught by what sticks out near a seam. */
export function slipTurnTowards(direction: readonly [number, number, number], sides: number, sticksOut: readonly number[]) {
  const angle = ((Math.atan2(-direction[2], direction[0]) * 180) / Math.PI + 360) % 360;
  const each = 360 / sides;
  for (const out of sticksOut) {
    const off = ((((out - angle) % each) + 1.5 * each) % each) - each / 2;
    if (Math.abs(off) <= SNAP) return turnWithin(angle + off, 360);
  }
  return Math.round(angle) % 360;
}

/** An angle brought into 0 up to `span` degrees, to a tenth. */
function turnWithin(angle: number, span: number) {
  const turn = Math.round((((angle % span) + span) % span) * 10) / 10;
  return turn >= span - 0.05 ? 0 : turn;
}

type Face = { cx: number; cy: number; cz: number; nx: number; ny: number; nz: number; area: number; corners: number; /** In the hollow under the vessel's bottom: the base's, however low its seam. */ hollow: boolean };

/** Which faces come free along a direction, worked out once per direction (rays through a tree of the faces). */
function visibility(solid: ManifoldSolid, hollow: FootHollow | null) {
  const mesh = solid.getMesh();
  const corners = new Float32Array(mesh.triVerts.length * 3);
  for (let corner = 0; corner < mesh.triVerts.length; corner += 1) {
    const offset = mesh.triVerts[corner] * mesh.numProp;
    corners[corner * 3] = mesh.vertProperties[offset];
    corners[corner * 3 + 1] = mesh.vertProperties[offset + 1];
    corners[corner * 3 + 2] = mesh.vertProperties[offset + 2];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(corners, 3));
  const bvh = new MeshBVH(geometry, { indirect: true });
  const top = solid.boundingBox().max[2];
  const faces: Face[] = [];
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let o = 0; o < corners.length; o += 9) {
    ab.set(corners[o + 3] - corners[o], corners[o + 4] - corners[o + 1], corners[o + 5] - corners[o + 2]);
    ac.set(corners[o + 6] - corners[o], corners[o + 7] - corners[o + 1], corners[o + 8] - corners[o + 2]);
    n.crossVectors(ab, ac);
    const length = n.length();
    if (length < 1e-12) continue;
    n.divideScalar(length);
    const cz = (corners[o + 2] + corners[o + 5] + corners[o + 8]) / 3;
    // The rim's level top is the opening the spare stands on: no plaster touches it.
    if (n.z > 0.99 && cz > top - 0.05) continue;
    const cx = (corners[o] + corners[o + 3] + corners[o + 6]) / 3;
    const cy = (corners[o + 1] + corners[o + 4] + corners[o + 7]) / 3;
    faces.push({ cx, cy, cz, nx: n.x, ny: n.y, nz: n.z, area: length / 2, corners: o, hollow: hollow !== null && cz < hollow.top + 0.01 && hollow.holds(cx, cy, cz) });
  }
  const ray = new THREE.Ray();
  const memo = new Map<string, Uint8Array>();
  const minimum = Math.sin((DROP_OUT_DRAFT * Math.PI) / 180);
  /** Per face, 1 where it comes free along `d`; `strict` asks for the drop-out draft. */
  const free = (d: [number, number, number], strict: boolean) => {
    const key = `${d.map((value) => value.toFixed(4)).join(",")}|${strict}`;
    const known = memo.get(key);
    if (known) return known;
    const out = new Uint8Array(faces.length);
    faces.forEach((face, index) => {
      const dot = face.nx * d[0] + face.ny * d[1] + face.nz * d[2];
      if (strict ? dot < minimum : dot <= SEAM_TOLERANCE) return;
      ray.origin.set(face.cx + face.nx * 0.01, face.cy + face.ny * 0.01, face.cz + face.nz * 0.01);
      ray.direction.set(d[0], d[1], d[2]);
      const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
      out[index] = hit && hit.distance > 1e-4 ? 0 : 1;
    });
    memo.set(key, out);
    return out;
  };
  const dispose = () => {
    geometry.boundsTree = undefined;
    geometry.dispose();
  };
  return { faces, free, dispose, corners };
}

type Seen = ReturnType<typeof visibility>;

/** How a configuration does: what of the vessel each piece would lock on, and where. */
function rate(seen: Seen, config: SlipConfig, centre: [number, number], bottom: number, seamCap = Infinity, locked?: Face[]) {
  const { faces, free } = seen;
  const span = (2 * Math.PI) / config.sides;
  const turn = (config.turn * Math.PI) / 180;
  // The mould keeps its base seam 4 mm under the top of the block (seamZ below); the report counts the same seam.
  const seam = config.base ? Math.min(bottom + config.baseSeam, seamCap) : -Infinity;
  const down = free([0, 0, -1], false);
  const dropOut = config.sides === 1 ? free([0, 0, -1], true) : null;
  const sides = config.sides > 1 ? Array.from({ length: config.sides }, (_, index) => {
    const middle = turn + (index + 0.5) * span;
    return free([Math.cos(middle), Math.sin(middle), 0], false);
  }) : [];
  const count = config.sides + (config.base ? 1 : 0);
  const stuck = Array.from({ length: count }, () => ({ mm2: 0, from: Infinity, to: -Infinity, drag: 0, dragFrom: Infinity, dragTo: -Infinity, area: 0 }));
  const shallow = Math.sin((SLIP_DRAFT * Math.PI) / 180);
  faces.forEach((face, index) => {
    let piece: number;
    let ok: number;
    let pull: number;
    if (face.cz < seam || (config.base && face.hollow)) {
      piece = config.sides;
      ok = down[index];
      pull = -face.nz;
    } else if (dropOut) {
      piece = 0;
      ok = dropOut[index];
      pull = -face.nz;
    } else {
      const angle = (((Math.atan2(face.cy - centre[1], face.cx - centre[0]) - turn) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      piece = Math.min(config.sides - 1, Math.floor(angle / span));
      ok = sides[piece][index];
      const middle = turn + (piece + 0.5) * span;
      // A level face (a bottom, a shoulder) slides across its piece, which lets it go as the clay shrinks from it, and a
      // round face always turns along the pull at a seam, the strip each side of the parting line: neither is a drag.
      const offSeam = Math.min(angle - piece * span, (piece + 1) * span - angle);
      pull = Math.abs(face.nz) > 0.9 || offSeam < SEAM_STRIP ? 1 : face.nx * Math.cos(middle) + face.ny * Math.sin(middle);
    }
    const entry = stuck[piece];
    entry.area += face.area;
    if (ok) {
      if (pull < shallow) {
        entry.drag += face.area;
        entry.dragFrom = Math.min(entry.dragFrom, face.cz - bottom);
        entry.dragTo = Math.max(entry.dragTo, face.cz - bottom);
      }
      return;
    }
    locked?.push(face);
    entry.mm2 += face.area;
    entry.from = Math.min(entry.from, face.cz - bottom);
    entry.to = Math.max(entry.to, face.cz - bottom);
  });
  return stuck;
}

/** The foot: how high the hollow under the vessel's bottom reaches, mm (0 for a flat bottom). */
function footHeight(runtime: ManifoldToplevel, created: Kept, envelope: ManifoldSolid) {
  const box = envelope.boundingBox();
  const tall = box.max[2] - box.min[2];
  const outline = (z: number) => {
    const cut = keep(created, envelope.slice(z));
    const filled = keep(created, runtime.CrossSection.compose(cut.decompose().map((part) => keep(created, part))));
    return { area: cut.area(), hull: keep(created, filled.hull()).area() };
  };
  for (let z = box.min[2] + 0.25; z < box.min[2] + tall * FOOT_SHARE; z += 0.5) {
    const { area, hull } = outline(z);
    // A ring (the foot) has far less area than what it closes round; the solid bottom above it fills it.
    if (area > hull * 0.9) return z - box.min[2] - 0.25;
  }
  return 0;
}

const comesOff = (stuck: ReturnType<typeof rate>) => stuck.every((entry) => entry.mm2 < TRIFLE_MM2);

/** The turns worth trying for `sides` pieces: a seam through each part that sticks out first, then all round in steps. */
function turnsFor(sides: number, sticksOut: readonly number[]) {
  if (sides < 2) return [0];
  return [...new Set([...sticksOut.map((angle) => turnWithin(angle, 360 / sides)), ...Array.from({ length: Math.ceil(360 / sides / 15) }, (_, index) => index * 15)])];
}

/**
 * The seams placed for the vessel: the pieces asked for as they are when they come off, else turned; else the fewest that
 * do (`optimal`); and when none do, whichever of the pieces asked for and two halves locks on least.
 */
function placedConfig(seen: Seen, asked: SlipConfig, optimal: SlipConfig | null, axis: [number, number], bottom: number, seamCap: number, sticksOut: readonly number[]): SlipConfig {
  let least = asked;
  let leastMm2 = Infinity;
  const comes = (config: SlipConfig) => {
    const stuck = rate(seen, config, axis, bottom, seamCap);
    const mm2 = stuck.reduce((sum, entry) => sum + entry.mm2, 0);
    if (mm2 < leastMm2) [least, leastMm2] = [config, mm2];
    return comesOff(stuck);
  };
  if (comes(asked)) return asked;
  for (const turn of turnsFor(asked.sides, sticksOut)) if (comes({ ...asked, turn })) return { ...asked, turn };
  if (optimal) return optimal;
  for (const turn of turnsFor(2, sticksOut)) comes({ ...asked, sides: 2, turn });
  return least;
}

/**
 * The fewest pieces that come off the cast: no base before a base, the lowest base seam clear of the foot; and where none
 * of those do and the base fills the foot's hollow (`fills`), as on a foot that spreads, the seam at the very bottom.
 */
function bestConfig(seen: Seen, centre: [number, number], bottom: number, tall: number, foot: number, fills: boolean, seamCap = Infinity, sticksOut: readonly number[] = []): SlipConfig | null {
  for (let sides = 1; sides <= 6; sides += 1) {
    for (const base of [false, true]) {
      const seams = base
        ? Array.from({ length: 16 }, (_, index) => Math.round((foot + 1 + (index * tall) / 40) * 10) / 10).filter((s) => bottom + s <= seamCap + 1e-9).concat(fills ? [0] : [])
        : [0];
      const turns = turnsFor(sides, sticksOut);
      for (const turn of turns) for (const baseSeam of seams) {
        const config = { sides, base, baseSeam, turn };
        if (comesOff(rate(seen, config, centre, bottom, seamCap))) return config;
      }
    }
  }
  return null;
}

/**
 * Where a vessel has ridges or edges (flutes, facets, the ends of an oval), the turns of `sides` seams that lay them on
 * those, best first: a seam on a ridge is hidden in it and cleaned along it, a seam across a smooth face shows. The
 * vessel's outline is sampled round the axis at levels up its height; a ridge is where it reaches furthest out. A vessel
 * round all about gives none.
 */
function ridgeTurns(vessel: ManifoldSolid, centre: [number, number], bottom: number, top: number, sides: number): number[] {
  const steps = 720;
  const profile = new Float64Array(steps);
  let bands = 0;
  let variation = 0;
  for (let k = 1; k <= 9; k += 1) {
    const z = bottom + ((top - bottom) * (0.05 + 0.9 * k / 10));
    const cut = vessel.slice(z);
    const polygons = cut.toPolygons() as unknown as [number, number][][];
    cut.delete?.();
    const reach = new Float64Array(steps);
    for (let i = 0; i < steps; i += 1) {
      const angle = (i * 2 * Math.PI) / steps;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      let far = 0;
      for (const polygon of polygons) {
        for (let j = 0; j < polygon.length; j += 1) {
          const a = polygon[j];
          const b = polygon[(j + 1) % polygon.length];
          const ax = a[0] - centre[0];
          const ay = a[1] - centre[1];
          const ex = b[0] - a[0];
          const ey = b[1] - a[1];
          const denominator = dx * ey - dy * ex;
          if (Math.abs(denominator) < 1e-12) continue;
          const t = (ax * ey - ay * ex) / denominator;
          const u = (ax * dy - ay * dx) / denominator;
          if (t > 0 && u >= 0 && u <= 1 && t > far) far = t;
        }
      }
      reach[i] = far;
    }
    let mean = 0;
    let most = 0;
    let least = Infinity;
    for (const value of reach) {
      mean += value;
      most = Math.max(most, value);
      least = Math.min(least, value);
    }
    mean /= steps;
    if (mean < 1) continue;
    for (let i = 0; i < steps; i += 1) profile[i] += reach[i] / mean;
    variation = Math.max(variation, (most - least) / mean);
    bands += 1;
  }
  // Under 3 %: round, or as near it as its mesh, a stamped pattern or a slight lean make it, so no turn is better than
  // another. Flutes and facets stand out well past that (a hexagon's corners 15 % beyond its flats).
  if (!bands || variation < 0.03) return [];
  const span = 360 / sides;
  const score = (turn: number) => {
    let sum = 0;
    for (let k = 0; k < sides; k += 1) {
      const at = (((turn + k * span) % 360) + 360) % 360;
      const i = at * (steps / 360);
      const i0 = Math.floor(i) % steps;
      const i1 = (i0 + 1) % steps;
      sum += profile[i0] + (profile[i1] - profile[i0]) * (i - Math.floor(i));
    }
    return sum;
  };
  const turns = Array.from({ length: Math.floor(span) }, (_, turn) => ({ turn, score: score(turn) }));
  const peaks = turns.filter((entry, k) => entry.score >= turns[(k - 1 + turns.length) % turns.length].score && entry.score >= turns[(k + 1) % turns.length].score);
  peaks.sort((a, b) => b.score - a.score);
  const chosen: number[] = [];
  for (const peak of peaks) {
    if (chosen.length >= 4) break;
    if (chosen.every((turn) => Math.min(Math.abs(turn - peak.turn), span - Math.abs(turn - peak.turn)) >= 3)) chosen.push(peak.turn);
  }
  return chosen;
}

/**
 * The mold: the plaster pieces (side 1, 2, ... and the base) round the vessel made larger for the clay's shrinkage, keys
 * between them, and the report the menu shows. `master` is the vessel as it stands, z up.
 */
/** A slip mold's report as the MCP tool answers with it: the same fields, every figure rounded to 2 places (the scale to 4). */
export function slipReportForMcp(report: SlipReport): SlipReport {
  const round = <T,>(value: T, places = 2): T => {
    if (typeof value === "number") return Number(value.toFixed(places)) as T;
    if (Array.isArray(value)) return value.map((each) => round(each)) as T;
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, each]) => [key, round(each)])) as T;
    return value;
  };
  // The marks on the model (thousands of corners) are for the view, not for an answer in words.
  const { stuckPositions: _marks, ...told } = report;
  return { ...round(told), scale: Number(report.scale.toFixed(4)) };
}

export function slipMold(runtime: ManifoldToplevel, created: Kept, master: ManifoldSolid, options: SlipOptions) {
  const { envelope: outside, hollow } = slipEnvelope(runtime, created, master);
  const box0 = outside.boundingBox();
  const boxCentre: [number, number] = [(box0.min[0] + box0.max[0]) / 2, (box0.min[1] + box0.max[1]) / 2];
  const { axis, sticksOut } = slipAxis(runtime, created, outside);
  // Clay shrinks against its wet size, so the mold is the fired size over (1 - s); plaster grows a little as it sets,
  // which makes the cavity that much larger, so the vessel is made that much smaller again.
  const scale = 1 / ((1 - options.clayShrinkage / 100) * (1 + options.plasterExpansion / 100));
  const vessel = keep(created, keep(created, keep(created, outside.translate([-axis[0], -axis[1], -box0.min[2]])).scale([scale, scale, scale])).translate([axis[0], axis[1], box0.min[2]]));
  const box = vessel.boundingBox();
  const bottom = box.min[2];
  const top = box.max[2];
  const tall = top - bottom;
  const under = footHollow(runtime, created, vessel);
  const foot = under ? under.top - bottom : footHeight(runtime, created, vessel);
  let config: SlipConfig = { sides: Math.round(options.sides), base: options.base, baseSeam: options.baseSeam, turn: options.turn };

  const spout = options.spout ?? false;
  const spare = spout ? 0 : options.spare;
  const low = bottom - options.plaster;
  const high = top + spare;
  const seamCap = Math.max(low + Math.min(2, (high - low) / 2), high - 4);
  const seen = visibility(vessel, under);
  let stuck: ReturnType<typeof rate>;
  let optimal: SlipConfig | null;
  let optimalOnRidges = false;
  const stuckPositions: number[] = [];
  try {
    optimal = bestConfig(seen, axis, bottom, tall, foot, under !== null, seamCap, sticksOut);
    // Of the turns that come off as well, the one that lays the seams on the vessel's ridges, if it has any.
    // A seam already laid through a handle stays there: the handle's end is no ridge to look for.
    if (optimal && optimal.sides > 1 && !sticksOut.length) {
      for (const turn of ridgeTurns(vessel, axis, bottom, top, optimal.sides)) {
        const tried = { ...optimal, turn };
        if (comesOff(rate(seen, tried, axis, bottom, seamCap))) {
          optimal = tried;
          optimalOnRidges = true;
          break;
        }
      }
    }
    if (options.auto) config = placedConfig(seen, config, optimal, axis, bottom, seamCap, sticksOut);
    const locked: Face[] = [];
    stuck = rate(seen, config, axis, bottom, seamCap, locked);
    // Back on the vessel as it stands, before it was made larger.
    const from = [axis[0], axis[1], bottom];
    if (!comesOff(stuck)) for (const face of locked) for (let k = 0; k < 9; k += 3) {
      const [x, y, z] = from.map((at, n) => at + (seen.corners[face.corners + k + n] - at) / scale);
      stuckPositions.push(x, z, -y);
    }
  } finally {
    seen.dispose();
  }
  // The middle of the plaster. Three and more side pieces meet at the vessel's axis; two halves meet along a whole line
  // through it and a single piece has no seam, so those keep the plaster round the middle of all of it, handle included.
  const line = [Math.cos((config.turn * Math.PI) / 180), Math.sin((config.turn * Math.PI) / 180)];
  const along = (boxCentre[0] - axis[0]) * line[0] + (boxCentre[1] - axis[1]) * line[1];
  const centre: [number, number] = config.sides === 1 ? boxCentre : config.sides === 2 ? [axis[0] + along * line[0], axis[1] + along * line[1]] : axis;
  const aside = Math.hypot(centre[0] - axis[0], centre[1] - axis[1]);

  // The spare: the rim carried up, flared 5 degrees, the reservoir the mold is filled through and topped up from. It
  // stands 1 mm past the plaster's top, so the cut leaves the top open, not closed by a skin as thin as nothing.
  const rimCut = keep(created, vessel.slice(top - Math.min(0.5, tall / 4)));
  const topCut = keep(created, vessel.slice(top - Math.min(0.02, tall / 4)));
  const radiusOf = (cut: CrossSection) => {
    if (cut.isEmpty()) return 0;
    const bounds = cut.bounds();
    return Math.max(bounds.max[0] - axis[0], axis[0] - bounds.min[0], bounds.max[1] - axis[1], axis[1] - bounds.min[1]);
  };
  const rimRadius = Math.max(radiusOf(rimCut), radiusOf(topCut));
  // With a printed spout instead (or no spare at all), the plaster ends at the rim: the rim's outline carried 1 mm past
  // it opens the top as cleanly.
  // Clear the vessel's rim polygon (chord sagitta of a 96-gon + 0.05 mm) so the spare cylinder never grazes the wall.
  const spareRadius = rimRadius / Math.cos(Math.PI / 96) + 0.05;
  const cavity = spare > 0
    ? keep(created, vessel.add(keep(created, keep(created, runtime.Manifold.cylinder(spare + 1.5, spareRadius, spareRadius + Math.tan((5 * Math.PI) / 180) * (spare + 1), 96)).translate([axis[0], axis[1], top - 0.5]))))
    : keep(created, vessel.add(keep(created, keep(created, keep(created, rimCut.offset(0.02, "Round", 2, 64)).extrude(1.5)).translate([0, 0, top - 0.5]))));
  let reach = 0;
  const mesh = vessel.getMesh();
  for (let index = 0; index < mesh.vertProperties.length; index += mesh.numProp) {
    reach = Math.max(reach, Math.hypot(mesh.vertProperties[index] - centre[0], mesh.vertProperties[index + 1] - centre[1]));
  }
  reach = Math.max(reach, aside + (spare > 0 ? spareRadius : rimRadius) + Math.tan((5 * Math.PI) / 180) * spare);
  const outer = reach + options.plaster;
  // The hollow under the vessel's bottom is the base's: to the side pieces the vessel is filled there.
  const plug = config.base ? under : null;
  const sideCavity = plug ? keep(created, cavity.add(plug.solid)) : cavity;
  const full = keep(created, keep(created, runtime.Manifold.cylinder(high - low, outer, outer, 128)).translate([centre[0], centre[1], low]));

  // A seam set above the vessel (the slider goes to 200 mm and the setting is kept across projects) would leave nothing
  // above it, and no mould at all; it stays 4 mm under the top of the block (Antigravity, GP13-01).
  const seamZ = Math.min(bottom + config.baseSeam, seamCap);
  const around = keep(created, full.subtract(sideCavity));
  let upper = config.base ? keep(created, around.trimByPlane([0, 0, 1], seamZ)) : around;
  // Under a rounded ring a rim of the hollow thinner than a hair is left over, apart from the rest: no piece of plaster.
  if (plug) {
    const whole = upper.decompose().map((piece) => keep(created, piece)).filter((piece) => piece.volume() > 1);
    upper = whole.length === 1 ? whole[0] : keep(created, runtime.Manifold.union(whole));
  }
  const span = (2 * Math.PI) / config.sides;
  const turn = (config.turn * Math.PI) / 180;
  const sides: ManifoldSolid[] = [];
  for (let index = 0; index < config.sides; index += 1) {
    if (config.sides === 1) {
      sides.push(upper);
      break;
    }
    // The wedge between the planes through the axis at a0 and a1 (spans up to 180 degrees; two sides are halves).
    const a0 = turn + index * span;
    const a1 = a0 + span;
    const moved = keep(created, upper.translate([-centre[0], -centre[1], 0]));
    const first = keep(created, moved.trimByPlane([-Math.sin(a0), Math.cos(a0), 0], 0));
    const wedge = config.sides === 2 ? first : keep(created, first.trimByPlane([Math.sin(a1), -Math.cos(a1), 0], 0));
    sides.push(keep(created, wedge.translate([centre[0], centre[1], 0])));
  }
  let base: ManifoldSolid | null = null;
  if (config.base) {
    const below = keep(created, full.trimByPlane([0, 0, -1], -seamZ));
    base = keep(created, (plug ? keep(created, below.add(plug.solid)) : below).subtract(cavity));
  }

  // Keys. On each seam between side pieces two, a third and two thirds up, a knob on one piece and a socket in the
  // other (the first seam's upper key smaller, so the mold closes only one way): a ridge running out from the axis, its
  // sides and ends sloped. A piece slides straight out along the middle of its angle, at `half` degrees to its seams,
  // so ends sloped less steeply than that let it slide off its case's seam walls, and off the next piece, without
  // catching; a half ball would hold it. On the base seam a half ball under the middle of each side piece, the knobs
  // on the base: those part straight up and down.
  const r = options.keySize / 2;
  const ringMiddle = (reach + outer) / 2;
  const ball = (x: number, y: number, z: number, radius: number) => keep(created, keep(created, runtime.Manifold.sphere(radius, 48)).translate([x, y, z]));
  const half = 180 / config.sides;
  const ramp = (Math.max(15, Math.min(40, half - 10)) * Math.PI) / 180;
  // A knob that reaches into the vessel is cut back to it; one that does not is only added. Cutting the vessel out of a
  // piece again where it already was leaves the two cuts' faces lying on each other, and the slivers between them are
  // edges a slicer reads as broken.
  const clear = (piece: ManifoldSolid, knob: ManifoldSolid) => {
    const into = keep(created, knob.intersect(cavity));
    const added = keep(created, piece.add(knob));
    return into.volume() > 1e-6 ? keep(created, added.subtract(cavity)) : added;
  };
  const ridge = (angle: number, level: number, size: number, grow: number) => {
    const along = [Math.cos(angle), Math.sin(angle)];
    const across = [-Math.sin(angle), Math.cos(angle)];
    const a = r * size + grow;
    const core = r * size + grow;
    const end = core + (r * size) * Math.tan(ramp) + grow;
    const at = (radial: number, out: number, up: number): [number, number, number] => [
      centre[0] + (ringMiddle + radial) * along[0] + out * across[0], centre[1] + (ringMiddle + radial) * along[1] + out * across[1], level + up,
    ];
    return keep(created, runtime.Manifold.hull([
      at(-core, a, 0), at(core, a, 0), at(-core, -a, 0), at(core, -a, 0),
      at(-end, 0, 0), at(end, 0, 0), at(-core, 0, a), at(core, 0, a), at(-core, 0, -a), at(core, 0, -a),
    ]));
  };
  let keyCount = 0;
  const caseKeys: CaseKey[] = [];
  if (options.keys && options.plaster >= options.keySize + KEY_ROOM) {
    const from = config.base ? seamZ : bottom;
    if (config.sides > 1) {
      // Keep side-seam ridge keys clear of the base seam below and the block's top above (normal vessels fit unchanged).
      const floorZ = (config.base ? seamZ : low) + r + options.keyFit + 0.5;
      const ceilZ = high - r - options.keyFit - 0.5;
      const lowDefault = from + (top - from) / 3;
      const highDefault = from + (2 * (top - from)) / 3;
      const pairGap = 2 * (r + options.keyFit) + 0.5;
      const levelsFor = (index: number): readonly [number, number][] => {
        if (lowDefault >= floorZ && highDefault <= ceilZ && highDefault - lowDefault >= pairGap) {
          return [[lowDefault, 1], [highDefault, index === 0 ? 0.7 : 1]];
        }
        if (ceilZ < floorZ) return [];
        if (ceilZ - floorZ >= pairGap) {
          return [[floorZ + (ceilZ - floorZ) / 3, 1], [floorZ + (2 * (ceilZ - floorZ)) / 3, index === 0 ? 0.7 : 1]];
        }
        return [[(floorZ + ceilZ) / 2, index === 0 ? 0.7 : 1]];
      };
      for (let index = 0; index < config.sides; index += 1) {
        const angle = turn + index * span;
        const before = (index - 1 + config.sides) % config.sides;
        for (const [level, size] of levelsFor(index)) {
          const knob = ridge(angle, level, size, 0);
          const socket = ridge(angle, level, size, options.keyFit);
          sides[before] = clear(sides[before], knob);
          sides[index] = keep(created, sides[index].subtract(socket));
          caseKeys.push({ knob, socket, knobOn: before, socketOn: index });
          keyCount += 1;
        }
      }
    }
    if (base) {
      // One under the middle of each side piece (three for a one piece side), never on a seam between them.
      // Keep base key balls below the block's top when the base seam sits close to it.
      const br = Math.min(r, high - seamZ - options.keyFit - 0.5);
      if (br >= 1.5) {
        const around = config.sides > 1 ? config.sides : 3;
        for (let index = 0; index < around; index += 1) {
          const angle = turn + ((index + 0.5) * 2 * Math.PI) / around;
          const x = centre[0] + ringMiddle * Math.cos(angle);
          const y = centre[1] + ringMiddle * Math.sin(angle);
          const knob = ball(x, y, seamZ, br);
          const socket = ball(x, y, seamZ, br + options.keyFit);
          base = clear(base, knob);
          for (let side = 0; side < sides.length; side += 1) sides[side] = keep(created, sides[side].subtract(socket));
          // Under the middle of a side piece: its sockets are in that piece (all of them in a one piece side).
          const under = config.sides > 1 ? Math.min(config.sides - 1, Math.floor(((((angle - turn) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / span)) : 0;
          caseKeys.push({ knob, socket, knobOn: -1, socketOn: under });
          keyCount += 1;
        }
      }
    }
  }

  // Bevels and names. The outside edges of each piece where its case closes on it are bevelled (an edge of plaster
  // chips first), and its name and an arrow pointing up are cut into its outside. Each is cut out of the piece here and
  // made by the case's panel named, which must come off it: a seam edge's bevel by the frame, leaning less than the
  // piece's way off the frame does; the floor's edge by the floor, a ring's by its plate; the name by the outer wall.
  const fills: CaseFill[] = [];
  const bevel = Math.min(BEVEL, options.plaster / 5);
  const cylinderAt = (radius: number, z0: number, z1: number) =>
    keep(created, keep(created, runtime.Manifold.cylinder(z1 - z0, radius, radius, 128)).translate([centre[0], centre[1], z0]));
  /** A ring's bevel, `grow` past the piece's outside (the cut out of the piece, not on a face of it). */
  const ringBevel = (z: number, upward: boolean, grow = 0) => {
    // 0.3 mm on into the panel it is made by, so it is one with it.
    const slab = keep(created, cylinderAt(outer + grow, upward ? z - 0.3 : z - bevel, upward ? z + bevel : z + 0.3).subtract(cylinderAt(outer - bevel - 0.5, z - bevel - 1, z + bevel + 1)));
    const cone = upward
      ? keep(created, keep(created, runtime.Manifold.cylinder(bevel + 0.1, outer - bevel, outer + 0.1, 128)).translate([centre[0], centre[1], z]))
      : keep(created, keep(created, runtime.Manifold.cylinder(bevel + 0.1, outer + 0.1, outer - bevel, 128)).translate([centre[0], centre[1], z - bevel - 0.1]));
    return keep(created, slab.subtract(cone));
  };
  /** Within a side piece's angle, `by` mm in from its seams. */
  const inSector = (solid: ManifoldSolid, index: number, by: number) => {
    const a0 = turn + index * span;
    const a1 = a0 + span;
    const moved = keep(created, solid.translate([-centre[0], -centre[1], 0]));
    const cut = keep(created, keep(created, moved.trimByPlane([-Math.sin(a0), Math.cos(a0), 0], by)).trimByPlane([Math.sin(a1), -Math.cos(a1), 0], by));
    return keep(created, cut.translate([centre[0], centre[1], 0]));
  };
  const polygon = (points: [number, number][]) => {
    let area = 0;
    points.forEach((p, k) => { const q = points[(k + 1) % points.length]; area += p[0] * q[1] - q[0] * p[1]; });
    return keep(created, new runtime.CrossSection([area < 0 ? [...points].reverse() : points]));
  };
  const zFloor = config.base ? seamZ : low;
  if (config.sides > 1) {
    // A piece leaves its frame along the middle of its angle, `half` degrees off its seams: a bevel whose face leans
    // less than that from the seam's normal lets it go.
    const lean = (Math.min(45, half - 5) * Math.PI) / 180;
    const along = bevel * Math.tan(lean);
    for (let index = 0; index < config.sides; index += 1) {
      for (const [angle, sign] of [[turn + index * span, 1], [turn + (index + 1) * span, -1]] as const) {
        const er = [Math.cos(angle), Math.sin(angle)];
        const et = [-Math.sin(angle) * sign, Math.cos(angle) * sign];
        const other = angle + (sign * along) / outer;
        const eo = [Math.cos(other), Math.sin(other)];
        const at = (radius: number, dir: number[], across: number): [number, number] => [radius * dir[0] - across * et[0], radius * dir[1] - across * et[1]];
        const shape = polygon([at(outer - bevel, er, 0.05), at(outer + 0.6, er, 0.05), at(outer + 0.6, eo, 0), at(outer, eo, 0)]);
        const extruded = keep(created, keep(created, shape.extrude(high - zFloor + 2)).translate([centre[0], centre[1], zFloor - 1]));
        const prism = keep(created, extruded.intersect(cylinderAt(outer, zFloor, high)));
        // Cut out of the piece past its ends and its outside, so no face of the cut lies on one of the piece's.
        fills.push({ piece: index, panel: "frame", solid: prism, cut: keep(created, extruded.intersect(cylinderAt(outer + 0.5, zFloor - 1, high + 1))) });
      }
      // The floor's bevel stops clear of the frame's at the corners (a step there too small to matter).
      fills.push({ piece: index, panel: "floor", solid: inSector(ringBevel(zFloor, true), index, along + 0.1), cut: inSector(ringBevel(zFloor, true, 0.5), index, along + 0.1) });
    }
  } else {
    fills.push({ piece: 0, panel: "plate", solid: config.base ? ringBevel(seamZ, true) : ringBevel(high, false), cut: config.base ? ringBevel(seamZ, true, 0.5) : ringBevel(high, false, 0.5) });
  }
  if (base) fills.push({ piece: config.sides, panel: "plate", solid: ringBevel(seamZ, false), cut: ringBevel(seamZ, false, 0.5) });
  // The names: S1, S2 ... (S for a piece all round), B for the base, and an arrow pointing up, cut into the outside
  // across the middle of the piece, reading from outside; raised on the inside of the outer wall or the ring.
  const name = (text: string, angle: number, middle: number, room: number, arcSpan: number) => {
    const height = Math.min(LABEL_HIGH, room * 0.4);
    if (height < 4) return null;
    const unit = height / 6;
    const radius = unit * 0.45;
    const glyphs = [...text, "^"];
    const wide = (glyphs.length * 6 - 2) * unit;
    const halfWide = wide / 2 + radius;
    const maxArc = outer * Math.sin(Math.min(Math.PI / 3, arcSpan * 0.4));
    const sag = halfWide < outer ? outer - Math.sqrt(outer * outer - halfWide * halfWide) : outer;
    const deep = LABEL_DEEP + sag;
    // Skip the label when the flat text's chord sag would cut deep into (or through) thin plaster.
    if (halfWide > maxArc || deep > Math.min(options.plaster * 0.4, options.plaster - 1)) return null;
    const strokes: CrossSection[] = [];
    glyphs.forEach((glyph, k) => {
      for (const line of GLYPHS[glyph] ?? []) {
        for (let j = 0; j + 1 < line.length; j += 1) {
          const p = [-wide / 2 + (6 * k + line[j][0]) * unit, middle - 3 * unit + line[j][1] * unit];
          const q = [-wide / 2 + (6 * k + line[j + 1][0]) * unit, middle - 3 * unit + line[j + 1][1] * unit];
          const d = Math.atan2(q[1] - p[1], q[0] - p[0]);
          const points: [number, number][] = [];
          for (let m = 0; m <= 8; m += 1) {
            const a = d - Math.PI / 2 + (m * Math.PI) / 8;
            points.push([q[0] + radius * Math.cos(a), q[1] + radius * Math.sin(a)]);
          }
          for (let m = 0; m <= 8; m += 1) {
            const a = d + Math.PI / 2 + (m * Math.PI) / 8;
            points.push([p[0] + radius * Math.cos(a), p[1] + radius * Math.sin(a)]);
          }
          strokes.push(polygon(points));
        }
      }
    });
    const outline = keep(created, runtime.CrossSection.union(strokes));
    const er = [Math.cos(angle), Math.sin(angle), 0];
    const et = [-Math.sin(angle), Math.cos(angle), 0];
    const origin = [centre[0] + (outer - deep) * er[0], centre[1] + (outer - deep) * er[1], 0];
    // x along the outside to the right as seen from outside, y up, z outward (x × y = z).
    const matrix = [et[0], et[1], et[2], 0, 0, 0, 1, 0, er[0], er[1], er[2], 0, origin[0], origin[1], origin[2], 1] as unknown as Parameters<ManifoldSolid["transform"]>[0];
    return keep(created, keep(created, outline.extrude(deep + 0.5)).transform(matrix));
  };
  for (let index = 0; index < sides.length; index += 1) {
    const solid = config.sides > 1
      ? name(`S${index + 1}`, turn + (index + 0.5) * span, (zFloor + high) / 2, high - zFloor, span)
      : name("S", Math.PI / 2, (zFloor + high) / 2, high - zFloor, Math.PI);
    if (solid) fills.push({ piece: index, panel: config.sides > 1 ? "arc" : "ring", solid });
  }
  if (base) {
    const solid = name("B", Math.PI / 2, (low + seamZ) / 2, seamZ - low, Math.PI);
    if (solid) fills.push({ piece: config.sides, panel: "ring", solid });
  }
  // Grooves for straps round the outside of the side pieces (a ridge inside the outer wall makes each), a quarter and
  // three quarters of the way up: clear of the keys (a third and two thirds), the name between them and the bevels.
  // Each stops short of the seams, where the keys reach out. The outer wall leaves outward, so a level groove lets it go.
  let strapCount = 0;
  const strapDeep = Math.min(2, options.plaster / 10);
  if ((options.straps ?? true) && strapDeep >= 1) {
    const zFrom = config.base ? seamZ : low;
    const room = high - zFrom;
    const middle = (zFrom + high) / 2;
    const label = Math.min(LABEL_HIGH, room * 0.4) / 2 + 2;
    const halfWide = STRAP_WIDE / 2;
    const levels = (room >= 140 ? [0.25, 0.75] : [0.25]).map((share) => zFrom + room * share)
      .filter((z) => z - halfWide >= zFrom + bevel + 2 && z + halfWide <= high - bevel - 2 && (z + halfWide < middle - label || z - halfWide > middle + label));
    for (const z of levels) {
      const profile = polygon([[outer + 0.3, z - halfWide], [outer + 0.3, z + halfWide], [outer - strapDeep, z + halfWide - strapDeep], [outer - strapDeep, z - halfWide + strapDeep]]);
      const ring = keep(created, keep(created, profile.revolve(128)).translate([centre[0], centre[1], 0]));
      if (config.sides > 1) {
        const lean = (Math.min(45, half - 5) * Math.PI) / 180;
        const by = Math.max(bevel * Math.tan(lean) + 0.5, options.keys ? r + options.keyFit + 2 : 0);
        for (let index = 0; index < config.sides; index += 1) fills.push({ piece: index, panel: "arc", solid: inSector(ring, index, by) });
      } else {
        // A one piece side's ring comes in two halves, parting at the plane y = the axis's.
        fills.push({ piece: 0, panel: "ring", half: 0, solid: keep(created, ring.trimByPlane([0, 1, 0], centre[1])) });
        fills.push({ piece: 0, panel: "ring", half: 1, solid: keep(created, ring.trimByPlane([0, -1, 0], -centre[1])) });
      }
      strapCount += 1;
    }
  }
  for (let index = 0; index < sides.length; index += 1) {
    const cuts = fills.filter((fill) => fill.piece === index).map((fill) => fill.cut ?? fill.solid);
    if (cuts.length) sides[index] = keep(created, sides[index].subtract(keep(created, runtime.Manifold.union(cuts))));
  }
  if (base) {
    const cuts = fills.filter((fill) => fill.piece === config.sides).map((fill) => fill.cut ?? fill.solid);
    if (cuts.length) base = keep(created, base.subtract(keep(created, runtime.Manifold.union(cuts))));
  }

  const plaster: (SlipPart & { name: "side" | "base" })[] = [
    ...sides.map((solid, index) => ({ name: "side" as const, number: index + 1, solid })),
    ...(base ? [{ name: "base" as const, number: 1, solid: base }] : []),
  ];
  const pieces: SlipPieceReport[] = plaster.map((part, index) => {
    const entry = stuck[index];
    const stuckMm2 = entry?.mm2 ?? 0;
    const drag = entry?.drag ?? 0;
    return {
      name: part.name, number: part.number, stuckMm2, from: stuckMm2 > 0 ? entry.from : 0, to: stuckMm2 > 0 ? entry.to : 0,
      dryKg: (part.solid.volume() / 1e6) * SLIP_PLASTER_DRY_DENSITY,
      dragMm2: drag, dragFrom: drag > 0 ? entry.dragFrom : 0, dragTo: drag > 0 ? entry.dragTo : 0,
      drags: drag >= DRAG_MM2 && drag >= DRAG_SHARE * (entry?.area ?? 0),
    };
  });
  const flags: SlipFlag[] = [];
  if (!hollow) flags.push({ kind: "noHollow" });
  pieces.forEach((piece) => {
    if (piece.stuckMm2 >= TRIFLE_MM2) flags.push({ kind: "locks", piece: piece.name, number: piece.number, mm2: piece.stuckMm2, from: piece.from, to: piece.to });
  });
  if (config.base && !under && foot > 0 && config.baseSeam < foot + 1) flags.push({ kind: "seamInFoot", seam: config.baseSeam, foot: foot + 1 });
  if (options.keys && options.plaster < options.keySize + KEY_ROOM) flags.push({ kind: "keysThin", plaster: options.plaster, key: options.keySize });
  if (config.sides > 1 && 360 / config.sides < 60) flags.push({ kind: "narrow", degrees: 360 / config.sides });
  if (config.sides > 1) sticksOut.forEach((angle) => {
    const each = 360 / config.sides;
    const past = (((angle - config.turn) % 360) + 360) % 360;
    const beside = Math.min(past % each, each - (past % each));
    const piece = pieces[Math.min(config.sides - 1, Math.floor(past / each))];
    if (beside > 0.5 && piece.stuckMm2 >= TRIFLE_MM2) flags.push({ kind: "offSeam", angle, turn: turnWithin(angle, each) });
  });
  const volume = plaster.reduce((sum, part) => sum + part.solid.volume(), 0) / 1000;
  const report: SlipReport = {
    used: config, stuckPositions,
    guide: { axis, bottom: box0.min[2], top: box0.max[2], reach: Math.hypot(box0.max[0] - box0.min[0], box0.max[1] - box0.min[1]) / 2 + Math.hypot(boxCentre[0] - axis[0], boxCentre[1] - axis[1]), sticksOut },
    scale, pieces, flags, ok: pieces.every((piece) => piece.stuckMm2 < TRIFLE_MM2), optimal, optimalOnRidges, foot, keys: keyCount, straps: strapCount,
  };
  // The printed spout: a funnel standing on the plaster's top round the opening, `SPOUT_LIP` wider than the rim all
  // round (the cast gets a lip there, easy to trim), on a flat ring to stand on and to glue down with a little slip.
  const spoutParts: SlipPart[] = [];
  if (spout) {
    const tall = Math.max(15, options.spare);
    const w = Math.max(1.6, options.caseWall ?? CASE_WALL);
    const inner = rimRadius + SPOUT_LIP;
    const flare = Math.tan((SPOUT_FLARE * Math.PI) / 180);
    const foot = Math.min(2.4, tall / 4);
    const profile = polygon([
      [inner, 0], [inner + w + SPOUT_FOOT, 0], [inner + w + SPOUT_FOOT, foot], [inner + w + foot * flare, foot],
      [inner + w + tall * flare, tall], [inner + tall * flare, tall],
    ]);
    const funnel = keep(created, keep(created, profile.revolve(128)).translate([axis[0], axis[1], high]));
    spoutParts.push({ name: "spout", number: 1, solid: funnel, row: config.sides + (config.base ? 1 : 0) + 3 });
  }
  if ((options.make ?? "cases") === "plaster") return { parts: [...plaster, ...spoutParts], volume, report };
  const made = slipCases(runtime, created, {
    centre, outer, low, high, seamZ, base: config.base, sides: config.sides, turn, span,
    wall: Math.max(1.6, options.caseWall ?? CASE_WALL), clips: options.clips ?? "printed",
    side: sides, basePiece: base, cavity, sideCavity, plug, keys: caseKeys, fills, fitTest: options.fitTest ?? false, plate: options.plate ?? [256, 256, 0],
    play: Math.max(0.05, options.play ?? SLIP_PLAY), thickBase: options.thickBase ?? false,
  });
  made.parts.push(...spoutParts);
  const sizes: SlipPanelSize[] = made.parts.filter((part) => part.name !== "clips" && part.name !== "fitTest" && part.name !== "spout").map((part) => {
    const bounds = (part.turn ? keep(created, part.solid.rotate(part.turn)) : part.solid).boundingBox();
    return {
      name: part.name, number: part.number, ...(part.piece ? { piece: part.piece } : {}),
      x: bounds.max[0] - bounds.min[0], y: bounds.max[1] - bounds.min[1], z: bounds.max[2] - bounds.min[2],
    };
  });
  report.cases = { panels: made.panels, clips: made.clips, perCase: made.perCase, clipKind: options.clips ?? "printed", pair: made.pair, sizes };
  if ((options.clips ?? "printed") === "bulldog" && made.pair > BULLDOG_OPENS) flags.push({ kind: "clipsThick", mm: made.pair });
  return { parts: made.parts, volume, report };
}

/** The case wall when none is asked for, mm: stiff enough for the plaster's weight, thin enough that a pair of tabs fits a bulldog clip. */
export const CASE_WALL = 4;
/** How far a 32 mm (1¼ in) bulldog clip opens, mm. */
const BULLDOG_OPENS = 10;
/** How far a flange stands out from the case, mm: deep enough for a bulldog clip's jaws. */
const FLANGE_OUT = 14;
/** A printed clip's width, mm. */
const CLIP_WIDE = 16;
/** About one clip this far apart along a flange, mm: what the panel suggests. */
const CLIP_EVERY = 90;
/** Where a flange prints over air: a bracket under it at most this often, mm, with room for a clip between two. */
const BRACKET_EVERY = 40;
const BRACKET_WIDE = 3;
/** Play all round a tongue in its groove when none is asked for, mm: what most FDM printers need. */
export const SLIP_PLAY = 0.25;
/** A printed clip: its jaws' wall and spine, and how much tighter than the pair of tabs it is made, mm. */
const CLIP_JAW = 2.4;
const CLIP_SPINE = 3;
const CLIP_GRIP = 0.15;
/** Backing wall thickness behind full base-key sockets when the base plate is thickened to print flat, mm. */
const BASE_KEY_SKIN = 1.2;
/** The base plate is made thicker for the hollow under a vessel up to this, mm: a deeper one gets a boss, which wants supports. */
const PLATE_MOST = 15;

/** The bevel on a piece's outside edges, mm, and its name's letters: how high and how deep. */
const BEVEL = 3;
const LABEL_HIGH = 10;
const LABEL_DEEP = 0.8;
/** Ribs round the outer wall to stiffen it against the plaster: how far out, how far apart and how far from a flange. */
const RIB_OUT = 4;
const RIB_EVERY = 50;
const RIB_CLEAR = 10;
/** Where a floor or a plate is made in pieces, how far one piece's lower half runs on under the next, mm. */
const LAP = 10;
/**
 * The letters a piece's name is made of, strokes on a grid 4 wide and 6 high ("^" the arrow pointing up). Only those
 * the names use.
 */
const GLYPHS: Record<string, [number, number][][]> = {
  S: [[[4, 6], [0, 6], [0, 3], [4, 3], [4, 0], [0, 0]]],
  B: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]], [[3, 3], [4, 2], [4, 1], [3, 0], [0, 0]]],
  "1": [[[1, 5], [2, 6], [2, 0]], [[1, 0], [3, 0]]],
  "2": [[[0, 6], [4, 6], [4, 3], [0, 3], [0, 0], [4, 0]]],
  "3": [[[0, 6], [4, 6], [4, 0], [0, 0]], [[1, 3], [4, 3]]],
  "4": [[[0, 6], [0, 3], [4, 3]], [[3, 6], [3, 0]]],
  "5": [[[4, 6], [0, 6], [0, 3], [4, 3], [4, 0], [0, 0]]],
  "6": [[[4, 6], [0, 6], [0, 0], [4, 0], [4, 3], [0, 3]]],
  "^": [[[2, 0], [2, 6]], [[0, 4], [2, 6], [4, 4]]],
};

/** What a case's panel adds to make a piece's bevels and name: cut out of the piece, made by the panel. */
type CaseFill = { piece: number; panel: "frame" | "floor" | "arc" | "plate" | "ring"; solid: ManifoldSolid; cut?: ManifoldSolid; half?: 0 | 1 };

/** A key as the cases need it: the knob as it stands on its piece, its socket, and which pieces they are on (-1 the base). */
type CaseKey = { knob: ManifoldSolid; socket: ManifoldSolid; knobOn: number; socketOn: number };

type CaseInput = {
  centre: [number, number];
  outer: number;
  low: number;
  high: number;
  seamZ: number;
  base: boolean;
  sides: number;
  /** The first seam's angle and the angle of each side piece, radians. */
  turn: number;
  span: number;
  wall: number;
  clips: SlipClips;
  side: ManifoldSolid[];
  basePiece: ManifoldSolid | null;
  /** The vessel with its spare, as the pieces were cut round it, and the keys between the pieces. */
  cavity: ManifoldSolid;
  /** The same as the side pieces see it, and the hollow under its bottom that the base fills above its seam (else null). */
  sideCavity: ManifoldSolid;
  plug: { solid: ManifoldSolid; top: number } | null;
  keys: CaseKey[];
  /** The bevels and names, which the panels make (pieces numbered as the plaster: the sides, then the base). */
  fills: CaseFill[];
  fitTest: boolean;
  plate: [number, number, number];
  /** Play all round a tongue in its groove, and where pieces of a panel lap, mm. */
  play: number;
  /** Thicken the base case plate (and its flange) so full base-seam keys fit inside with no bosses or supports. */
  thickBase: boolean;
};

/**
 * The printed cases the plaster pieces are poured in, one per piece, each open on top. Everything is worked out about
 * the vessel's axis (as the pieces were, so the seams and the outside fall on the same faces), then moved back.
 *
 * A side piece's case is three panels: the frame (the vessel's face for that piece, the spare on it, and the two seam
 * walls joined behind the axis), the outer wall, and the floor. Taking it apart: the floor comes off downward, the
 * outer wall outward, and the plaster slides off the frame outward along the middle of its angle, the way the piece
 * comes off the cast (its keys are sloped for this). The base, and a one piece side, is poured in a ring in two halves
 * standing on a plate that carries the vessel's face, poured with the plate down.
 *
 * Each panel is built from plain solids (a cylinder, a slab, the vessel's face) joined where they overlap, never by
 * cutting the plaster piece out of a block: a cut along a face the piece shares with the block leaves slivers thinner
 * than a hair along it, which a slicer reads as broken edges. Every joint is a flat (or round) face where two panels
 * meet, with a flange on each panel the whole length of it, face to face, for bulldog clips or printed clips to squeeze together wherever one likes.
 */
function slipCases(runtime: ManifoldToplevel, created: Kept, input: CaseInput) {
  const { centre, outer, low, high, seamZ, wall: w } = input;
  const TONGUE_PLAY = input.play;
  const LAP_PLAY = input.play;
  const M = runtime.Manifold;
  const toAxis = (solid: ManifoldSolid) => keep(created, solid.translate([-centre[0], -centre[1], 0]));
  const back = (solid: ManifoldSolid) => keep(created, solid.translate([centre[0], centre[1], 0]));
  const cylinder = (radius: number, z0: number, z1: number) => keep(created, keep(created, M.cylinder(z1 - z0, radius, radius, 128)).translate([0, 0, z0]));
  const trim = (solid: ManifoldSolid, normal: number[], offset: number) => keep(created, solid.trimByPlane([normal[0], normal[1], normal[2]], offset));
  const slices = (solid: ManifoldSolid, z0: number, z1: number) => trim(trim(solid, [0, 0, 1], z0), [0, 0, -1], -z1);
  /** A box in a frame of its own: `u` the way a tab stands out, `v` along the joint, `n` = u × v through the tab. */
  const slab = (origin: number[], u: number[], v: number[], [u0, u1]: number[], [v0, v1]: number[], [n0, n1]: number[]) => {
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const matrix = [u[0], u[1], u[2], 0, v[0], v[1], v[2], 0, n[0], n[1], n[2], 0, origin[0], origin[1], origin[2], 1] as unknown as Parameters<ManifoldSolid["transform"]>[0];
    return keep(created, keep(created, keep(created, M.cube([u1 - u0, v1 - v0, n1 - n0])).translate([u0, v0, n0])).transform(matrix));
  };
  const union = (solids: ManifoldSolid[]) => (solids.length === 1 ? solids[0] : keep(created, M.union(solids)));
  /**
   * Where a knob on the piece stands out past a face of the case (it is deeper than the wall is thick), a boss round it
   * on the case's outside, the wall's thickness all round: else the knob would go through the wall.
   */
  const pad = keep(created, keep(created, M.cube([2 * w, 2 * w, 2 * w])).translate([-w, -w, -w]));
  const boss = (knob: ManifoldSolid, normal: number[], offset: number) => {
    const out = trim(knob, normal, offset);
    if (out.isEmpty() || out.volume() < 0.01) return null;
    return trim(keep(created, keep(created, M.hull([out])).minkowskiSum(pad)), normal, offset);
  };
  // The vessel's face is carried a hair past each face it meets another solid of the same panel on, so they join.
  const HAIR = 0.05;
  /**
   * Tongue and groove. Every joint between two panels has a ridge along it on one panel, a V in section, running in a
   * matching groove in the other: the joint is closed against the slip of plaster twice over instead of along one flat
   * face, and the V pulls the panels into line as the clips close them. A V comes out of its groove whichever way the
   * panel leaves, as long as its flanks lean further from the joint's normal than that way does: `lean` (degrees).
   * The tongue is a third of the wall wide, so a groove keeps a wall of plastic on each side.
   */
  const tongueWide = Math.max(0.8, Math.min(1.6, 0.3 * w));
  // On thin walls with high play (w <= 2.8 mm), tongueWide / 2 + TONGUE_PLAY reaches or exceeds w / 2 (or the mitered
  // V tip exceeds w), punching the groove through the wall into the plaster cavity. Gate strictly on that breach case
  // so every sound mold keeps identical V-groove geometry byte for byte.
  const veeMaxTan = Math.tan((55 * Math.PI) / 180);
  const veeMaxCos = Math.cos((55 * Math.PI) / 180);
  const veeMaxHigh = Math.min(1.2, (tongueWide / 2) * veeMaxTan);
  const veeBreachesWall = tongueWide / 2 + TONGUE_PLAY >= w / 2 - 1e-6 || veeMaxHigh + TONGUE_PLAY / veeMaxCos >= w - 1e-6;
  const veeMinSkin = 0.2;
  const veeMaxHalf = Math.max(0.15, w / 2 - veeMinSkin);
  const veeWide = veeBreachesWall ? Math.min(tongueWide, Math.max(0.3, veeMaxHalf * 0.5)) : tongueWide;
  const veeGrowCap = veeBreachesWall
    ? Math.min(
      Math.max(0.05, veeMaxHalf - veeWide / 2),
      Math.max(0.05, (w - veeMinSkin - Math.min(1.2, (veeWide / 2) * veeMaxTan)) * veeMaxCos),
    )
    : Infinity;
  const vee = (lean: number, grow: number) => {
    const high = Math.min(1.2, (veeWide / 2) * Math.tan((Math.max(10, Math.min(60, lean) - 5) * Math.PI) / 180));
    const shape = keep(created, new runtime.CrossSection([[[-veeWide / 2, -0.3], [veeWide / 2, -0.3], [veeWide / 2, 0], [0, high], [-veeWide / 2, 0]]]));
    const effectiveGrow = grow > 0 ? Math.min(grow, veeGrowCap) : 0;
    return effectiveGrow > 0 ? keep(created, shape.offset(effectiveGrow, "Miter", 4)) : shape;
  };
  /** A tongue (or its groove) along a straight joint: across it `u`, out of the joint `n`, from `from` along `along` for `length`. */
  const straightTongue = (lean: number, grow: number, from: number[], u: number[], n: number[], along: number[], length: number) => {
    // The profile's x is u and y is n; the length is the third axis, which must be u × n for the frame to keep its hand.
    const cross = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]];
    const flip = cross[0] * along[0] + cross[1] * along[1] + cross[2] * along[2] < 0;
    const x = flip ? [-u[0], -u[1], -u[2]] : u;
    const solid = keep(created, vee(lean, grow).extrude(length));
    const matrix = [x[0], x[1], x[2], 0, n[0], n[1], n[2], 0, along[0], along[1], along[2], 0, from[0], from[1], from[2], 1] as unknown as Parameters<ManifoldSolid["transform"]>[0];
    return keep(created, solid.transform(matrix));
  };
  /** A tongue (or groove) round the axis at `radius`, on the level `z`, standing up (or down), from angle `start` over `sweep` radians. */
  const roundTongue = (grow: number, radius: number, z: number, up: boolean, start: number, sweep: number) => {
    let profile = vee(60, grow);
    if (!up) profile = keep(created, profile.mirror([0, 1]));
    profile = keep(created, profile.translate([radius, 0]));
    const ring = keep(created, M.revolve(profile, 128, (sweep * 180) / Math.PI));
    return keep(created, keep(created, ring.rotate([0, 0, (start * 180) / Math.PI])).translate([0, 0, z]));
  };
  const baseCavity = toAxis(input.cavity);
  const cavity = input.sideCavity === input.cavity ? baseCavity : toAxis(input.sideCavity);
  const keys = input.keys.map((key) => ({ ...key, knob: toAxis(key.knob), socket: toAxis(key.socket) }));
  const reach = outer + w;
  /** A flange round the axis, from the outer wall out, between two levels, from angle `start` over `sweep` radians. */
  const ringFlange = (z0: number, z1: number, start: number, sweep: number) => {
    const profile = keep(created, keep(created, runtime.CrossSection.square([reach + FLANGE_OUT - (outer + 0.3), z1 - z0])).translate([outer + 0.3, z0]));
    const ring = keep(created, M.revolve(profile, 128, (sweep * 180) / Math.PI));
    return keep(created, ring.rotate([0, 0, (start * 180) / Math.PI]));
  };
  /** The clips a joint that long wants, about one every `CLIP_EVERY` mm and at least two: what the panel suggests. */
  const clipsAlong = (length: number) => Math.max(2, Math.ceil(length / CLIP_EVERY));
  /**
   * Ribs round the outside of a wall from angle `start` over `sweep`, one about every 50 mm up: the wall then does not
   * bow out under the wet plaster. Each slopes 45 degrees above and below, so it prints either way up, and stops short
   * of the flanges at its ends so a clip goes on anywhere along them.
   */
  const ribs = (z0: number, z1: number, start: number, sweep: number) => {
    const from = z0 + 25;
    const to = z1 - 15 - (2 * RIB_OUT + 1);
    const clear = (w + RIB_CLEAR) / reach;
    if (to < from || sweep - 2 * clear <= 0) return [];
    const count = Math.floor((to - from) / RIB_EVERY) + 1;
    const made: ManifoldSolid[] = [];
    for (let k = 0; k < count; k += 1) {
      const z = count === 1 ? (from + to) / 2 : from + (k * (to - from)) / (count - 1);
      const profile = keep(created, new runtime.CrossSection([[[reach - 0.3, z], [reach + RIB_OUT, z + RIB_OUT], [reach + RIB_OUT, z + RIB_OUT + 1], [reach - 0.3, z + 2 * RIB_OUT + 1]]]));
      const ring = keep(created, M.revolve(profile, 128, ((sweep - 2 * clear) * 180) / Math.PI));
      made.push(keep(created, ring.rotate([0, 0, ((start + clear) * 180) / Math.PI])));
    }
    return made;
  };
  /**
   * Brackets under a flange that prints over air: from the wall at `origin` out along `u` as far as the flange, sloped 45
   * degrees along `away` (the way from the flange to the bed), one every `BRACKET_EVERY` mm at most. The flange then
   * prints as short bridges from one to the next instead of hanging from the wall, and a clip goes on between them.
   */
  const bracket = (origin: number[], u: number[], away: number[]) => {
    const v = [u[1] * away[2] - u[2] * away[1], u[2] * away[0] - u[0] * away[2], u[0] * away[1] - u[1] * away[0]];
    // A hair short of the flange's rim, so no two faces fall together there.
    const out = FLANGE_OUT - 0.2;
    const shape = keep(created, new runtime.CrossSection([[[-0.3, -0.3], [out, -0.3], [out, 0], [0, out], [-0.3, out]]]));
    const matrix = [u[0], u[1], u[2], 0, away[0], away[1], away[2], 0, v[0], v[1], v[2], 0, origin[0], origin[1], origin[2], 1] as unknown as Parameters<ManifoldSolid["transform"]>[0];
    return keep(created, keep(created, keep(created, shape.extrude(BRACKET_WIDE)).translate([0, 0, -BRACKET_WIDE / 2])).transform(matrix));
  };
  /** How much of a solid, turned to print, hangs over air flatter than 45 degrees, mm²: what lies on the bed left out. */
  const hanging = (solid: ManifoldSolid, turn: [number, number, number]) => {
    const turned = keep(created, solid.rotate(turn));
    const bed = turned.boundingBox().min[2];
    const { numProp, vertProperties, triVerts } = turned.getMesh();
    let area = 0;
    for (let t = 0; t < triVerts.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => { const o = triVerts[t + k] * numProp; return [vertProperties[o], vertProperties[o + 1], vertProperties[o + 2]]; });
      const p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const q = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
      const size = Math.hypot(n[0], n[1], n[2]);
      if (size > 0 && n[2] < -0.72 * size && Math.max(a[2], b[2], c[2]) > bed + 0.05) area += size / 2;
    }
    return area;
  };
  const [plateWide, plateDeep, plateHigh] = input.plate;
  /** Whether a part this wide and deep (as it lies to print) goes on the plate, turned square to it either way. */
  const fitsXY = (x: number, y: number) =>
    (x <= plateWide && y <= plateDeep) || (x <= plateDeep && y <= plateWide);
  const sizeOf = (solid: ManifoldSolid, turn: [number, number, number]) => {
    const bounds = keep(created, solid.rotate(turn)).boundingBox();
    return [0, 1, 2].map((k) => bounds.max[k] - bounds.min[k]);
  };
  /** Turned about the upright so the middle of its angle points along +y (after it is turned over, if it is). */
  const square = (middle: number, over: boolean): [number, number, number] => {
    const degrees = (middle * 180) / Math.PI;
    return over ? [180, 0, 90 + degrees] : [0, 0, 90 - degrees];
  };
  const dirOf = (angle: number) => [Math.cos(angle), Math.sin(angle), 0];
  const normalOf = (angle: number) => [-Math.sin(angle), Math.cos(angle), 0];
  /** What of a solid lies between the planes through the axis at `from` and `to` (to - from at most 180 degrees). */
  const wedge = (solid: ManifoldSolid, from: number | null, to: number | null) => {
    let made = solid;
    if (from !== null) made = trim(made, normalOf(from), 0);
    if (to !== null) made = trim(made, normalOf(to).map((v) => -v), 0);
    return made;
  };
  /** The same for any angle up to a whole turn: past 180 degrees, all but the angle left over. */
  const wideWedge = (solid: ManifoldSolid, from: number, to: number) =>
    to - from <= Math.PI + 1e-9 ? wedge(solid, from, to) : keep(created, solid.subtract(wedge(solid, to, from + 2 * Math.PI)));
  /**
   * The vessel's face made hollow, to save plastic: what of it lies further than the wall's thickness from its outside
   * (the face moved that far each way, level and up and down, and what is in all of them), within `region` (a frame's
   * angle) and between z0 and z1. The hollow is shut all round; toward the end that is up as the part prints it narrows
   * in a cone at 45 degrees, from `apex`, so its top prints without support.
   */
  let eroded: ManifoldSolid | null = null;
  const hollowOf = (z0: number, z1: number, region: CrossSection | null, apex: number, opensUp: boolean) => {
    if (!eroded) {
      const d = Math.SQRT1_2 * w;
      const moves = [[w, 0, 0], [-w, 0, 0], [0, w, 0], [0, -w, 0], [0, 0, w], [0, 0, -w], [d, d, 0], [d, -d, 0], [-d, d, 0], [-d, -d, 0]];
      eroded = keep(created, M.intersection(moves.map((move) => keep(created, cavity.translate(move as [number, number, number])))));
    }
    let made = slices(eroded, z0, z1);
    if (made.isEmpty()) return null;
    const tall = z1 - z0 + 400;
    const cone = opensUp
      ? keep(created, keep(created, M.cylinder(tall, 0, tall, 128)).translate([0, 0, apex]))
      : keep(created, keep(created, M.cylinder(tall, tall, 0, 128)).translate([0, 0, apex - tall]));
    made = keep(created, made.intersect(cone));
    if (region) made = keep(created, made.intersect(keep(created, keep(created, region.extrude(z1 - z0 + 2)).translate([0, 0, z0 - 1]))));
    return made.isEmpty() || made.volume() < 100 ? null : made;
  };
  /**
   * A round wall (an outer wall, a ring half) made in as many pieces as it takes to go on the plate: split at planes
   * through the axis, and across at levels when it is taller than the printer prints. Where two pieces meet, a
   * flange on each, face to face, for clips, and a tongue on one in a groove in the other, as at every joint; the ribs
   * then go on each piece.
   */
  const roundPieces = (whole: ManifoldSolid, start: number, sweep: number, z0: number, z1: number, over: boolean, topFree: boolean) => {
    const far = reach + FLANGE_OUT;
    let across = 1;
    for (; across < 8; across += 1) {
      const angle = Math.min(Math.PI, sweep / across);
      if (fitsXY(2 * far * Math.sin(angle / 2) + 2, far - outer * Math.cos(angle / 2) + 2)) break;
    }
    const tall = z1 - z0;
    const up = plateHigh > 0 && tall > plateHigh ? Math.ceil(tall / Math.max(20, plateHigh - 2)) : 1;
    const angles = Array.from({ length: across + 1 }, (_, k) => start + (k * sweep) / across);
    const levels = Array.from({ length: up + 1 }, (_, k) => z0 + (k * tall) / up);
    const mid = outer + w / 2;
    const zAxis = [0, 0, 1];
    const pieces: { solid: ManifoldSolid; middle: number; turn: [number, number, number] }[] = [];
    for (let j = 0; j < across; j += 1) {
      for (let i = 0; i < up; i += 1) {
        const from = angles[j];
        const to = angles[j + 1];
        const bottom = levels[i];
        const top = levels[i + 1];
        let solid = wedge(whole, j > 0 ? from : null, j < across - 1 ? to : null);
        if (i > 0) solid = trim(solid, zAxis, bottom);
        if (i < up - 1) solid = trim(solid, [0, 0, -1], -top);
        const add: ManifoldSolid[] = [solid, ...ribs(bottom, top, from, to - from)];
        const cut: ManifoldSolid[] = [];
        // Across the plane at the end of this piece's angle: its flange, and its tongue into the next.
        const tongueFrom = bottom + 2;
        const openTop = i === up - 1 && topFree;
        const tongueTo = openTop ? top : top - 2;
        if (j < across - 1) {
          add.push(slab([0, 0, 0], dirOf(to), zAxis, [reach - 0.3, far], [bottom, top], [0, w]));
          if (tongueTo > tongueFrom) add.push(straightTongue(60, 0, [mid * Math.cos(to), mid * Math.sin(to), tongueFrom], dirOf(to), normalOf(to), zAxis, tongueTo - tongueFrom));
          pairs += clipsAlong(top - bottom);
        }
        if (j > 0) {
          add.push(slab([0, 0, 0], dirOf(from), zAxis, [reach - 0.3, far], [bottom, top], [-w, 0]));
          if (tongueTo > tongueFrom) cut.push(straightTongue(60, TONGUE_PLAY, [mid * Math.cos(from), mid * Math.sin(from), tongueFrom - 0.2], dirOf(from), normalOf(from), zAxis, tongueTo - tongueFrom + (openTop ? 1.2 : 0.4)));
        }
        // Across the level at the top of this piece: a flange round on each, the tongue standing up from the lower; at
        // the wall's own ends kept clear of the joint there and what stands into it.
        const flangeFrom = j > 0 ? from : from + 3 / reach;
        const flangeTo = j < across - 1 ? to : to - 3 / reach;
        const addBrackets = (z: number, away: [number, number, number]) => {
          const edge = (w + 2) / reach;
          if (flangeTo - flangeFrom <= 2 * edge) return;
          const gaps = Math.max(1, Math.ceil(((flangeTo - flangeFrom) * reach) / BRACKET_EVERY));
          for (let k = 0; k <= gaps; k += 1) {
            const at = flangeFrom + edge + (k * (flangeTo - flangeFrom - 2 * edge)) / gaps;
            add.push(bracket([reach * Math.cos(at), reach * Math.sin(at), z], dirOf(at), away));
          }
        };
        if (i < up - 1) {
          add.push(ringFlange(top - w, top, flangeFrom, flangeTo - flangeFrom));
          add.push(roundTongue(0, mid, top, true, from + 0.02, to - from - 0.04));
          // Upright: this flange is up as the piece prints. Turned over: it lies on the bed.
          if (!over) addBrackets(top - w, [0, 0, -1]);
          pairs += clipsAlong((to - from) * reach);
        }
        if (i > 0) {
          add.push(ringFlange(bottom, bottom + w, flangeFrom, flangeTo - flangeFrom));
          cut.push(roundTongue(TONGUE_PLAY, mid, bottom, true, from, to - from));
          // Turned over: this flange is up as the piece prints.
          if (over) addBrackets(bottom + w, [0, 0, 1]);
        }
        let made = union(add);
        if (cut.length) made = keep(created, made.subtract(union(cut)));
        const middle = (from + to) / 2;
        pieces.push({ solid: made, middle, turn: square(middle, over) });
      }
    }
    return pieces;
  };
  /**
   * A flat panel (a floor, a plate) made in pieces at planes through the axis at `angles` (the first and last its own
   * ends when `ring` is false; all of them cuts when it is a whole round, the last the first again): each piece's outer
   * half runs on `LAP` under the next where they meet, so the plaster's weight presses the joint shut and slip
   * cannot run straight through it. The outer half is the side of the level `middle` away from the plaster (up, when
   * `outerUp`), with whatever stands out of the panel there; near the axis, where the laps would meet, the pieces
   * only butt. Where a recess with a boss over it goes deeper than that level (`boss`), the lap goes round it: within
   * `column` the pieces butt up to its own level, behind the recess.
   */
  const flatPieces = (whole: ManifoldSolid, cuts: number[], ring: boolean, middle: number, outerUp: boolean, boss: { column: (grow: number, to: number) => ManifoldSolid; middle: number } | null = null) => {
    // A panel's own ends (when it is not a whole round) reach on round to the far side of the axis, so what stands out
    // past them (flanges, the part behind the axis) goes with the piece at that end.
    const across = (cuts[0] + cuts[cuts.length - 1]) / 2;
    const angles = ring ? cuts : [across - Math.PI, ...cuts.slice(1, -1), across + Math.PI];
    const count = angles.length - 1;
    const pieces: { solid: ManifoldSolid; middle: number }[] = [];
    const zAxis = [0, 0, 1];
    const far = 1000;
    const [outerFrom, outerTo] = outerUp ? [middle, middle + far] : [middle - far, middle];
    const near = 2 * LAP;
    const lapped = (tongue: ManifoldSolid, play: number) => (boss ? keep(created, tongue.subtract(boss.column(-play, boss.middle))) : tongue);
    for (let j = 0; j < count; j += 1) {
      const from = angles[j];
      const to = angles[j + 1];
      // What it keeps: its angle, and its outer half on beyond its end, under the next piece; less, at its start, the
      // room for the last piece's, with play. One cut of the whole panel, so no new face meets an old one at an edge.
      const box = keep(created, keep(created, M.cube([2 * far, 2 * far, 2 * far])).translate([-far, -far, -far]));
      let region = wideWedge(box, from, to);
      if (ring || j < count - 1) region = union([region, lapped(slab([0, 0, 0], dirOf(to), zAxis, [near, far], [outerFrom, outerTo], [-LAP, 0.5]), 0)]);
      if (ring || j > 0) region = keep(created, region.subtract(lapped(slab([0, 0, 0], dirOf(from), zAxis, [near - LAP_PLAY, far], [outerFrom - (outerUp ? 0 : 1), outerTo + (outerUp ? 1 : 0)], [-(LAP + LAP_PLAY), 0.01]), LAP_PLAY)));
      const solid = keep(created, whole.intersect(region));
      pieces.push({ solid, middle: ring || (j > 0 && j < count - 1) ? (from + to) / 2 : j === 0 ? (cuts[0] + cuts[1]) / 2 : (cuts[count - 1] + cuts[count]) / 2 });
    }
    return pieces;
  };
  let pairs = 0;
  let basePairs = 0;
  let maxPair = 2 * w;
  let most = 0;
  const parts: SlipPart[] = [];
  const counted = (from: number) => { most = Math.max(most, pairs - from); };

  if (input.sides > 1) {
    const zBot = input.base ? seamZ : low;
    const h = input.span / 2;
    for (let index = 0; index < input.sides; index += 1) {
      const startPairs = pairs;
      const middle = input.turn + (index + 0.5) * input.span;
      const a0 = middle - h;
      const a1 = middle + h;
      // Out of the piece's angle across each seam (as the pieces were cut: inside is n · p <= 0).
      const nA = [Math.sin(a0), -Math.cos(a0), 0];
      const nB = [-Math.sin(a1), Math.cos(a1), 0];
      const dirA = [Math.cos(a0), Math.sin(a0), 0];
      const dirB = [Math.cos(a1), Math.sin(a1), 0];
      const neg = (n: number[]) => [-n[0], -n[1], -n[2]];
      /** Within the piece's angle, `by` mm wider on each side (negative: narrower). */
      const within = (solid: ManifoldSolid, by: number) => trim(trim(solid, neg(nA), -by), neg(nB), -by);
      /** The seam walls: as far as the wall's thickness out of the angle, not in it. */
      const walls = (() => {
        const all = within(cylinder(reach, zBot, high), w);
        const angle = within(cylinder(reach + 1, zBot - 1, high + 1), 0);
        return keep(created, all.subtract(angle));
      })();
      const face = within(slices(cavity, zBot, high), HAIR);
      let floor = within(cylinder(reach, zBot - w, zBot), w);
      let arc = within(keep(created, slices(cylinder(reach, zBot - 1, high + 1), zBot, high).subtract(cylinder(outer, zBot - 2, high + 2))), 0);
      const frameAdd: ManifoldSolid[] = [walls, face];
      const frameCut: ManifoldSolid[] = [];
      const arcAdd: ManifoldSolid[] = [];
      const floorAdd: ManifoldSolid[] = [];
      for (const key of keys) {
        if (key.knobOn === -1) {
          // The base's knob: its socket in this piece, made by a knob on the floor.
          if (key.socketOn === index) floorAdd.push(within(trim(key.socket, [0, 0, 1], zBot - HAIR), 0));
          continue;
        }
        for (const n of [nA, nB]) {
          // A seam key lies on seam A or B: whichever the knob stands out past.
          if (key.knobOn === index) {
            const past = trim(key.knob, n, 0.1);
            if (past.isEmpty() || past.volume() < 0.01) continue;
            frameCut.push(trim(key.knob, n, -0.01));
            const b = boss(key.knob, n, 0.1);
            if (b) frameAdd.push(trim(b, [0, 0, 1], zBot));
          } else if (key.socketOn === index) {
            const inside = trim(key.socket, neg(n), 0.1);
            const across = trim(key.socket, n, 0.1);
            if (inside.isEmpty() || across.isEmpty() || inside.volume() < 0.01 || across.volume() < 0.01) continue;
            // The socket's own half, within the angle, stands on the wall: the wall's knob makes the socket.
            frameAdd.push(trim(key.socket, neg(n), -HAIR));
          }
        }
      }
      const up = [0, 0, 1];
      // Flanges: along every joint, the whole length of it, one on each panel face to face, for clips wherever one
      // likes them. Up each seam: the seam wall's flange beyond the seam, the outer wall's inside it.
      for (const [dir, n] of [[dirA, nA], [dirB, nB]] as const) {
        const across = [dir[1] * up[2] - dir[2] * up[1], dir[2] * up[0] - dir[0] * up[2], dir[0] * up[1] - dir[1] * up[0]];
        const outward = across[0] * n[0] + across[1] * n[1] > 0;
        frameAdd.push(slab([0, 0, 0], dir, up, [reach - 0.3, reach + FLANGE_OUT], [zBot, high], outward ? [0, w] : [-w, 0]));
        arcAdd.push(slab([0, 0, 0], dir, up, [reach - 0.3, reach + FLANGE_OUT], [zBot, high], outward ? [-w, 0] : [0, w]));
        pairs += clipsAlong(high - zBot);
      }
      // Round the bottom of the outer wall, the outer wall's flange on the floor's.
      arcAdd.push(ringFlange(zBot, zBot + w, a0, input.span));
      floorAdd.push(ringFlange(zBot - w, zBot, a0, input.span));
      pairs += clipsAlong(input.span * reach);
      // Along the foot of each seam wall, out of the wall's outside: the frame's flange on the floor's, from behind the
      // axis out to the corner.
      for (const [dir, n] of [[dirA, nA], [dirB, nB]] as const) {
        const v = [dir[0], dir[1], 0];
        const upward = n[0] * v[1] - n[1] * v[0] > 0;
        frameAdd.push(slab([0, 0, zBot], n, v, [w - 0.3, w + FLANGE_OUT], [-0.5, reach + FLANGE_OUT], upward ? [0, w] : [-w, 0]));
        floorAdd.push(slab([0, 0, zBot], n, v, [w - 0.3, w + FLANGE_OUT], [-0.5, reach + FLANGE_OUT], upward ? [-w, 0] : [0, w]));
        pairs += clipsAlong(reach);
      }
      // Tongues and grooves. The outer wall leaves the seam walls along the middle of the piece's angle, `h` off their
      // normal: its tongues into them lean that far at most. The floor leaves everything straight down.
      const arcCut: ManifoldSolid[] = [];
      const leanSeam = (h * 180) / Math.PI;
      const mid = outer + w / 2;
      for (const [dir, n] of [[dirA, nA], [dirB, nB]] as const) {
        const tall = high - zBot;
        if (tall > 2) {
          arcAdd.push(straightTongue(leanSeam, 0, [dir[0] * mid, dir[1] * mid, zBot + 2], dir, n, up, tall - 2));
          frameCut.push(straightTongue(leanSeam, TONGUE_PLAY, [dir[0] * mid, dir[1] * mid, zBot + 1.8], dir, n, up, tall - 0.8));
        }
        // Along the foot of the seam wall, into it from the floor.
        const foot = [dir[0] * w + n[0] * (w / 2), dir[1] * w + n[1] * (w / 2), zBot];
        const length = reach - 1 - w;
        if (length > 0) {
          floorAdd.push(straightTongue(60, 0, foot, n, up, dir, length));
          frameCut.push(straightTongue(60, TONGUE_PLAY, [foot[0] - dir[0] * 0.2, foot[1] - dir[1] * 0.2, zBot], n, up, dir, length + 0.4));
        }
      }
      // Round the foot of the outer wall, into it from the floor.
      floorAdd.push(roundTongue(0, mid, zBot, true, a0, input.span));
      arcCut.push(roundTongue(TONGUE_PLAY, mid, zBot, true, a0 - 0.01, input.span + 0.02));
      if (input.base) {
        // Under the vessel's face on the frame, a ring just inside its outline: the slip of plaster that would creep under it stops there.
        const outline = keep(created, cavity.slice(zBot + 0.05));
        const sector = keep(created, new runtime.CrossSection([[
          [0, 0], ...Array.from({ length: 33 }, (_, k) => {
            const angle = a0 + (k * input.span) / 32;
            return [Math.cos(angle) * (reach + 10), Math.sin(angle) * (reach + 10)] as [number, number];
          }),
        ]]));
        const inner = keep(created, sector.offset(-2.5, "Miter", 4));
        const band = (grow: number) => keep(created, keep(created, keep(created, outline.offset(-1.5 + grow, "Round", 2, 64))
          .subtract(keep(created, outline.offset(-1.5 - tongueWide - grow, "Round", 2, 64)))).intersect(inner));
        const tongue = band(0);
        if (tongue.area() > 1) {
          floorAdd.push(keep(created, keep(created, tongue.extrude(0.9 + 0.3)).translate([0, 0, zBot - 0.3])));
          frameCut.push(keep(created, keep(created, band(TONGUE_PLAY).extrude(0.9 + 0.3 + TONGUE_PLAY + 1)).translate([0, 0, zBot - 1])));
        }
      }
      for (const fill of input.fills) {
        if (fill.piece !== index) continue;
        if (fill.panel === "frame") frameAdd.push(toAxis(fill.solid));
        if (fill.panel === "floor") floorAdd.push(toAxis(fill.solid));
        if (fill.panel === "arc") arcAdd.push(toAxis(fill.solid));
      }
      // The frame prints on its top or on its foot, whichever leaves less of it over air. On its foot its flange there
      // lies on the bed, but the vessel's bottom (with no base piece) or a wide bowl then hangs; on its top the flange
      // is up, and gets brackets: short bridges, which print far better than as much of the vessel's face would, so a
      // third of the flange counts.
      const made = union(frameAdd);
      const over = hanging(made, square(middle, true)) - (2 / 3) * 2 * FLANGE_OUT * reach <= hanging(made, square(middle, false));
      if (over) {
        const run = reach - 2 - w;
        const gaps = Math.max(1, Math.ceil(run / BRACKET_EVERY));
        for (const [dir, n] of [[dirA, nA], [dirB, nB]] as const) {
          for (let k = 0; k <= gaps; k += 1) {
            const at = w + (k * run) / gaps;
            frameAdd.push(bracket([dir[0] * at + n[0] * w, dir[1] * at + n[1] * w, zBot + w], n, up));
          }
        }
      }
      // The vessel's face on the frame hollow, shut all round.
      const region = keep(created, new runtime.CrossSection([[
        [0, 0], ...Array.from({ length: 33 }, (_, k) => {
          const angle = a0 + (k * input.span) / 32;
          return [Math.cos(angle) * (reach + 10), Math.sin(angle) * (reach + 10)] as [number, number];
        }),
      ]]));
      // 2 mm thicker at the foot, for the groove under the face. The hollow's end that is up as the frame prints is a cone.
      const foot = Math.max(zBot, cavity.boundingBox().min[2]) + w + 2;
      const hollow = hollowOf(foot, high - w, keep(created, region.offset(-w / 2, "Miter", 4)), over ? foot : high - w, over);
      if (hollow) frameCut.push(hollow);
      let frame = union(frameAdd);
      if (frameCut.length) frame = keep(created, frame.subtract(union(frameCut)));
      arc = union([arc, ...arcAdd]);
      if (arcCut.length) arc = keep(created, arc.subtract(union(arcCut)));
      floor = union([floor, ...floorAdd]);
      // As they print: the frame on its top or its foot, the outer wall standing, the floor flat; each square to the plate, and
      // the outer wall and the floor in pieces if they do not go on it.
      const arcs = roundPieces(arc, a0, input.span, zBot, high, false, true);
      let floors = [{ solid: floor, middle }];
      const floorSize = sizeOf(floor, square(middle, false));
      if (!fitsXY(floorSize[0], floorSize[1])) {
        for (let count = 2; count <= 8; count += 1) {
          floors = flatPieces(floor, Array.from({ length: count + 1 }, (_, k) => a0 + (k * input.span) / count), false, zBot - w / 2, false);
          if (floors.every((piece) => { const s = sizeOf(piece.solid, square(piece.middle, false)); return fitsXY(s[0], s[1]); })) break;
        }
      }
      counted(startPairs);
      parts.push({ name: "frame", number: index + 1, solid: back(frame), row: index, turn: square(middle, over) });
      arcs.forEach((piece, k) => parts.push({ name: "arc", number: index + 1, solid: back(piece.solid), row: index, turn: piece.turn, ...(arcs.length > 1 ? { piece: k + 1 } : {}) }));
      floors.forEach((piece, k) => parts.push({ name: "floor", number: index + 1, solid: back(piece.solid), row: index, turn: square(piece.middle, false), ...(floors.length > 1 ? { piece: k + 1 } : {}) }));
    }
  }

  // A ring in two halves on a plate: the base's case (plate on top, poured upside down), and a one piece side's (its
  // plate on the base seam if there is a base, so the sockets for the base's knobs are made on it; else on top).
  const ringCase = (z0: number, z1: number, plateOnTop: boolean, knobsOf: number, socketsOf: number, ringName: SlipPartName, plateName: SlipPartName, row: number) => {
    const startPairs = pairs;
    const ring = slices(keep(created, cylinder(reach, z0 - 1, z1 + 1).subtract(cylinder(outer, z0 - 2, z1 + 2))), z0, z1);
    const halves = [trim(ring, [0, 1, 0], 0), trim(ring, [0, -1, 0], 0)];
    const joint = plateOnTop ? z1 : z0;
    let plateW = w;
    // How far the base's plaster stands up past the plate's face into the hollow under the vessel's bottom.
    const plug = knobsOf === -1 && input.plug && input.plug.top > joint + 0.01 ? { solid: toAxis(input.plug.solid), deep: input.plug.top - joint } : null;
    if (plug && input.thickBase && plug.deep + w <= PLATE_MOST) plateW = plug.deep + w;
    if (knobsOf === -1 && input.thickBase) {
      for (const key of keys) {
        if (key.knobOn !== -1) continue;
        const kbox = key.knob.boundingBox();
        const reachPast = plateOnTop ? kbox.max[2] - joint : joint - kbox.min[2];
        if (reachPast > 0) plateW = Math.max(plateW, reachPast + BASE_KEY_SKIN);
      }
    }
    const plateAdd: ManifoldSolid[] = [plateOnTop ? cylinder(reach, z1, z1 + plateW) : cylinder(reach, z0 - plateW, z0)];
    let recess: { column: (grow: number, to: number) => ManifoldSolid; middle: number } | null = null;
    if (plug) {
      // A recess in the plate for it, over a boss where the plate is too thin. It is cut a little into where the vessel
      // is and the vessel put back in it, so the recess has the vessel's face and nothing lies on another face.
      const outline = keep(created, trim(plug.solid, [0, 0, 1], joint).project());
      const column = (grow: number, z0: number, z1: number) => keep(created, keep(created, keep(created, outline.offset(grow, "Round", 2, 64)).extrude(z1 - z0)).translate([0, 0, z0]));
      if (plug.deep + w > plateW + 1e-6) {
        plateAdd.push(column(w, joint, joint + plug.deep + w));
        // Pieces of the plate lap beside the recess in the plate, over it in the boss, and meet half way through the boss's wall.
        recess = { column: (grow, to) => column(w / 2 + grow, joint - 1, to), middle: joint + plug.deep + w / 2 };
      }
      const cut = keep(created, union(plateAdd).subtract(trim(plug.solid, [0, 0, 1], joint - 1)));
      const put = keep(created, column(0.5, joint - 1, joint + plug.deep + 0.5).add(cylinder(reach, z0 - 1, joint + HAIR)));
      plateAdd.splice(0, plateAdd.length, cut, keep(created, slices(baseCavity, z0, joint + plug.deep + 1).intersect(put)));
    } else plateAdd.push(slices(knobsOf === -1 ? baseCavity : cavity, plateOnTop ? z0 : z0 - HAIR, plateOnTop ? z1 + HAIR : z1 + 1));
    const plateCut: ManifoldSolid[] = [];
    for (const key of keys) {
      if (key.knobOn !== -1) continue;
      if (knobsOf === -1) {
        // The base's knobs stand up past the plate's face into it: a hollow for each, a boss over it if it pokes past plateW.
        const normal = plateOnTop ? [0, 0, 1] : [0, 0, -1];
        const offset = plateOnTop ? joint : -joint;
        plateCut.push(trim(key.knob, normal, offset - 0.01));
        // A thickened plate holds the whole key; without it, the boss as always, or a small key leaves a hole or a skin.
        const b = boss(key.knob, normal, offset + (input.thickBase ? plateW : 0.1));
        if (b) plateAdd.push(b);
      } else if (socketsOf === 0) {
        // The one piece side's sockets for them: knobs on its plate make them.
        plateAdd.push(trim(key.socket, [0, 0, 1], joint - HAIR));
      }
    }
    // Flanges the whole length of every joint: up the two joints between the halves, and round the ring's end on the plate's.
    const halfTabs: ManifoldSolid[][] = [[], []];
    const up = [0, 0, 1];
    for (const dir of [[1, 0, 0], [-1, 0, 0]]) {
      // u = dir, v = up, n = dir × up = (0, -dir.x, 0).
      const ny = -dir[0];
      halfTabs[0].push(slab([0, 0, 0], dir, up, [reach - 0.3, reach + FLANGE_OUT], [z0, z1], ny > 0 ? [0, w] : [-w, 0]));
      halfTabs[1].push(slab([0, 0, 0], dir, up, [reach - 0.3, reach + FLANGE_OUT], [z0, z1], ny > 0 ? [-w, 0] : [0, w]));
      pairs += clipsAlong(z1 - z0);
    }
    const ringSide = plateOnTop ? [joint - w, joint] : [joint, joint + w];
    const plateSide = plateOnTop ? [joint, joint + plateW] : [joint - plateW, joint];
    halfTabs[0].push(ringFlange(ringSide[0], ringSide[1], 0, Math.PI));
    halfTabs[1].push(ringFlange(ringSide[0], ringSide[1], Math.PI, Math.PI));
    plateAdd.push(ringFlange(plateSide[0], plateSide[1], 0, 2 * Math.PI));
    const ringClips = 2 * clipsAlong(Math.PI * reach);
    pairs += ringClips;
    if (plateW > w) {
      basePairs += ringClips;
      maxPair = Math.max(maxPair, plateW + w);
    }
    // Tongues and grooves: round the ring's end from the plate, and up the joints between the halves, from the first
    // half into the second (they part straight apart).
    const mid = outer + w / 2;
    const halfCuts: ManifoldSolid[][] = [[], []];
    plateAdd.push(roundTongue(0, mid, joint, !plateOnTop, 0, 2 * Math.PI));
    const ringGroove = roundTongue(TONGUE_PLAY, mid, joint, !plateOnTop, 0, 2 * Math.PI);
    halfCuts[0].push(ringGroove);
    halfCuts[1].push(ringGroove);
    const startZ = plateOnTop ? z0 : z0 + 2;
    const endZ = plateOnTop ? z1 - 2 : z1;
    if (endZ > startZ) {
      for (const x of [mid, -mid]) {
        halfTabs[0].push(straightTongue(60, 0, [x, 0, startZ], [1, 0, 0], [0, -1, 0], up, endZ - startZ));
        halfCuts[1].push(straightTongue(60, TONGUE_PLAY, [x, 0, startZ - (plateOnTop ? 1 : 0.2)], [1, 0, 0], [0, -1, 0], up, endZ - startZ + 1.2));
      }
    }
    const piece = ringName === "dropRing" ? 0 : input.sides > 1 ? input.sides : 1;
    for (const fill of input.fills) {
      if (fill.piece !== piece) continue;
      if (fill.panel === "plate") plateAdd.push(toAxis(fill.solid));
      if (fill.panel === "ring") halfTabs[fill.half ?? 0].push(toAxis(fill.solid));
    }
    // A one piece side's plate carries the whole vessel's face: hollow, shut toward the open end of the ring (the
    // plaster is poured there) with a roof that prints, and toward the plate by the plate. A base's face is too low.
    if (ringName === "dropRing" && z1 - z0 > 6 * w) {
      const foot = Math.max(z0, cavity.boundingBox().min[2]) + w;
      const hollow = plateOnTop ? hollowOf(foot, z1, null, foot, true) : hollowOf(z0, z1 - w, null, z1 - w, false);
      if (hollow) plateCut.push(hollow);
    }
    let plate = union(plateAdd);
    if (plateCut.length) plate = keep(created, plate.subtract(union(plateCut)));
    halves.forEach((halfSolid, halfIndex) => {
      const made = keep(created, union([halfSolid, ...halfTabs[halfIndex]]).subtract(union(halfCuts[halfIndex])));
      const pieces = roundPieces(made, halfIndex * Math.PI, Math.PI, z0, z1, plateOnTop, !plateOnTop);
      pieces.forEach((piece, k) => parts.push({
        name: ringName, number: halfIndex + 1, solid: back(piece.solid), row, turn: piece.turn, ...(pieces.length > 1 ? { piece: k + 1 } : {}),
      }));
    });
    counted(startPairs);
    // The plate flat on the bed, the vessel's face up; a base's plate in pieces if it does not go on the plate (a one
    // piece side's carries the whole vessel's face, which a joint would mark, so it never is).
    const plateTurn: [number, number, number] = plateOnTop ? [180, 0, 0] : [0, 0, 0];
    let plates = [{ solid: plate, middle: Math.PI / 2 }];
    if (ringName === "baseRing") {
      const plateSize = sizeOf(plate, plateTurn);
      if (!fitsXY(plateSize[0], plateSize[1])) {
        // The laps lie behind the recess for a hollow under the vessel, so no slot opens into it; with a boss, round it.
        const plateMid = plateOnTop ? joint + (plug && !recess ? Math.max(plateW / 2, plug.deep + w / 2) : plateW / 2) : joint - plateW / 2;
        const uniform = (count: number, start: number) => Array.from({ length: count + 1 }, (_, k) => start + (k * 2 * Math.PI) / count);
        const allFit = (pieces: { solid: ManifoldSolid; middle: number }[]) =>
          pieces.every((piece) => { const s = sizeOf(piece.solid, square(piece.middle, plateOnTop)); return fitsXY(s[0], s[1]); });
        // Only base key sockets that reach plateMid can meet the outer-half lap play gap and open a daylight through-hole.
        const deepKeys: { x: number; y: number; r: number }[] = [];
        if (knobsOf === -1) {
          for (const key of keys) {
            if (key.knobOn !== -1) continue;
            const kbox = key.knob.boundingBox();
            if (plateOnTop ? kbox.max[2] <= plateMid : kbox.min[2] >= plateMid) continue;
            const cut = key.knob.slice(plateMid);
            try {
              if (cut.isEmpty()) continue;
              const b = cut.bounds();
              deepKeys.push({
                x: (b.min[0] + b.max[0]) / 2,
                y: (b.min[1] + b.max[1]) / 2,
                r: Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1]) / 2,
              });
            } finally {
              cut.delete?.();
            }
          }
        }
        const hasPlanHole = (pieces: { solid: ManifoldSolid }[]) => {
          const projs = pieces.map((piece) => piece.solid.project());
          try {
            const combined = runtime.CrossSection.union(projs);
            try {
              const polys = combined.toPolygons() as unknown as [number, number][][];
              for (const poly of polys) {
                let area = 0;
                for (let i = 0; i < poly.length; i += 1) {
                  const a = poly[i];
                  const b = poly[(i + 1) % poly.length];
                  area += (a[0] * b[1] - b[0] * a[1]) / 2;
                }
                if (area < -1e-4) return true;
              }
              return false;
            } finally {
              combined.delete?.();
            }
          } finally {
            for (const proj of projs) proj.delete?.();
          }
        };
        const near = 2 * LAP;
        const rectDist = (x: number, y: number, x0: number, x1: number, y0: number, y1: number) => {
          const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0;
          const dy = y < y0 ? y0 - y : y > y1 ? y - y1 : 0;
          return Math.hypot(dx, dy);
        };
        const gapClearance = (angle: number) => {
          const ca = Math.cos(angle);
          const sa = Math.sin(angle);
          let best = Infinity;
          for (const k of deepKeys) {
            const r = k.x * ca + k.y * sa;
            const s = -k.x * sa + k.y * ca;
            const d1 = rectDist(r, s, near - LAP_PLAY, Infinity, LAP, LAP + LAP_PLAY);
            const d2 = rectDist(r, s, near - LAP_PLAY, near, 0, LAP);
            const margin = Math.min(d1, d2) - k.r;
            if (margin < best) best = margin;
          }
          return best;
        };
        const clearCuts = (count: number) => {
          const step = (2 * Math.PI) / count;
          const samples = Math.max(72, Math.round(360 / count));
          let bestStart = Math.PI / 2;
          let bestHits = Infinity;
          let bestClear = -Infinity;
          for (let i = 0; i < samples; i += 1) {
            const start = Math.PI / 2 + (i * step) / samples;
            let hits = 0;
            let minClear = Infinity;
            for (let k = 0; k < count; k += 1) {
              const c = gapClearance(start + k * step);
              if (c < 0.5) hits += 1;
              if (c < minClear) minClear = c;
            }
            if (hits < bestHits || (hits === bestHits && minClear > bestClear)) {
              bestHits = hits;
              bestClear = minClear;
              bestStart = start;
            }
          }
          const cuts = uniform(count, bestStart);
          if (bestHits === 0) return cuts;
          const minGap = Math.asin(Math.min(0.95, (LAP + LAP_PLAY + 1) / (2 * LAP)));
          const deg = Math.PI / 180;
          for (let k = 0; k < count; k += 1) {
            if (gapClearance(cuts[k]) >= 0.5) continue;
            const prev = k === 0 ? cuts[count - 1] - 2 * Math.PI : cuts[k - 1];
            const lo = prev + minGap;
            const hi = cuts[k + 1] - minGap;
            if (lo > hi) continue;
            let fallbackAngle = cuts[k];
            let fallbackClear = gapClearance(cuts[k]);
            let found = false;
            for (let d = 1; d <= 90; d += 1) {
              for (const c of [cuts[k] + d * deg, cuts[k] - d * deg]) {
                if (c < lo || c > hi) continue;
                const clear = gapClearance(c);
                if (clear >= 0.5) {
                  cuts[k] = c;
                  if (k === 0) cuts[count] = c + 2 * Math.PI;
                  found = true;
                  break;
                }
                if (clear > fallbackClear) {
                  fallbackClear = clear;
                  fallbackAngle = c;
                }
              }
              if (found) break;
            }
            if (!found && fallbackAngle !== cuts[k]) {
              cuts[k] = fallbackAngle;
              if (k === 0) cuts[count] = fallbackAngle + 2 * Math.PI;
            }
          }
          return cuts;
        };
        for (let count = 2; count <= 8; count += 1) {
          plates = flatPieces(plate, uniform(count, Math.PI / 2), true, plateMid, plateOnTop, recess);
          const fits = allFit(plates);
          if (!fits && count < 8) continue;
          if (!deepKeys.length || !hasPlanHole(plates)) break;
          const nudged = flatPieces(plate, clearCuts(count), true, plateMid, plateOnTop, recess);
          if (!hasPlanHole(nudged) && (allFit(nudged) || count === 8)) {
            plates = nudged;
            break;
          }
        }
      }
    }
    plates.forEach((piece, k) => parts.push({
      name: plateName, number: 1, solid: back(piece.solid), row, turn: plates.length > 1 ? square(piece.middle, plateOnTop) : plateTurn, ...(plates.length > 1 ? { piece: k + 1 } : {}),
    }));
  };
  if (input.sides === 1) ringCase(input.base ? seamZ : low, high, !input.base, -2, input.base ? 0 : -2, "dropRing", "dropPlate", 0);
  if (input.basePiece) ringCase(low, seamZ, true, -1, -2, "baseRing", "basePlate", input.sides > 1 ? input.sides : 1);

  const pair = maxPair;
  // The clips: a U 16 mm wide, its mouth chamfered to slide on, a little tighter than the two flanges together, laid
  // out in a grid flat on the bed (the jaws bend in the plane of the layers, so they do not split along them).
  const deep = FLANGE_OUT - 2;
  const length = CLIP_SPINE + deep;
  const clipOf = (fitPair = 2 * w) => {
    const gap = fitPair - CLIP_GRIP;
    const outerHalf = gap / 2 + CLIP_JAW;
    const profile = keep(created, keep(created, runtime.CrossSection.square([length, 2 * outerHalf])).translate([0, -outerHalf]));
    const mouth = keep(created, new runtime.CrossSection([[
      [CLIP_SPINE, -gap / 2], [length - 1.2, -gap / 2], [length + 0.01, -gap / 2 - 0.9], [length + 0.01, gap / 2 + 0.9], [length - 1.2, gap / 2], [CLIP_SPINE, gap / 2],
    ]]));
    return { solid: keep(created, keep(created, profile.subtract(mouth)).extrude(CLIP_WIDE)), outerHalf };
  };
  if (input.clips === "printed" && pairs > 0) {
    const standardCount = pairs - basePairs;
    const clips: ManifoldSolid[] = [];
    let nextY = 0;
    if (standardCount > 0) {
      const { solid, outerHalf } = clipOf(2 * w);
      const columns = Math.ceil(Math.sqrt(standardCount));
      const stepY = 2 * outerHalf + 4;
      for (let k = 0; k < standardCount; k += 1) {
        clips.push(keep(created, solid.translate([(k % columns) * (length + 4), Math.floor(k / columns) * stepY, 0])));
      }
      const rows = Math.ceil(standardCount / columns);
      nextY = (rows - 1) * stepY + outerHalf + 4;
    }
    if (basePairs > 0) {
      const { solid, outerHalf } = clipOf(maxPair);
      const startY = standardCount > 0 ? nextY + 4 + outerHalf : 0;
      // One row, broken where it would run past the printer's plate.
      const columns = Math.max(1, Math.floor((input.plate[0] + 4) / (length + 4)));
      for (let k = 0; k < basePairs; k += 1) {
        clips.push(keep(created, solid.translate([(k % columns) * (length + 4), startY + Math.floor(k / columns) * (2 * outerHalf + 4), 0])));
      }
    }
    parts.push({ name: "clips", number: pairs, solid: union(clips), row: input.sides + (input.basePiece ? 1 : 0) + 1 });
  }
  if (input.fitTest) {
    // The fit test: 30 mm of a seam, a seam wall with its flange and the end of an outer wall with its own, its tongue
    // to go in the wall's groove (as steep as the cases' seams), and a clip: printed first, it shows whether the tongue
    // goes in and the clip holds before the whole cases are printed.
    const tall = 30;
    const across = 20;
    const lean = input.sides > 1 ? (input.span * 90) / Math.PI : 60;
    const x = [1, 0, 0];
    const z = [0, 0, 1];
    let first = union([slab([0, 0, 0], x, z, [0, across + FLANGE_OUT], [0, tall], [0, w])]);
    first = keep(created, first.subtract(straightTongue(lean, TONGUE_PLAY, [across - w / 2, 0, 1.8], x, [0, -1, 0], z, tall - 3.6)));
    const second = keep(created, union([
      slab([0, 0, 0], x, z, [across - w, across], [0, tall], [-15, 0]),
      slab([0, 0, 0], x, z, [across - 0.3, across + FLANGE_OUT], [0, tall], [-w, 0]),
      straightTongue(lean, 0, [across - w / 2, 0, 2], x, [0, -1, 0], z, tall - 4),
    ]).translate([0, 12, 0]));
    const pieces = [first, second];
    if (input.clips === "printed") {
      const { solid, outerHalf } = clipOf(2 * w);
      pieces.push(keep(created, solid.translate([0, 40 + outerHalf, 0])));
    }
    parts.push({ name: "fitTest", number: 1, solid: union(pieces), row: input.sides + (input.basePiece ? 1 : 0) + 2 });
  }
  return { parts, clips: pairs, perCase: most, panels: parts.filter((part) => part.name !== "clips" && part.name !== "fitTest").length, pair };
}
