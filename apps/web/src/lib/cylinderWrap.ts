/**
 * Wrapping a flat body around a cylinder (#106): what lies flat on the plate,
 * as seen from above, stands up on the wall of a cylinder about the vertical.
 * Left to right on the plate runs around the cylinder, the back edge becomes
 * the top, and the thickness stands outward - or inward, for an engraving.
 *
 * The bend only depends on the position along the arc, so the mesh is first
 * cut by planes across the arc, a few degrees apart: then no triangle spans
 * more than one of those steps and the bent surface stays round instead of
 * cutting chords. The cuts go through an indexed mesh with one shared point
 * per cut edge, so neighbouring triangles meet exactly and a closed body stays
 * closed.
 */

export type CylinderWrapVec3 = [number, number, number];
export type CylinderWrapInput = { vertices: CylinderWrapVec3[]; faces: [number, number, number][] };

export type CylinderWrapOptions = {
  /** Diameter of the cylinder wall the body is laid on, in mm. */
  diameter: number;
  /** The thickness goes into the wall instead of standing out of it - for engraving with a hole. */
  inward?: boolean;
  /**
   * Once around exactly (Discussion #2383): the diameter is taken from the body's length instead, and the two ends
   * meet and become one closed ring. The given diameter is not used then.
   */
  fullCircle?: boolean;
  /**
   * A body that stands upright (Discussion #2580): its height stays the height on the wall, left to right still runs around,
   * and its depth becomes the thickness - the front face stands outward (or, inward, goes into the wall). Without it the
   * body is taken as a plate lying flat, and its height becomes the thickness.
   */
  standing?: boolean;
  /**
   * The box of several bodies wrapped together (Discussion #2976), as meshWrapBounds gives it for all of them: they share
   * one axis and one wall, so the colour layers of a lithophane or the letters of a sign keep their places to each other.
   * Left out, the body's own box.
   */
  frame?: CylinderWrapBounds;
};

/** A box in the scene, before wrapping. */
export type CylinderWrapBounds = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };

/**
 * A better way to cut and bend a closed body than triangle by triangle (cylinderWrapSolid.ts): gets the body with its
 * middle at x = z = 0 and its bottom at y = 0, the cuts x = k * step for k from first to last, and the bend of one point.
 * Answers the bent triangles as a flat list, or null when it cannot.
 */
export type CylinderWrapBender = (flat: CylinderWrapInput & {
  step: number;
  first: number;
  last: number;
  innerRadius: number;
  bend: (point: CylinderWrapVec3) => CylinderWrapVec3;
  /** Once around: the first and last strips overlap on purpose, and that overlap leaves the volume when they are joined. */
  fullCircle?: boolean;
}) => number[] | null;

export type CylinderWrapResult = {
  /** Triangles as a flat list, with the cylinder axis at x = z = 0 and the bottom at y = 0. */
  positions: number[];
  /** Diameter of the wall the body was laid on: the given one, or the one a full circle took from the body's length. */
  diameter: number;
  /** Radius the result is given for, width and depth of its box are twice this; an engraving reaches a little beyond it, see the overshoot. */
  outerRadius: number;
  /** Height of this body on the wall: the depth it had on the plate. */
  height: number;
  /** How much of the circle the body covers, in degrees. */
  arcDegrees: number;
  /** Centre of the body on the plate - or of all bodies wrapped together - before wrapping. */
  flatCenter: { x: number; z: number };
  /** Where the bottom of the wrapped body comes to stand. */
  flatBottom: number;
  /** Thickness on the plate, of the body or of all bodies wrapped together - how far they stand out of (or into) the wall. */
  thickness: number;
};

export type CylinderWrapError = "empty" | "invalidDiameter" | "tooWide" | "tooThick";

/** Angle between two cuts across the arc. Two degrees keep the chord within 0.02 mm up to 70 mm radius. */
export const CYLINDER_WRAP_STEP_DEGREES = 2;
const ON_PLANE_EPSILON = 1e-9;
/**
 * An engraving's outer skin reaches this far beyond the given diameter (#578). A cylinder is made of flat facets, 96 of them for
 * the kernel's, so its wall lies up to 0.03 mm inside the true circle between the corners, and the wrapped body's own facets are
 * cut differently. A hole that ended exactly on the wall left a hair-thin skin standing over parts of the letters.
 */
export const CYLINDER_WRAP_INWARD_OVERSHOOT_MM = 0.05;
/**
 * Share of its length by which a body wrapped once around runs past its start (Discussion #2383): ends that only touched
 * stayed two faces back to back, a slit a slicer may keep; overlapping a hair, the solid kernel joins them into one ring.
 */
export const CYLINDER_WRAP_FULL_CIRCLE_OVERLAP = 1e-4;

/** The diameter a body of this length goes once around, its ends overlapping a hair so they join. */
export function fullCircleWrapDiameter(length: number) {
  return (length * (1 - CYLINDER_WRAP_FULL_CIRCLE_OVERLAP)) / Math.PI;
}

/** The box of the points a mesh's faces use, or null for an empty one. */
export function meshWrapBounds(mesh: CylinderWrapInput): CylinderWrapBounds | null {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const face of mesh.faces) {
    for (const index of face) {
      const point = mesh.vertices[index];
      if (!point) return null;
      const [x, y, z] = point;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
  }
  return Number.isFinite(minX) && Number.isFinite(maxX)
    && Number.isFinite(minY) && Number.isFinite(maxY)
    && Number.isFinite(minZ) && Number.isFinite(maxZ)
    ? { minX, maxX, minY, maxY, minZ, maxZ }
    : null;
}

/** The box around several boxes. */
export function joinWrapBounds(boxes: readonly CylinderWrapBounds[]): CylinderWrapBounds | null {
  if (!boxes.length) return null;
  return boxes.reduce((a, b) => ({
    minX: Math.min(a.minX, b.minX), maxX: Math.max(a.maxX, b.maxX),
    minY: Math.min(a.minY, b.minY), maxY: Math.max(a.maxY, b.maxY),
    minZ: Math.min(a.minZ, b.minZ), maxZ: Math.max(a.maxZ, b.maxZ),
  }));
}

export function wrapMeshAroundCylinder(mesh: CylinderWrapInput, options: CylinderWrapOptions, bender?: CylinderWrapBender): CylinderWrapResult | { error: CylinderWrapError } {
  if (!mesh.faces.length || !mesh.vertices.length) return { error: "empty" };
  if (!options.fullCircle && !(Number.isFinite(options.diameter) && options.diameter > 0)) return { error: "invalidDiameter" };
  if (options.standing) return wrapStandingBody(mesh, options, bender);

  const own = meshWrapBounds(mesh);
  if (!own) return { error: "empty" };
  const { minX, maxX, minY, maxY, minZ, maxZ } = options.frame ?? own;
  const width = maxX - minX;
  const thickness = maxY - minY;
  const diameter = options.fullCircle ? fullCircleWrapDiameter(width) : options.diameter;
  const radius = diameter / 2;
  if (!Number.isFinite(radius) || radius <= 0) return { error: "invalidDiameter" };
  // Once around and no further: more would run the body into itself. A full circle overlaps its start on purpose.
  if (!options.fullCircle && width > 2 * Math.PI * radius * (1 + 1e-9)) return { error: "tooWide" };
  if (options.inward && thickness >= radius) return { error: "tooThick" };

  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const vertices: CylinderWrapVec3[] = mesh.vertices.map(([x, y, z]) => [x - centerX, y - minY, z - centerZ]);
  const step = radius * (CYLINDER_WRAP_STEP_DEGREES * Math.PI / 180);
  const first = Math.ceil((-width / 2) / step);
  const last = Math.floor((width / 2) / step);

  const innerRadius = options.inward ? radius - thickness : radius;
  // The inside of an engraving stays where it was; only its outside is pushed out by the overshoot.
  const stretch = options.inward && thickness > 0 ? (thickness + CYLINDER_WRAP_INWARD_OVERSHOOT_MM) / thickness : 1;
  const bend = ([x, y, z]: CylinderWrapVec3): CylinderWrapVec3 => {
    const angle = x / radius;
    const r = innerRadius + y * stretch;
    // The back edge on the plate (smallest z) becomes the top of the wall.
    return [r * Math.sin(angle), own.maxZ - centerZ - z, r * Math.cos(angle)];
  };
  let positions = bender?.({ vertices, faces: mesh.faces, step, first, last, innerRadius, bend, fullCircle: options.fullCircle }) ?? null;
  if (!positions) {
    positions = [];
    const faces = cutAcrossArc(vertices, mesh.faces, step, first, last);
    const bent = vertices.map(bend);
    for (const face of faces) for (const index of face) positions.push(...bent[index]);
  }

  return {
    positions,
    diameter,
    // How far this body reaches; wrapped together with others, a lower layer reaches less far than the topmost.
    outerRadius: innerRadius + (own.maxY - minY),
    height: own.maxZ - own.minZ,
    arcDegrees: (width / radius) * 180 / Math.PI,
    flatCenter: { x: centerX, z: centerZ },
    flatBottom: minY + (maxZ - own.maxZ),
    thickness,
  };
}

/**
 * A body that stands upright is laid down first - a turn about x by a quarter, which keeps the handedness: its depth
 * runs up from the plate as thickness (the front face is the outermost), and its height runs back to front, the top
 * towards the back, so the top is the top of the wall. After the wrap the position is read back in the upright frame.
 */
function wrapStandingBody(mesh: CylinderWrapInput, options: CylinderWrapOptions, bender?: CylinderWrapBender): CylinderWrapResult | { error: CylinderWrapError } {
  const laid: CylinderWrapVec3[] = mesh.vertices.map(([x, y, z]) => [x, z, -y]);
  const { frame } = options;
  const laidFrame = frame && { minX: frame.minX, maxX: frame.maxX, minY: frame.minZ, maxY: frame.maxZ, minZ: -frame.maxY, maxZ: -frame.minY };
  const result = wrapMeshAroundCylinder({ vertices: laid, faces: mesh.faces }, { ...options, standing: false, frame: laidFrame }, bender);
  if ("error" in result) return result;
  const own = meshWrapBounds(mesh)!;
  // Where the body stood (only points a face uses count, as in the flat wrap): its depth became the thickness, and its
  // bottom stays the bottom.
  return {
    ...result,
    flatCenter: { x: result.flatCenter.x, z: ((frame ?? own).minZ + (frame ?? own).maxZ) / 2 },
    flatBottom: own.minY,
  };
}

/**
 * Cuts every face by the planes x = k * step, k from first to last, in that order. Each face is cut
 * on its own, and only by the planes that lie across it: the same pieces as cutting the whole mesh plane
 * after plane, in the same order, without going over every face for each of up to 180 planes. The point
 * on an edge is made once per plane, so neighbouring faces share it. With `most`, null as soon as the pieces are more than that.
 */
export function cutAcrossArc(vertices: CylinderWrapVec3[], faces: readonly [number, number, number][], step: number, first: number, last: number): [number, number, number][];
export function cutAcrossArc(vertices: CylinderWrapVec3[], faces: readonly [number, number, number][], step: number, first: number, last: number, most: number): [number, number, number][] | null;
export function cutAcrossArc(vertices: CylinderWrapVec3[], faces: readonly [number, number, number][], step: number, first: number, last: number, most = Infinity) {
  const edgePoints = new Map<string, number>();
  const result: [number, number, number][] = [];
  const pieces: Array<{ face: [number, number, number]; from: number }> = [];
  for (let index = faces.length - 1; index >= 0; index -= 1) pieces.push({ face: [...faces[index]] as [number, number, number], from: first });
  while (pieces.length) {
    if (result.length + pieces.length > most) return null;
    const { face, from } = pieces.pop()!;
    const xs = face.map((index) => vertices[index][0]);
    // A plane further than this from the face cannot have its corners on both sides.
    const to = Math.min(last, Math.floor((Math.max(...xs) + ON_PLANE_EPSILON) / step) + 1);
    let k = Math.max(from, Math.ceil((Math.min(...xs) - ON_PLANE_EPSILON) / step) - 1);
    let split: [number, number, number][] | null = null;
    for (; k <= to; k += 1) {
      split = cutFace(vertices, face, k * step, edgePoints, k);
      if (split) break;
    }
    if (!split) {
      result.push(face);
      continue;
    }
    for (let index = split.length - 1; index >= 0; index -= 1) pieces.push({ face: split[index], from: k + 1 });
  }
  return result;
}

/** The pieces of a face that crosses the plane x = cut, or null when it does not cross it. */
function cutFace(vertices: CylinderWrapVec3[], face: [number, number, number], cut: number, edgePoints: Map<string, number>, plane: number): [number, number, number][] | null {
  const pointOnEdge = (a: number, b: number) => {
    const [i, j] = a < b ? [a, b] : [b, a];
    const key = `${plane}:${i}:${j}`;
    const known = edgePoints.get(key);
    if (known !== undefined) return known;
    const p = vertices[i];
    const q = vertices[j];
    const t = (cut - p[0]) / (q[0] - p[0]);
    vertices.push([cut, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]);
    edgePoints.set(key, vertices.length - 1);
    return vertices.length - 1;
  };
  const side = (index: number) => {
    const offset = vertices[index][0] - cut;
    return Math.abs(offset) <= ON_PLANE_EPSILON ? 0 : Math.sign(offset);
  };

  const sides = face.map(side);
  if (!(sides.some((s) => s > 0) && sides.some((s) => s < 0))) return null;
  const zero = sides.indexOf(0);
  if (zero >= 0) {
    // One corner on the plane, the other two on either side: halve the opposite edge.
    const a = face[zero];
    const b = face[(zero + 1) % 3];
    const c = face[(zero + 2) % 3];
    const m = pointOnEdge(b, c);
    return [[a, b, m], [a, m, c]];
  }
  // One corner alone on its side: it keeps a triangle, the other two a quad.
  const lone = sides.findIndex((s, index) => sides.filter((other) => other === s).length === 1 && index >= 0);
  const a = face[lone];
  const b = face[(lone + 1) % 3];
  const c = face[(lone + 2) % 3];
  const ab = pointOnEdge(a, b);
  const ca = pointOnEdge(c, a);
  return [[a, ab, ca], [ab, b, c], [ab, c, ca]];
}

/**
 * The same cut strip by strip: a face that n planes cross becomes at most 2n + 1 pieces, all with their corners on the edges of
 * the face. The cut above goes on cutting its own pieces plane after plane, so theirs grow with the square of n: a plate with many
 * holes has triangles along its whole edge, and its 43,212 became 867,340 instead of 110,892.
 */
export function cutAcrossArcByStrips(vertices: CylinderWrapVec3[], faces: readonly [number, number, number][], step: number, first: number, last: number) {
  const edgePoints = new Map<string, number>();
  const result: [number, number, number][] = [];
  const pointOnEdge = (a: number, b: number, plane: number) => {
    const [i, j] = a < b ? [a, b] : [b, a];
    const key = `${plane}:${i}:${j}`;
    const known = edgePoints.get(key);
    if (known !== undefined) return known;
    const p = vertices[i];
    const q = vertices[j];
    const cut = plane * step;
    const t = (cut - p[0]) / (q[0] - p[0]);
    vertices.push([cut, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]);
    edgePoints.set(key, vertices.length - 1);
    return vertices.length - 1;
  };
  for (const face of faces) {
    const xs = face.map((index) => vertices[index][0]);
    const low = xs.indexOf(Math.min(...xs));
    const high = xs.lastIndexOf(Math.max(...xs));
    // The planes with a corner on each side of them.
    let from = Math.max(first, Math.ceil((xs[low] - ON_PLANE_EPSILON) / step));
    while (from * step - xs[low] <= ON_PLANE_EPSILON) from += 1;
    let to = Math.min(last, Math.floor((xs[high] + ON_PLANE_EPSILON) / step));
    while (xs[high] - to * step <= ON_PLANE_EPSILON) to -= 1;
    if (low === high || from > to) {
      result.push(face);
      continue;
    }
    /** The points from the lowest to the highest corner on one side of the face, a list for each strip; neighbours share the point on the cut. */
    const side = (direction: 1 | 2) => {
      const strips: number[][] = [[face[low]]];
      let plane = from;
      for (let at = low; at !== high;) {
        const next = (at + direction) % 3;
        for (; plane <= to && plane * step < xs[next] - ON_PLANE_EPSILON; plane += 1) {
          const point = pointOnEdge(face[at], face[next], plane);
          strips[strips.length - 1].push(point);
          strips.push([point]);
        }
        strips[strips.length - 1].push(face[next]);
        // A corner on a plane is the point of that cut.
        if (plane <= to && plane * step <= xs[next] + ON_PLANE_EPSILON) {
          strips.push([face[next]]);
          plane += 1;
        }
        at = next;
      }
      return strips;
    };
    const ahead = side(1);
    const back = side(2);
    for (let strip = 0; strip < ahead.length; strip += 1) {
      const outline = [...ahead[strip], ...back[strip].reverse()].filter((point, index, all) => point !== all[(index + 1) % all.length]);
      // From the corner of the face inside the strip, if there is one, so no piece is thinner than it has to be.
      const start = Math.max(0, outline.findIndex((point) => point === face[3 - low - high]));
      for (let index = 1; index + 1 < outline.length; index += 1) result.push([outline[start], outline[(start + index) % outline.length], outline[(start + index + 1) % outline.length]]);
    }
  }
  return result;
}
