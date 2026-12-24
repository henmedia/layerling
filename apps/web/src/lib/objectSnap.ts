/**
 * Fangen beim Verschieben: der gezogene Umriss rastet mit Kante oder Mitte an
 * Kante oder Mitte einer anderen Form ein, getrennt fuer X und Z.
 *
 * Alles in Weltkoordinaten auf der Grundebene; die Umrisse sind achsparallele
 * Huellrechtecke, so wie Ausrichten sie auch nimmt.
 */

export type SnapBox = {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** The body's own middle where it is not the box's: a turned star's sides are measured on the star, its middle stays its axis. */
  midX?: number;
  midZ?: number;
  /** When set, only edges/middles along this axis snap (used for axis-aligned guide lines). */
  onlyAxis?: "x" | "z";
  /** Diagonal guide line segment in XZ; snaps the nearest point on the segment to the box's edges/centre. */
  segment?: { x: number; z: number; x2: number; z2: number };
};

/** A guide line at `value` on `axis`, drawn across the other axis from `from` to `to`. */
/** `face`: an outer side (not a middle) lines up with a side or wall, so a whole face is aligned, not just a line. */
export type ObjectSnapGuide = { axis: "x" | "z"; value: number; from: number; to: number; face?: boolean };

export type ObjectSnapResult = { dx: number | null; dz: number | null; guides: ObjectSnapGuide[] };

const SAME_LINE = 1e-6;

/** Below this, a face is seen side-on by a ray along the axis and is no wall across it. */
const WALL_FACING = 1e-3;

function lines(min: number, max: number, middle = (min + max) / 2) {
  return [min, middle, max];
}

/** The two sides and the middle of a box along an axis. */
function boxLines(box: SnapBox, axis: "x" | "z") {
  return axis === "x" ? lines(box.minX, box.maxX, box.midX) : lines(box.minZ, box.maxZ, box.midZ);
}

function nearer(best: number | null, offset: number, threshold: number) {
  return Math.abs(offset) <= threshold && (best === null || Math.abs(offset) < Math.abs(best) - SAME_LINE) ? offset : best;
}

function bestOffset(moving: number[], targets: SnapBox[], axis: "x" | "z", threshold: number): number | null {
  let best: number | null = null;
  targets.forEach((target) => {
    if (target.segment || (target.onlyAxis && target.onlyAxis !== axis)) return;
    boxLines(target, axis).forEach((line) => {
      moving.forEach((own) => {
        best = nearer(best, line - own, threshold);
      });
    });
  });
  return best;
}

export function shiftSnapBox(box: SnapBox, dx: number, dz: number): SnapBox {
  return {
    minX: box.minX + dx, maxX: box.maxX + dx, minZ: box.minZ + dz, maxZ: box.maxZ + dz,
    ...(box.midX === undefined ? {} : { midX: box.midX + dx }),
    ...(box.midZ === undefined ? {} : { midZ: box.midZ + dz }),
  };
}

/**
 * Finds the smallest shift (each axis on its own, at most `threshold`) that lays
 * an edge or the centre of `moving` onto an edge or centre of a target, or a side
 * of it onto a wall it faces, plus the guide lines that show every alignment the
 * shifted box then has. `walls` are the ones beside the box (`wallsInBand`).
 */
export function objectSnapOffset(moving: SnapBox, targets: SnapBox[], threshold: number, walls?: SideWalls): ObjectSnapResult {
  if ((targets.length === 0 && !walls) || !(threshold > 0)) return { dx: null, dz: null, guides: [] };
  let dx = bestOffset(boxLines(moving, "x"), targets, "x", threshold);
  let dz = bestOffset(boxLines(moving, "z"), targets, "z", threshold);
  if (walls) {
    // A wall pulls only the side that faces it, never the middle or the far side, so a part never jumps through it.
    walls.x.min.forEach((wall) => { dx = nearer(dx, wall.value - moving.minX, threshold); });
    walls.x.max.forEach((wall) => { dx = nearer(dx, wall.value - moving.maxX, threshold); });
    walls.z.min.forEach((wall) => { dz = nearer(dz, wall.value - moving.minZ, threshold); });
    walls.z.max.forEach((wall) => { dz = nearer(dz, wall.value - moving.maxZ, threshold); });
  }
  // Diagonal guide lines: snap the nearest of the moving box's edges/centre to the nearest point on the segment.
  if (dx === null && dz === null) {
    const segTargets = targets.filter((target) => target.segment);
    if (segTargets.length > 0) {
      const xs = boxLines(moving, "x");
      const zs = boxLines(moving, "z");
      let bestDist = threshold;
      let bestPull: { dx: number; dz: number } | null = null;
      for (const target of segTargets) {
        const seg = target.segment!;
        const sdx = seg.x2 - seg.x;
        const sdz = seg.z2 - seg.z;
        const lenSq = sdx * sdx + sdz * sdz;
        if (lenSq <= 1e-12) continue;
        for (const px of xs) {
          for (const pz of zs) {
            const t = Math.min(1, Math.max(0, ((px - seg.x) * sdx + (pz - seg.z) * sdz) / lenSq));
            const nx = seg.x + sdx * t;
            const nz = seg.z + sdz * t;
            const dist = Math.hypot(nx - px, nz - pz);
            if (dist <= bestDist - SAME_LINE || (bestPull === null && dist <= threshold)) {
              bestDist = dist;
              bestPull = { dx: nx - px, dz: nz - pz };
            }
          }
        }
      }
      if (bestPull) {
        dx = bestPull.dx;
        dz = bestPull.dz;
      }
    }
  }
  const snapped = shiftSnapBox(moving, dx ?? 0, dz ?? 0);
  const guides: ObjectSnapGuide[] = [];
  const addGuide = (axis: "x" | "z", value: number, from: number, to: number, face = false) => {
    const existing = guides.find((guide) => guide.axis === axis && Math.abs(guide.value - value) < SAME_LINE);
    if (existing) {
      existing.from = Math.min(existing.from, from);
      existing.to = Math.max(existing.to, to);
      if (face) existing.face = true;
    } else {
      guides.push({ axis, value, from, to, ...(face ? { face: true } : {}) });
    }
  };
  const addGuides = (axis: "x" | "z") => {
    const own = boxLines(snapped, axis);
    targets.forEach((target) => {
      if (target.segment || (target.onlyAxis && target.onlyAxis !== axis)) return;
      const theirs = boxLines(target, axis);
      theirs.forEach((line, theirIndex) => {
        if (!own.some((value) => Math.abs(value - line) < SAME_LINE)) return;
        // Index 1 is the middle: only a side meeting a side (0 and 2) makes a face line up.
        // A target or a moving box without width (the workplane's centre, a reference point, a guide line) has no face.
        const face = Math.abs(theirs[2] - theirs[0]) > SAME_LINE && Math.abs(own[2] - own[0]) > SAME_LINE && theirIndex !== 1 && own.some((value, ownIndex) => ownIndex !== 1 && Math.abs(value - line) < SAME_LINE);
        const from = axis === "x" ? Math.min(snapped.minZ, target.minZ) : Math.min(snapped.minX, target.minX);
        const to = axis === "x" ? Math.max(snapped.maxZ, target.maxZ) : Math.max(snapped.maxX, target.maxX);
        addGuide(axis, line, from, to, face);
      });
    });
    if (!walls) return;
    // A wall's guide runs along it and over the part, wherever the part was pulled to on the other axis.
    const [min, max] = axis === "x" ? [snapped.minX, snapped.maxX] : [snapped.minZ, snapped.maxZ];
    const [crossMin, crossMax] = axis === "x" ? [snapped.minZ, snapped.maxZ] : [snapped.minX, snapped.maxX];
    const touching = (side: number) => (wall: EdgeSnapTarget) => Math.abs(wall.value - side) < SAME_LINE;
    [...walls[axis].min.filter(touching(min)), ...walls[axis].max.filter(touching(max))].forEach((wall) => {
      addGuide(axis, wall.value, Math.min(wall.from, crossMin), Math.max(wall.to, crossMax), true);
    });
  };
  if (dx !== null) addGuides("x");
  if (dz !== null) addGuides("z");
  return { dx, dz, guides };
}

/**
 * Where the dragged side of a resize can stop (Discussion #1647): a line along `axis` with the stretch it takes up
 * across the other axis, for the guide line. Edges and middles of other bodies, and the walls the side runs into.
 */
/** `middle`: the centre line of a body (or a point without width), so lining up with it is no face lining up. */
export type EdgeSnapTarget = { value: number; from: number; to: number; middle?: boolean };

/**
 * The walls a moved part runs into along each axis, by the side of it they face: `max` holds the faces turned towards
 * -X (or -Z), which the part's right (or front) side meets, `min` those turned towards +X (or +Z).
 */
export type SideWalls = Record<"x" | "z", { min: EdgeSnapTarget[]; max: EdgeSnapTarget[] }>;

/** The walls along one axis by the side they face, and the stretch across it, `from` to `to`, the rays covered. */
type CastWalls = SideWalls["x"] & { from: number; to: number };

/**
 * The walls a moved selection runs into, the inner walls of a box or a case too, as a side handle finds them
 * (Discussion #1647): `height` is the selection's own, `skip` the moved and hidden bodies.
 */
export type MoveWallSnap = { height: { min: number; max: number }; skip: ReadonlySet<string>; x: CastWalls; z: CastWalls };

/** The left, middle and right (or front, middle and back) lines of each box along `axis`. */
export function boxEdgeTargets(boxes: readonly SnapBox[], axis: "x" | "z"): EdgeSnapTarget[] {
  return boxes.flatMap((box) => {
    if (box.segment || (box.onlyAxis && box.onlyAxis !== axis)) return [];
    const [min, max] = axis === "x" ? [box.minX, box.maxX] : [box.minZ, box.maxZ];
    const [from, to] = axis === "x" ? [box.minZ, box.maxZ] : [box.minX, box.maxX];
    const flat = !(Math.abs(max - min) > SAME_LINE);
    return boxLines(box, axis).map((value, index) => ({ value, from, to, ...(flat || index === 1 ? { middle: true } : {}) }));
  });
}

/**
 * The side handle of a resize (Discussion #1647). The side opposite the handle stays at `anchor` (or, with `symmetric`,
 * the middle stays at `anchor` and both sides move); the dragged side lies `direction` (+1 or -1) times the size from it,
 * half of it when symmetric. When that side comes within `threshold` of a target it is pulled onto it: the answer is
 * the size that puts it there exactly, with the target, or null when nothing is near or the size would be below `minSize`.
 */
export function snapResizeEdge(
  edge: { anchor: number; direction: 1 | -1; size: number; symmetric: boolean },
  targets: readonly EdgeSnapTarget[],
  threshold: number,
  minSize: number,
): { size: number; target: EdgeSnapTarget } | null {
  if (!(threshold > 0) || !(edge.size > 0)) return null;
  const reach = edge.symmetric ? edge.size / 2 : edge.size;
  const side = edge.anchor + edge.direction * reach;
  let best: { size: number; target: EdgeSnapTarget; distance: number } | null = null;
  for (const target of targets) {
    const distance = Math.abs(target.value - side);
    // On the same line a face (side or wall) wins over a centre line found first, so the highlight shows the face.
    const faceOnSameLine = Boolean(best && best.target.middle && !target.middle && Math.abs(target.value - best.target.value) < SAME_LINE);
    if (distance > threshold || (best && distance >= best.distance - SAME_LINE && !faceOnSameLine)) continue;
    const towards = (target.value - edge.anchor) * edge.direction;
    // Rounded to a millionth, so a side snapped to 45.2 from -35.2 gives 80.4 and not 80.40000000000001.
    const size = Math.round((edge.symmetric ? towards * 2 : towards) * 1e6) / 1e6;
    if (!(size >= minSize)) continue;
    best = { size, target, distance };
  }
  return best ? { size: best.size, target: best.target } : null;
}

/** The guide line of a snapped side: along the target, reaching over the moving body's own stretch too. */
export function edgeSnapGuide(axis: "x" | "z", target: EdgeSnapTarget, movingFrom: number, movingTo: number): ObjectSnapGuide {
  return { axis, value: target.value, from: Math.min(target.from, movingFrom), to: Math.max(target.to, movingTo), ...(target.middle ? {} : { face: true }) };
}

/**
 * The walls beside `box`: those whose stretch, from the rays that met them, overlaps the box's own across them. A wall
 * left behind by a move to the side no longer counts, so the part is never pulled onto a wall that is not there.
 */
export function wallsInBand(walls: SideWalls, box: SnapBox): SideWalls {
  const beside = (from: number, to: number) => (wall: EdgeSnapTarget) => wall.to >= from && wall.from <= to;
  const alongX = beside(box.minZ, box.maxZ);
  const alongZ = beside(box.minX, box.maxX);
  return {
    x: { min: walls.x.min.filter(alongX), max: walls.x.max.filter(alongX) },
    z: { min: walls.z.min.filter(alongZ), max: walls.z.max.filter(alongZ) },
  };
}

/** A ray's hit on a body: where, and the outward normal of the face it met, in world space. */
export type WallHit = { point: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } };

/** The walls along `axis` that rays met at `points`, each one line over the stretch its hits span across the axis. */
export function wallLines(points: readonly { x: number; z: number }[], axis: "x" | "z"): EdgeSnapTarget[] {
  const across = axis === "x" ? "z" : "x";
  const walls = new Map<string, EdgeSnapTarget>();
  points.forEach((point) => {
    // To a hundredth: a mesh carries float rounding, and a hole cuts a thousandth wider than typed.
    const value = Math.round(point[axis] * 100) / 100;
    const key = value.toFixed(2);
    const along = point[across];
    const wall = walls.get(key);
    if (wall) {
      wall.from = Math.min(wall.from, along);
      wall.to = Math.max(wall.to, along);
    } else {
      walls.set(key, { value, from: along, to: along });
    }
  });
  return [...walls.values()];
}

/**
 * The walls along `axis` from rays that crossed the whole scene along it: a face turned towards -axis is met by the
 * moved part's right (or front) side (`max`), one turned towards +axis by its left (or back) side (`min`).
 */
export function wallTargetsFromHits(hits: readonly WallHit[], axis: "x" | "z"): SideWalls["x"] {
  const facing = (sign: 1 | -1) => wallLines(hits.filter((hit) => hit.normal[axis] * sign >= WALL_FACING).map((hit) => hit.point), axis)
    .sort((a, b) => a.value - b.value);
  return { min: facing(1), max: facing(-1) };
}

/** The height range and the footprint of a body, for snapping its height to another body's (forum, Kanal-Nautiker). */
export type HeightSnapBox = { minY: number; maxY: number; minX: number; maxX: number; minZ: number; maxZ: number };

/** A horizontal alignment: a height where the moved body lines up with others, and the area to mark. `face`: a top or bottom meets a top or bottom, not a middle. */
export type HeightSnapGuide = { value: number; face: boolean; minX: number; maxX: number; minZ: number; maxZ: number };

/**
 * The smallest lift (at most `threshold`) that lays the bottom, middle or top of `moving` onto the bottom, middle or
 * top of a target, and the horizontal alignments the moved body then has.
 */
export function heightSnapOffset(moving: HeightSnapBox, targets: readonly HeightSnapBox[], threshold: number): { dy: number | null; guides: HeightSnapGuide[] } {
  if (targets.length === 0 || !(threshold > 0)) return { dy: null, guides: [] };
  const own = lines(moving.minY, moving.maxY);
  let dy: number | null = null;
  targets.forEach((target) => {
    lines(target.minY, target.maxY).forEach((line) => {
      own.forEach((value) => {
        dy = nearer(dy, line - value, threshold);
      });
    });
  });
  if (dy === null) return { dy: null, guides: [] };
  return { dy, guides: heightAlignments({ ...moving, minY: moving.minY + dy, maxY: moving.maxY + dy }, targets) };
}

/** Every height at which the box lines up with a target (top, bottom or middle), with the footprints of both. */
export function heightAlignments(moving: HeightSnapBox, targets: readonly HeightSnapBox[], tolerance = 1e-4): HeightSnapGuide[] {
  const ownLines = lines(moving.minY, moving.maxY);
  const guides: HeightSnapGuide[] = [];
  targets.forEach((target) => {
    lines(target.minY, target.maxY).forEach((line, targetIndex) => {
      ownLines.forEach((value, ownIndex) => {
        if (Math.abs(line - value) > tolerance) return;
        const face = targetIndex !== 1 && ownIndex !== 1;
        const found = guides.find((guide) => Math.abs(guide.value - line) <= tolerance);
        const area = {
          minX: Math.min(moving.minX, target.minX), maxX: Math.max(moving.maxX, target.maxX),
          minZ: Math.min(moving.minZ, target.minZ), maxZ: Math.max(moving.maxZ, target.maxZ),
        };
        if (!found) {
          guides.push({ value: line, face, ...area });
          return;
        }
        found.face = found.face || face;
        found.minX = Math.min(found.minX, area.minX);
        found.maxX = Math.max(found.maxX, area.maxX);
        found.minZ = Math.min(found.minZ, area.minZ);
        found.maxZ = Math.max(found.maxZ, area.maxZ);
      });
    });
  });
  return guides;
}
