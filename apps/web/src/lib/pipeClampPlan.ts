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
 * - Stand-off plate (spacer, Discussion #2730): for the wall strap, a separate flat plate that goes between strap and
 *   wall, so the pipe stands off the wall. It has the strap's footprint on the wall and the same clearance holes in
 *   line with the ears', stands parallel to the wall plane PIPE_CLAMP_SPACER_CLEARANCE away from it (so strap and plate
 *   print side by side as two bodies) and prints on its edge like the strap.
 * - P-clip (parts = "pClip", Discussion #2648): a thin band nearly all the way round one pipe, with both ends running
 *   out on the -Z side as flat tabs with rounded ends, one above the other with the clamping gap between them. The lower
 *   tab's outer face lies on the wall plane (raw x = +rOut) and its inner face is tangent to the bore at z = 0; the
 *   upper tab sits across the gap (x in [rIn - gap - wall, rIn - gap]). One coaxial plain clearance hole per row runs
 *   through both tabs (no head counterbore, no nut pocket); single pipe only.
 */

export type PipeClampScrewSize = "M3" | "M4" | "M5" | "M6" | "M8";
export const PIPE_CLAMP_SCREW_SIZES: readonly PipeClampScrewSize[] = ["M3", "M4", "M5", "M6", "M8"];

export type PipeClampParts = "onePiece" | "twoHalves" | "strap" | "pClip";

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

/** Ear length from the ring's outside to the ear's outer end in mm (Discussion #3176): 0 = automatic. */
export const DEFAULT_PIPE_CLAMP_EAR_LENGTH = 0;
export const MAX_PIPE_CLAMP_EAR_LENGTH = 100;

export const DEFAULT_PIPE_CLAMP_SCREW_SIZE: PipeClampScrewSize = "M4";
export const DEFAULT_PIPE_CLAMP_SINK_HEAD = true;
export const DEFAULT_PIPE_CLAMP_NUT_POCKET = true;
export const DEFAULT_PIPE_CLAMP_PARTS: PipeClampParts = "onePiece";
export const DEFAULT_PIPE_CLAMP_SINGLE_EAR = false;

/** The wall strap's stand-off plate (Discussion #2730): a separate plate between strap and wall, its thickness in mm. */
export const DEFAULT_PIPE_CLAMP_SPACER = false;
export const MIN_PIPE_CLAMP_SPACER_THICKNESS = 1;
export const MAX_PIPE_CLAMP_SPACER_THICKNESS = 50;
export const DEFAULT_PIPE_CLAMP_SPACER_THICKNESS = 3;
/** Free space between the strap and its stand-off plate on the print bed, in mm. */
export const PIPE_CLAMP_SPACER_CLEARANCE = 4;

/**
 * Flexible slots (Discussion #2725): narrow grooves cut into the bore along the whole width, so that a thin outer band
 * and many small fingers are left and the ring bends over a large pipe instead of being stressed. Single pipe only.
 */
export const DEFAULT_PIPE_CLAMP_SLOTS = false;
export const MIN_PIPE_CLAMP_SLOT_WIDTH = 0.6;
export const MAX_PIPE_CLAMP_SLOT_WIDTH = 6;
export const DEFAULT_PIPE_CLAMP_SLOT_WIDTH = 1.5;
/** Distance from one slot's centre to the next, along the bore, in mm. */
export const MIN_PIPE_CLAMP_SLOT_PITCH = 2;
export const MAX_PIPE_CLAMP_SLOT_PITCH = 30;
export const DEFAULT_PIPE_CLAMP_SLOT_PITCH = 4;
export const MIN_PIPE_CLAMP_SLOT_DEPTH = 0.4;
export const MAX_PIPE_CLAMP_SLOT_DEPTH = 19;
export const DEFAULT_PIPE_CLAMP_SLOT_DEPTH = 2.5;
/** Outer band of the wall that the slots never cut into, in mm. */
export const PIPE_CLAMP_SLOT_MIN_BAND = 1.2;
/** Least material kept between a slot and the end of the bore (the gap face, or where the straight legs begin), in mm. */
export const PIPE_CLAMP_SLOT_END_MARGIN = 1;
/** Least material kept between two neighbouring slots, in mm. */
export const PIPE_CLAMP_SLOT_MIN_FINGER = 1;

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
  pipeClampEarLength?: number;
  pipeClampScrewSize?: PipeClampScrewSize | string;
  pipeClampSinkHead?: boolean;
  pipeClampNutPocket?: boolean;
  pipeClampParts?: PipeClampParts | string;
  pipeClampSingleEar?: boolean;
  pipeClampSpacer?: boolean;
  pipeClampSpacerThickness?: number;
  pipeClampSlots?: boolean;
  pipeClampSlotWidth?: number;
  pipeClampSlotPitch?: number;
  pipeClampSlotDepth?: number;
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

/** Ear length from the ring's outside to the ear's outer end (mm): 0 or missing = automatic, up to 100. */
export function normalizePipeClampEarLength(value: unknown) {
  return finite(value) && value > 0 ? Math.min(MAX_PIPE_CLAMP_EAR_LENGTH, value) : DEFAULT_PIPE_CLAMP_EAR_LENGTH;
}

/** Validates pipe-clamp parameters passed through the AI bridge (MCP), refusing invalid values with a clear error. */
export function validatePipeClampMcpParams(params: Record<string, unknown>): void {
  if (params.pipeClampEarLength !== undefined && params.pipeClampEarLength !== null) {
    if (typeof params.pipeClampEarLength !== "number" || !Number.isFinite(params.pipeClampEarLength)) {
      throw new Error("pipeClampEarLength must be a finite number");
    }
    if (params.pipeClampEarLength < 0 || params.pipeClampEarLength > MAX_PIPE_CLAMP_EAR_LENGTH) {
      throw new Error(`pipeClampEarLength must be between 0 and ${MAX_PIPE_CLAMP_EAR_LENGTH}`);
    }
  }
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
  return value === "twoHalves" || value === "strap" || value === "pClip" ? value : "onePiece";
}

export function normalizePipeClampSingleEar(value: unknown) {
  return typeof value === "boolean" ? value : DEFAULT_PIPE_CLAMP_SINGLE_EAR;
}

export function normalizePipeClampSpacer(value: unknown) {
  return typeof value === "boolean" ? value : DEFAULT_PIPE_CLAMP_SPACER;
}

export function normalizePipeClampSpacerThickness(value: unknown) {
  return finite(value) ? clamp(value, MIN_PIPE_CLAMP_SPACER_THICKNESS, MAX_PIPE_CLAMP_SPACER_THICKNESS) : DEFAULT_PIPE_CLAMP_SPACER_THICKNESS;
}

export function normalizePipeClampSlots(value: unknown) {
  return typeof value === "boolean" ? value : DEFAULT_PIPE_CLAMP_SLOTS;
}

export function normalizePipeClampSlotWidth(value: unknown) {
  return finite(value) ? clamp(value, MIN_PIPE_CLAMP_SLOT_WIDTH, MAX_PIPE_CLAMP_SLOT_WIDTH) : DEFAULT_PIPE_CLAMP_SLOT_WIDTH;
}

export function normalizePipeClampSlotPitch(value: unknown) {
  return finite(value) ? clamp(value, MIN_PIPE_CLAMP_SLOT_PITCH, MAX_PIPE_CLAMP_SLOT_PITCH) : DEFAULT_PIPE_CLAMP_SLOT_PITCH;
}

export function normalizePipeClampSlotDepth(value: unknown) {
  return finite(value) ? clamp(value, MIN_PIPE_CLAMP_SLOT_DEPTH, MAX_PIPE_CLAMP_SLOT_DEPTH) : DEFAULT_PIPE_CLAMP_SLOT_DEPTH;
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
  /**
   * The wall strap's stand-off plate (Discussion #2730) in raw coordinates, a box over the whole height with a clearance
   * hole at each of `screwZs` in every row of screws; null when switched off and always outside strap mode.
   */
  spacer: { thickness: number; xNear: number; xFar: number; zMin: number; zMax: number; screwZs: number[] } | null;
  /**
   * The flexible slots as built (Discussion #2725), or null when there are none: switched off, a clamp for two pipes, or
   * a wall too thin to leave an outer band. The measures are the asked ones brought within what the wall allows.
   */
  slots: { width: number; pitch: number; depth: number } | null;
  /** The deepest a slot of the asked width may go (can be below the least depth, then there are none), in mm. */
  slotDepthLimit: number;
  /** The thinnest wall that takes the shallowest slot of the asked width, in mm. */
  slotMinWall: number;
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
  /** Ear length as built, measured along Z from the primary ring's outside to the ear's outer end (mm). */
  earLength: number;
  /** Smallest ear length the screw and its pockets allow (automatic length, mm). */
  minEarLength: number;
  /** Corner rounding radius on the P-clip's two tab ends (y/z plane, mm); 0 outside pClip mode. */
  tabCornerRadius: number;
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
  const parts = normalizePipeClampParts(fields.pipeClampParts);
  const isStrap = parts === "strap";
  const isPClip = parts === "pClip";
  const singleEar = isStrap ? normalizePipeClampSingleEar(fields.pipeClampSingleEar) : false;
  const sinkHead = isPClip ? false : normalizePipeClampSinkHead(fields.pipeClampSinkHead);
  const nutPocket = isStrap || isPClip ? false : normalizePipeClampNutPocket(fields.pipeClampNutPocket);
  const fastener = pipeClampFastener(screwSize);

  const innerDiameter = pipeDiameter + play;
  const rIn = innerDiameter / 2;
  const rOut = rIn + wall;
  // Keep the gap narrower than the inner bore so the ring walls always meet the bore cleanly.
  // A wall strap or P-clip holds one pipe only: a second pipe is ignored and normalised to 0.
  const secondDiameter = isStrap || isPClip ? NO_PIPE_CLAMP_SECOND_PIPE : normalizePipeClampDiameter2(fields.pipeClampDiameter2);
  const double = secondDiameter > 0;
  const innerDiameter2 = secondDiameter + play;
  // A double clamp's two rings share one gap, kept within the smaller bore.
  const rIn2Early = innerDiameter2 / 2;
  // Two halves have one gap right through both rings: it stays narrower than the waist where the rings meet, or the halves fall apart.
  let waistGap = Infinity;
  if (double && parts === "twoHalves") {
    const rOutA = innerDiameter / 2 + wall;
    const rOutB = rIn2Early + wall;
    const between = rOutA + rIn2Early;
    const zCross = (between * between + rOutA * rOutA - rOutB * rOutB) / (2 * between);
    waistGap = 2 * (Math.sqrt(Math.max(0, rOutA * rOutA - zCross * zCross)) - Math.min(wall, PIPE_CLAMP_MIN_VERTICAL_WALL));
  }
  const gap = isStrap
    ? 0
    : isPClip
      ? Math.min(askedGap, rIn)
      : Math.min(askedGap, Math.max(MIN_PIPE_CLAMP_GAP, Math.min(waistGap, (double ? Math.min(innerDiameter, innerDiameter2) : innerDiameter) - 0.8)));
  const halfGap = gap / 2;

  // Slots need a wall that leaves an outer band behind them, and one ring: a clamp for two pipes has none. A slot's flat
  // bottom has corners further out than its middle, so the band is kept from the corners: sqrt((rIn + depth)^2 + (width / 2)^2).
  const slotWidth = Math.min(normalizePipeClampSlotWidth(fields.pipeClampSlotWidth), rIn * 0.8);
  const cornerReach = (depth: number) => Math.sqrt((rIn + depth) ** 2 + (slotWidth / 2) ** 2);
  const slotDepthLimit = Math.min(MAX_PIPE_CLAMP_SLOT_DEPTH, Math.sqrt(Math.max(0, (rOut - PIPE_CLAMP_SLOT_MIN_BAND) ** 2 - (slotWidth / 2) ** 2)) - rIn);
  // The thinnest wall that takes the shallowest slot of this width, rounded up to a tenth of a millimetre.
  const slotMinWall = Math.ceil((cornerReach(MIN_PIPE_CLAMP_SLOT_DEPTH) - rIn + PIPE_CLAMP_SLOT_MIN_BAND) * 10 - 1e-9) / 10;
  const slots = normalizePipeClampSlots(fields.pipeClampSlots) && !double && slotDepthLimit >= MIN_PIPE_CLAMP_SLOT_DEPTH - 1e-9 && slotWidth >= MIN_PIPE_CLAMP_SLOT_WIDTH
    ? {
        width: slotWidth,
        pitch: Math.max(normalizePipeClampSlotPitch(fields.pipeClampSlotPitch), slotWidth + PIPE_CLAMP_SLOT_MIN_FINGER),
        depth: Math.max(MIN_PIPE_CLAMP_SLOT_DEPTH, Math.min(normalizePipeClampSlotDepth(fields.pipeClampSlotDepth), slotDepthLimit)),
      }
    : null;

  const headDepth = sinkHead ? fastener.headDepth : 0;
  const nutDepth = nutPocket ? fastener.nutPocketDepth : 0;
  const earThickness = isPClip
    ? wall
    : (sinkHead || nutPocket)
      ? Math.max(headDepth, nutDepth) + PIPE_CLAMP_MIN_EAR_MATERIAL
      : Math.max(3, fastener.nominal);
  const earOuterX = isPClip ? rOut : halfGap + earThickness;

  const askedHeight = finite(fields.height) && fields.height > 0 ? fields.height : DEFAULT_PIPE_CLAMP_WIDTH;
  const screwRows = normalizePipeClampScrewRows(fields.pipeClampScrewRows);

  // The largest feature cut into the ear along Z (radial) and along Y (height).
  // The hex nut pocket has two horizontal flats (top and bottom), so its height is acrossFlats and its Z span is acrossCorners.
  // For a P-clip there are no pockets: one row uses the shaft diameter, two or more rows use the head diameter so heads fit side by side.
  const pocketRadialRadius = Math.max(
    fastener.shaft / 2,
    sinkHead ? fastener.headDiameter / 2 : 0,
    nutPocket ? fastener.nutAcrossCorners / 2 : 0,
  );
  const pocketVerticalDiameter = isPClip
    ? (screwRows > 1 ? fastener.headDiameter : fastener.shaft)
    : Math.max(
        fastener.shaft,
        sinkHead ? fastener.headDiameter : 0,
        nutPocket ? fastener.nutAcrossFlats : 0,
      );

  // Each screw keeps the same material above and below it and between it and the next one.
  const minHeight = Math.ceil((screwRows * pocketVerticalDiameter + (screwRows + 1) * PIPE_CLAMP_MIN_VERTICAL_WALL) * 10) / 10;
  const tooNarrow = askedHeight < minHeight - 1e-6;
  const height = Math.max(askedHeight, minHeight);
  const rowMaterial = (height - screwRows * pocketVerticalDiameter) / (screwRows + 1);
  const screwYs = Array.from({ length: screwRows }, (_, k) => rowMaterial + pocketVerticalDiameter / 2 + k * (pocketVerticalDiameter + rowMaterial));
  const yScrew = screwYs[0];

  // Place the screw axis cleanly outside the ring outer radius so pockets never cut into the pipe bore
  // and the z = +-rOut plane always sits strictly between the ring and the pockets.
  // A set ear length (Discussion #3176) extends the ear beyond the automatic minimum and centres the hole once long enough.
  const askedEarLength = isPClip ? 0 : normalizePipeClampEarLength(fields.pipeClampEarLength);
  const ringEars = (ringIn: number, ringOut: number) => {
    const autoScrew = Math.max(ringOut, ringIn + 1.5) + pocketRadialRadius + 0.5;
    const autoEnd = autoScrew + pocketRadialRadius + PIPE_CLAMP_EAR_EDGE_MARGIN;
    const autoLength = autoEnd - ringOut;
    if (askedEarLength <= autoLength) {
      return { zScrew: autoScrew, earOuterZ: autoEnd, earLength: autoLength, minEarLength: autoLength };
    }
    const screwAt = ringOut + Math.min(askedEarLength / 2, askedEarLength - pocketRadialRadius - PIPE_CLAMP_EAR_EDGE_MARGIN);
    return { zScrew: screwAt, earOuterZ: ringOut + askedEarLength, earLength: askedEarLength, minEarLength: autoLength };
  };
  let zScrew: number;
  let earOuterZ: number;
  let earLength: number;
  let minEarLength: number;
  let tabCornerRadius = 0;
  if (isPClip) {
    zScrew = rOut + fastener.headDiameter / 2 + 0.5;
    const tabExtension = Math.max(fastener.shaft / 2 + 2, Math.min(height / (2 * screwRows), fastener.headDiameter / 2 + 2));
    tabCornerRadius = Math.min(height / 2, tabExtension);
    earOuterZ = zScrew + tabExtension;
    earLength = earOuterZ - rOut;
    minEarLength = earLength;
  } else {
    const primary = ringEars(rIn, rOut);
    zScrew = primary.zScrew;
    earOuterZ = primary.earOuterZ;
    earLength = primary.earLength;
    minEarLength = primary.minEarLength;
  }
  const rings: PipeClampRing[] = [{ centerZ: 0, direction: -1, pipeDiameter, rIn, rOut, zScrew, earOuterZ }];
  if (double) {
    // The second ring sits against the first with one wall between the two bores, its ears at the other end.
    const rIn2 = innerDiameter2 / 2;
    const rOut2 = rIn2 + wall;
    const second = ringEars(rIn2, rOut2);
    rings.push({ centerZ: rOut + rIn2, direction: 1, pipeDiameter: secondDiameter, rIn: rIn2, rOut: rOut2, zScrew: second.zScrew, earOuterZ: second.earOuterZ });
  }

  const halfWidth = Math.max(...rings.map((ring) => ring.rOut), earOuterX);
  const xMin = isStrap ? Math.min(-rOut, rIn - earThickness) : isPClip ? -rOut : -halfWidth;
  const spacerThickness = isStrap && normalizePipeClampSpacer(fields.pipeClampSpacer) ? normalizePipeClampSpacerThickness(fields.pipeClampSpacerThickness) : 0;
  const spacerNear = rIn + PIPE_CLAMP_SPACER_CLEARANCE;
  const xMax = isStrap ? (spacerThickness > 0 ? spacerNear + spacerThickness : rIn) : isPClip ? rOut : halfWidth;
  const xShift = isStrap ? -(xMin + xMax) / 2 : 0;
  const width = Math.round((xMax - xMin) * 1000) / 1000;
  const zMin = singleEar ? -rOut : -earOuterZ;
  const zMax = double ? rings[1].centerZ + rings[1].earOuterZ : parts === "twoHalves" || isStrap ? earOuterZ : rOut;
  const depth = Math.round((zMax - zMin) * 1000) / 1000;
  const zShift = -(zMin + zMax) / 2;
  const spacer = spacerThickness > 0
    ? { thickness: spacerThickness, xNear: spacerNear, xFar: spacerNear + spacerThickness, zMin, zMax, screwZs: singleEar ? [zScrew] : [-zScrew, zScrew] }
    : null;

  // Required screw length under the head: for P-clip both tabs plus gap (into the wall); otherwise head-side material + gap + nut-side material + full nut height.
  const neededScrewLength = isPClip
    ? 2 * wall + gap
    : (earThickness - headDepth) + gap + (earThickness - nutDepth) + fastener.nutIsoHeight;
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
    spacer,
    slots,
    slotDepthLimit,
    slotMinWall,
    headDepth,
    nutDepth,
    earThickness,
    earOuterX,
    zScrew,
    earOuterZ,
    earLength,
    minEarLength,
    tabCornerRadius,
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

/** One piece of the bore's outline: an arc of the bore circle, or a straight run along a slot (raw x, z). */
export type PipeClampBoreSegment =
  | { kind: "arc"; from: number; to: number }
  | { kind: "line"; from: [number, number]; to: [number, number] };

/**
 * The bore from angle `from` to angle `to` (radians, x = cos, z = sin; either way round) as the arcs between the flexible
 * slots and the three straight sides of each slot (Discussion #2725); one plain arc when there are no slots or the bore
 * is too short for one. The display body and the exact body both follow this list, so they cannot differ.
 */
export function pipeClampBoreSegments(plan: Pick<PipeClampPlan, "rIn" | "slots">, from: number, to: number): PipeClampBoreSegment[] {
  const { rIn, slots } = plan;
  const plain: PipeClampBoreSegment[] = [{ kind: "arc", from, to }];
  if (!slots) return plain;
  const dir = to >= from ? 1 : -1;
  const half = slots.width / 2;
  const margin = PIPE_CLAMP_SLOT_END_MARGIN + half;
  const usable = rIn * Math.abs(to - from) - 2 * margin;
  if (usable < 0) return plain;
  const count = Math.floor(usable / slots.pitch) + 1;
  const step = count > 1 ? usable / (count - 1) : 0;
  const offset = Math.asin(half / rIn);
  const out = rIn + slots.depth;
  const segments: PipeClampBoreSegment[] = [];
  let cursor = from;
  for (let k = 0; k < count; k += 1) {
    const centre = from + dir * (count > 1 ? margin + k * step : margin + usable / 2) / rIn;
    const u: [number, number] = [Math.cos(centre), Math.sin(centre)];
    const t: [number, number] = [-u[1], u[0]];
    const reach = Math.sqrt(rIn * rIn - half * half);
    const at = (radial: number, side: number): [number, number] => [radial * u[0] + side * half * t[0], radial * u[1] + side * half * t[1]];
    const first = -dir;
    const second = dir;
    segments.push({ kind: "arc", from: cursor, to: centre + first * offset });
    segments.push({ kind: "line", from: at(reach, first), to: at(out, first) });
    segments.push({ kind: "line", from: at(out, first), to: at(out, second) });
    segments.push({ kind: "line", from: at(out, second), to: at(reach, second) });
    cursor = centre + second * offset;
  }
  segments.push({ kind: "arc", from: cursor, to });
  return segments.filter((segment) => segment.kind === "line" || Math.abs(segment.to - segment.from) > 1e-9);
}

/**
 * The P-clip's bore outline from where the upper tab's inner face meets the bore (raw x = rIn - gap, z < 0) round to
 * the lower tab's tangent point (rIn, 0). Keeps every flexible slot at least PIPE_CLAMP_SLOT_MIN_BAND clear of the
 * vertical slit wall x = rIn - gap so slots never break into the slit.
 */
export function pipeClampPClipBoreSegments(plan: Pick<PipeClampPlan, "rIn" | "gap" | "slots">): PipeClampBoreSegment[] {
  const xUIn = plan.rIn - plan.gap;
  const zUIn = -Math.sqrt(Math.max(0, plan.rIn * plan.rIn - xUIn * xUIn));
  const aUIn = Math.atan2(zUIn, xUIn) + 2 * Math.PI;
  if (!plan.slots) return [{ kind: "arc", from: aUIn, to: 0 }];
  const half = plan.slots.width / 2;
  const out = plan.rIn + plan.slots.depth;
  const reach = Math.hypot(out, half);
  const xLimit = xUIn - PIPE_CLAMP_SLOT_MIN_BAND;
  let slotStart = aUIn;
  if (xLimit < reach) {
    const phi = Math.atan2(half, out);
    const cMax = 2 * Math.PI - Math.acos(clamp(xLimit / reach, -1, 1)) - phi;
    slotStart = Math.min(aUIn, cMax + (PIPE_CLAMP_SLOT_END_MARGIN + half) / plan.rIn);
  }
  if (slotStart <= 1e-6) return [{ kind: "arc", from: aUIn, to: 0 }];
  const body = pipeClampBoreSegments(plan, slotStart, 0);
  if (aUIn - slotStart > 1e-9) {
    if (body[0]?.kind === "arc") body[0] = { kind: "arc", from: aUIn, to: body[0].to };
    else body.unshift({ kind: "arc", from: aUIn, to: slotStart });
  }
  return body;
}
