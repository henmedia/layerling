import { NUT_POCKET_ROOM, nutPocketFields } from "@/lib/nutPocketSizes";
import { screwHoleFields } from "@/lib/screwHoleSizes";

// Plain numbers only: the start page loads this through the shapes' settings, so no three.js here (the mesh is in pipeClamp.ts).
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
 * - Wall strap (parts = "strap", Discussion #2648): a U-shaped arch with outward wall-mounting ears. The wall plane
 *   sits tangent to the pipe bore at raw x = +rIn (centred on X = 0 via xShift), with the 180° arch (inner radius rIn,
 *   outer radius rOut) on the -X side away from the wall, straight legs running from x = 0 to the wall plane (outer
 *   surface tangent-continuous with the outer arch at z = ±rOut), and an ear on each side (-Z and +Z) whose flat face
 *   lies on the wall plane (x = rIn) and outer face at x = rIn - earThickness. With singleEar on, only the +Z ear is
 *   built and the -Z leg ends square at the wall plane. It prints flat on y = 0 with the pipe
 *   axis vertical (Y); wall-screw holes run along X (perpendicular to the wall plane) with an optional round
 *   counterbore on the outer ear face and no nut pocket. Single pipe only; clamping gap is ignored.
 */

export type PipeClampScrewSize = "M3" | "M4" | "M5" | "M6" | "M8";
export const PIPE_CLAMP_SCREW_SIZES: readonly PipeClampScrewSize[] = ["M3", "M4", "M5", "M6", "M8"];

export type PipeClampParts = "onePiece" | "twoHalves" | "strap";

export const DEFAULT_PIPE_CLAMP_DIAMETER = 25;
export const MIN_PIPE_CLAMP_DIAMETER = 4;
export const MAX_PIPE_CLAMP_DIAMETER = 200;

export const DEFAULT_PIPE_CLAMP_PLAY = 0.4;
export const MIN_PIPE_CLAMP_PLAY = 0;
export const MAX_PIPE_CLAMP_PLAY = 3;

export const DEFAULT_PIPE_CLAMP_WALL = 4;
export const MIN_PIPE_CLAMP_WALL = 1.2;
export const MAX_PIPE_CLAMP_WALL = 20;

/** The second pipe of a double clamp (Discussion #2613): 0 is none, else the same range as the first. */
export const NO_PIPE_CLAMP_SECOND_PIPE = 0;
/** Screws side by side along the pipe on a wide clamp (Discussion #2613). */
export const MIN_PIPE_CLAMP_SCREW_ROWS = 1;
export const MAX_PIPE_CLAMP_SCREW_ROWS = 8;
export const DEFAULT_PIPE_CLAMP_SCREW_ROWS = 1;

export const DEFAULT_PIPE_CLAMP_WIDTH = 12;

export const DEFAULT_PIPE_CLAMP_GAP = 3;
export const MIN_PIPE_CLAMP_GAP = 0.5;
export const MAX_PIPE_CLAMP_GAP = 20;

export const DEFAULT_PIPE_CLAMP_SCREW_SIZE: PipeClampScrewSize = "M4";
export const DEFAULT_PIPE_CLAMP_SINK_HEAD = true;
export const DEFAULT_PIPE_CLAMP_NUT_POCKET = true;
export const DEFAULT_PIPE_CLAMP_PARTS: PipeClampParts = "onePiece";
export const DEFAULT_PIPE_CLAMP_SINGLE_EAR = false;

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
  pipeClampSingleEar?: boolean;
  pipeClampDiameter2?: number;
  pipeClampScrewRows?: number;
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

/** The second pipe's diameter: 0 (or nothing) is a clamp for one pipe. */
export function normalizePipeClampDiameter2(value: unknown) {
  return finite(value) && value > 0 ? clamp(value, MIN_PIPE_CLAMP_DIAMETER, MAX_PIPE_CLAMP_DIAMETER) : NO_PIPE_CLAMP_SECOND_PIPE;
}

export function normalizePipeClampScrewRows(value: unknown) {
  return finite(value) ? clamp(Math.round(value), MIN_PIPE_CLAMP_SCREW_ROWS, MAX_PIPE_CLAMP_SCREW_ROWS) : DEFAULT_PIPE_CLAMP_SCREW_ROWS;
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
  return value === "twoHalves" || value === "strap" ? value : "onePiece";
}

export function normalizePipeClampSingleEar(value: unknown) {
  return typeof value === "boolean" ? value : DEFAULT_PIPE_CLAMP_SINGLE_EAR;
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

/** One ring of the clamp, in raw Z (before zShift): where it sits, which way its ears point and where its screw lies. */
export type PipeClampRing = {
  /** Z of the ring's centre; the first ring is at 0. */
  centerZ: number;
  /** -1: the ears reach out towards -Z, 1: towards +Z. */
  direction: -1 | 1;
  pipeDiameter: number;
  rIn: number;
  rOut: number;
  /** Distance from the ring's centre to the screw axis, along its ears. */
  zScrew: number;
  /** Distance from the ring's centre to the outer end of its ears. */
  earOuterZ: number;
};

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
  /** Wall strap with a single ear on the +Z side (Discussion #2648); always false outside strap mode. */
  singleEar: boolean;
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
  /** Shift added to raw X coordinates so the bounding box is centred on X = 0 (non-zero for strap). */
  xShift: number;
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
  /** Screws side by side along the pipe at each ear (Discussion #2613). */
  screwRows: number;
  /** Height above the print bed of each row's screw axis (mm). */
  screwYs: number[];
  /** Whether the clamp holds two pipes (Discussion #2613). */
  double: boolean;
  /** The ring or rings: one, or two for a double clamp; the first is the one the single-clamp fields describe. */
  rings: PipeClampRing[];
  /** Number of screws and nuts needed all in all. */
  screwCount: number;
};

/** Everything the display mesh and the exact OCCT solid are built from, in the shape's own frame. */
export function pipeClampPlan(fields: PipeClampFields): PipeClampPlan {
  const pipeDiameter = normalizePipeClampDiameter(fields.pipeClampDiameter);
  const play = normalizePipeClampPlay(fields.pipeClampPlay);
  const wall = normalizePipeClampWall(fields.pipeClampWall);
  const askedGap = normalizePipeClampGap(fields.pipeClampGap);
  const screwSize = normalizePipeClampScrewSize(fields.pipeClampScrewSize);
  const sinkHead = normalizePipeClampSinkHead(fields.pipeClampSinkHead);
  const parts = normalizePipeClampParts(fields.pipeClampParts);
  const isStrap = parts === "strap";
  const singleEar = isStrap ? normalizePipeClampSingleEar(fields.pipeClampSingleEar) : false;
  const nutPocket = isStrap ? false : normalizePipeClampNutPocket(fields.pipeClampNutPocket);
  const fastener = pipeClampFastener(screwSize);

  const innerDiameter = pipeDiameter + play;
  const rIn = innerDiameter / 2;
  const rOut = rIn + wall;
  // Keep the gap narrower than the inner bore so the ring walls always meet the bore cleanly.
  // A wall strap holds one pipe only: a second pipe is ignored and normalised to 0.
  const secondDiameter = isStrap ? NO_PIPE_CLAMP_SECOND_PIPE : normalizePipeClampDiameter2(fields.pipeClampDiameter2);
  const double = secondDiameter > 0;
  const innerDiameter2 = secondDiameter + play;
  // A double clamp's two rings share one gap, kept within the smaller bore.
  const rIn2Early = innerDiameter2 / 2;
  // Two halves have one gap right through both rings: it stays narrower than the waist where the rings meet, or the halves fall apart.
  let waistGap = Infinity;
  if (double && normalizePipeClampParts(fields.pipeClampParts) === "twoHalves") {
    const rOutA = innerDiameter / 2 + wall;
    const rOutB = rIn2Early + wall;
    const between = rOutA + rIn2Early;
    const zCross = (between * between + rOutA * rOutA - rOutB * rOutB) / (2 * between);
    waistGap = 2 * (Math.sqrt(Math.max(0, rOutA * rOutA - zCross * zCross)) - Math.min(wall, PIPE_CLAMP_MIN_VERTICAL_WALL));
  }
  const gap = isStrap
    ? 0
    : Math.min(askedGap, Math.max(MIN_PIPE_CLAMP_GAP, Math.min(waistGap, (double ? Math.min(innerDiameter, innerDiameter2) : innerDiameter) - 0.8)));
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
  const ringEars = (ringIn: number, ringOut: number) => {
    const screwAt = Math.max(ringOut, ringIn + 1.5) + pocketRadialRadius + 0.5;
    return { zScrew: screwAt, earOuterZ: screwAt + pocketRadialRadius + PIPE_CLAMP_EAR_EDGE_MARGIN };
  };
  const { zScrew, earOuterZ } = ringEars(rIn, rOut);
  const rings: PipeClampRing[] = [{ centerZ: 0, direction: -1, pipeDiameter, rIn, rOut, ...ringEars(rIn, rOut) }];
  if (double) {
    // The second ring sits against the first with one wall between the two bores, its ears at the other end.
    const rIn2 = innerDiameter2 / 2;
    const rOut2 = rIn2 + wall;
    rings.push({ centerZ: rOut + rIn2, direction: 1, pipeDiameter: secondDiameter, rIn: rIn2, rOut: rOut2, ...ringEars(rIn2, rOut2) });
  }

  const halfWidth = Math.max(...rings.map((ring) => ring.rOut), earOuterX);
  const xMin = isStrap ? Math.min(-rOut, rIn - earThickness) : -halfWidth;
  const xMax = isStrap ? rIn : halfWidth;
  const xShift = isStrap ? -(xMin + xMax) / 2 : 0;
  const width = Math.round((xMax - xMin) * 1000) / 1000;
  const zMin = singleEar ? -rOut : -earOuterZ;
  const zMax = double ? rings[1].centerZ + rings[1].earOuterZ : parts === "twoHalves" || isStrap ? earOuterZ : rOut;
  const depth = Math.round((zMax - zMin) * 1000) / 1000;
  const zShift = -(zMin + zMax) / 2;

  const askedHeight = finite(fields.height) && fields.height > 0 ? fields.height : DEFAULT_PIPE_CLAMP_WIDTH;
  const screwRows = normalizePipeClampScrewRows(fields.pipeClampScrewRows);
  // Each screw keeps the same material above and below it and between it and the next one.
  const minHeight = Math.ceil((screwRows * pocketVerticalDiameter + (screwRows + 1) * PIPE_CLAMP_MIN_VERTICAL_WALL) * 10) / 10;
  const tooNarrow = askedHeight < minHeight - 1e-6;
  const height = Math.max(askedHeight, minHeight);
  const rowMaterial = (height - screwRows * pocketVerticalDiameter) / (screwRows + 1);
  const screwYs = Array.from({ length: screwRows }, (_, k) => rowMaterial + pocketVerticalDiameter / 2 + k * (pocketVerticalDiameter + rowMaterial));
  const yScrew = screwYs[0];

  // Required ISO 4762 screw length under the head: head-side material + gap + nut-side material + full nut height.
  const neededScrewLength = (earThickness - headDepth) + gap + (earThickness - nutDepth) + fastener.nutIsoHeight;
  const screwLength = nextIso4762Length(neededScrewLength);
  const screwCount = (double || parts === "twoHalves" || (isStrap && !singleEar) ? 2 : 1) * screwRows;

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
    singleEar,
    headDepth,
    nutDepth,
    earThickness,
    earOuterX,
    zScrew,
    earOuterZ,
    xShift,
    zShift,
    width,
    depth,
    askedHeight,
    minHeight,
    height,
    tooNarrow,
    yScrew,
    screwLength,
    screwRows,
    screwYs,
    double,
    rings,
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

/**
 * The ring's ears as a closed outline in raw (x, z), to be joined to the ring's outer circle: a block out to the ear's
 * end, and, where the ears are wider than the ring, a straight run from the ear's side to the circle's tangent point
 * (the same shape the single clamp's outline has).
 */
export function pipeClampEarOutline(plan: Pick<PipeClampPlan, "earOuterX">, ring: PipeClampRing): Array<[number, number]> {
  const x = plan.earOuterX;
  const d = ring.direction;
  const end = ring.centerZ + d * ring.earOuterZ;
  const c = ring.centerZ;
  if (x <= ring.rOut + 1e-3) return [[-x, c], [x, c], [x, end], [-x, end]];
  const alpha = Math.acos(ring.rOut / x);
  const tx = ring.rOut * Math.cos(alpha);
  // On the side away from the ear, as the single clamp's outline runs, so the fill joins the circle and not its inside.
  const tz = c - d * ring.rOut * Math.sin(alpha);
  return [[-x, end], [x, end], [x, c], [tx, tz], [0, c], [-tx, tz], [-x, c]];
}
