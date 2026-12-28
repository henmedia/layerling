import type { WorkplaneShape } from "@/types/layerling";

/**
 * Gemstone (Discussion #3161): six classic jewellery cuts standing from y = 0 to y = height, centred on x and z.
 *
 * - Faceted cuts (`round`, `emerald`, `princess`, `pear`, `marquise`) are built as closed convex polyhedra whose
 *   every multi-corner facet is constructed geometrically by plane intersection or parallel-edge offsets, so every
 *   face is strictly planar (also under arbitrary affine width/depth/height stretching).
 * - `cabochon` is a smooth ellipsoidal dome resting on a vertical girdle rim, built as a revolution solid in the
 *   CAD kernel and as a smooth closed mesh in the viewport.
 * - `gemFlatBack` (default on) cuts the underside flat at the girdle so the stone glues cleanly and prints without
 *   supports; turning it off builds the full stone with a pointed pavilion.
 *
 * Kept free of `three` so `workplaneSettings.ts` (`canonicalizeShape`) can import defaults and layout directly.
 */

export const GEM_CUTS = ["round", "emerald", "princess", "pear", "marquise", "cabochon"] as const;
export type GemCut = (typeof GEM_CUTS)[number];

export const DEFAULT_GEM_CUT: GemCut = "round";
export const DEFAULT_GEM_TABLE = 0.57;
export const MIN_GEM_TABLE = 0.25;
export const MAX_GEM_TABLE = 0.75;

export const DEFAULT_GEM_CROWN = 0.3;
export const MIN_GEM_CROWN = 0.15;
export const MAX_GEM_CROWN = 0.6;

export const DEFAULT_GEM_GIRDLE = 0.4;
/** Printable rim thickness floor in mm. */
export const MIN_GEM_GIRDLE = 0.2;

export const DEFAULT_GEM_FLAT_BACK = true;
export const DEFAULT_GEM_WIDTH = 10;
export const DEFAULT_GEM_HEIGHT = 4;

/** Natural depth / width ratio for each cut when created or when switching cuts. */
export const GEM_CUT_ASPECT: Readonly<Record<GemCut, number>> = {
  round: 1,
  emerald: 1.4,
  princess: 1,
  pear: 1.5,
  marquise: 2,
  cabochon: 1,
};

export type GemPoint = { x: number; y: number; z: number };

export type GemstoneFields = Pick<WorkplaneShape, "gemCut" | "gemTable" | "gemCrown" | "gemGirdle" | "gemFlatBack">;
export type GemstoneSpec = GemstoneFields & { width?: number; depth?: number; height?: number };

export type GemstoneLayout = {
  cut: GemCut;
  width: number;
  depth: number;
  height: number;
  table: number;
  crownShare: number;
  girdle: number;
  flatBack: boolean;
  pavilionHeight: number;
  crownHeight: number;
  girdleBottom: number;
  girdleTop: number;
  limits: {
    table: { min: number; max: number };
    crown: { min: number; max: number };
    girdle: { min: number; max: number };
  };
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function roundHundredth(value: number) {
  return Math.round(value * 100) / 100;
}

export function normalizeGemCut(value: unknown): GemCut {
  return (GEM_CUTS as readonly unknown[]).includes(value) ? (value as GemCut) : DEFAULT_GEM_CUT;
}

export function normalizeGemTable(value: unknown): number {
  return clamp(finiteOr(value, DEFAULT_GEM_TABLE), MIN_GEM_TABLE, MAX_GEM_TABLE);
}

export function normalizeGemCrown(value: unknown): number {
  return clamp(finiteOr(value, DEFAULT_GEM_CROWN), MIN_GEM_CROWN, MAX_GEM_CROWN);
}

export function normalizeGemGirdle(value: unknown): number {
  return Math.max(MIN_GEM_GIRDLE, finiteOr(value, DEFAULT_GEM_GIRDLE));
}

export function normalizeGemFlatBack(value: unknown): boolean {
  return typeof value === "boolean" ? value : DEFAULT_GEM_FLAT_BACK;
}

export function gemstoneDefaultDimensions(cut: GemCut = DEFAULT_GEM_CUT) {
  const width = DEFAULT_GEM_WIDTH;
  const depth = roundHundredth(width * GEM_CUT_ASPECT[cut]);
  return { width, depth, height: DEFAULT_GEM_HEIGHT };
}

export function gemstoneDefaultFields(cut: GemCut = DEFAULT_GEM_CUT): Required<GemstoneFields> {
  return {
    gemCut: cut,
    gemTable: DEFAULT_GEM_TABLE,
    gemCrown: DEFAULT_GEM_CROWN,
    gemGirdle: DEFAULT_GEM_GIRDLE,
    gemFlatBack: DEFAULT_GEM_FLAT_BACK,
  };
}

/**
 * New depth when switching cuts: keeps a standard-aspect stone in the new cut's natural ratio
 * and preserves any extra user stretch.
 */
export function gemstoneSizeForCut(
  currentCut: GemCut | undefined,
  nextCut: GemCut,
  width: number,
  depth: number,
  minSize = 0.01,
) {
  const from = normalizeGemCut(currentCut);
  const to = normalizeGemCut(nextCut);
  const nextDepth = Math.max(minSize, roundHundredth((depth / GEM_CUT_ASPECT[from]) * GEM_CUT_ASPECT[to]));
  return { width: Math.max(minSize, width), depth: nextDepth };
}

/** Resolve all gemstone measures with safe geometric bounds so the body is always closed and non-degenerate. */
export function gemstoneLayout(spec: GemstoneSpec): GemstoneLayout {
  const cut = normalizeGemCut(spec.gemCut);
  const width = Math.max(0.01, finiteOr(spec.width, DEFAULT_GEM_WIDTH));
  const depth = Math.max(0.01, finiteOr(spec.depth, DEFAULT_GEM_WIDTH * GEM_CUT_ASPECT[cut]));
  const height = Math.max(0.01, finiteOr(spec.height, DEFAULT_GEM_HEIGHT));
  const flatBack = cut === "cabochon" ? true : normalizeGemFlatBack(spec.gemFlatBack);
  const table = normalizeGemTable(spec.gemTable);
  const crownShare = normalizeGemCrown(spec.gemCrown);

  const maxGirdle = flatBack ? height * 0.5 : height * 0.4;
  const minGirdle = Math.min(MIN_GEM_GIRDLE, maxGirdle);
  const girdle = clamp(finiteOr(spec.gemGirdle, DEFAULT_GEM_GIRDLE), minGirdle, maxGirdle);

  let pavilionHeight: number;
  let crownHeight: number;
  let girdleBottom: number;
  let girdleTop: number;
  if (flatBack) {
    pavilionHeight = 0;
    girdleBottom = 0;
    girdleTop = girdle;
    crownHeight = height - girdle;
  } else {
    const bodyHeight = height - girdle;
    crownHeight = bodyHeight * crownShare;
    pavilionHeight = bodyHeight - crownHeight;
    girdleBottom = pavilionHeight;
    girdleTop = pavilionHeight + girdle;
  }

  return {
    cut,
    width,
    depth,
    height,
    table,
    crownShare,
    girdle,
    flatBack,
    pavilionHeight,
    crownHeight,
    girdleBottom,
    girdleTop,
    limits: {
      table: { min: MIN_GEM_TABLE, max: MAX_GEM_TABLE },
      crown: { min: MIN_GEM_CROWN, max: MAX_GEM_CROWN },
      girdle: { min: minGirdle, max: maxGirdle },
    },
  };
}

/** Proportional height scaling carries the girdle thickness (in mm) along. */
export function gemstoneScaledPatch(shape: Pick<WorkplaneShape, "gemGirdle">, scaleY: number): Pick<WorkplaneShape, "gemGirdle"> {
  const base = normalizeGemGirdle(shape.gemGirdle);
  return { gemGirdle: Math.max(MIN_GEM_GIRDLE, roundHundredth(base * scaleY)) };
}

export function gemstoneIsStretched(
  before: GemstoneSpec,
  after: GemstoneSpec,
): boolean {
  const a = gemstoneLayout(before);
  const b = gemstoneLayout(after);
  const scaleY = b.height / a.height;
  const near = 1e-3 * Math.max(MIN_GEM_GIRDLE, b.girdle);
  return a.cut === b.cut && a.flatBack === b.flatBack && Math.abs(a.girdle * scaleY - b.girdle) <= near;
}

// ---------------------------------------------------------------------------
// 2D / 3D exact planar polyhedron builders for faceted cuts
// ---------------------------------------------------------------------------

type Vec2 = { x: number; z: number };

function dot2(a: Vec2, b: Vec2) {
  return a.x * b.x + a.z * b.z;
}

/** Outward 2D unit normal to the chord prev -> next for a CCW outline viewed from +Y. */
function outwardNormal2D(prev: Vec2, next: Vec2): Vec2 {
  const dx = next.x - prev.x;
  const dz = next.z - prev.z;
  const len = Math.hypot(dx, dz);
  // In X-right, Z-toward-viewer (+Y up), a CCW loop has outward normal (-dz, dx).
  return { x: -dz / len, z: dx / len };
}

/** Intersect two 2D lines n1·p = rhs1 and n2·p = rhs2. */
function intersectLines2D(n1: Vec2, rhs1: number, n2: Vec2, rhs2: number): Vec2 {
  const det = n1.x * n2.z - n1.z * n2.x;
  return {
    x: (rhs1 * n2.z - n1.z * rhs2) / det,
    z: (n1.x * rhs2 - rhs1 * n2.x) / det,
  };
}

/** Ensure a polygon loop is wound CCW when viewed from outside (normal pointing away from interior). */
function orientOutward(face: GemPoint[], interior: GemPoint): GemPoint[] {
  const a = face[0];
  const b = face[1];
  const c = face[2];
  const ux = b.x - a.x;
  const uy = b.y - a.y;
  const uz = b.z - a.z;
  const vx = c.x - a.x;
  const vy = c.y - a.y;
  const vz = c.z - a.z;
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const ox = a.x - interior.x;
  const oy = a.y - interior.y;
  const oz = a.z - interior.z;
  return nx * ox + ny * oy + nz * oz < 0 ? [...face].reverse() : face;
}

/** Scale unit [-1, 1] x [-1, 1] horizontal coordinates to [-width/2, width/2] x [-depth/2, depth/2]. */
function scaleFaces(faces: GemPoint[][], width: number, depth: number): GemPoint[][] {
  const rx = width / 2;
  const rz = depth / 2;
  return faces.map((face) => face.map((p) => ({ x: p.x * rx, y: p.y, z: p.z * rz })));
}

/**
 * Brilliant-style faceted polyhedron built on a 16-vertex strictly convex CCW girdle outline.
 * Even indices (0, 2, ..., 14) are the 8 main vertices; odd indices are the 8 mid-girdle vertices.
 * Every 4-vertex bezel and pavilion main facet is constructed by exact plane intersection.
 */
function buildBrilliantFaces(girdle2D: Vec2[], centerZ: number, layout: GemstoneLayout, crownStepT: number): GemPoint[][] {
  const N = 8;
  const center: Vec2 = { x: 0, z: centerZ };
  const { table, girdleBottom, girdleTop, height, flatBack, crownHeight, pavilionHeight } = layout;

  const mainG: Vec2[] = [];
  const table2D: Vec2[] = [];
  const normals: Vec2[] = [];
  for (let i = 0; i < N; i += 1) {
    const g = girdle2D[2 * i];
    mainG.push(g);
    table2D.push({
      x: center.x + table * (g.x - center.x),
      z: center.z + table * (g.z - center.z),
    });
    const prev = girdle2D[(2 * i - 1 + 16) % 16];
    const next = girdle2D[(2 * i + 1) % 16];
    normals.push(outwardNormal2D(prev, next));
  }

  // Crown star vertices S[i] lie on the exact intersection of bezel plane i and bezel plane (i+1) at y = yStar.
  const yStar = girdleTop + crownStepT * crownHeight;
  const star2D: Vec2[] = [];
  for (let i = 0; i < N; i += 1) {
    const j = (i + 1) % N;
    const rhsI = (1 - crownStepT) * dot2(normals[i], mainG[i]) + crownStepT * dot2(normals[i], table2D[i]);
    const rhsJ = (1 - crownStepT) * dot2(normals[j], mainG[j]) + crownStepT * dot2(normals[j], table2D[j]);
    star2D.push(intersectLines2D(normals[i], rhsI, normals[j], rhsJ));
  }

  const gTop: GemPoint[] = girdle2D.map((p) => ({ x: p.x, y: girdleTop, z: p.z }));
  const gBot: GemPoint[] = girdle2D.map((p) => ({ x: p.x, y: girdleBottom, z: p.z }));
  const tPts: GemPoint[] = table2D.map((p) => ({ x: p.x, y: height, z: p.z }));
  const sPts: GemPoint[] = star2D.map((p) => ({ x: p.x, y: yStar, z: p.z }));

  const interior: GemPoint = { x: 0, y: (girdleBottom + girdleTop) / 2, z: centerZ };
  const rawFaces: GemPoint[][] = [];

  // 1 Table (8-gon)
  rawFaces.push(tPts);

  // Crown: 8 Star triangles, 8 exact planar Bezel quads, 16 Upper Girdle triangles
  for (let i = 0; i < N; i += 1) {
    const next = (i + 1) % N;
    const prev = (i - 1 + N) % N;
    rawFaces.push([tPts[i], sPts[i], tPts[next]]);
    rawFaces.push([tPts[i], sPts[prev], gTop[2 * i], sPts[i]]);
    rawFaces.push([sPts[i], gTop[2 * i], gTop[2 * i + 1]]);
    rawFaces.push([sPts[i], gTop[2 * i + 1], gTop[(2 * i + 2) % 16]]);
  }

  // Girdle: 16 vertical rectangular facets
  for (let k = 0; k < 16; k += 1) {
    const next = (k + 1) % 16;
    rawFaces.push([gTop[k], gBot[k], gBot[next], gTop[next]]);
  }

  if (flatBack) {
    // 1 flat bottom 16-gon
    rawFaces.push([...gBot].reverse());
  } else {
    // Pavilion: 8 exact planar Pavilion Main kites, 16 Lower Girdle triangles
    const pavT = 0.72;
    const yPav = pavT * pavilionHeight;
    const culet: GemPoint = { x: 0, y: 0, z: centerZ };
    const pPts: GemPoint[] = [];
    for (let i = 0; i < N; i += 1) {
      const j = (i + 1) % N;
      const rhsI = (1 - pavT) * dot2(normals[i], center) + pavT * dot2(normals[i], mainG[i]);
      const rhsJ = (1 - pavT) * dot2(normals[j], center) + pavT * dot2(normals[j], mainG[j]);
      const p2 = intersectLines2D(normals[i], rhsI, normals[j], rhsJ);
      pPts.push({ x: p2.x, y: yPav, z: p2.z });
    }
    for (let i = 0; i < N; i += 1) {
      const prev = (i - 1 + N) % N;
      rawFaces.push([culet, pPts[i], gBot[2 * i], pPts[prev]]);
      rawFaces.push([pPts[i], gBot[2 * i + 1], gBot[2 * i]]);
      rawFaces.push([pPts[i], gBot[(2 * i + 2) % 16], gBot[2 * i + 1]]);
    }
  }

  return rawFaces.map((face) => orientOutward(face, interior));
}

function roundGirdle2D(): Vec2[] {
  const pts: Vec2[] = [];
  for (let k = 0; k < 16; k += 1) {
    const theta = (k * Math.PI) / 8;
    // CCW when viewed from +Y: x = cos(theta), z = -sin(theta).
    pts.push({ x: Math.cos(theta), z: -Math.sin(theta) });
  }
  return pts;
}

/**
 * Strictly convex teardrop outline: pointed tip at (0, +1), smooth rounded belly at (0, -1),
 * exact bounding box [-1, 1] x [-1, 1].
 */
function pearGirdle2D(): Vec2[] {
  // Right half from tip (k=0, z=+1) to belly (k=8, z=-1) goes CW in (x, -z), so we emit
  // tip -> left side -> belly -> right side for CCW viewed from +Y.
  const rightHalf: Vec2[] = [];
  for (let k = 0; k <= 8; k += 1) {
    const phi = (k * Math.PI) / 16;
    rightHalf.push({ x: Math.sin(2 * phi), z: 1 - 2 * Math.sin(phi) });
  }
  const pts: Vec2[] = [];
  // k = 0: tip (0, 1)
  pts.push(rightHalf[0]);
  // k = 1..7: left side (x < 0), going from tip toward belly (CCW from +Y)
  for (let k = 1; k <= 7; k += 1) {
    pts.push({ x: -rightHalf[k].x, z: rightHalf[k].z });
  }
  // k = 8: belly (0, -1)
  pts.push(rightHalf[8]);
  // k = 9..15: right side (x > 0), going from belly back to tip
  for (let k = 7; k >= 1; k -= 1) {
    pts.push(rightHalf[k]);
  }
  return pts;
}

/**
 * Strictly convex navette / boat outline: pointed tips at (0, +1) and (0, -1), widest at (±1, 0),
 * exact bounding box [-1, 1] x [-1, 1].
 */
function marquiseGirdle2D(): Vec2[] {
  const rightHalf: Vec2[] = [];
  for (let k = 0; k <= 8; k += 1) {
    const z = Math.cos((k * Math.PI) / 8);
    const x = 1 - Math.pow(Math.abs(z), 1.5);
    rightHalf.push({ x, z });
  }
  const pts: Vec2[] = [];
  pts.push(rightHalf[0]);
  for (let k = 1; k <= 7; k += 1) {
    pts.push({ x: -rightHalf[k].x, z: rightHalf[k].z });
  }
  pts.push(rightHalf[8]);
  for (let k = 7; k >= 1; k -= 1) {
    pts.push(rightHalf[k]);
  }
  return pts;
}

/**
 * Emerald step cut: 8-sided chamfered rectangle with 3 stepped crown tiers (and 3 stepped pavilion tiers
 * when full). Every ring is a uniform scaling of the girdle octagon, so every tier quad has parallel
 * horizontal top and bottom edges and is strictly planar.
 */
function buildEmeraldFaces(layout: GemstoneLayout): GemPoint[][] {
  const chamfer = 0.28;
  const baseOct: Vec2[] = [
    { x: 1, z: -(1 - chamfer) },
    { x: 1 - chamfer, z: -1 },
    { x: -(1 - chamfer), z: -1 },
    { x: -1, z: -(1 - chamfer) },
    { x: -1, z: 1 - chamfer },
    { x: -(1 - chamfer), z: 1 },
    { x: 1 - chamfer, z: 1 },
    { x: 1, z: 1 - chamfer },
  ];
  const ring = (scale: number, y: number): GemPoint[] => baseOct.map((p) => ({ x: p.x * scale, y, z: p.z * scale }));

  const { table, girdleBottom, girdleTop, height, flatBack, crownHeight, pavilionHeight } = layout;
  const gTop = ring(1, girdleTop);
  const gBot = ring(1, girdleBottom);
  // Steep at the girdle and flatter from step to step, so each one catches the light on its own.
  const c1 = ring(1 - 0.2 * (1 - table), girdleTop + 0.42 * crownHeight);
  const c2 = ring(1 - 0.52 * (1 - table), girdleTop + 0.76 * crownHeight);
  const tRing = ring(table, height);

  const interior: GemPoint = { x: 0, y: (girdleBottom + girdleTop) / 2, z: 0 };
  const rawFaces: GemPoint[][] = [];

  // 1 Table (8-gon)
  rawFaces.push(tRing);

  // 3 Crown step tiers (3 * 8 = 24 exact planar trapezoids)
  const addBand = (upper: GemPoint[], lower: GemPoint[]) => {
    for (let k = 0; k < 8; k += 1) {
      const next = (k + 1) % 8;
      rawFaces.push([upper[k], lower[k], lower[next], upper[next]]);
    }
  };
  addBand(tRing, c2);
  addBand(c2, c1);
  addBand(c1, gTop);

  // 8 Girdle vertical rectangles
  addBand(gTop, gBot);

  if (flatBack) {
    rawFaces.push([...gBot].reverse());
  } else {
    const p1 = ring(0.68, 0.56 * pavilionHeight);
    const p2 = ring(0.34, 0.22 * pavilionHeight);
    const culet: GemPoint = { x: 0, y: 0, z: 0 };
    addBand(gBot, p1);
    addBand(p1, p2);
    for (let k = 0; k < 8; k += 1) {
      const next = (k + 1) % 8;
      rawFaces.push([p2[k], culet, p2[next]]);
    }
  }

  return rawFaces.map((face) => orientOutward(face, interior));
}

/**
 * Princess cut: square outline with sharp 90° corners, square table, star/bezel crown facets,
 * and a 20-facet chevron pavilion when full. Every quad is an exact trapezoid with parallel horizontal edges.
 */
function buildPrincessFaces(layout: GemstoneLayout): GemPoint[][] {
  const { table, girdleBottom, girdleTop, height, flatBack, crownHeight, pavilionHeight } = layout;
  // Square corners CCW from +Y: (+1, -1), (-1, -1), (-1, +1), (+1, +1).
  const square2D = (r: number): Vec2[] => [
    { x: r, z: -r },
    { x: -r, z: -r },
    { x: -r, z: r },
    { x: r, z: r },
  ];
  // Side midpoints matching edge i -> i+1: (0, -r), (-r, 0), (0, +r), (+r, 0).
  const axis2D = (r: number): Vec2[] => [
    { x: 0, z: -r },
    { x: -r, z: 0 },
    { x: 0, z: r },
    { x: r, z: 0 },
  ];
  const atY = (pts: Vec2[], y: number): GemPoint[] => pts.map((p) => ({ x: p.x, y, z: p.z }));

  const rS = table + 0.7 * (1 - table);
  const yS = girdleTop + 0.55 * crownHeight;
  const rE = table + 0.35 * (1 - table);
  const yE = girdleTop + 0.86 * crownHeight;

  const tPts = atY(square2D(table), height);
  const ePts = atY(axis2D(rE), yE);
  const sPts = atY(square2D(rS), yS);
  const gTop = atY(square2D(1), girdleTop);
  const gBot = atY(square2D(1), girdleBottom);

  const interior: GemPoint = { x: 0, y: (girdleBottom + girdleTop) / 2, z: 0 };
  const rawFaces: GemPoint[][] = [];

  // 1 Square Table
  rawFaces.push(tPts);

  // Crown: per side -> 1 Star triangle, 2 Corner Bezel triangles, 1 Side Bezel triangle, 1 Lower Crown trapezoid
  for (let i = 0; i < 4; i += 1) {
    const next = (i + 1) % 4;
    rawFaces.push([tPts[i], tPts[next], ePts[i]]);
    rawFaces.push([tPts[i], ePts[i], sPts[i]]);
    rawFaces.push([tPts[next], sPts[next], ePts[i]]);
    rawFaces.push([ePts[i], sPts[next], sPts[i]]);
    rawFaces.push([sPts[i], gTop[i], gTop[next], sPts[next]]);
  }

  // 4 Girdle vertical rectangles
  for (let i = 0; i < 4; i += 1) {
    const next = (i + 1) % 4;
    rawFaces.push([gTop[i], gBot[i], gBot[next], gTop[next]]);
  }

  if (flatBack) {
    rawFaces.push([...gBot].reverse());
  } else {
    // 20-facet chevron pavilion (5 triangles per side)
    const pPts = atY(square2D(0.72), 0.62 * pavilionHeight);
    const qPts = atY(axis2D(0.62), 0.44 * pavilionHeight);
    const culet: GemPoint = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 4; i += 1) {
      const next = (i + 1) % 4;
      rawFaces.push([culet, pPts[i], qPts[i]]);
      rawFaces.push([culet, qPts[i], pPts[next]]);
      rawFaces.push([qPts[i], pPts[i], gBot[i]]);
      rawFaces.push([qPts[i], gBot[next], pPts[next]]);
      rawFaces.push([qPts[i], gBot[i], gBot[next]]);
    }
  }

  return rawFaces.map((face) => orientOutward(face, interior));
}

/**
 * Exact planar face loops (CCW from outside) for all faceted cuts, in world local coordinates:
 * x in [-width/2, width/2], y in [0, height], z in [-depth/2, depth/2].
 * Returns `null` for `cabochon` (which is a curved revolution solid).
 */
export function gemstoneFaces(spec: GemstoneSpec): GemPoint[][] | null {
  const layout = gemstoneLayout(spec);
  if (layout.cut === "cabochon") return null;

  let unitFaces: GemPoint[][];
  switch (layout.cut) {
    case "round": {
      // Exact star step keeping S centred between table and girdle.
      const cosHalf = Math.cos(Math.PI / 8);
      const uS = layout.table + 0.5 * (cosHalf - layout.table);
      const tStar = (1 - uS) / (1 - layout.table);
      unitFaces = buildBrilliantFaces(roundGirdle2D(), 0, layout, tStar);
      break;
    }
    case "pear":
      unitFaces = buildBrilliantFaces(pearGirdle2D(), -0.25, layout, 0.58);
      break;
    case "marquise":
      unitFaces = buildBrilliantFaces(marquiseGirdle2D(), 0, layout, 0.58);
      break;
    case "emerald":
      unitFaces = buildEmeraldFaces(layout);
      break;
    case "princess":
      unitFaces = buildPrincessFaces(layout);
      break;
  }

  return scaleFaces(unitFaces, layout.width, layout.depth);
}

/**
 * Indexed closed triangle mesh data for the cabochon (flat bottom + vertical girdle + smooth ellipsoidal dome),
 * ready for both viewport display and boolean operations.
 */
export function cabochonMeshData(spec: GemstoneSpec, radialSegments = 64, domeRings = 24): {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
} {
  const layout = gemstoneLayout({ ...spec, gemCut: "cabochon" });
  const rx = layout.width / 2;
  const rz = layout.depth / 2;
  const g = layout.girdle;
  const hDome = layout.crownHeight;

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const pushVertex = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
    return idx;
  };

  // Bottom cap (flat, normal (0, -1, 0))
  const botCenter = pushVertex(0, 0, 0, 0, -1, 0);
  const botRing: number[] = [];
  for (let i = 0; i < radialSegments; i += 1) {
    const theta = (i / radialSegments) * Math.PI * 2;
    botRing.push(pushVertex(Math.cos(theta) * rx, 0, -Math.sin(theta) * rz, 0, -1, 0));
  }
  for (let i = 0; i < radialSegments; i += 1) {
    const next = (i + 1) % radialSegments;
    indices.push(botCenter, botRing[next], botRing[i]);
  }

  // Vertical girdle wall (smooth outward horizontal normals)
  const gBotRing: number[] = [];
  const gTopRing: number[] = [];
  for (let i = 0; i < radialSegments; i += 1) {
    const theta = (i / radialSegments) * Math.PI * 2;
    const c = Math.cos(theta);
    const s = -Math.sin(theta);
    // Outward normal to ellipse (x/rx)^2 + (z/rz)^2 = 1 is (c/rx, 0, s/rz) normalized.
    const nx = c / rx;
    const nz = s / rz;
    const nLen = Math.hypot(nx, nz);
    gBotRing.push(pushVertex(c * rx, 0, s * rz, nx / nLen, 0, nz / nLen));
    gTopRing.push(pushVertex(c * rx, g, s * rz, nx / nLen, 0, nz / nLen));
  }
  for (let i = 0; i < radialSegments; i += 1) {
    const next = (i + 1) % radialSegments;
    indices.push(gBotRing[i], gBotRing[next], gTopRing[next]);
    indices.push(gBotRing[i], gTopRing[next], gTopRing[i]);
  }

  // Ellipsoidal dome from latitude 0 (y = g) to pi/2 (y = height)
  const domeRows: number[][] = [];
  for (let r = 0; r < domeRings; r += 1) {
    const phi = (r / domeRings) * (Math.PI / 2);
    const cp = Math.cos(phi);
    const sp = Math.sin(phi);
    const y = g + hDome * sp;
    const row: number[] = [];
    for (let i = 0; i < radialSegments; i += 1) {
      const theta = (i / radialSegments) * Math.PI * 2;
      const c = Math.cos(theta);
      const s = -Math.sin(theta);
      const x = cp * c * rx;
      const z = cp * s * rz;
      // Normal to ellipsoid (x/rx)^2 + ((y-g)/hDome)^2 + (z/rz)^2 = 1
      const nx = (cp * c) / rx;
      const ny = sp / hDome;
      const nz = (cp * s) / rz;
      const nLen = Math.hypot(nx, ny, nz);
      row.push(pushVertex(x, y, z, nx / nLen, ny / nLen, nz / nLen));
    }
    domeRows.push(row);
  }
  const topPole = pushVertex(0, layout.height, 0, 0, 1, 0);

  for (let r = 0; r < domeRings - 1; r += 1) {
    const lower = domeRows[r];
    const upper = domeRows[r + 1];
    for (let i = 0; i < radialSegments; i += 1) {
      const next = (i + 1) % radialSegments;
      indices.push(lower[i], lower[next], upper[next]);
      indices.push(lower[i], upper[next], upper[i]);
    }
  }
  const topRow = domeRows[domeRings - 1];
  for (let i = 0; i < radialSegments; i += 1) {
    const next = (i + 1) % radialSegments;
    indices.push(topRow[i], topRow[next], topPole);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices),
  };
}
