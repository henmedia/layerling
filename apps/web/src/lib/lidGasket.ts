import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import type { ManifoldSolid } from "@/lib/editorMeshCore";

/**
 * A gasket for a lid that lies on the rim (asked for through the contact form, so that a box keeps water out): a groove
 * all round in the body's rim, and the ring that goes into it as a part of its own, to print in a soft filament such as
 * TPU. The ring stands out of the groove by the set height, and the lid presses it down to the rim. Soft filament gives
 * way but hardly gets smaller, so the ring is narrower than the groove by as much as it needs to spread as it is pressed
 * down (`lidGasketRing`).
 *
 * The groove keeps to the outer wall, in its middle where the wall is thicker than it needs, and passes inside the
 * magnets' pockets and the screws' holes in the corners, so no water gets in through those. A wall too thin for it is
 * thickened inwards round the rim, as a corner gets a post for a magnet: upright as deep as the groove needs, then
 * running back to the wall at 45 degrees, so the body still prints without support.
 *
 * Everything here is in the lid's frame: z is up and the body stands as it closes.
 */

/** The groove's width and depth and how far the ring stands out of it, in mm: what they start from and their limits. */
export const DEFAULT_LID_GASKET_WIDTH = 2;
export const MIN_LID_GASKET_WIDTH = 1;
export const MAX_LID_GASKET_WIDTH = 6;
export const DEFAULT_LID_GASKET_DEPTH = 1.6;
export const MIN_LID_GASKET_DEPTH = 0.8;
export const MAX_LID_GASKET_DEPTH = 5;
export const DEFAULT_LID_GASKET_RISE = 0.4;
export const MIN_LID_GASKET_RISE = 0.1;
export const MAX_LID_GASKET_RISE = 2;

/** What the rim keeps on each side of the groove, in mm: two lines of a 0.4 mm nozzle. */
export const LID_GASKET_WALL = 0.8;
/** The narrowest ring that still prints, in mm. */
export const MIN_LID_GASKET_RING = 0.8;
/** The room the ring has on each side at least, so it goes into the groove, in mm. */
const RING_PLAY = 0.1;
/** How much of the groove the ring fills once it is pressed down to the rim: the rest is left for what prints too wide. */
const RING_FILL = 0.95;
/** What stays below the groove, in mm. */
const GROOVE_FLOOR = 1;
/** The groove is cut this far above the rim as well, so no sheet of no thickness is left there, in mm. */
const GROOVE_OVERCUT = 1;
/** The step of the slope under a thickened rim, across and down, in mm: about a layer. */
const SLOPE_STEP = 0.2;
/** How far the thickened rim goes into the wall, so the two join instead of only touching, in mm. */
const JOIN = 0.05;
/** Vertical overlap between stacked rim slabs, so Manifold avoids coplanar-face union degeneracies, in mm. */
const SLAB_OVERLAP = 0.005;
/** A gap narrower than twice this is rounding, not a wall that is too thin, in mm. */
const HAIR = 0.02;
/** A second piece of the field this large, as a share of the largest, is a second room and not a scrap in a corner. */
const SECOND_PIECE = 0.1;
/** An opening smaller than this, in mm², is none, as in lidTool.ts. */
const MIN_AREA = 1;

export type LidGasketMeasures = { width: number; depth: number; rise: number };

/** The ring for a groove: how wide and how high it is and its room on each side in the groove, in mm. */
export function lidGasketRing({ width, depth, rise }: LidGasketMeasures): { width: number; height: number; play: number } {
  const height = depth + rise;
  const ring = Math.min(width - 2 * RING_PLAY, (RING_FILL * width * depth) / height);
  return { width: ring, height, play: (width - ring) / 2 };
}

/** How thick the rim has to be for a groove this wide, in mm. */
export function lidGasketRim(width: number) {
  return width + 2 * LID_GASKET_WALL;
}

export type LidGasketError = "gasketNoRoom" | "gasketTooLow" | "gasketThinRing";

export type LidGasketSolids = {
  /** What is cut out of the body. */
  groove: ManifoldSolid;
  /** What thickens a thin wall round the rim, joined to the body before the groove is cut; null where it is thick enough. */
  rim: ManifoldSolid | null;
  /** The ring as it sits in the groove, not pressed down yet. */
  ring: ManifoldSolid;
  /** What is left of the opening at the rim. */
  opening: CrossSection;
  /** How far the rim was thickened inwards at most, 0 for not at all, in mm. */
  added: number;
  /** The ring's length along its middle, in mm. */
  length: number;
};

/**
 * The groove, the thickened rim and the ring for a body whose rim is `outline` with `opening` in it (corner posts already
 * taken out of the opening). `openAt` gives what is open inside the body at a height, and `keepClear` the places in the
 * rim the groove passes on the inside: a middle, and how far from it. `through` is what stays open right through body and
 * lid; the rim must not be thickened into it.
 */
export function lidGasketSolids(runtime: ManifoldToplevel, given: {
  outline: CrossSection;
  opening: CrossSection;
  openAt: (z: number) => CrossSection;
  outlineAt?: (z: number) => CrossSection;
  through: CrossSection | null;
  keepClear: readonly { centre: readonly [number, number]; radius: number }[];
  top: number;
  bottom: number;
  measures: LidGasketMeasures;
}, created: { delete?: () => void }[]): LidGasketSolids | { error: LidGasketError } {
  const keep = <T extends { delete?: () => void }>(value: T): T => {
    created.push(value);
    return value;
  };
  const { outline, top, bottom, measures } = given;
  const ringSize = lidGasketRing(measures);
  if (ringSize.width < MIN_LID_GASKET_RING - 1e-9) return { error: "gasketThinRing" };
  const uprightLow = top - measures.depth - GROOVE_FLOOR;
  if (uprightLow < bottom + GROOVE_FLOOR - 1e-9) return { error: "gasketTooLow" };
  const grown = (area: CrossSection, by: number) => keep(area.offset(by, "Round", 2, 64));
  const counts = (area: CrossSection) => area.area() > 1e-6 && grown(area, -HAIR).area() > 1e-6;
  const need = lidGasketRim(measures.width);
  // On a body whose outer wall leans inward below the rim, keep the groove inside the narrowest outline down to its floor.
  let grooveOutline = outline;
  if (given.outlineAt) {
    const lowOutline = given.outlineAt(top - measures.depth);
    if (counts(keep(outline.subtract(lowOutline)))) {
      grooveOutline = keep(outline.intersect(lowOutline));
    }
  }

  // How thick the outer wall is all round, up to where the groove would sit in its middle anyway.
  // Include through-openings so a through-hole inside a thick rim is not mistaken for solid wall.
  const allOpen = given.through ? keep(given.opening.add(given.through)) : given.opening;
  const solidTo = (inset: number) => !counts(keep(keep(grooveOutline.subtract(grown(grooveOutline, -inset))).intersect(allOpen)));
  let inset = LID_GASKET_WALL;
  if (solidTo(need)) {
    let low = need;
    let high = 4 * need;
    for (let step = 0; step < 8; step += 1) {
      const middle = (low + high) / 2;
      if (solidTo(middle)) low = middle;
      else high = middle;
    }
    inset = (low - measures.width) / 2;
  }

  // What the groove runs round: the outline taken in, less the places it passes on the inside, its corners rounded so the
  // ring lies in them without a kink. Only the largest piece counts: a pocket cuts off a scrap in its corner.
  let field = grown(grooveOutline, -inset);
  if (given.keepClear.length) {
    const places = given.keepClear.map(({ centre, radius }) => keep(keep(runtime.CrossSection.circle(radius, 64)).translate([centre[0], centre[1]])));
    field = keep(field.subtract(keep(runtime.CrossSection.union(places))));
  }
  const corner = measures.width + LID_GASKET_WALL;
  const pieces = grown(grown(field, -corner), corner).decompose().map(keep).sort((a, b) => b.area() - a.area());
  if (!pieces.length || pieces[0].area() < MIN_AREA) return { error: "gasketNoRoom" };
  const outer = keep(new runtime.CrossSection([pieces[0].toPolygons().reduce((best, polygon) => (Math.abs(area(polygon)) > Math.abs(area(best)) ? polygon : best))], "NonZero"));
  const core = grown(outer, -(measures.width + LID_GASKET_WALL));
  const opening = keep(given.opening.intersect(core));
  if (opening.area() < MIN_AREA) return { error: "gasketNoRoom" };
  // A body in two parts at the rim, or drawn in to a waist: one ring does not go round both.
  if (pieces.length > 1 && pieces[1].area() > SECOND_PIECE * pieces[0].area()) return { error: "gasketNoRoom" };
  // A through-opening reaching outside `core` would be crossed by the groove or rim thickening.
  if (given.through && counts(keep(given.through.subtract(core)))) return { error: "gasketNoRoom" };

  const prism = (section: CrossSection, low: number, high: number) => keep(keep(section.extrude(high - low)).translate([0, 0, low]));
  const missing = keep(given.opening.subtract(core));
  const rimSample = Math.min(top, top - Math.min(0.3, (top - bottom) * 0.02));
  const sampleOpen = (z: number) => given.openAt(Math.max(bottom + 0.01, Math.min(z, rimSample)));
  const rimThin = counts(missing);
  const uprightBot = sampleOpen(Math.max(bottom + 0.01, uprightLow + 0.01));
  // Even where the rim itself is thick enough, an outward-leaning or undercut inner wall can widen past `core` below it.
  const belowThin = !rimThin && (counts(keep(uprightBot.subtract(core))) || counts(keep(sampleOpen(top - measures.depth).subtract(core))));
  let rim: ManifoldSolid | null = null;
  let added = 0;
  if (rimThin || belowThin) {
    const levels: ManifoldSolid[] = [];
    const differs = (a: CrossSection, b: CrossSection) => counts(keep(a.subtract(b))) || counts(keep(b.subtract(a)));
    // At each height what is open there is filled up to `edge`; on a leaning wall `open` spans both ends of the step
    // so the slab stays embedded across the whole step, clipped to the body's outer contour so it never pokes outside.
    const fill = (edge: CrossSection, low: number, high: number, topOpen: CrossSection, botOpen: CrossSection) => {
      const leans = topOpen !== botOpen && differs(topOpen, botOpen);
      const hiZ = Math.min(high - 0.01, rimSample);
      const loZ = Math.max(low + 0.01, bottom + 0.01);
      const spanTop = leans ? sampleOpen(hiZ) : topOpen;
      const open = leans ? keep(spanTop.add(botOpen)) : topOpen;
      if (!counts(keep(open.subtract(edge)))) return false;
      let outerSpan = grown(open, JOIN);
      if (leans && given.outlineAt) {
        const clip = keep(given.outlineAt(hiZ).intersect(given.outlineAt(loZ)));
        outerSpan = keep(outerSpan.intersect(clip));
      }
      const section = keep(outerSpan.subtract(edge));
      if (!counts(section)) return false;
      const hi = levels.length ? Math.min(top, high + SLAB_OVERLAP) : high;
      levels.push(prism(section, low, hi));
      return true;
    };
    // Upright: one prism where the wall is vertical, cut at steps where it leans.
    const rimOpen = sampleOpen(rimSample);
    if (!belowThin && !differs(rimOpen, uprightBot)) {
      fill(core, uprightLow, top, rimOpen, uprightBot);
    } else {
      const steps = Math.max(1, Math.ceil((top - uprightLow) / 0.5));
      let prev = rimOpen;
      for (let step = 0; step < steps; step += 1) {
        const high = top - ((top - uprightLow) * step) / steps;
        const low = top - ((top - uprightLow) * (step + 1)) / steps;
        const next = sampleOpen(Math.max(bottom + 0.01, low + 0.01));
        fill(core, low, high, prev, next);
        prev = next;
      }
    }
    let back = SLOPE_STEP;
    let prevOpen = uprightBot;
    for (let high = uprightLow; high > bottom + 1e-6; high -= SLOPE_STEP, back += SLOPE_STEP) {
      const low = Math.max(bottom, high - SLOPE_STEP);
      const nextOpen = sampleOpen(Math.max(bottom + 0.01, low + 0.01));
      if (!fill(grown(core, back), low, high, prevOpen, nextOpen)) break;
      prevOpen = nextOpen;
    }
    if (levels.length) rim = keep(runtime.Manifold.union(levels));
    if (rimThin) {
      let wall = 0;
      for (let part = need / 2; part > 0.01; part /= 2) if (solidTo(wall + part)) wall += part;
      // `solidTo` lets a gap of up to twice HAIR pass.
      added = need - wall + 2 * HAIR;
    }
  }
  const band = (from: number, to: number) => keep(grown(outer, -from).subtract(grown(outer, -to)));
  const groove = prism(band(0, measures.width), top - measures.depth, top + GROOVE_OVERCUT);
  const ringArea = band(ringSize.play, ringSize.play + ringSize.width);
  const ring = prism(ringArea, top - measures.depth, top + measures.rise);
  if (groove.isEmpty() || ring.isEmpty()) return { error: "gasketNoRoom" };
  return { groove, rim, ring, opening, added, length: ringArea.area() / ringSize.width };
}

function area(polygon: readonly (readonly [number, number])[]) {
  return polygon.reduce((sum, [x, y], index) => {
    const [nx, ny] = polygon[(index + 1) % polygon.length];
    return sum + x * ny - nx * y;
  }, 0) / 2;
}
