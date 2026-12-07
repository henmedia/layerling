import * as THREE from "three";
import { IndexedMesh } from "@/lib/enclosureMesh";
import { NUT_POCKET_ROOM, nutPocketFields } from "@/lib/nutPocketSizes";
import { screwHoleFields } from "@/lib/screwHoleSizes";

/*
 * Pipe clamp (Discussion #2523, also #2199/#2208 and #2312): a ring around a pipe or rod with a clamping gap and two
 * ears tightened by a socket head cap screw (ISO 4762) and a hex nut (ISO 4032), either in one piece with a single gap
 * or in two halves with opposite gaps and two screws.
 *
 * Orientation as it prints (flat on the build plate, no supports except the small horizontal bridges of the screw bore
 * and pockets):
 * - Pipe axis is vertical (Y, from y = 0 to y = height). The box height is the clamp's width along the pipe.
 * - Screw axis is horizontal (X), across the gap at -Z (and also +Z for two halves).
 * - Left ear (-X) holds the optional round counterbore for the socket head; right ear (+X) holds the optional hex nut
 *   pocket with horizontal top and bottom flats so the nut cannot turn and the roof bridges cleanly.
 */

export type PipeClampScrewSize = "M3" | "M4" | "M5" | "M6" | "M8";
export const PIPE_CLAMP_SCREW_SIZES: readonly PipeClampScrewSize[] = ["M3", "M4", "M5", "M6", "M8"];

export type PipeClampParts = "onePiece" | "twoHalves";

export const DEFAULT_PIPE_CLAMP_DIAMETER = 25;
export const MIN_PIPE_CLAMP_DIAMETER = 4;
export const MAX_PIPE_CLAMP_DIAMETER = 200;

export const DEFAULT_PIPE_CLAMP_PLAY = 0.4;
export const MIN_PIPE_CLAMP_PLAY = 0;
export const MAX_PIPE_CLAMP_PLAY = 3;

export const DEFAULT_PIPE_CLAMP_WALL = 4;
export const MIN_PIPE_CLAMP_WALL = 1.2;
export const MAX_PIPE_CLAMP_WALL = 20;

export const DEFAULT_PIPE_CLAMP_WIDTH = 12;

export const DEFAULT_PIPE_CLAMP_GAP = 3;
export const MIN_PIPE_CLAMP_GAP = 0.5;
export const MAX_PIPE_CLAMP_GAP = 20;

export const DEFAULT_PIPE_CLAMP_SCREW_SIZE: PipeClampScrewSize = "M4";
export const DEFAULT_PIPE_CLAMP_SINK_HEAD = true;
export const DEFAULT_PIPE_CLAMP_NUT_POCKET = true;
export const DEFAULT_PIPE_CLAMP_PARTS: PipeClampParts = "onePiece";

/** Material kept between the bottom of the head or nut pocket and the gap face, in mm. */
export const PIPE_CLAMP_MIN_EAR_MATERIAL = 2;
/** Material kept radially past the outer edge of the head or nut pocket, in mm. */
export const PIPE_CLAMP_EAR_EDGE_MARGIN = 2;
/** Material kept above and below the largest pocket along the pipe axis, in mm. */
export const PIPE_CLAMP_MIN_VERTICAL_WALL = 1.2;

/** Standard ISO 4762 socket head cap screw lengths in mm. */
const ISO_4762_LENGTHS = [6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 90, 100] as const;

export type PipeClampFields = {
  width?: number;
  depth?: number;
  height?: number;
  pipeClampDiameter?: number;
  pipeClampPlay?: number;
  pipeClampWall?: number;
  pipeClampGap?: number;
  pipeClampScrewSize?: PipeClampScrewSize | string;
  pipeClampSinkHead?: boolean;
  pipeClampNutPocket?: boolean;
  pipeClampParts?: PipeClampParts | string;
};

export type PipeClampFastener = {
  size: PipeClampScrewSize;
  /** Nominal screw diameter (mm): 3, 4, 5, 6, 8. */
  nominal: number;
  /** ISO 273 medium clearance hole diameter (mm). */
  shaft: number;
  /** DIN 974-1 counterbore diameter for ISO 4762 socket head (mm). */
  headDiameter: number;
  /** Counterbore depth: nominal head height + 0.4 mm. */
  headDepth: number;
  /** ISO 4032 nut across flats + 0.4 mm print play (mm). */
  nutAcrossFlats: number;
  /** Hex pocket across corners (mm). */
  nutAcrossCorners: number;
  /** ISO 4032 nut height + 0.4 mm print play (mm). */
  nutPocketDepth: number;
  /** ISO 4032 nominal nut height (mm), without pocket play. */
  nutIsoHeight: number;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

export function isPipeClampScrewSize(value: unknown): value is PipeClampScrewSize {
  return typeof value === "string" && (PIPE_CLAMP_SCREW_SIZES as readonly string[]).includes(value);
}

export function normalizePipeClampDiameter(value: unknown) {
  return finite(value) ? clamp(value, MIN_PIPE_CLAMP_DIAMETER, MAX_PIPE_CLAMP_DIAMETER) : DEFAULT_PIPE_CLAMP_DIAMETER;
}

export function normalizePipeClampPlay(value: unknown) {
  return finite(value) ? clamp(value, MIN_PIPE_CLAMP_PLAY, MAX_PIPE_CLAMP_PLAY) : DEFAULT_PIPE_CLAMP_PLAY;
}

export function normalizePipeClampWall(value: unknown) {
  return finite(value) ? clamp(value, MIN_PIPE_CLAMP_WALL, MAX_PIPE_CLAMP_WALL) : DEFAULT_PIPE_CLAMP_WALL;
}

export function normalizePipeClampGap(value: unknown) {
  return finite(value) ? clamp(value, MIN_PIPE_CLAMP_GAP, MAX_PIPE_CLAMP_GAP) : DEFAULT_PIPE_CLAMP_GAP;
}

export function normalizePipeClampScrewSize(value: unknown): PipeClampScrewSize {
  return isPipeClampScrewSize(value) ? value : DEFAULT_PIPE_CLAMP_SCREW_SIZE;
}

export function normalizePipeClampSinkHead(value: unknown) {
  return typeof value === "boolean" ? value : DEFAULT_PIPE_CLAMP_SINK_HEAD;
}

export function normalizePipeClampNutPocket(value: unknown) {
  return typeof value === "boolean" ? value : DEFAULT_PIPE_CLAMP_NUT_POCKET;
}

export function normalizePipeClampParts(value: unknown): PipeClampParts {
  return value === "twoHalves" ? "twoHalves" : "onePiece";
}

/** Clearance hole, head pocket and nut pocket measures from the project's ISO 273, DIN 974-1 and ISO 4032 tables. */
export function pipeClampFastener(size: PipeClampScrewSize): PipeClampFastener {
  const hole = screwHoleFields("counterbore", size, 0);
  const nut = nutPocketFields(size);
  const headDepth = hole.screwHoleHeadDepth ?? Number(size.slice(1)) + 0.4;
  return {
    size,
    nominal: Number(size.slice(1)),
    shaft: hole.screwHoleShaft,
    headDiameter: hole.width,
    headDepth,
    nutAcrossFlats: nut.width,
    nutAcrossCorners: nut.depth,
    nutPocketDepth: nut.height,
    nutIsoHeight: Math.round((nut.height - NUT_POCKET_ROOM) * 100) / 100,
  };
}

/** Standard ISO 4762 screw length (mm) that fits at least `needed` mm under the head. */
export function nextIso4762Length(needed: number): number {
  for (const length of ISO_4762_LENGTHS) {
    if (length >= needed - 1e-6) return length;
  }
  return Math.ceil(needed / 10) * 10;
}

export type PipeClampPlan = {
  pipeDiameter: number;
  play: number;
  wall: number;
  askedGap: number;
  /** Effective gap used in geometry (capped below the inner bore so the ring stays intact). */
  gap: number;
  halfGap: number;
  innerDiameter: number;
  rIn: number;
  rOut: number;
  screwSize: PipeClampScrewSize;
  fastener: PipeClampFastener;
  sinkHead: boolean;
  nutPocket: boolean;
  parts: PipeClampParts;
  /** Depth of the head counterbore (0 when sinkHead is off). */
  headDepth: number;
  /** Depth of the hex nut pocket (0 when nutPocket is off). */
  nutDepth: number;
  /** Thickness of each ear along X (from gap face to outer ear face). */
  earThickness: number;
  /** X coordinate of the outer face of the right ear (left ear is at -earOuterX). */
  earOuterX: number;
  /** Radial distance from the pipe centre to the screw axis (along Z). */
  zScrew: number;
  /** Radial distance from the pipe centre to the outer end of the ears (along Z). */
  earOuterZ: number;
  /** Shift added to raw Z coordinates so the bounding box is centred on Z = 0. */
  zShift: number;
  /** Box width along X (mm). */
  width: number;
  /** Box depth along Z (mm). */
  depth: number;
  /** Requested width along the pipe (box height, mm). */
  askedHeight: number;
  /** Smallest width along the pipe that holds the screw hole and pockets cleanly (mm). */
  minHeight: number;
  /** Effective height built for the body (>= minHeight so the shell is always closed). */
  height: number;
  /** True when the requested height is smaller than minHeight. */
  tooNarrow: boolean;
  /** Screw axis height above the print bed (mm). */
  yScrew: number;
  /** Recommended ISO 4762 socket head cap screw length (mm). */
  screwLength: number;
  /** Number of screws and nuts needed (1 for one piece, 2 for two halves). */
  screwCount: 1 | 2;
};

/** Everything the display mesh and the exact OCCT solid are built from, in the shape's own frame. */
export function pipeClampPlan(fields: PipeClampFields): PipeClampPlan {
  const pipeDiameter = normalizePipeClampDiameter(fields.pipeClampDiameter);
  const play = normalizePipeClampPlay(fields.pipeClampPlay);
  const wall = normalizePipeClampWall(fields.pipeClampWall);
  const askedGap = normalizePipeClampGap(fields.pipeClampGap);
  const screwSize = normalizePipeClampScrewSize(fields.pipeClampScrewSize);
  const sinkHead = normalizePipeClampSinkHead(fields.pipeClampSinkHead);
  const nutPocket = normalizePipeClampNutPocket(fields.pipeClampNutPocket);
  const parts = normalizePipeClampParts(fields.pipeClampParts);
  const fastener = pipeClampFastener(screwSize);

  const innerDiameter = pipeDiameter + play;
  const rIn = innerDiameter / 2;
  const rOut = rIn + wall;
  // Keep the gap narrower than the inner bore so the ring walls always meet the bore cleanly.
  const gap = Math.min(askedGap, Math.max(MIN_PIPE_CLAMP_GAP, innerDiameter - 0.8));
  const halfGap = gap / 2;

  const headDepth = sinkHead ? fastener.headDepth : 0;
  const nutDepth = nutPocket ? fastener.nutPocketDepth : 0;
  const earThickness = (sinkHead || nutPocket)
    ? Math.max(headDepth, nutDepth) + PIPE_CLAMP_MIN_EAR_MATERIAL
    : Math.max(3, fastener.nominal);
  const earOuterX = halfGap + earThickness;

  // The largest feature cut into the ear along Z (radial) and along Y (height).
  // The hex nut pocket has two horizontal flats (top and bottom), so its height is acrossFlats and its Z span is acrossCorners.
  const pocketRadialRadius = Math.max(
    fastener.shaft / 2,
    sinkHead ? fastener.headDiameter / 2 : 0,
    nutPocket ? fastener.nutAcrossCorners / 2 : 0,
  );
  const pocketVerticalDiameter = Math.max(
    fastener.shaft,
    sinkHead ? fastener.headDiameter : 0,
    nutPocket ? fastener.nutAcrossFlats : 0,
  );

  // Place the screw axis cleanly outside the ring outer radius so pockets never cut into the pipe bore
  // and the z = +-rOut plane always sits strictly between the ring and the pockets.
  const zScrew = Math.max(rOut, rIn + 1.5) + pocketRadialRadius + 0.5;
  const earOuterZ = zScrew + pocketRadialRadius + PIPE_CLAMP_EAR_EDGE_MARGIN;

  const halfWidth = Math.max(rOut, earOuterX);
  const width = Math.round(2 * halfWidth * 1000) / 1000;
  const zMin = -earOuterZ;
  const zMax = parts === "twoHalves" ? earOuterZ : rOut;
  const depth = Math.round((zMax - zMin) * 1000) / 1000;
  const zShift = -(zMin + zMax) / 2;

  const askedHeight = finite(fields.height) && fields.height > 0 ? fields.height : DEFAULT_PIPE_CLAMP_WIDTH;
  const minHeight = Math.ceil((pocketVerticalDiameter + 2 * PIPE_CLAMP_MIN_VERTICAL_WALL) * 10) / 10;
  const tooNarrow = askedHeight < minHeight - 1e-6;
  const height = Math.max(askedHeight, minHeight);
  const yScrew = height / 2;

  // Required ISO 4762 screw length under the head: head-side material + gap + nut-side material + full nut height.
  const neededScrewLength = (earThickness - headDepth) + gap + (earThickness - nutDepth) + fastener.nutIsoHeight;
  const screwLength = nextIso4762Length(neededScrewLength);
  const screwCount = parts === "twoHalves" ? 2 : 1;

  return {
    pipeDiameter,
    play,
    wall,
    askedGap,
    gap,
    halfGap,
    innerDiameter,
    rIn,
    rOut,
    screwSize,
    fastener,
    sinkHead,
    nutPocket,
    parts,
    headDepth,
    nutDepth,
    earThickness,
    earOuterX,
    zScrew,
    earOuterZ,
    zShift,
    width,
    depth,
    askedHeight,
    minHeight,
    height,
    tooNarrow,
    yScrew,
    screwLength,
    screwCount,
  };
}

/** Natural bounding box size (mm) for a pipe clamp with these settings. */
export function pipeClampNaturalSize(fields: PipeClampFields = {}) {
  const plan = pipeClampPlan(fields);
  return { width: plan.width, depth: plan.depth, height: plan.height };
}

/** The 6 vertices of the flat-top hex nut pocket in the (y, z) plane, counter-clockwise around (cy, cz). */
export function pipeClampHexPoints(cy: number, cz: number, acrossFlats: number, acrossCorners: number): Array<[number, number]> {
  const rf = acrossFlats / 2;
  const rc = acrossCorners / 2;
  return [
    [cy + rf, cz + rc / 2],
    [cy + rf, cz - rc / 2],
    [cy, cz - rc],
    [cy - rf, cz - rc / 2],
    [cy - rf, cz + rc / 2],
    [cy, cz + rc],
  ];
}

type Pt2 = { x: number; z: number };

/** Sample a circular arc around (0, 0) from `from` to `to` (radians), excluding endpoints. */
function sampleArc(radius: number, from: number, to: number, circleSides: number): Pt2[] {
  const span = Math.abs(to - from);
  const steps = Math.max(2, Math.ceil((span / (2 * Math.PI)) * circleSides));
  const points: Pt2[] = [];
  for (let i = 1; i < steps; i += 1) {
    const angle = from + ((to - from) * i) / steps;
    points.push({ x: radius * Math.cos(angle), z: radius * Math.sin(angle) });
  }
  return points;
}

/** Triangulate a 2D polygon with optional holes and push triangles to `mesh` with outward normal. */
function pushPlanarCap(
  mesh: IndexedMesh,
  outerIds: number[],
  outer2d: THREE.Vector2[],
  holeIdsList: number[][],
  hole2dList: THREE.Vector2[][],
  normal: [number, number, number],
) {
  const allIds = [...outerIds, ...holeIdsList.flat()];
  const tris = THREE.ShapeUtils.triangulateShape(outer2d, hole2dList);
  const p = mesh.positions;
  for (const [ia, ib, ic] of tris) {
    const a = allIds[ia], b = allIds[ib], c = allIds[ic];
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
    const bx = p[b * 3] - ax, by = p[b * 3 + 1] - ay, bz = p[b * 3 + 2] - az;
    const cx = p[c * 3] - ax, cy = p[c * 3 + 1] - ay, cz = p[c * 3 + 2] - az;
    const nx = by * cz - bz * cy;
    const ny = bz * cx - bx * cz;
    const nz = bx * cy - by * cx;
    if (nx * normal[0] + ny * normal[1] + nz * normal[2] >= 0) mesh.tri(a, b, c);
    else mesh.tri(a, c, b);
  }
}

/** Add a ring extrusion from y = 0 to y = H for a 2D outline, omitting vertical walls on open seam edges. */
function addRingExtrusion(
  mesh: IndexedMesh,
  outline: Pt2[],
  zShift: number,
  H: number,
  openSeamKey: (a: Pt2, b: Pt2) => boolean,
  seamVertices: Map<string, [number, number]>,
) {
  const keyOf = (pt: Pt2) => `${Math.round(pt.x * 1e5)},${Math.round(pt.z * 1e5)}`;
  const bottom: number[] = [];
  const top: number[] = [];
  const pts2d: THREE.Vector2[] = [];

  for (const pt of outline) {
    const b = mesh.point(pt.x, 0, pt.z + zShift);
    const t = mesh.point(pt.x, H, pt.z + zShift);
    bottom.push(b);
    top.push(t);
    pts2d.push(new THREE.Vector2(pt.x, pt.z + zShift));
    seamVertices.set(keyOf(pt), [b, t]);
  }

  // Top (+Y) and bottom (-Y) caps.
  pushPlanarCap(mesh, top, pts2d, [], [], [0, 1, 0]);
  pushPlanarCap(mesh, bottom, pts2d, [], [], [0, -1, 0]);

  // Side walls (skip open seam edges where ear blocks attach).
  const n = outline.length;
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    if (openSeamKey(outline[i], outline[j])) continue;
    mesh.quad(bottom[i], bottom[j], top[j], top[i]);
  }
}

/**
 * Add one rectangular ear block between z = seamZ and z = endZ, x between xInner and xOuter,
 * sharing its 4 seam vertices with the ring extrusion, with the clearance hole and optional pocket along X.
 */
function addEarBlock(
  mesh: IndexedMesh,
  plan: PipeClampPlan,
  side: -1 | 1,
  zSign: -1 | 1,
  seamVertices: Map<string, [number, number]>,
  holeSides: number,
) {
  const { halfGap, earOuterX, rOut, earOuterZ, zScrew, zShift, height: H, yScrew, fastener, sinkHead, nutPocket, headDepth, nutDepth } = plan;
  const seamRawZ = zSign * rOut;
  const endRawZ = zSign * earOuterZ;
  const seamZ = seamRawZ + zShift;
  const endZ = endRawZ + zShift;
  const screwZ = zSign * zScrew + zShift;

  const xInner = side * halfGap;
  const xOuter = side * earOuterX;
  const keyOf = (x: number, z: number) => `${Math.round(x * 1e5)},${Math.round(z * 1e5)}`;
  const [innerSeamB, innerSeamT] = seamVertices.get(keyOf(xInner, seamRawZ))!;
  const [outerSeamB, outerSeamT] = seamVertices.get(keyOf(xOuter, seamRawZ))!;

  const innerEndB = mesh.point(xInner, 0, endZ);
  const innerEndT = mesh.point(xInner, H, endZ);
  const outerEndB = mesh.point(xOuter, 0, endZ);
  const outerEndT = mesh.point(xOuter, H, endZ);

  // Outer Z end face, top (+Y) face, bottom (-Y) face.
  mesh.quad(innerEndB, outerEndB, outerEndT, innerEndT);
  mesh.quad(innerSeamT, outerSeamT, outerEndT, innerEndT);
  mesh.quad(innerSeamB, innerEndB, outerEndB, outerSeamB);

  const rShaft = fastener.shaft / 2;
  const circleLoopAt = (x: number, r: number) => {
    const ids: number[] = [];
    const pts: THREE.Vector2[] = [];
    for (let k = 0; k < holeSides; k += 1) {
      const a = (2 * Math.PI * k) / holeSides;
      const y = yScrew + r * Math.cos(a);
      const z = screwZ + r * Math.sin(a);
      ids.push(mesh.point(x, y, z));
      pts.push(new THREE.Vector2(y, z));
    }
    return { ids, pts };
  };

  const hexLoopAt = (x: number) => {
    const raw = pipeClampHexPoints(yScrew, screwZ, fastener.nutAcrossFlats, fastener.nutAcrossCorners);
    const ids = raw.map(([y, z]) => mesh.point(x, y, z));
    const pts = raw.map(([y, z]) => new THREE.Vector2(y, z));
    return { ids, pts };
  };

  const connectRings = (ringA: number[], ringB: number[]) => {
    const m = ringA.length;
    for (let k = 0; k < m; k += 1) {
      const next = (k + 1) % m;
      mesh.quad(ringA[k], ringA[next], ringB[next], ringB[k]);
    }
  };

  // Inner X face (facing the gap, normal = -side along X) always has the clearance hole.
  const innerShaft = circleLoopAt(xInner, rShaft);
  const innerRectIds = [innerSeamB, innerEndB, innerEndT, innerSeamT];
  const innerRect2d = [
    new THREE.Vector2(0, seamZ),
    new THREE.Vector2(0, endZ),
    new THREE.Vector2(H, endZ),
    new THREE.Vector2(H, seamZ),
  ];
  pushPlanarCap(mesh, innerRectIds, innerRect2d, [innerShaft.ids], [innerShaft.pts], [-side, 0, 0]);

  const outerRectIds = [outerSeamB, outerEndB, outerEndT, outerSeamT];
  const outerRect2d = [
    new THREE.Vector2(0, seamZ),
    new THREE.Vector2(0, endZ),
    new THREE.Vector2(H, endZ),
    new THREE.Vector2(H, seamZ),
  ];

  // Left ear (side === -1) holds the optional round head counterbore; right ear (side === +1) holds the optional hex nut pocket.
  if (side === -1 && sinkHead && headDepth > 0) {
    const xSeat = xOuter + headDepth; // towards gap (less negative X)
    const outerHead = circleLoopAt(xOuter, fastener.headDiameter / 2);
    const seatHead = circleLoopAt(xSeat, fastener.headDiameter / 2);
    const seatShaft = circleLoopAt(xSeat, rShaft);
    pushPlanarCap(mesh, outerRectIds, outerRect2d, [outerHead.ids], [outerHead.pts], [side, 0, 0]);
    connectRings(outerHead.ids, seatHead.ids);
    pushPlanarCap(mesh, seatHead.ids, seatHead.pts, [seatShaft.ids], [seatShaft.pts], [side, 0, 0]);
    connectRings(seatShaft.ids, innerShaft.ids);
  } else if (side === 1 && nutPocket && nutDepth > 0) {
    const xSeat = xOuter - nutDepth; // towards gap (smaller positive X)
    const outerNut = hexLoopAt(xOuter);
    const seatNut = hexLoopAt(xSeat);
    const seatShaft = circleLoopAt(xSeat, rShaft);
    pushPlanarCap(mesh, outerRectIds, outerRect2d, [outerNut.ids], [outerNut.pts], [side, 0, 0]);
    connectRings(outerNut.ids, seatNut.ids);
    pushPlanarCap(mesh, seatNut.ids, seatNut.pts, [seatShaft.ids], [seatShaft.pts], [side, 0, 0]);
    connectRings(seatShaft.ids, innerShaft.ids);
  } else {
    const outerShaft = circleLoopAt(xOuter, rShaft);
    pushPlanarCap(mesh, outerRectIds, outerRect2d, [outerShaft.ids], [outerShaft.pts], [side, 0, 0]);
    connectRings(outerShaft.ids, innerShaft.ids);
  }
}

/** Build the closed, watertight display mesh for the pipe clamp (standing on y = 0, centred in x and z). */
export function pipeClampMesh(fields: PipeClampFields, sides = 64) {
  const plan = pipeClampPlan(fields);
  const { rIn, rOut, halfGap, earOuterX, zShift, height: H, parts } = plan;
  const mesh = new IndexedMesh();
  const circleSides = Math.max(24, Math.round(sides));
  const holeSides = Math.max(16, Math.round(circleSides / 2));

  const zIn = Math.sqrt(Math.max(0, rIn * rIn - halfGap * halfGap));
  const isSeamAt = (targetZ: number) => (a: Pt2, b: Pt2) =>
    Math.abs(a.z - targetZ) < 1e-6 &&
    Math.abs(b.z - targetZ) < 1e-6 &&
    Math.abs(Math.abs(a.x) - halfGap) < 1e-6 !== Math.abs(Math.abs(b.x) - halfGap) < 1e-6;

  if (parts === "onePiece") {
    const seamVertices = new Map<string, [number, number]>();
    const outline: Pt2[] = [];
    // Right gap wall to seam at z = -rOut, then open seam across right ear to x = earOuterX.
    outline.push({ x: halfGap, z: -zIn });
    outline.push({ x: halfGap, z: -rOut });
    outline.push({ x: earOuterX, z: -rOut });

    if (earOuterX < rOut - 1e-3) {
      const zJoin = Math.sqrt(rOut * rOut - earOuterX * earOuterX);
      const aRight = Math.atan2(-zJoin, earOuterX);
      const aLeft = Math.atan2(-zJoin, -earOuterX) + 2 * Math.PI;
      outline.push({ x: earOuterX, z: -zJoin });
      outline.push(...sampleArc(rOut, aRight, aLeft, circleSides));
      outline.push({ x: -earOuterX, z: -zJoin });
    } else if (earOuterX > rOut + 1e-3) {
      const alpha = Math.acos(rOut / earOuterX);
      outline.push({ x: earOuterX, z: 0 });
      outline.push({ x: rOut * Math.cos(alpha), z: rOut * Math.sin(alpha) });
      outline.push(...sampleArc(rOut, alpha, Math.PI - alpha, circleSides));
      outline.push({ x: -rOut * Math.cos(alpha), z: rOut * Math.sin(alpha) });
      outline.push({ x: -earOuterX, z: 0 });
    } else {
      outline.push({ x: rOut, z: 0 });
      outline.push(...sampleArc(rOut, 0, Math.PI, circleSides));
      outline.push({ x: -rOut, z: 0 });
    }

    // Left ear seam back to left gap wall, down to inner bore, and inner bore arc back to right gap wall.
    outline.push({ x: -earOuterX, z: -rOut });
    outline.push({ x: -halfGap, z: -rOut });
    outline.push({ x: -halfGap, z: -zIn });
    const aInLeft = Math.atan2(-zIn, -halfGap) + 2 * Math.PI;
    const aInRight = Math.atan2(-zIn, halfGap);
    outline.push(...sampleArc(rIn, aInLeft, aInRight, circleSides));

    addRingExtrusion(mesh, outline, zShift, H, isSeamAt(-rOut), seamVertices);
    addEarBlock(mesh, plan, -1, -1, seamVertices, holeSides);
    addEarBlock(mesh, plan, 1, -1, seamVertices, holeSides);
  } else {
    // Two separate halves: right half (side = +1) and left half (side = -1), each with top (-Z) and bottom (+Z) ears.
    const aIn = Math.atan2(zIn, halfGap);
    const openSeam = (a: Pt2, b: Pt2) => isSeamAt(-rOut)(a, b) || isSeamAt(rOut)(a, b);
    for (const side of [-1, 1] as const) {
      const seamVertices = new Map<string, [number, number]>();
      const outline: Pt2[] = [];
      outline.push({ x: side * halfGap, z: -rOut });
      outline.push({ x: side * earOuterX, z: -rOut });
      if (earOuterX < rOut - 1e-3) {
        const zJoin = Math.sqrt(rOut * rOut - earOuterX * earOuterX);
        const aOut = Math.atan2(zJoin, earOuterX);
        outline.push({ x: side * earOuterX, z: -zJoin });
        if (side === 1) outline.push(...sampleArc(rOut, -aOut, aOut, circleSides));
        else outline.push(...sampleArc(rOut, Math.PI + aOut, Math.PI - aOut, circleSides));
        outline.push({ x: side * earOuterX, z: zJoin });
      }
      outline.push({ x: side * earOuterX, z: rOut });
      outline.push({ x: side * halfGap, z: rOut });
      outline.push({ x: side * halfGap, z: zIn });
      if (side === 1) outline.push(...sampleArc(rIn, aIn, -aIn, circleSides));
      else outline.push(...sampleArc(rIn, Math.PI - aIn, Math.PI + aIn, circleSides));
      outline.push({ x: side * halfGap, z: -zIn });

      addRingExtrusion(mesh, outline, zShift, H, openSeam, seamVertices);
      addEarBlock(mesh, plan, side, -1, seamVertices, holeSides);
      addEarBlock(mesh, plan, side, 1, seamVertices, holeSides);
    }
  }

  return { mesh, plan };
}

export function createPipeClampGeometry(fields: PipeClampFields, sides = 64): THREE.BufferGeometry {
  return pipeClampMesh(fields, sides).mesh.geometry(30);
}
