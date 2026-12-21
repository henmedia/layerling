import * as THREE from "three";

/*
 * The trapezohedron (Discussion #2741): an n-gonal trapezohedron with 2n flat kite faces and 2n + 2 corners.
 * Two tips sit on the upright axis (y = 0 and y = height); 2n corners lie round the middle at angles k * pi / n,
 * alternating above and below the middle plane by h = H * tan(pi / (2n))^2 where H = height / 2.
 * That offset makes every kite strictly planar, and it stays planar when width, depth and height are scaled
 * independently.
 *
 * House rule: the body fills its frame exactly. For odd n, sin(k * pi / n) reaches cos(pi / (2n)) < 1 along z,
 * so the equatorial corners are scaled to fill [-width / 2, width / 2] x [-depth / 2, depth / 2]. Because every
 * equatorial corner has its opposite at angle + pi, the centre of the footprint always sits at (0, 0).
 *
 * With 3 sides and height / width = 3 / (2 * sqrt(2)) (~1.0607) on a regular footprint, the body is a cube
 * standing on its corner.
 *
 * The display mesh, boolean mesh and exact CAD solid (cadProfileExtrusion.ts / cadProfileSolid.ts) all read
 * their corners and kite faces from here.
 */

export const MIN_TRAPEZOHEDRON_SIDES = 3;
export const MAX_TRAPEZOHEDRON_SIDES = 24;
export const DEFAULT_TRAPEZOHEDRON_SIDES = 5;

/** Default width in mm (about 20 mm, like a ten-sided die). */
export const DEFAULT_TRAPEZOHEDRON_WIDTH = 20;
/** Default height in mm (matches the proportion of a ten-sided die at 20 mm width). */
export const DEFAULT_TRAPEZOHEDRON_HEIGHT = 20;

/** Exact height / width ratio at which a 3-sided regular trapezohedron is a cube standing on its corner. */
export const TRAPEZOHEDRON_CUBE_HEIGHT_RATIO = 3 / (2 * Math.SQRT2);

export type TrapezohedronPoint = { x: number; y: number; z: number };

/** Clamp and round the side count to an integer in [3, 24], defaulting to 5. */
export function normalizeTrapezohedronSides(value: number | undefined): number {
  if (!Number.isFinite(value)) return DEFAULT_TRAPEZOHEDRON_SIDES;
  return Math.min(MAX_TRAPEZOHEDRON_SIDES, Math.max(MIN_TRAPEZOHEDRON_SIDES, Math.round(value as number)));
}

/**
 * Width and depth of a unit-circumradius trapezohedron's footprint.
 * Along x the corners always reach +/-1 (at k = 0 and k = n). Along z they reach +/-1 for even n,
 * and +/-cos(pi / (2n)) for odd n.
 */
export function trapezohedronAspect(sides: number | undefined): { width: number; depth: number } {
  const n = normalizeTrapezohedronSides(sides);
  return {
    width: 2,
    depth: n % 2 === 0 ? 2 : 2 * Math.cos(Math.PI / (2 * n)),
  };
}

/** Default dimensions for a new trapezohedron (regular footprint at default sides). */
export function trapezohedronDefaultDimensions(sides: number | undefined = DEFAULT_TRAPEZOHEDRON_SIDES) {
  const aspect = trapezohedronAspect(sides);
  const width = DEFAULT_TRAPEZOHEDRON_WIDTH;
  const depth = (width * aspect.depth) / aspect.width;
  return { width, depth, height: DEFAULT_TRAPEZOHEDRON_HEIGHT };
}

/**
 * New width and depth when the side count changes: keeps a regular trapezohedron regular
 * and preserves the stretch of a stretched one.
 */
export function trapezohedronSizeForSides(
  currentSides: number | undefined,
  nextSides: number | undefined,
  width: number,
  depth: number,
  minSize = 0.01,
) {
  const current = trapezohedronAspect(currentSides);
  const next = trapezohedronAspect(nextSides);
  return {
    width: Math.max(minSize, (width / current.width) * next.width),
    depth: Math.max(minSize, (depth / current.depth) * next.depth),
  };
}

/**
 * The 2n + 2 corners and 2n outward-facing planar kite faces (each 4 corner indices, CCW from outside)
 * of the trapezohedron standing from y = 0 to y = height, centred on x and z.
 */
export function trapezohedronData(
  width: number,
  height: number,
  depth: number,
  sides: number | undefined = DEFAULT_TRAPEZOHEDRON_SIDES,
): {
  sides: number;
  vertices: TrapezohedronPoint[];
  faces: Array<[number, number, number, number]>;
} {
  const n = normalizeTrapezohedronSides(sides);
  const safeWidth = Math.max(0.01, Number.isFinite(width) ? width : DEFAULT_TRAPEZOHEDRON_WIDTH);
  const safeHeight = Math.max(0.01, Number.isFinite(height) ? height : DEFAULT_TRAPEZOHEDRON_HEIGHT);
  const safeDepth = Math.max(0.01, Number.isFinite(depth) ? depth : DEFAULT_TRAPEZOHEDRON_WIDTH);

  const aspect = trapezohedronAspect(n);
  const rx = safeWidth / aspect.width;
  const rz = safeDepth / aspect.depth;
  const halfHeight = safeHeight / 2;
  const t = Math.tan(Math.PI / (2 * n));
  const offsetY = halfHeight * t * t;

  const ringCount = 2 * n;
  const vertices: TrapezohedronPoint[] = [];
  // 0 .. 2n - 1: equatorial ring, even k above the middle plane, odd k below.
  for (let k = 0; k < ringCount; k += 1) {
    const angle = (k * Math.PI) / n;
    const x = Math.cos(angle) * rx;
    const z = Math.sin(angle) * rz;
    const y = halfHeight + (k % 2 === 0 ? offsetY : -offsetY);
    vertices.push({ x, y, z });
  }
  const topIndex = ringCount;
  const bottomIndex = ringCount + 1;
  vertices.push({ x: 0, y: safeHeight, z: 0 });
  vertices.push({ x: 0, y: 0, z: 0 });

  const faces: Array<[number, number, number, number]> = [];
  // Upper n kites: from top tip over an upper corner, down to the odd lower corner, back up to the other upper corner.
  for (let k = 1; k < ringCount; k += 2) {
    const prev = (k - 1 + ringCount) % ringCount;
    const next = (k + 1) % ringCount;
    faces.push([topIndex, next, k, prev]);
  }
  // Lower n kites: from bottom tip up to a lower corner, to the even upper corner, down to the other lower corner.
  for (let k = 0; k < ringCount; k += 2) {
    const prev = (k - 1 + ringCount) % ringCount;
    const next = (k + 1) % ringCount;
    faces.push([bottomIndex, prev, k, next]);
  }

  return { sides: n, vertices, faces };
}

/** The 2n planar kite faces as point loops, for the exact CAD solid (cadProfileExtrusion.ts). */
export function trapezohedronFaces(
  width: number,
  height: number,
  depth: number,
  sides: number | undefined = DEFAULT_TRAPEZOHEDRON_SIDES,
): TrapezohedronPoint[][] {
  const { vertices, faces } = trapezohedronData(width, height, depth, sides);
  return faces.map((face) => face.map((index) => vertices[index]));
}

/**
 * Display and boolean mesh for the trapezohedron: non-indexed with flat face normals so every kite
 * is shaded flat and the triangulation splits each kite cleanly along its symmetry diagonal.
 */
export function createTrapezohedronGeometry(
  width: number,
  height: number,
  depth: number,
  sides: number | undefined = DEFAULT_TRAPEZOHEDRON_SIDES,
): THREE.BufferGeometry {
  const { vertices, faces } = trapezohedronData(width, height, depth, sides);
  const positions = new Float32Array(faces.length * 2 * 3 * 3);
  let cursor = 0;
  const push = (point: TrapezohedronPoint) => {
    positions[cursor] = point.x;
    positions[cursor + 1] = point.y;
    positions[cursor + 2] = point.z;
    cursor += 3;
  };
  for (const [a, b, c, d] of faces) {
    // Split along a -> c (tip to opposite equatorial corner) for symmetric triangles.
    push(vertices[a]);
    push(vertices[b]);
    push(vertices[c]);
    push(vertices[a]);
    push(vertices[c]);
    push(vertices[d]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
