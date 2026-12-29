import * as THREE from "three";

/*
 * The trapezohedron (Discussion #2741, flat ends #3182): an n-gonal trapezohedron with 2n flat kite faces
 * and 2n + 2 corners, optionally truncated flat at the top and/or bottom.
 * Two tips sit on the upright axis (y = 0 and y = height); 2n corners lie round the middle at angles k * pi / n,
 * alternating above and below the middle plane by h = H * tan(pi / (2n))^2 where H = height / 2.
 * That offset makes every kite strictly planar, and it stays planar when width, depth and height are scaled
 * independently.
 *
 * Flattening an end (0 to 100%) cuts its tip off with a horizontal plane between the tip (0%) and that end's
 * equatorial zigzag corners (100%), then rescales vertically so the finished body still fills [0, height]
 * (matching pyramid, cone, curved cone and gemstone). Because the cut never goes past the equatorial corners,
 * all 2n belt corners remain intact, the footprint always fills [-width / 2, width / 2] x [-depth / 2, depth / 2]
 * with centre (0, 0), every side face stays strictly planar (a 5-gon for 0 < flat < 100, a triangle at 100),
 * and cutting both ends to 100% forms an exact n-gonal antiprism.
 *
 * House rule: the body fills its frame exactly. For odd n, sin(k * pi / n) reaches cos(pi / (2n)) < 1 along z,
 * so the equatorial corners are scaled to fill [-width / 2, width / 2] x [-depth / 2, depth / 2]. Because every
 * equatorial corner has its opposite at angle + pi, the centre of the footprint always sits at (0, 0).
 *
 * With 3 sides and height / width = 3 / (2 * sqrt(2)) (~1.0607) on a regular footprint, the body is a cube
 * standing on its corner.
 *
 * The display mesh, boolean mesh and exact CAD solid (cadProfileExtrusion.ts / cadProfileSolid.ts) all read
 * their corners and planar faces from here.
 */

export const MIN_TRAPEZOHEDRON_SIDES = 3;
export const MAX_TRAPEZOHEDRON_SIDES = 24;
export const DEFAULT_TRAPEZOHEDRON_SIDES = 5;

/** Flat-end cut percentage (0 = sharp tip, 100 = cut to the equatorial zigzag corners). */
export const MIN_TRAPEZOHEDRON_FLAT = 0;
export const MAX_TRAPEZOHEDRON_FLAT = 100;
export const DEFAULT_TRAPEZOHEDRON_FLAT = 0;
/** Values within 0.1% of an endpoint snap to 0 or 100 to avoid microscopic sliver edges in CAD sewing. */
const TRAPEZOHEDRON_FLAT_SNAP = 0.1;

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

/** Clamp a flat-end percentage to [0, 100], snapping tiny slivers at the endpoints to 0 or 100. */
export function normalizeTrapezohedronFlat(value: number | undefined): number {
  if (!Number.isFinite(value)) return DEFAULT_TRAPEZOHEDRON_FLAT;
  const clamped = Math.min(MAX_TRAPEZOHEDRON_FLAT, Math.max(MIN_TRAPEZOHEDRON_FLAT, value as number));
  if (clamped < TRAPEZOHEDRON_FLAT_SNAP) return MIN_TRAPEZOHEDRON_FLAT;
  if (clamped > MAX_TRAPEZOHEDRON_FLAT - TRAPEZOHEDRON_FLAT_SNAP) return MAX_TRAPEZOHEDRON_FLAT;
  return Math.round(clamped * 100) / 100;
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
 * The corners and outward-facing planar faces (CCW from outside) of the trapezohedron standing from
 * y = 0 to y = height, centred on x and z. With topFlat = 0 and bottomFlat = 0 it has 2n + 2 corners
 * and 2n kite faces; flattening an end replaces its tip with a horizontal n-gon cap and turns its
 * adjacent kites into 5-gons (0 < flat < 100) or triangles (flat = 100).
 */
export function trapezohedronData(
  width: number,
  height: number,
  depth: number,
  sides: number | undefined = DEFAULT_TRAPEZOHEDRON_SIDES,
  topFlat: number | undefined = DEFAULT_TRAPEZOHEDRON_FLAT,
  bottomFlat: number | undefined = DEFAULT_TRAPEZOHEDRON_FLAT,
): {
  sides: number;
  vertices: TrapezohedronPoint[];
  faces: number[][];
} {
  const n = normalizeTrapezohedronSides(sides);
  const safeWidth = Math.max(0.01, Number.isFinite(width) ? width : DEFAULT_TRAPEZOHEDRON_WIDTH);
  const safeHeight = Math.max(0.01, Number.isFinite(height) ? height : DEFAULT_TRAPEZOHEDRON_HEIGHT);
  const safeDepth = Math.max(0.01, Number.isFinite(depth) ? depth : DEFAULT_TRAPEZOHEDRON_WIDTH);
  const topFrac = normalizeTrapezohedronFlat(topFlat) / 100;
  const bottomFrac = normalizeTrapezohedronFlat(bottomFlat) / 100;

  const aspect = trapezohedronAspect(n);
  const rx = safeWidth / aspect.width;
  const rz = safeDepth / aspect.depth;
  const tanHalf = Math.tan(Math.PI / (2 * n));
  const alpha = tanHalf * tanHalf;

  const ringCount = 2 * n;
  const vertices: TrapezohedronPoint[] = [];
  let upperY: number;
  let lowerY: number;
  if (topFrac <= 0 && bottomFrac <= 0) {
    // Keep exact 1.217.0 float64 belt heights so designs saved without flat fields stay bit-identical.
    const halfHeight = safeHeight / 2;
    const offsetY = halfHeight * tanHalf * tanHalf;
    upperY = halfHeight + offsetY;
    lowerY = halfHeight - offsetY;
  } else {
    // Normalized vertical coordinates in [-1, 1] before rescaling to [0, safeHeight].
    const yTop = 1 - topFrac * (1 - alpha);
    const yBottom = -1 + bottomFrac * (1 - alpha);
    const ySpan = yTop - yBottom;
    const mapY = (yn: number) => (safeHeight * (yn - yBottom)) / ySpan;
    upperY = topFrac >= 1 ? safeHeight : mapY(alpha);
    lowerY = bottomFrac >= 1 ? 0 : mapY(-alpha);
  }

  // 0 .. 2n - 1: equatorial ring, even k above the middle plane, odd k below.
  for (let k = 0; k < ringCount; k += 1) {
    const angle = (k * Math.PI) / n;
    const x = Math.cos(angle) * rx;
    const z = Math.sin(angle) * rz;
    const y = k % 2 === 0 ? upperY : lowerY;
    vertices.push({ x, y, z });
  }

  let topIndex = -1;
  const topRing: number[] = [];
  if (topFrac <= 0) {
    topIndex = vertices.length;
    vertices.push({ x: 0, y: safeHeight, z: 0 });
  } else if (topFrac < 1) {
    for (let j = 0; j < n; j += 1) {
      const angle = (2 * j * Math.PI) / n;
      topRing.push(vertices.length);
      vertices.push({ x: Math.cos(angle) * rx * topFrac, y: safeHeight, z: Math.sin(angle) * rz * topFrac });
    }
  } else {
    for (let j = 0; j < n; j += 1) topRing.push(2 * j);
  }

  let bottomIndex = -1;
  const bottomRing: number[] = [];
  if (bottomFrac <= 0) {
    bottomIndex = vertices.length;
    vertices.push({ x: 0, y: 0, z: 0 });
  } else if (bottomFrac < 1) {
    for (let j = 0; j < n; j += 1) {
      const angle = ((2 * j + 1) * Math.PI) / n;
      bottomRing.push(vertices.length);
      vertices.push({ x: Math.cos(angle) * rx * bottomFrac, y: 0, z: Math.sin(angle) * rz * bottomFrac });
    }
  } else {
    for (let j = 0; j < n; j += 1) bottomRing.push(2 * j + 1);
  }

  const faces: number[][] = [];
  // Upper n faces: kites (topFrac = 0), pentagons (0 < topFrac < 1), or triangles (topFrac = 1).
  for (let k = 1; k < ringCount; k += 2) {
    const prev = (k - 1 + ringCount) % ringCount;
    const next = (k + 1) % ringCount;
    if (topFrac <= 0) {
      faces.push([topIndex, next, k, prev]);
    } else if (topFrac < 1) {
      faces.push([topRing[next / 2], next, k, prev, topRing[prev / 2]]);
    } else {
      faces.push([next, k, prev]);
    }
  }
  // Lower n faces: kites (bottomFrac = 0), pentagons (0 < bottomFrac < 1), or triangles (bottomFrac = 1).
  for (let k = 0; k < ringCount; k += 2) {
    const prev = (k - 1 + ringCount) % ringCount;
    const next = (k + 1) % ringCount;
    if (bottomFrac <= 0) {
      faces.push([bottomIndex, prev, k, next]);
    } else if (bottomFrac < 1) {
      faces.push([bottomRing[(prev - 1) / 2], prev, k, next, bottomRing[(next - 1) / 2]]);
    } else {
      faces.push([prev, k, next]);
    }
  }

  // Flat top cap (CCW looking from +y: decreasing angle order).
  if (topFrac > 0) {
    const cap: number[] = [topRing[0]];
    for (let j = n - 1; j >= 1; j -= 1) cap.push(topRing[j]);
    faces.push(cap);
  }
  // Flat bottom cap (CCW looking from -y: increasing angle order).
  if (bottomFrac > 0) {
    faces.push([...bottomRing]);
  }

  return { sides: n, vertices, faces };
}

/** The planar faces as point loops, for the exact CAD solid (cadProfileExtrusion.ts). */
export function trapezohedronFaces(
  width: number,
  height: number,
  depth: number,
  sides: number | undefined = DEFAULT_TRAPEZOHEDRON_SIDES,
  topFlat: number | undefined = DEFAULT_TRAPEZOHEDRON_FLAT,
  bottomFlat: number | undefined = DEFAULT_TRAPEZOHEDRON_FLAT,
): TrapezohedronPoint[][] {
  const { vertices, faces } = trapezohedronData(width, height, depth, sides, topFlat, bottomFlat);
  return faces.map((face) => face.map((index) => vertices[index]));
}

/**
 * Display and boolean mesh for the trapezohedron: non-indexed with flat face normals so every face
 * is shaded flat and each convex polygon is fanned cleanly from its first corner.
 */
export function createTrapezohedronGeometry(
  width: number,
  height: number,
  depth: number,
  sides: number | undefined = DEFAULT_TRAPEZOHEDRON_SIDES,
  topFlat: number | undefined = DEFAULT_TRAPEZOHEDRON_FLAT,
  bottomFlat: number | undefined = DEFAULT_TRAPEZOHEDRON_FLAT,
): THREE.BufferGeometry {
  const { vertices, faces } = trapezohedronData(width, height, depth, sides, topFlat, bottomFlat);
  let triangleCount = 0;
  for (const face of faces) triangleCount += face.length - 2;
  const positions = new Float32Array(triangleCount * 3 * 3);
  let cursor = 0;
  const push = (point: TrapezohedronPoint) => {
    positions[cursor] = point.x;
    positions[cursor + 1] = point.y;
    positions[cursor + 2] = point.z;
    cursor += 3;
  };
  for (const face of faces) {
    const origin = vertices[face[0]];
    for (let i = 1; i + 1 < face.length; i += 1) {
      push(origin);
      push(vertices[face[i]]);
      push(vertices[face[i + 1]]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
