import { cornerTriangles, type CornerTriangles } from "@/lib/cornerTriangles";

type Vec = { x: number; y: number; z: number };

/** The axis of a round face: a point on it (half way along the face), its direction and the radius. */
export type RoundFaceAxis = { point: Vec; direction: Vec; radius: number };

/** Neighbouring facets of one round face meet at less than this (a 7-sided hole still counts). */
const MAX_FACET_TURN = Math.cos((55 * Math.PI) / 180);
/** A facet belongs to the round face while its normal stands this square to the axis. */
const MAX_AXIS_LEAN = 0.2;
/** Facets closer to parallel than this are one flat strip, not a turn of the face. */
const SAME_FACET = Math.cos((1 * Math.PI) / 180);

/**
 * The round face a click landed on - the inside of a hole, the outside of a
 * pin - and its axis, from the triangles alone, so it works on imported meshes
 * as well as on layerling's own shapes.
 *
 * `positions` holds world-space triangles, nine numbers per triangle, as
 * `planarFaceTriangles` takes them. From the hit facet the face grows over
 * shared corners to neighbours that turn only a little and keep standing
 * square to the axis; a sharp rim, a chamfer or a flat face ends it. The axis
 * direction is the one all its normals stand square to, the centre the circle
 * that fits its corners best. Returns null for a flat face, or a curved one
 * that is not a part of a cylinder.
 */
export function roundFaceTriangles(positions: ArrayLike<number>, hitTriangle: number): { triangles: number[]; axis: RoundFaceAxis } | null {
  const triangleCount = Math.floor(positions.length / 9);
  if (hitTriangle < 0 || hitTriangle >= triangleCount) return null;
  return roundFaceFromGraph(roundFaceGraph(positions), positions, hitTriangle);
}

/**
 * What every search for a face on the same triangles needs: their unit normals (0 where a triangle has no area), their
 * areas, the size of their box (its longest side, at least 1) and which meet at each corner (made when first asked for,
 * with corners closer than a millionth of that size counted as one, and only triangles with an area listed).
 */
export type RoundFaceGraph = { readonly normals: Float64Array; readonly areas: Float64Array; readonly extent: number; readonly corners: CornerTriangles };

const roundFaceGraphs = new WeakMap<object, RoundFaceGraph>();

/**
 * The graph of a set of triangles, kept for the same typed array: hovering a curved face crosses one triangle after
 * another of the same mesh, and building it each time was most of the hover's time (Antigravity round 33). The world
 * corners the viewport passes are kept and not written into; new corners are a new array. The flat-face search, the
 * pivot's tip search and the protractor's curved-facet test read the same graph (round 35, 8); nobody writes into it.
 */
export function triangleGraph(positions: ArrayLike<number>): RoundFaceGraph {
  return roundFaceGraph(positions);
}

function roundFaceGraph(positions: ArrayLike<number>): RoundFaceGraph {
  if (!(positions instanceof Float64Array)) return roundFaceGraphNow(positions);
  const kept = roundFaceGraphs.get(positions);
  if (kept) return kept;
  const graph = roundFaceGraphNow(positions);
  roundFaceGraphs.set(positions, graph);
  return graph;
}

function roundFaceGraphNow(positions: ArrayLike<number>): RoundFaceGraph {
  const triangleCount = Math.floor(positions.length / 9);
  const normals = new Float64Array(triangleCount * 3);
  const areas = new Float64Array(triangleCount);
  let extent = 1;
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    const o = triangle * 9;
    const ux = positions[o + 3] - positions[o];
    const uy = positions[o + 4] - positions[o + 1];
    const uz = positions[o + 5] - positions[o + 2];
    const vx = positions[o + 6] - positions[o];
    const vy = positions[o + 7] - positions[o + 1];
    const vz = positions[o + 8] - positions[o + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    areas[triangle] = length / 2;
    if (length > 0) {
      normals[triangle * 3] = nx / length;
      normals[triangle * 3 + 1] = ny / length;
      normals[triangle * 3 + 2] = nz / length;
    }
    for (let corner = 0; corner < 9; corner += 3) {
      for (let axis = 0; axis < 3; axis += 1) {
        low[axis] = Math.min(low[axis], positions[o + corner + axis]);
        high[axis] = Math.max(high[axis], positions[o + corner + axis]);
      }
    }
  }
  extent = Math.max(extent, high[0] - low[0], high[1] - low[1], high[2] - low[2]);
  // Corners closer than this count as one; the mesh stores float32 positions.
  const weld = extent * 1e-6;
  let corners: CornerTriangles | null = null;
  return {
    normals,
    areas,
    extent,
    get corners() {
      corners ??= cornerTriangles(positions, triangleCount, weld, (triangle) => areas[triangle] > 0);
      return corners;
    },
  };
}

/** Normals as good as the same: the triangles of one flat face, whatever the last bits of their normals say. */
const ONE_PLANE = 1 - 1e-10;
/** Neighbours that turn this nearly alike are equally good first guesses of the axis; which one is met first depends on the triangle the search started on. */
const SEED_TIE = 1e-9;

/** The list the floods of one search mark their triangles in, used again from try to try: `mark[triangle] === stamp` is "seen in this flood". */
type FloodMarks = { mark: Int32Array; stamp: number };

/**
 * roundFaceTriangles on a graph made once: the facets nearest a point are tried one after the other on the same triangles.
 *
 * The neighbours of a triangle are read straight from the lists of the graph, in the order a Set of them had (a triangle
 * met twice changes nothing), and what a flood has seen is marked in one list of numbers; a Set per triangle and one per
 * flood took most of the time on a large flat face.
 *
 * `flatMiss`, when given, is told the triangles of a flat face no triangle of which leads to a round face, so a search
 * by a point need not flood that face again from each of its triangles. That is said only when it holds whichever
 * triangle the search starts on: the strip is one plane (ONE_PLANE, not merely SAME_FACET, which a slow curve passes
 * step by step), and either no neighbour turns little enough to begin a round face, or every neighbour that could be
 * taken for the first guess - which of several equally good ones is taken depends on where the search starts - fails.
 */
function roundFaceFromGraph(graph: RoundFaceGraph, positions: ArrayLike<number>, hitTriangle: number, marks?: FloodMarks, flatMiss?: { strip: number[] | null }): { triangles: number[]; axis: RoundFaceAxis } | null {
  const { normals, areas } = graph;
  if (!(areas[hitTriangle] > 0)) return null;
  const { cornerId, start, around } = graph.corners;
  const seen = marks ?? { mark: new Int32Array(areas.length), stamp: 0 };
  const mark = seen.mark;
  const dot = (a: number, b: number) =>
    normals[a * 3] * normals[b * 3] + normals[a * 3 + 1] * normals[b * 3 + 1] + normals[a * 3 + 2] * normals[b * 3 + 2];

  // The first guess of the axis comes from the neighbour that turns least, so a
  // chamfer at the rim (a bigger turn) does not set it.
  let stamp = (seen.stamp += 1);
  const strip = [hitTriangle];
  mark[hitTriangle] = stamp;
  let onePlane = true;
  const stripQueue = [hitTriangle];
  while (stripQueue.length) {
    const triangle = stripQueue.pop() as number;
    for (let corner = 0; corner < 3; corner += 1) {
      const id = cornerId[triangle * 3 + corner];
      for (let at = start[id]; at < start[id + 1]; at += 1) {
        const other = around[at];
        if (mark[other] === stamp) continue;
        const turn = dot(other, hitTriangle);
        if (turn < SAME_FACET) continue;
        if (turn < ONE_PLANE) onePlane = false;
        mark[other] = stamp;
        strip.push(other);
        stripQueue.push(other);
      }
    }
  }
  let seed = -1;
  let seedDot = -Infinity;
  for (const triangle of strip) {
    for (let corner = 0; corner < 3; corner += 1) {
      const id = cornerId[triangle * 3 + corner];
      for (let at = start[id]; at < start[id + 1]; at += 1) {
        const other = around[at];
        const turn = dot(other, hitTriangle);
        if (turn < SAME_FACET && turn >= MAX_FACET_TURN && turn > seedDot) {
          seed = other;
          seedDot = turn;
        }
      }
    }
  }
  if (seed < 0) {
    if (flatMiss && onePlane) flatMiss.strip = strip;
    return null;
  }

  const grow = (direction: Vec) => {
    const square = (triangle: number) => Math.abs(normals[triangle * 3] * direction.x + normals[triangle * 3 + 1] * direction.y + normals[triangle * 3 + 2] * direction.z) <= MAX_AXIS_LEAN;
    stamp = seen.stamp += 1;
    const region = [hitTriangle];
    mark[hitTriangle] = stamp;
    const queue = [hitTriangle];
    while (queue.length) {
      const triangle = queue.pop() as number;
      for (let corner = 0; corner < 3; corner += 1) {
        const id = cornerId[triangle * 3 + corner];
        for (let at = start[id]; at < start[id + 1]; at += 1) {
          const other = around[at];
          if (mark[other] === stamp || dot(other, triangle) < MAX_FACET_TURN || !square(other)) continue;
          mark[other] = stamp;
          region.push(other);
          queue.push(other);
        }
      }
    }
    return region;
  };

  const asRound = (triangles: number[], axis: Vec) => {
    const circle = fitCircle(positions, triangles, axis);
    if (!circle) return null;
    if (widestFacetSpan(positions, normals, triangles, circle) > MAX_FACET_SPAN) return null;
    // Two flat strips give only three corners across the axis, and any three corners lie on a circle: a flat face beside a
    // chamfer, or a squashed four- to six-sided prism, was taken for a round wall (Discussion #2338).
    if (distinctFacets(normals, triangles) < 3) return null;
    return { triangles, axis: circle };
  };

  /**
   * The round part the click is on, without the flat faces that run on from it without a bend: the straight sides of a
   * capsule, the faces of a box beside a rounded edge (Discussion #2497). They stand square to the axis as the round
   * part does and were grown into it, so its corners lay on no circle.
   *
   * The face is cut into flat strips, each a run of joined triangles of one direction. Where two strips meet, how far
   * their normals turn against how wide they are across the axis gives the radius the face has there: on a round part
   * the same at every seam, whether its facets are wide or narrow, but far larger where a flat face runs on. From the
   * strip clicked on, strips are taken in across seams of about the radius at its own seam that curves most, so the
   * far end of a capsule, past its straight sides, is not taken along; what is left out has to run on as a tangent.
   */
  const roundPartOf = (triangles: number[], axis: Vec) => {
    const inFace = new Set(triangles);
    const stripOf = new Map<number, number>();
    const stripNormals: Vec[] = [];
    const widths: number[] = [];
    // The middle of each strip across the axis, as a point on its plane.
    const middles: Vec[] = [];
    const members: number[][] = [];
    for (const first of triangles) {
      if (stripOf.has(first)) continue;
      const strip = members.length;
      const normal = normalAt(normals, first);
      const side = cross(axis, normal);
      let low = Infinity;
      let high = -Infinity;
      const list = [first];
      stripOf.set(first, strip);
      for (let next = 0; next < list.length; next += 1) {
        const triangle = list[next];
        for (let corner = 0; corner < 3; corner += 1) {
          const o = triangle * 9 + corner * 3;
          const across = positions[o] * side.x + positions[o + 1] * side.y + positions[o + 2] * side.z;
          low = Math.min(low, across);
          high = Math.max(high, across);
          const id = cornerId[triangle * 3 + corner];
          for (let at = start[id]; at < start[id + 1]; at += 1) {
            const other = around[at];
            if (stripOf.has(other) || !inFace.has(other)) continue;
            if (normals[other * 3] * normal.x + normals[other * 3 + 1] * normal.y + normals[other * 3 + 2] * normal.z < STRIP_PLANE) continue;
            stripOf.set(other, strip);
            list.push(other);
          }
        }
      }
      stripNormals.push(normal);
      widths.push(high - low);
      const o = first * 9;
      const shift = (low + high) / 2 - (positions[o] * side.x + positions[o + 1] * side.y + positions[o + 2] * side.z);
      middles.push({ x: positions[o] + shift * side.x, y: positions[o + 1] + shift * side.y, z: positions[o + 2] + shift * side.z });
      members.push(list);
    }
    if (members.length < 3) return null;
    // The seams between strips, with the radius the face has there.
    const seams = members.map(() => new Map<number, number>());
    // The corners the two strips of a seam share, by where their numbers start in `positions`.
    const seamCorners = members.map(() => new Map<number, number[]>());
    // The welded corners already counted for a seam: a corner many triangles share is one corner (Antigravity on #2497).
    const seamCornerIds = members.map(() => new Map<number, Set<number>>());
    members.forEach((list, strip) => {
      for (const triangle of list) {
        for (let corner = 0; corner < 3; corner += 1) {
          const id = cornerId[triangle * 3 + corner];
          for (let at = start[id]; at < start[id + 1]; at += 1) {
            const other = stripOf.get(around[at]);
            if (other === undefined || other === strip) continue;
            const shared = seamCorners[strip].get(other);
            if (shared) {
              const ids = seamCornerIds[strip].get(other) as Set<number>;
              if (shared.length < MAX_SEAM_CORNERS && !ids.has(id)) {
                ids.add(id);
                shared.push(triangle * 9 + corner * 3);
              }
              continue;
            }
            seamCorners[strip].set(other, [triangle * 9 + corner * 3]);
            seamCornerIds[strip].set(other, new Set([id]));
            if (seams[strip].has(other)) continue;
            const a = stripNormals[strip];
            const b = stripNormals[other];
            const turn = Math.acos(Math.min(1, Math.max(-1, a.x * b.x + a.y * b.y + a.z * b.z)));
            const radius = turn > 1e-9 ? (widths[strip] + widths[other]) / (4 * Math.sin(turn / 2)) : Infinity;
            seams[strip].set(other, radius);
            seams[other].set(strip, radius);
          }
        }
      }
    });
    const own = stripOf.get(hitTriangle);
    if (own === undefined) return null;
    // The radius at each strip's most curved seam: on a round part about the same for every strip.
    const tightest = seams.map((list) => Math.min(...list.values()));
    const reference = tightest[own];
    if (!Number.isFinite(reference) || !(reference > 0)) return null;
    const near = (radius: number) => radius <= reference * SEAM_RADIUS_SPREAD && radius >= reference / SEAM_RADIUS_SPREAD;
    const taken = new Set([own]);
    const queue = [own];
    while (queue.length) {
      const strip = queue.pop() as number;
      seams[strip].forEach((radius, other) => {
        // A straight side has two seams alike to the facets beside it, but those curve far more at their other seam: it
        // and the two facets lie on a circle, as every isosceles trapezoid does, and were taken for a round face.
        if (taken.has(other) || !near(radius) || !near(tightest[other])) return;
        taken.add(other);
        queue.push(other);
      });
    }
    if (taken.size === members.length) return null;
    const fit = () => {
      const part = [...taken].flatMap((strip) => members[strip]);
      const refined = leastNormalDirection(normals, areas, part, axis);
      return refined ? asRound(part, refined) : null;
    };
    let found = fit();
    if (!found) return null;
    // A facet of the same round part may have been left out, its seam narrowed by a notch or a cut: one whose corners
    // all lie on the circle found belongs to it (Antigravity on #2497). It is no wider than the facet beside it, and as a
    // chord its normal points straight away from the axis at its middle; a flat face that runs on as a tangent, however
    // narrow, does so only at its edge, and leans off by half its own turn at its middle.
    for (let pass = 0; pass < members.length; pass += 1) {
      const circle = found.axis;
      const tolerance = Math.max(ON_CIRCLE_FLOOR, circle.radius * ON_CIRCLE_SHARE);
      const chordLike = (strip: number) => {
        const { point, direction } = circle;
        const m = middles[strip];
        const n = stripNormals[strip];
        const dx = m.x - point.x;
        const dy = m.y - point.y;
        const dz = m.z - point.z;
        const along = dx * direction.x + dy * direction.y + dz * direction.z;
        const out = normalize({ x: dx - along * direction.x, y: dy - along * direction.y, z: dz - along * direction.z });
        const lean = n.x * direction.x + n.y * direction.y + n.z * direction.z;
        const across = normalize({ x: n.x - lean * direction.x, y: n.y - lean * direction.y, z: n.z - lean * direction.z });
        if (!out || !across) return false;
        const off = Math.acos(Math.min(1, Math.abs(out.x * across.x + out.y * across.y + out.z * across.z)));
        const halfOwn = Math.asin(Math.min(1, widths[strip] / (2 * circle.radius)));
        return off <= Math.max(TANGENT_FLOOR, halfOwn * MIDDLE_SLACK);
      };
      const onCircle = (strip: number) => chordLike(strip) && members[strip].every((triangle) => {
        for (let corner = 0; corner < 9; corner += 3) {
          const o = triangle * 9 + corner;
          if (Math.abs(distanceToAxis(circle, { x: positions[o], y: positions[o + 1], z: positions[o + 2] }) - circle.radius) > tolerance) return false;
        }
        return true;
      });
      const joining = new Set<number>();
      for (const strip of taken) {
        for (const other of seamCorners[strip].keys()) {
          if (!taken.has(other) && widths[other] <= widths[strip] * ABSORB_WIDTH && onCircle(other)) joining.add(other);
        }
      }
      if (joining.size === 0 || taken.size + joining.size === members.length) break;
      joining.forEach((strip) => taken.add(strip));
      found = fit();
      if (!found) return null;
    }
    // What is left out must run on from the round part as a tangent, as a straight side touches the end of a capsule:
    // at a corner the two share, its normal points straight away from the axis; the corner on the line where they touch
    // counts, not one a sliver beside it has (Antigravity on #2497). Beside a piece of an ellipse the next facet is a
    // chord of a flatter curve and leans off by a part of a facet's turn; a chamfer at another angle leans off further.
    const { point: centre, direction, radius } = found.axis;
    for (const strip of taken) {
      for (const [other, corners] of seamCorners[strip]) {
        if (taken.has(other)) continue;
        const normal = stripNormals[other];
        const lean = normal.x * direction.x + normal.y * direction.y + normal.z * direction.z;
        const across = normalize({ x: normal.x - lean * direction.x, y: normal.y - lean * direction.y, z: normal.z - lean * direction.z });
        if (!across) return null;
        let off = Infinity;
        for (const at of corners) {
          const dx = positions[at] - centre.x;
          const dy = positions[at + 1] - centre.y;
          const dz = positions[at + 2] - centre.z;
          const along = dx * direction.x + dy * direction.y + dz * direction.z;
          const out = normalize({ x: dx - along * direction.x, y: dy - along * direction.y, z: dz - along * direction.z });
          if (out) off = Math.min(off, Math.acos(Math.min(1, Math.abs(out.x * across.x + out.y * across.y + out.z * across.z))));
        }
        // Half the turn of the facet beside it, on the circle found: how far a chord leans off a tangent.
        const halfFacet = Math.asin(Math.min(1, widths[strip] / (2 * radius)));
        if (!(off <= Math.max(TANGENT_FLOOR, Math.min(halfFacet * TANGENT_SLACK, TANGENT_CAP)))) return null;
        // A face no wider than a facet that bends on beyond it at about the same radius is the next facet of a curve
        // that flattens, as round an ellipse, which may happen to touch the circle found; a straight side is wider, or
        // runs on into a face of a far larger radius (Antigravity on #2497).
        // A flat side turns from the facet beside it by just that facet's half turn, a chord of a flatter curve by more;
        // the rounded corners of a box with a short flat wall between them were taken for such a curve (Antigravity on
        // #2497).
        const a = stripNormals[strip];
        const b = stripNormals[other];
        const turn = Math.acos(Math.min(1, Math.max(-1, a.x * b.x + a.y * b.y + a.z * b.z)));
        if (widths[other] <= widths[strip] * FACET_LIKE && turn > halfFacet * PAST_TANGENT) {
          for (const [beyond, seam] of seams[other]) {
            if (!taken.has(beyond) && seam <= radius * CURVES_ON) return null;
          }
        }
      }
    }
    return found;
  };

  const fromSeed = (first: number) => {
    let axis = normalize(cross(normalAt(normals, hitTriangle), normalAt(normals, first)));
    if (!axis) return null;
    // Grow, refit the direction from every normal of the face, grow again with it.
    let triangles = grow(axis);
    for (let pass = 0; pass < 2; pass += 1) {
      const refined = leastNormalDirection(normals, areas, triangles, axis);
      if (!refined) return null;
      axis = refined;
      triangles = grow(axis);
    }
    return asRound(triangles, axis) ?? roundPartOf(triangles, axis);
  };

  const found = fromSeed(seed);
  if (found || !flatMiss || !onePlane) return found;
  // A flat face that failed with this first guess. Started on another of its triangles, the search may meet another
  // neighbour first that turns just as little - the chamfer on another side - and that one may lead somewhere.
  const failed = [seed];
  for (const triangle of strip) {
    for (let corner = 0; corner < 3; corner += 1) {
      const id = cornerId[triangle * 3 + corner];
      for (let at = start[id]; at < start[id + 1]; at += 1) {
        const other = around[at];
        const turn = dot(other, hitTriangle);
        if (turn >= SAME_FACET || turn < seedDot - SEED_TIE) continue;
        if (failed.some((tried) => dot(tried, other) >= ONE_PLANE)) continue;
        if (fromSeed(other)) return null;
        failed.push(other);
      }
    }
  }
  flatMiss.strip = strip;
  return null;
}

/**
 * How far round the axis a facet of a round face may reach. A facet of a cylinder spans as much as its normal turns to
 * the next one, at most MAX_FACET_TURN; a flat face beside a 45-degree chamfer spans far more (Discussion #1385: the
 * two faces of a tilted cube and the chamfer of its bottom edge have four corners on one circle, as every isosceles
 * trapezoid has, and were taken for a round wall).
 */
const MAX_FACET_SPAN = (60 * Math.PI) / 180;

/** How far the corners of a round face may stray from its circle, against how deep the face curves. */
const MAX_DEPTH_ERROR = 0.05;

/** The widest angle round the axis that one flat strip of the face covers, its triangles taken together. */
function widestFacetSpan(positions: ArrayLike<number>, normals: Float64Array, triangles: number[], axis: RoundFaceAxis) {
  const d = axis.direction;
  const strips: Array<{ normal: Vec; out: Vec; side: Vec; low: number; high: number }> = [];
  const fromAxis = (triangle: number, corner: number) => {
    const o = triangle * 9 + corner;
    return { x: positions[o] - axis.point.x, y: positions[o + 1] - axis.point.y, z: positions[o + 2] - axis.point.z };
  };
  for (const triangle of triangles) {
    const normal = normalAt(normals, triangle);
    let strip = strips.find((entry) => entry.normal.x * normal.x + entry.normal.y * normal.y + entry.normal.z * normal.z >= SAME_FACET);
    if (!strip) {
      // Angles round the axis measured from the way out to the strip (along its normal on a pin, against it in a
      // bore), so a strip never wraps across the seam.
      const first = fromAxis(triangle, 0);
      const sign = first.x * normal.x + first.y * normal.y + first.z * normal.z >= 0 ? 1 : -1;
      const out = { x: normal.x * sign, y: normal.y * sign, z: normal.z * sign };
      strip = { normal, out, side: cross(d, out), low: Infinity, high: -Infinity };
      strips.push(strip);
    }
    const { out, side } = strip;
    for (let corner = 0; corner < 9; corner += 3) {
      const { x: dx, y: dy, z: dz } = fromAxis(triangle, corner);
      const angle = Math.atan2(dx * side.x + dy * side.y + dz * side.z, dx * out.x + dy * out.y + dz * out.z);
      strip.low = Math.min(strip.low, angle);
      strip.high = Math.max(strip.high, angle);
    }
  }
  return strips.reduce((widest, strip) => Math.max(widest, strip.high - strip.low), 0);
}

/**
 * How much the radius at a seam between two strips may differ from the radius at the clicked strip's most curved seam
 * for both to belong to one round face. A flat face running on from a round part without a bend gives a seam of a far
 * larger radius, already when it is a third of a facet wide.
 */
const SEAM_RADIUS_SPREAD = 1.3;

/**
 * How far the normal of a face left out beside a round part may lean off the way straight out from its axis, as a share
 * of half the turn of the facet beside it: a straight side runs on as a tangent, at nothing, while the next facet of an
 * ellipse leans off as a chord does. Never more than TANGENT_CAP: beside the coarse facets at the tip of an ellipse a
 * lean of a degree is a small share of them. TANGENT_FLOOR covers the rounding of float32 positions.
 */
const TANGENT_SLACK = 0.15;
const TANGENT_CAP = (0.1 * Math.PI) / 180;
const TANGENT_FLOOR = (0.02 * Math.PI) / 180;

/** At most this many corners are kept of a seam, to find the one on the line where two strips touch. */
const MAX_SEAM_CORNERS = 16;

/** How far a corner may lie off the circle found to count as on it: a share of its radius, at least ON_CIRCLE_FLOOR. */
const ON_CIRCLE_SHARE = 2e-3;
const ON_CIRCLE_FLOOR = 1e-3;

/**
 * A face left out beside a round part at most this many times as wide as the facet beside it, that bends on beyond at
 * no more than CURVES_ON times the radius found, is a facet of a flattening curve, not a straight side.
 */
const FACET_LIKE = 1.5;
/** How much further than a tangent a face left out has to turn before it can be a chord of a flattening curve. */
const PAST_TANGENT = 1.2;
/** A strip left out joins the round part only if it is no wider than this times the facet beside it. */
const ABSORB_WIDTH = 1.1;
/**
 * How far, as a share of half its own turn, a facet's normal may lean off the axis's radial direction at its middle. A
 * flat face that runs on as a tangent leans off by all of it, a chamfer by more; a fan triangle of an exact cylinder cut
 * by a notch, whose middle across lies off its chord's, by up to two thirds (Antigravity on #2497).
 */
const MIDDLE_SLACK = 0.85;
const CURVES_ON = 3;

/**
 * Triangles turned less than this from each other are one strip when the round part is looked for. Tighter than
 * SAME_FACET: a fine round end touches its straight side with facets turned less than a degree (Antigravity on #2497).
 */
const STRIP_PLANE = Math.cos((0.2 * Math.PI) / 180);

/** How many flat strips of different direction the triangles make up. */
function distinctFacets(normals: Float64Array, triangles: number[]) {
  const seen: Vec[] = [];
  for (const triangle of triangles) {
    const normal = normalAt(normals, triangle);
    if (!seen.some((entry) => entry.x * normal.x + entry.y * normal.y + entry.z * normal.z >= SAME_FACET)) seen.push(normal);
    if (seen.length >= 3) break;
  }
  return seen.length;
}

function normalAt(normals: Float64Array, triangle: number): Vec {
  return { x: normals[triangle * 3], y: normals[triangle * 3 + 1], z: normals[triangle * 3 + 2] };
}

function cross(a: Vec, b: Vec): Vec {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

function normalize(value: Vec): Vec | null {
  const length = Math.hypot(value.x, value.y, value.z);
  return length > 1e-9 ? { x: value.x / length, y: value.y / length, z: value.z / length } : null;
}

/**
 * The direction the normals of the face stand most square to: the eigenvector
 * of the smallest eigenvalue of their area-weighted scatter, found by power
 * iteration on (trace - scatter) from the first guess. The normals must turn
 * through a real angle, or the direction is not defined.
 */
function leastNormalDirection(normals: Float64Array, areas: Float64Array, triangles: number[], guess: Vec): Vec | null {
  const m = [0, 0, 0, 0, 0, 0]; // xx, xy, xz, yy, yz, zz
  let weight = 0;
  triangles.forEach((triangle) => {
    const a = areas[triangle];
    const x = normals[triangle * 3];
    const y = normals[triangle * 3 + 1];
    const z = normals[triangle * 3 + 2];
    m[0] += a * x * x; m[1] += a * x * y; m[2] += a * x * z;
    m[3] += a * y * y; m[4] += a * y * z; m[5] += a * z * z;
    weight += a;
  });
  if (!(weight > 0)) return null;
  const trace = m[0] + m[3] + m[5];
  let v = guess;
  for (let step = 0; step < 60; step += 1) {
    const next = normalize({
      x: trace * v.x - (m[0] * v.x + m[1] * v.y + m[2] * v.z),
      y: trace * v.y - (m[1] * v.x + m[3] * v.y + m[4] * v.z),
      z: trace * v.z - (m[2] * v.x + m[4] * v.y + m[5] * v.z),
    });
    if (!next) return null;
    v = next;
  }
  // How far the normals stray from the plane square to v, and how widely they turn in it.
  const along = (m[0] * v.x * v.x + m[3] * v.y * v.y + m[5] * v.z * v.z + 2 * (m[1] * v.x * v.y + m[2] * v.x * v.z + m[4] * v.y * v.z)) / weight;
  if (along > 0.002) return null;
  return v;
}

/** The circle across the axis that fits the face's corners best (a least-squares fit), or null if they do not lie on one. */
function fitCircle(positions: ArrayLike<number>, triangles: number[], axis: Vec): RoundFaceAxis | null {
  const helper = Math.abs(axis.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const u = normalize(cross(axis, helper)) as Vec;
  const v = cross(axis, u);
  const points: [number, number][] = [];
  let alongMin = Infinity;
  let alongMax = -Infinity;
  triangles.forEach((triangle) => {
    for (let corner = 0; corner < 9; corner += 3) {
      const o = triangle * 9 + corner;
      const x = positions[o];
      const y = positions[o + 1];
      const z = positions[o + 2];
      points.push([x * u.x + y * u.y + z * u.z, x * v.x + y * v.y + z * v.z]);
      const along = x * axis.x + y * axis.y + z * axis.z;
      alongMin = Math.min(alongMin, along);
      alongMax = Math.max(alongMax, along);
    }
  });
  // Centre the numbers first, so a hole far from the origin keeps its precision.
  const meanA = points.reduce((sum, [a]) => sum + a, 0) / points.length;
  const meanB = points.reduce((sum, [, b]) => sum + b, 0) / points.length;
  // x² + y² + D x + E y + F = 0 by least squares (Kasa).
  const n = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const r = [0, 0, 0];
  points.forEach(([pa, pb]) => {
    const a = pa - meanA;
    const b = pb - meanB;
    const row = [a, b, 1];
    const rhs = -(a * a + b * b);
    for (let i = 0; i < 3; i += 1) {
      r[i] += row[i] * rhs;
      for (let j = 0; j < 3; j += 1) n[i * 3 + j] += row[i] * row[j];
    }
  });
  const solved = solve3(n, r);
  if (!solved) return null;
  const [d, e, f] = solved;
  const ca = -d / 2;
  const cb = -e / 2;
  const radiusSquared = ca * ca + cb * cb - f;
  if (!(radiusSquared > 0)) return null;
  const radius = Math.sqrt(radiusSquared);
  let error = 0;
  points.forEach(([pa, pb]) => {
    error = Math.max(error, Math.abs(Math.hypot(pa - meanA - ca, pb - meanB - cb) - radius));
  });
  // How deep the face curves: its extent along the line from the axis to its middle. One percent of the radius says
  // nothing about a nearly flat face, whose circle is huge (Issue #2060: a lid's floor with the first flanks of its
  // thread fitted a radius of 565 mm).
  const toMiddle = Math.hypot(ca, cb);
  const [outA, outB] = toMiddle > radius * 1e-6 ? [-ca / toMiddle, -cb / toMiddle] : [1, 0];
  let depthMin = Infinity;
  let depthMax = -Infinity;
  points.forEach(([pa, pb]) => {
    const depth = (pa - meanA) * outA + (pb - meanB) * outB;
    depthMin = Math.min(depthMin, depth);
    depthMax = Math.max(depthMax, depth);
  });
  // The corners of a faceted round lie on its circle; the tolerance covers float32 and rounded positions.
  if (error > Math.max(Math.min(radius * 0.01, (depthMax - depthMin) * MAX_DEPTH_ERROR), 1e-4)) return null;
  const centreA = ca + meanA;
  const centreB = cb + meanB;
  const middle = (alongMin + alongMax) / 2;
  return {
    point: {
      x: u.x * centreA + v.x * centreB + axis.x * middle,
      y: u.y * centreA + v.y * centreB + axis.y * middle,
      z: u.z * centreA + v.z * centreB + axis.z * middle,
    },
    direction: axis,
    radius,
  };
}

function solve3(m: number[], r: number[]): [number, number, number] | null {
  const det = (a: number[]) =>
    a[0] * (a[4] * a[8] - a[5] * a[7]) - a[1] * (a[3] * a[8] - a[5] * a[6]) + a[2] * (a[3] * a[7] - a[4] * a[6]);
  const whole = det(m);
  if (Math.abs(whole) < 1e-18) return null;
  const column = (index: number) => m.map((value, slot) => (slot % 3 === index ? r[Math.floor(slot / 3)] : value));
  return [det(column(0)) / whole, det(column(1)) / whole, det(column(2)) / whole];
}

function distanceToAxis(axis: RoundFaceAxis, point: Vec) {
  const dx = point.x - axis.point.x;
  const dy = point.y - axis.point.y;
  const dz = point.z - axis.point.z;
  const along = dx * axis.direction.x + dy * axis.direction.y + dz * axis.direction.z;
  return Math.hypot(dx - along * axis.direction.x, dy - along * axis.direction.y, dz - along * axis.direction.z);
}

function axialDistanceToRound(positions: ArrayLike<number>, triangles: readonly number[], axis: RoundFaceAxis, point: Vec) {
  const { x: dx, y: dy, z: dz } = axis.direction;
  const at = point.x * dx + point.y * dy + point.z * dz;
  let min = Infinity;
  let max = -Infinity;
  for (const triangle of triangles) {
    for (let corner = 0; corner < 9; corner += 3) {
      const o = triangle * 9 + corner;
      const along = positions[o] * dx + positions[o + 1] * dy + positions[o + 2] * dz;
      if (along < min) min = along;
      if (along > max) max = along;
    }
  }
  return at < min ? min - at : at > max ? at - max : 0;
}

/** Whether a round face's normals point towards its axis (a bore/hole) rather than away from it (an outer cylinder). */
function roundFaceInward(positions: ArrayLike<number>, graph: RoundFaceGraph, triangles: readonly number[], axis: RoundFaceAxis) {
  const { x: dx, y: dy, z: dz } = axis.direction;
  let radialDot = 0;
  for (const triangle of triangles) {
    const o = triangle * 9;
    const cx = (positions[o] + positions[o + 3] + positions[o + 6]) / 3 - axis.point.x;
    const cy = (positions[o + 1] + positions[o + 4] + positions[o + 7]) / 3 - axis.point.y;
    const cz = (positions[o + 2] + positions[o + 5] + positions[o + 8]) / 3 - axis.point.z;
    const along = cx * dx + cy * dy + cz * dz;
    const n = triangle * 3;
    radialDot += graph.areas[triangle] * ((cx - along * dx) * graph.normals[n] + (cy - along * dy) * graph.normals[n + 1] + (cz - along * dz) * graph.normals[n + 2]);
  }
  return radialDot < 0;
}

function coaxialRoundFaces(a: RoundFaceAxis, b: RoundFaceAxis) {
  const dot = Math.abs(a.direction.x * b.direction.x + a.direction.y * b.direction.y + a.direction.z * b.direction.z);
  if (dot < 0.999) return false;
  const tolerance = Math.max(0.05, Math.min(a.radius, b.radius) * 0.05);
  return distanceToAxis(a, b.point) <= tolerance && distanceToAxis(b, a.point) <= tolerance;
}

/** How many of the facets nearest a point are tried before giving up. */
const NEAR_TRIES = 400;

/**
 * The round face nearest a point, for the MCP action that names a face by a
 * point instead of a click: the facets are tried from the nearest out, and
 * flat ones skipped, so a point on a hole's axis finds the hole's wall even
 * when the top of a thin plate lies closer.
 */
export function roundFaceNear(mesh: { vertices: readonly (readonly number[])[]; faces: readonly (readonly number[])[] }, point: Vec): RoundFaceAxis | null {
  const positions = new Float64Array(mesh.faces.length * 9);
  mesh.faces.forEach((face, triangle) => {
    for (let corner = 0; corner < 3; corner += 1) {
      const vertex = mesh.vertices[face[corner]];
      positions[triangle * 9 + corner * 3] = vertex[0];
      positions[triangle * 9 + corner * 3 + 1] = vertex[1];
      positions[triangle * 9 + corner * 3 + 2] = vertex[2];
    }
  });
  const distances = mesh.faces.map((_, triangle) => {
    const o = triangle * 9;
    const cx = (positions[o] + positions[o + 3] + positions[o + 6]) / 3 - point.x;
    const cy = (positions[o + 1] + positions[o + 4] + positions[o + 7]) / 3 - point.y;
    const cz = (positions[o + 2] + positions[o + 5] + positions[o + 8]) / 3 - point.z;
    return { triangle, distance: cx * cx + cy * cy + cz * cz };
  });
  distances.sort((a, b) => a.distance - b.distance);
  const tried = new Uint8Array(mesh.faces.length);
  // Normals and neighbours once for all the tries: each try built them anew, up to 400 times over the whole mesh.
  const graph = roundFaceGraph(positions);
  const marks: FloodMarks = { mark: new Int32Array(mesh.faces.length), stamp: 0 };
  const flatMiss: { strip: number[] | null } = { strip: null };
  let fallback: { axis: RoundFaceAxis; axial: number; inward: boolean } | null = null;
  for (const { triangle } of distances.slice(0, NEAR_TRIES)) {
    if (tried[triangle]) continue;
    flatMiss.strip = null;
    const round = roundFaceFromGraph(graph, positions, triangle, marks, flatMiss);
    // Only a round face the point belongs to: on its wall, inside it or on its axis, not one across the part. Of several on
    // one axis facing the same way (a counterbore or stepped shaft) it is the one at the height of the point; past them all,
    // the nearest: the middle of a countersunk hole at the top lies above its shaft, and an outer boss wall or unrelated bore
    // must not take its place.
    if (round && distanceToAxis(round.axis, point) <= round.axis.radius + Math.max(1, round.axis.radius * 0.5)) {
      const axial = axialDistanceToRound(positions, round.triangles, round.axis, point);
      const inward = roundFaceInward(positions, graph, round.triangles, round.axis);
      if (!fallback) {
        if (axial <= 1e-3) return round.axis;
        fallback = { axis: round.axis, axial, inward };
      } else if (inward === fallback.inward && coaxialRoundFaces(fallback.axis, round.axis)) {
        if (axial <= 1e-3) return round.axis;
        if (axial < fallback.axial) fallback = { axis: round.axis, axial, inward };
      }
    }
    round?.triangles.forEach((member) => { tried[member] = 1; });
    // A flat face that leads nowhere from any of its triangles: a point on a large one flooded it for each of the 400 tries.
    const missed = flatMiss.strip as number[] | null;
    if (missed) for (const member of missed) tried[member] = 1;
    tried[triangle] = 1;
  }
  return fallback?.axis ?? null;
}
