import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";

export const DEFAULT_ROUNDED_BOX_WIDTH = 40;
export const DEFAULT_ROUNDED_BOX_DEPTH = 30;
export const DEFAULT_ROUNDED_BOX_HEIGHT = 20;
export const DEFAULT_ROUNDED_BOX_CORNER_FILLET = 5;
export const DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET = 0;
export const DEFAULT_ROUNDED_BOX_QUALITY = 8;

// 1 is a chamfered corner: one straight piece instead of the arc (#239).
export const MIN_ROUNDED_BOX_QUALITY = 1;
export const MAX_ROUNDED_BOX_QUALITY = 32;

export function normalizeCornerFillet(val: unknown, maxFillet = 50): number {
  const n = typeof val === "number" && Number.isFinite(val) ? val : DEFAULT_ROUNDED_BOX_CORNER_FILLET;
  return Math.max(0, Math.min(maxFillet, Math.round(n * 100) / 100));
}

export function normalizeTopBottomFillet(val: unknown, maxFillet = 50): number {
  const n = typeof val === "number" && Number.isFinite(val) ? val : DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET;
  return Math.max(0, Math.min(maxFillet, Math.round(n * 100) / 100));
}

/**
 * The four corners' own radii, seen from above in reading order: back left, back right, front right, front left
 * (the back is the small z). Each is 0 up to half the shorter side, so any two neighbours always fit.
 * Missing or malformed means the corners share cornerFillet.
 */
export type CornerFillets = [number, number, number, number];

/** Where each of the four own radii's corners lies, as the sign of its x and z (the back is the small z): back left, back right, front right, front left. */
export const CORNER_SIGNS = [{ sx: -1, sz: -1 }, { sx: 1, sz: -1 }, { sx: 1, sz: 1 }, { sx: -1, sz: 1 }] as const;

export function normalizeCornerFillets(value: unknown, maxFillet = 50): CornerFillets | undefined {
  if (!Array.isArray(value) || value.length !== 4) return undefined;
  if (!value.every((entry) => typeof entry === "number" && Number.isFinite(entry))) return undefined;
  return value.map((entry) => normalizeCornerFillet(entry, maxFillet)) as CornerFillets;
}

/**
 * What a drag on a corner radius dot changes (the dot on the top's edge where a corner's rounding starts, like the corner dot in Inkscape).
 * `delta` is how far the dot was pulled along the top's back edge in mm, in the direction of +x on the screen's frame.
 * The shared radius has its dot on the back right corner, so pulling towards +x shrinks it. With own radii (flat top and bottom only)
 * each corner has a dot, `index` its place (back left, back right, front right, front left); a left corner's radius grows when pulled towards +x.
 * A plain Box has no rounding to start from: its first pull turns it into a Rounded box with flat top and bottom,
 * so the body keeps its shape, only the corners round. Any other shape only changes its radius.
 */
export function cornerRadiusDragPatch(
  start: { kind: string; width?: number; depth?: number; size: number; cornerFillet?: number; cornerFillets?: unknown },
  delta: number,
  index?: number,
): { kind?: "roundedBox"; cornerFillet?: number; cornerFillets?: CornerFillets; topBottomFillet?: number } {
  const largest = Math.min(start.width ?? start.size, start.depth ?? start.size) / 2;
  const own = index === undefined ? undefined : normalizeCornerFillets(start.cornerFillets, largest);
  if (own && index !== undefined && CORNER_SIGNS[index]) {
    const next = Math.round(Math.max(0, Math.min(largest, own[index] - CORNER_SIGNS[index].sx * delta)) * 1e2) / 1e2;
    return { cornerFillets: own.map((radius, at) => (at === index ? next : radius)) as CornerFillets };
  }
  const plainBox = start.kind === "box";
  const startRadius = plainBox ? 0 : normalizeCornerFillet(start.cornerFillet ?? DEFAULT_ROUNDED_BOX_CORNER_FILLET, largest);
  const cornerFillet = Math.round(Math.max(0, Math.min(largest, startRadius - delta)) * 1e2) / 1e2;
  return plainBox ? { kind: "roundedBox", cornerFillet, topBottomFillet: 0 } : { cornerFillet };
}

/**
 * The edge dot (the corner dot's partner): on the front, where the rounding of the top edges starts, dragged up and
 * down by `delta` mm. Pulled down the rounding grows. It sets the top's rounding, which the bottom shares unless it
 * has one of its own (bottomFillet). A plain Box's first pull turns it into a Rounded box with sharp corners.
 */
export function endRadiusDragPatch(
  start: { kind: string; width?: number; depth?: number; size: number; height: number; topBottomFillet?: number; bottomFillet?: number },
  delta: number,
): { kind?: "roundedBox"; cornerFillet?: number; topBottomFillet: number } {
  const plainBox = start.kind === "box";
  const [top, bottom] = plainBox ? [0, 0] : normalizeEndFillets(start.topBottomFillet ?? DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET, start.bottomFillet, start.height);
  const own = !plainBox && start.bottomFillet !== undefined && start.bottomFillet !== null;
  // No further than the end the Rounded box draws: half the height when the two share, the height less the bottom's otherwise.
  const largest = own ? Math.max(0, start.height - bottom) : start.height / 2;
  const next = Math.round(Math.max(0, Math.min(largest, top - delta)) * 1e2) / 1e2;
  return plainBox ? { kind: "roundedBox", cornerFillet: 0, topBottomFillet: next } : { topBottomFillet: next };
}

/**
 * The rounding of the top and of the bottom edges, in mm: `[top, bottom]`. A missing `bottomFillet` means the bottom
 * is rounded like the top (one shared value, each up to half the height, as it always was). With an own bottom the
 * two may not meet: the top is at most the height less the bottom, so one end can be rounded far more than the other.
 */
export function normalizeEndFillets(topBottomFillet: unknown, bottomFillet: unknown, height: number): [number, number] {
  const safeHeight = Math.max(0, Number.isFinite(height) ? height : 0);
  if (bottomFillet === undefined || bottomFillet === null) {
    const shared = normalizeTopBottomFillet(topBottomFillet, safeHeight / 2);
    return [shared, shared];
  }
  const bottom = normalizeTopBottomFillet(bottomFillet, safeHeight);
  const top = normalizeTopBottomFillet(topBottomFillet, Math.max(0, safeHeight - bottom));
  return [top, bottom];
}

export function normalizeRoundedBoxQuality(val: unknown): number {
  const n = typeof val === "number" && Number.isFinite(val) ? Math.round(val) : DEFAULT_ROUNDED_BOX_QUALITY;
  return Math.max(MIN_ROUNDED_BOX_QUALITY, Math.min(MAX_ROUNDED_BOX_QUALITY, n));
}

export type RoundedBoxGeometryOptions = {
  width: number;
  depth: number;
  height: number;
  cornerFillet?: number;
  /** Own radius for each corner (flat top and bottom only); wins over cornerFillet. */
  cornerFillets?: CornerFillets;
  topBottomFillet?: number;
  /** Own rounding of the bottom edges; missing means the same as topBottomFillet. */
  bottomFillet?: number;
  roundedBoxQuality?: number;
};

type Point2D = { x: number; z: number };

/**
 * Erzeugt die 2D-Perimeterkontur eines abgerundeten Rechtecks im Uhrzeigersinn (CCW von oben betrachtet).
 */
export function buildRoundedRectContour(
  width: number,
  depth: number,
  cornerFillet: number,
  quality: number,
  cornerFillets?: CornerFillets,
): Point2D[] {
  const safeW = Math.max(0.01, Number.isFinite(width) ? width : DEFAULT_ROUNDED_BOX_WIDTH);
  const safeD = Math.max(0.01, Number.isFinite(depth) ? depth : DEFAULT_ROUNDED_BOX_DEPTH);
  const maxR = Math.min(safeW / 2, safeD / 2);
  const r = Math.max(0, Math.min(maxR, Number.isFinite(cornerFillet) ? cornerFillet : 0));
  const q = normalizeRoundedBoxQuality(quality);
  // Per corner, in the order of the quadrants below: front right (+x, +z), front left, back left, back right.
  const own = cornerFillets ? normalizeCornerFillets(cornerFillets, maxR) : undefined;
  const radii = own ? [own[2], own[3], own[0], own[1]] : [r, r, r, r];

  if (radii.every((radius) => radius <= 1e-5)) {
    const hw = safeW / 2;
    const hd = safeD / 2;
    return [
      { x: hw, z: -hd },
      { x: hw, z: hd },
      { x: -hw, z: hd },
      { x: -hw, z: -hd },
    ];
  }

  const pts: Point2D[] = [];
  // Quadrant k: the corner's arc from angle k * 90 to (k + 1) * 90 degrees around its own centre.
  const signs = [{ x: 1, z: 1 }, { x: -1, z: 1 }, { x: -1, z: -1 }, { x: 1, z: -1 }];
  for (let k = 0; k < 4; k += 1) {
    const radius = radii[k];
    const cx = signs[k].x * (safeW / 2 - radius);
    const cz = signs[k].z * (safeD / 2 - radius);
    for (let i = 0; i <= q; i += 1) {
      // Written as the four quadrants were, so a box with one radius keeps its outline to the last digit.
      const a = (Math.PI / 2) * k + (i / q) * (Math.PI / 2);
      pts.push({ x: cx + radius * Math.cos(a), z: cz + radius * Math.sin(a) });
    }
  }

  // Konsekutive Duplikate filtern
  const clean: Point2D[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    const curr = pts[i];
    const prev = clean[clean.length - 1];
    if (!prev || Math.hypot(curr.x - prev.x, curr.z - prev.z) > 1e-5) {
      clean.push(curr);
    }
  }
  if (clean.length > 2) {
    const first = clean[0];
    const last = clean[clean.length - 1];
    if (Math.hypot(first.x - last.x, first.z - last.z) < 1e-5) {
      clean.pop();
    }
  }

  return clean;
}

/**
 * Erzeugt einen extrudierten Quader mit 4 verrundeten Ecken (flacher Boden und Deckel).
 */
function createExtrudedRoundedBox(
  width: number,
  depth: number,
  height: number,
  cornerFillet: number,
  quality: number,
  cornerFillets?: CornerFillets,
): THREE.BufferGeometry {
  const contour = buildRoundedRectContour(width, depth, cornerFillet, quality, cornerFillets);
  const n = contour.length;

  const shapeVecs = contour.map((p) => new THREE.Vector2(p.x, p.z));
  const triIndices = THREE.ShapeUtils.triangulateShape(shapeVecs, []);

  const vertices: number[] = [];

  // Boden: y = 0, Normal (0, -1, 0).
  // shapeVecs triangulated in (x, z) has negative Y component with (p0, p1, p2).
  for (const tri of triIndices) {
    const [i0, i1, i2] = tri;
    const p0 = contour[i0];
    const p1 = contour[i1];
    const p2 = contour[i2];
    vertices.push(p0.x, 0, p0.z);
    vertices.push(p1.x, 0, p1.z);
    vertices.push(p2.x, 0, p2.z);
  }

  // Deckel: y = height, Normal (0, 1, 0).
  // Reverse order (p0, p2, p1) for positive Y component.
  for (const tri of triIndices) {
    const [i0, i1, i2] = tri;
    const p0 = contour[i0];
    const p1 = contour[i1];
    const p2 = contour[i2];
    vertices.push(p0.x, height, p0.z);
    vertices.push(p2.x, height, p2.z);
    vertices.push(p1.x, height, p1.z);
  }

  // Seitenwände: Quads zwischen y=0 und y=height mit Normalen nach außen
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    const pi = contour[i];
    const pj = contour[j];

    // Dreieck 1
    vertices.push(pi.x, 0, pi.z);
    vertices.push(pj.x, height, pj.z);
    vertices.push(pj.x, 0, pj.z);

    // Dreieck 2
    vertices.push(pi.x, 0, pi.z);
    vertices.push(pi.x, height, pi.z);
    vertices.push(pj.x, height, pj.z);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();

  const creased = toCreasedNormals(geometry, THREE.MathUtils.degToRad(30));
  geometry.dispose();

  creased.computeBoundingBox();
  creased.computeBoundingSphere();
  return creased;
}

/**
 * A box with its top or bottom edges rounded, drawn as rings one above the other: at every step of an end's
 * quarter arc the outline moves in by `inset`, and the corner radius shrinks by as much (the outline set in
 * is the same rounded rectangle with a smaller radius, sharp once the inset passes the corner radius). So the
 * top and bottom rounds are true quarter circles of their own radius whatever the corner radius is - also with
 * sharp upright edges - and the rings are what the exact body's top round cuts (tests/e2e/roundedBoxEnds).
 *
 * Quality 1 is the flat chamfer (#239): one ring where an end's chamfer starts and one at the end, so each
 * of the twelve edges is one flat piece, 45 degrees at the top and bottom edges.
 *
 * An end rounded further than half the shorter side is drawn in only that far: its arc becomes that much of an ellipse.
 */
function createLayeredRoundedBox(
  width: number,
  depth: number,
  height: number,
  rc: number,
  rtop: number,
  rbottom: number,
  q: number,
): THREE.BufferGeometry {
  type RingPoint = { x: number; y: number; z: number };
  type Slice = { y: number; inset: number };

  const halfW = width / 2;
  const halfD = depth / 2;
  const maxInset = Math.min(halfW, halfD);
  const insetTop = Math.min(rtop, maxInset);
  const insetBottom = Math.min(rbottom, maxInset);
  // A quarter arc has twice the pieces of the quality, as this body always had; the chamfer of quality 1 is the one piece.
  const arcSteps = q === 1 ? 1 : q * 2;

  // The angles of an end's quarter arc, from the wall (0) to the flat end (90 degrees).
  const endAngles = (insetEnd: number): number[] => {
    const angles: number[] = [];
    for (let step = 0; step <= arcSteps; step += 1) angles.push((Math.PI / 2) * (step / arcSteps));
    // Where the end is drawn in further than the corner radius, the corner turns sharp partway up the arc: a ring of its own there.
    if (arcSteps > 1 && rc > 1e-4 && rc < insetEnd - 1e-4) {
      const seam = Math.acos(1 - rc / insetEnd);
      if (angles.every((angle) => Math.abs(angle - seam) > 1e-4)) {
        angles.push(seam);
        angles.sort((a, b) => a - b);
      }
    }
    return angles;
  };

  const slices: Slice[] = [];
  const pushSlice = (y: number, inset: number) => {
    const last = slices[slices.length - 1];
    // With no wall left between the two ends, the bottom's last ring is the top's first.
    if (last && Math.abs(last.y - y) < 1e-7 && Math.abs(last.inset - inset) < 1e-7) return;
    slices.push({ y, inset });
  };
  if (rbottom > 1e-4) {
    for (const angle of endAngles(insetBottom).reverse()) pushSlice(rbottom * (1 - Math.sin(angle)), insetBottom * (1 - Math.cos(angle)));
  } else {
    pushSlice(0, 0);
  }
  if (rtop > 1e-4) {
    for (const angle of endAngles(insetTop)) pushSlice(height - rtop + rtop * Math.sin(angle), insetTop * (1 - Math.cos(angle)));
  } else {
    pushSlice(height, 0);
  }

  // Every ring has the same number of points, so each joins the next point for point; a sharp corner repeats its point.
  const cornerSteps = rc > 1e-4 ? arcSteps : 0;
  // The corner's signs of x and z, and the angles its arc runs through.
  const corners: Array<[number, number, number, number]> = [
    [1, 1, Math.PI / 2, 0],
    [1, -1, 0, -Math.PI / 2],
    [-1, -1, -Math.PI / 2, -Math.PI],
    [-1, 1, -Math.PI, -(3 * Math.PI) / 2],
  ];
  // No -0 and no 1e-17 where 0 is meant: points that are the same are then the same to the last digit.
  const clean = (value: number) => (Math.abs(value) < 1e-9 ? 0 : value);
  const ringPoints = ({ y, inset }: Slice): RingPoint[] => {
    const w = clean(Math.max(0, halfW - inset));
    const d = clean(Math.max(0, halfD - inset));
    const r = clean(Math.min(w, d, Math.max(0, rc - inset)));
    const points: RingPoint[] = [];
    for (const [sx, sz, from, to] of corners) {
      for (let step = 0; step <= cornerSteps; step += 1) {
        if (r <= 1e-7) {
          points.push({ x: clean(sx * w), y: clean(y), z: clean(sz * d) });
          continue;
        }
        const angle = from + ((to - from) * step) / cornerSteps;
        points.push({ x: clean(sx * (w - r) + r * Math.cos(angle)), y: clean(y), z: clean(sz * (d - r) + r * Math.sin(angle)) });
      }
    }
    return points;
  };

  const samePoint = (a: RingPoint, b: RingPoint) => Math.abs(a.x - b.x) < 1e-7 && Math.abs(a.y - b.y) < 1e-7 && Math.abs(a.z - b.z) < 1e-7;
  const vertices: number[] = [];
  const triangle = (a: RingPoint, b: RingPoint, c: RingPoint) => {
    // Where a corner turned sharp or a ring closed to a line or a point, a piece has no area: left out.
    if (samePoint(a, b) || samePoint(b, c) || samePoint(c, a)) return;
    vertices.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  const rings = slices.map(ringPoints);
  const ringLength = rings[0].length;
  for (let row = 0; row + 1 < rings.length; row += 1) {
    const lower = rings[row];
    const upper = rings[row + 1];
    for (let at = 0; at < ringLength; at += 1) {
      const next = (at + 1) % ringLength;
      triangle(lower[at], lower[next], upper[next]);
      triangle(lower[at], upper[next], upper[at]);
    }
  }

  // The flat ends, as a fan around the middle (the outline is convex). An end rounded to a ridge or a point has none.
  const cap = (ring: RingPoint[], y: number, upward: boolean) => {
    const outline: RingPoint[] = [];
    for (const point of ring) {
      const last = outline[outline.length - 1];
      if (!last || !samePoint(last, point)) outline.push(point);
    }
    if (outline.length > 1 && samePoint(outline[0], outline[outline.length - 1])) outline.pop();
    if (outline.length < 3) return;
    const centre: RingPoint = { x: 0, y, z: 0 };
    for (let at = 0; at < outline.length; at += 1) {
      const a = outline[at];
      const b = outline[(at + 1) % outline.length];
      if (upward) triangle(centre, a, b);
      else triangle(centre, b, a);
    }
  };
  cap(rings[0], 0, false);
  cap(rings[rings.length - 1], height, true);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  const creased = toCreasedNormals(geometry, THREE.MathUtils.degToRad(30));
  geometry.dispose();
  creased.computeBoundingBox();
  creased.computeBoundingSphere();
  return creased;
}

/**
 * Erzeugt einen wasserdichten 2-Mannigfaltigkeits-Quader mit separat einstellbaren,
 * größenunabhängig konstanten Verrundungen für:
 * 1. Eckenradius (4 aufrechte vertikale Kanten, ideal für Gehäuse & 3D-Druck)
 * 2. Kantenradius (Deckel- und Bodenkanten)
 *
 * Im Gegensatz zu vielen anderen Programmen bleiben die Radien bei Änderungen von Breite, Tiefe
 * oder Höhe absolut konstant und verzerren nicht zu Ellipsen.
 */
export function createRoundedBoxGeometry({
  width,
  depth,
  height,
  cornerFillet = DEFAULT_ROUNDED_BOX_CORNER_FILLET,
  cornerFillets,
  topBottomFillet = DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET,
  bottomFillet,
  roundedBoxQuality = DEFAULT_ROUNDED_BOX_QUALITY,
}: RoundedBoxGeometryOptions): THREE.BufferGeometry {
  const safeW = Math.max(0.01, Number.isFinite(width) ? width : DEFAULT_ROUNDED_BOX_WIDTH);
  const safeD = Math.max(0.01, Number.isFinite(depth) ? depth : DEFAULT_ROUNDED_BOX_DEPTH);
  const safeH = Math.max(0.01, Number.isFinite(height) ? height : DEFAULT_ROUNDED_BOX_HEIGHT);

  const maxCorner = Math.min(safeW / 2, safeD / 2);

  const rc = Math.max(0, Math.min(maxCorner, Number.isFinite(cornerFillet) ? cornerFillet : DEFAULT_ROUNDED_BOX_CORNER_FILLET));
  const [rtop, rbottom] = normalizeEndFillets(topBottomFillet, bottomFillet, safeH);
  const q = normalizeRoundedBoxQuality(roundedBoxQuality);

  if (rtop <= 1e-4 && rbottom <= 1e-4) {
    return createExtrudedRoundedBox(safeW, safeD, safeH, rc, q, cornerFillets);
  }

  return createLayeredRoundedBox(safeW, safeD, safeH, rc, rtop, rbottom, q);
}
