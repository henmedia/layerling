import { MIN_ALIGN_HANDLE_GAP, type ScreenPoint } from "@/lib/alignHandleSpread";

/**
 * Keeps the alignment handles in sight (Discussion #3318). Each axis has one line of three handles beside the
 * selection, on a fixed side: zoomed in, that side can lie outside the view or under the properties panel. The line
 * then moves to the side of the selection where most of its handles are seen, and where no side shows all three, the
 * handles slide along their line to the edge of the view, in order and far enough apart to be picked.
 */

export type ScreenArea = { left: number; top: number; right: number; bottom: number };
export type AlignTriple<T> = [T, T, T];

/** One side of the selection an axis' line of handles can stand on, as it lies on the screen. */
export type AlignLineSide = {
  /** Minimum, middle and maximum; null for a handle behind the camera. */
  dots: AlignTriple<ScreenPoint | null>;
  /** The part of the line in front of the camera, from the minimum towards the maximum. */
  line: { from: ScreenPoint; to: ScreenPoint };
};

export type AlignLinePlace = {
  side: number;
  dots: AlignTriple<ScreenPoint>;
  /** Whether the handles were slid along their line, away from the places they stand for. */
  slid: boolean;
};

export type AlignLineRequest = {
  /** The sides in order of preference, the usual one first; null for a side that lies behind the camera. */
  sides: Array<AlignLineSide | null>;
  /** The side shown last: it stays while no other one is better, so a line does not jump to and fro. */
  shown?: number;
  /** While a handle shows its preview its line stays on this side, or the handle would leave the pointer. */
  locked?: number;
};

/** Handles of two lines closer than this lie on each other. */
const CROWDED = 20;
/** A slid line keeps at least this much room along itself, so its handles are not packed into a corner. */
const SLIDE_ROOM = MIN_ALIGN_HANDLE_GAP * 4;
/** How far a slid line gives way to handles already there. */
const SIDESTEPS = [0, 36, -36, 72, -72];

export function inArea(point: ScreenPoint, area: ScreenArea): boolean {
  return point.x >= area.left && point.x <= area.right && point.y >= area.top && point.y <= area.bottom;
}

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

/** Where the endless line through `origin` along the unit vector `along` runs inside the area; null where it misses it. */
function chord(origin: ScreenPoint, along: ScreenPoint, area: ScreenArea): { start: number; end: number } | null {
  let start = -Infinity;
  let end = Infinity;
  const cut = (at: number, step: number, low: number, high: number) => {
    if (Math.abs(step) < 1e-9) return at >= low && at <= high;
    const a = (low - at) / step;
    const b = (high - at) / step;
    start = Math.max(start, Math.min(a, b));
    end = Math.min(end, Math.max(a, b));
    return true;
  };
  if (!cut(origin.x, along.x, area.left, area.right) || !cut(origin.y, along.y, area.top, area.bottom)) return null;
  return end > start ? { start, end } : null;
}

/** The three handles slid along their line into the area; `sidestep` moves the line across itself, in pixels. */
export function slideAlignHandles(side: AlignLineSide, area: ScreenArea, sidestep = 0): AlignTriple<ScreenPoint> {
  const { from, to } = side.line;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const along = length > 1e-6 ? { x: (to.x - from.x) / length, y: (to.y - from.y) / length } : { x: 1, y: 0 };
  const across = { x: -along.y, y: along.x };
  const centre = { x: (area.left + area.right) / 2, y: (area.top + area.bottom) / 2 };
  const toCentre = (centre.x - from.x) * across.x + (centre.y - from.y) * across.y;
  const moved = (by: number) => ({ x: from.x + across.x * by, y: from.y + across.y * by });
  const roomAt = (by: number) => {
    const run = chord(moved(by), along, area);
    return run ? run.end - run.start : 0;
  };
  // The least move towards the middle of the area that gives the line its room: the room only grows on the way there.
  const room = Math.min(SLIDE_ROOM, roomAt(toCentre));
  const intoView = (by: number) => {
    if (roomAt(by) >= room) return by;
    let outside = 0;
    let inside = 1;
    for (let step = 0; step < 24; step += 1) {
      const half = (outside + inside) / 2;
      if (roomAt(by + (toCentre - by) * half) >= room) inside = half;
      else outside = half;
    }
    return by + (toCentre - by) * inside;
  };
  let by = intoView(0);
  if (sidestep) by = intoView(by + sidestep);
  const origin = moved(by);
  const run = chord(origin, along, area) ?? { start: 0, end: 0 };
  const gap = Math.min(MIN_ALIGN_HANDLE_GAP, (run.end - run.start) / 2);
  const placeOf = (index: 0 | 1 | 2) => {
    const dot = side.dots[index];
    if (dot) return (dot.x - from.x) * along.x + (dot.y - from.y) * along.y;
    // Behind the camera: the line runs off the screen towards that end.
    if (index === 1) return side.dots[0] ? Infinity : -Infinity;
    return index === 0 ? -Infinity : Infinity;
  };
  const min = clamp(placeOf(0), run.start, run.end - gap * 2);
  const middle = clamp(placeOf(1), min + gap, run.end - gap);
  const max = clamp(placeOf(2), middle + gap, run.end);
  const at = (place: number) => ({ x: origin.x + along.x * place, y: origin.y + along.y * place });
  return [at(min), at(middle), at(max)];
}

/**
 * Places the lines of all axes. `view` is what can be seen of the view; `slideArea`, a little smaller, is where slid
 * handles may go, clear of what else lies over the view. A line whose usual side is in sight stays exactly there.
 */
export function placeAlignLines(requests: AlignLineRequest[], view: ScreenArea, slideArea: ScreenArea): Array<AlignLinePlace | null> {
  const places: Array<AlignLinePlace | null> = requests.map(() => null);
  const whole = (side: AlignLineSide | null | undefined): side is AlignLineSide & { dots: AlignTriple<ScreenPoint> } => Boolean(side?.dots.every(Boolean));
  const seen = (side: AlignLineSide) => side.dots.filter((dot) => dot && inArea(dot, view)).length;
  const asIs = (side: number, dots: AlignTriple<ScreenPoint>): AlignLinePlace => ({ side, dots, slid: false });

  // A view that is hidden or too small to slide in: the lines stand where they always do.
  const tooSmall = Math.min(slideArea.right - slideArea.left, slideArea.bottom - slideArea.top) < MIN_ALIGN_HANDLE_GAP * 2;
  requests.forEach(({ sides, locked }, index) => {
    const usual = sides[0];
    if (!whole(usual)) return;
    // A line a preview holds on its usual side counts here too, or the others would give way to it differently.
    if (tooSmall || (!locked && seen(usual) === 3)) places[index] = asIs(0, usual.dots);
  });
  if (tooSmall) return places;

  requests.forEach(({ sides, shown, locked }, index) => {
    if (places[index]) return;
    const taken = places.flatMap((place) => place?.dots ?? []);
    const crowding = (dots: ScreenPoint[]) => dots.filter((dot) => taken.some((other) => Math.hypot(dot.x - other.x, dot.y - other.y) < CROWDED)).length;
    const order = sides.map((_, side) => side);
    if (shown !== undefined && shown > 0 && shown < sides.length) order.unshift(...order.splice(shown, 1));
    const choices = locked !== undefined && sides[locked] ? [locked] : order;
    let best: { place: AlignLinePlace; seen: number; crowded: number } | null = null;
    for (const choice of choices) {
      const side = sides[choice];
      if (!side) continue;
      const count = seen(side);
      if (best && count < best.seen) continue;
      let place: AlignLinePlace;
      let crowded: number;
      if (count === 3 && whole(side)) {
        place = asIs(choice, side.dots);
        crowded = crowding(place.dots);
      } else {
        place = { side: choice, dots: slideAlignHandles(side, slideArea), slid: true };
        crowded = crowding(place.dots);
        for (const sidestep of SIDESTEPS) {
          if (crowded === 0) break;
          if (sidestep === 0) continue;
          const dots = slideAlignHandles(side, slideArea, sidestep);
          const now = crowding(dots);
          if (now < crowded) {
            place = { side: choice, dots, slid: true };
            crowded = now;
          }
        }
      }
      if (!best || count > best.seen || crowded < best.crowded) best = { place, seen: count, crowded };
    }
    places[index] = best?.place ?? null;
  });
  return places;
}

/**
 * The equal-gaps dot beside the middle handle: `offset` pixels out from the selection, or on the other side of the
 * line where that is out of sight. A slid line has left the selection, so there the dot stands square to the line.
 */
export function equalGapsDot(place: AlignLinePlace, outward: ScreenPoint, offset: number, view: ScreenArea): ScreenPoint {
  const [min, middle, max] = place.dots;
  const length = Math.hypot(max.x - min.x, max.y - min.y) || 1;
  const across = { x: -(max.y - min.y) / length, y: (max.x - min.x) / length };
  let out = outward;
  if (place.slid || Math.hypot(out.x, out.y) < 1) {
    const sign = out.x * across.x + out.y * across.y < 0 ? -1 : 1;
    out = { x: across.x * sign, y: across.y * sign };
  }
  const size = Math.hypot(out.x, out.y);
  const at = (sign: number) => ({ x: middle.x + (out.x / size) * offset * sign, y: middle.y + (out.y / size) * offset * sign });
  return !inArea(at(1), view) && inArea(at(-1), view) ? at(-1) : at(1);
}
