/**
 * Picture frame (Discussion #2448): every setting of the frame, its limits and defaults, and the measures that follow
 * from them. Plain data and arithmetic, no geometry; the body is built in frameGeometry.ts.
 *
 * Lengths are in millimetres. "The picture" is the photo. With a mat in front of it, the mat's window lies a little over
 * the photo's edge and the mat's border shows round it, so the frame grows by that border. The frame is built round the sight opening,
 * the edge of what is seen from the front; "across" (u) counts from that edge outwards and "up" (v) from the back to the
 * face.
 */

/** The outline of the sight opening: a rectangle, one with rounded corners, an arch on top, or an oval (a circle when square). */
export type PictureFrameOutline = "rect" | "rounded" | "arch" | "oval";

/**
 * The profile, the moulding's cross-section seen from its end: flat, bevelled down towards the picture, rising towards
 * it, a hollow (cove), a half-round bead, an ogee (an S curve ending in a small bead inside), steps, a flat band with
 * a bead (astragal) inside, or a channel down its middle.
 */
export type PictureFrameProfile = "flat" | "bevel" | "rising" | "cove" | "bead" | "ogee" | "steps" | "astragal" | "channel";

/** The outer edge seen from above: straight, or with waves, scallops, pearls or a zigzag running round. */
export type PictureFrameEdge = "plain" | "waves" | "scallops" | "pearls" | "zigzag";

/**
 * Hangers on the back (Discussion #2690): none, one keyhole slot in the middle of the top bar, or two on the top bar,
 * for a nail or screw in the wall.
 */
export type PictureFrameHangers = "none" | "center" | "two";

/**
 * Turn buttons on the back that hold the backing in the rabbet (Discussion #2883): none, one in the middle of each side,
 * or two on each side. They print in place with the frame (frameHolders.ts).
 */
export type PictureFrameTurnButtons = "none" | "one" | "two";

/**
 * How many pictures the frame holds (Discussion #2883): one, two side by side with a shared bar between them, or two in
 * frames of their own with a hinge, to stand on a shelf (framePair.ts). Both pictures have the same size.
 */
export type PictureFramePictures = "single" | "joined" | "hinge";

/** What covers the picture at the front, by its thickness: nothing, a clear film, acrylic or glass. */
export type PictureFrameGlass = "none" | "film" | "acrylic1" | "acrylic2" | "glass2" | "glass3";

export type PictureFrameSettings = {
  /** One picture, or two of the same size: side by side, or joined by a hinge. */
  pictures?: PictureFramePictures;
  /**
   * Hinge: its pin sits just above the face, so the two frames close flat like a book. Off, the hinge stays below the face
   * and the frames fold about half way. A hinged frame saved before there was this setting has none and keeps its body.
   */
  hingeFlat?: boolean;
  outline?: PictureFrameOutline;
  /** Rounded outline: the radius of the sight opening's corners. */
  cornerRadius?: number;
  /** The picture's (the photo's) width and height, mm. */
  artWidth?: number;
  artHeight?: number;
  /** How far the frame reaches over the picture's edge at the front (over the mat's outer edge with a mat). */
  overlap?: number;
  glass?: PictureFrameGlass;
  /** The photo's thickness: paper about 0.3 mm, a print on board more. */
  artThickness?: number;
  /** A mat in front of the photo, its window showing the photo and its border round it. */
  mat?: boolean;
  /** How wide the mat shows round the photo, mm. */
  matBorder?: number;
  matThickness?: number;
  /** The backing board's thickness, held in the rabbet behind the picture. */
  backerThickness?: number;
  profile?: PictureFrameProfile;
  /** The moulding's width seen from the front, from the sight opening out, mm. */
  profileWidth?: number;
  /** The moulding's height from the back to its highest point, mm. */
  profileHeight?: number;
  /** How much lower the face goes at its lowest point than at its highest: the depth of the profile's shape, mm. */
  relief?: number;
  /** A small chamfer along both visible edges of the face, so they are not sharp, mm (0 for sharp edges). */
  edgeBreak?: number;
  edge?: PictureFrameEdge;
  /** How far the outer edge's pattern stands out, mm. */
  edgeAmplitude?: number;
  /** How long one wave, scallop, pearl or zigzag is, mm; the count is rounded so the pattern closes round the frame. */
  edgePitch?: number;
  /** Keyhole slots in the back of the top bar to hang the frame on a nail or screw. */
  hangers?: PictureFrameHangers;
  /** Turn buttons on the back that hold the backing in the rabbet. */
  turnButtons?: PictureFrameTurnButtons;
};

export type NormalizedPictureFrameSettings = Required<PictureFrameSettings>;

export const PICTURE_FRAME_PICTURES: readonly PictureFramePictures[] = ["single", "joined", "hinge"];
export const PICTURE_FRAME_OUTLINES: readonly PictureFrameOutline[] = ["rect", "rounded", "arch", "oval"];
export const PICTURE_FRAME_PROFILES: readonly PictureFrameProfile[] = ["flat", "bevel", "rising", "cove", "bead", "ogee", "steps", "astragal", "channel"];
export const PICTURE_FRAME_EDGES: readonly PictureFrameEdge[] = ["plain", "waves", "scallops", "pearls", "zigzag"];
export const PICTURE_FRAME_HANGERS: readonly PictureFrameHangers[] = ["none", "center", "two"];
export const PICTURE_FRAME_TURN_BUTTONS: readonly PictureFrameTurnButtons[] = ["none", "one", "two"];
export const PICTURE_FRAME_GLASSES: readonly PictureFrameGlass[] = ["none", "film", "acrylic1", "acrylic2", "glass2", "glass3"];

/** The thickness of each kind of cover, mm. */
export const PICTURE_FRAME_GLASS_THICKNESS: Record<PictureFrameGlass, number> = {
  none: 0,
  film: 0.5,
  acrylic1: 1,
  acrylic2: 2,
  glass2: 2,
  glass3: 3,
};

/** Smallest and largest value of each number, and the step the panel moves it by. */
export const PICTURE_FRAME_LIMITS = {
  cornerRadius: [2, 200, 1],
  artWidth: [30, 1500, 1],
  artHeight: [30, 1500, 1],
  overlap: [2, 15, 0.5],
  artThickness: [0, 5, 0.1],
  matBorder: [5, 150, 1],
  matThickness: [0.8, 3, 0.1],
  backerThickness: [1.2, 5, 0.1],
  profileWidth: [10, 120, 0.5],
  profileHeight: [5, 60, 0.5],
  relief: [0, 40, 0.5],
  edgeBreak: [0, 3, 0.1],
  edgeAmplitude: [0.5, 15, 0.5],
  edgePitch: [6, 80, 1],
} as const satisfies Record<string, readonly [number, number, number]>;

export type PictureFrameNumberKey = keyof typeof PICTURE_FRAME_LIMITS;

/** A 13 x 18 cm photo behind 1 mm acrylic in an ogee moulding 24 mm wide and 16 mm high. */
export const PICTURE_FRAME_DEFAULTS: NormalizedPictureFrameSettings = {
  pictures: "single",
  hingeFlat: true,
  outline: "rect",
  cornerRadius: 20,
  artWidth: 130,
  artHeight: 180,
  overlap: 4,
  glass: "acrylic1",
  artThickness: 0.3,
  mat: false,
  matBorder: 30,
  matThickness: 1.2,
  backerThickness: 2,
  profile: "ogee",
  profileWidth: 24,
  profileHeight: 16,
  relief: 6,
  edgeBreak: 0.6,
  edge: "plain",
  edgeAmplitude: 3,
  edgePitch: 20,
  hangers: "none",
  turnButtons: "none",
};

/** Common picture sizes (width x height in mm) the panel offers; any other size can be typed. */
export const PICTURE_FRAME_FORMATS: readonly { id: string; width: number; height: number }[] = [
  { id: "9x13", width: 90, height: 130 },
  { id: "10x15", width: 100, height: 150 },
  { id: "13x18", width: 130, height: 180 },
  { id: "15x20", width: 150, height: 200 },
  { id: "18x24", width: 180, height: 240 },
  { id: "20x30", width: 200, height: 300 },
  { id: "A5", width: 148, height: 210 },
  { id: "A4", width: 210, height: 297 },
  { id: "24x30", width: 240, height: 300 },
  { id: "30x40", width: 300, height: 400 },
  { id: "A3", width: 297, height: 420 },
  { id: "20x20", width: 200, height: 200 },
  { id: "30x30", width: 300, height: 300 },
];

/** Fixed measures of the way the frame is built. */
export const PICTURE_FRAME_BUILD = {
  /** Room in the rabbet behind the backing for the clips that hold it (a floor under their pocket and the clip itself). */
  holderRoom: 2.6,
  /** The thinnest the lip over the rabbet may be, so it carries the glass. */
  lipMin: 1.2,
  /** Room for picture and glass in the rabbet, on each side. */
  paperPlay: 0.5,
  /** Room in the rabbet's depth, so the stack goes in without force. */
  stackPlay: 0.3,
  /** How far a mat's window lies over the photo's edge. */
  matOverlap: 2,
  /** The least wall behind the rabbet, so the moulding does not end in a thin strip outside it. */
  minWall: 6,
} as const;

const clampNumber = (value: unknown, [min, max]: readonly [number, number, number], fallback: number) => {
  // null, "", true and [] would count as 0 or 1 for Number(): they are no numbers, the default stands.
  if (value === null || value === undefined || typeof value === "boolean" || Array.isArray(value) || (typeof value === "string" && value.trim() === "")) return fallback;
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
};

const oneOf = <T extends string>(value: unknown, list: readonly T[], fallback: T): T => (list.includes(value as T) ? (value as T) : fallback);

/** Settings from anywhere (the panel, a file, MCP) brought to allowed values; anything missing or unknown takes the default. */
export function normalizePictureFrameSettings(input?: PictureFrameSettings | null): NormalizedPictureFrameSettings {
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out = { ...PICTURE_FRAME_DEFAULTS };
  for (const key of Object.keys(PICTURE_FRAME_LIMITS) as PictureFrameNumberKey[]) {
    out[key] = clampNumber(source[key], PICTURE_FRAME_LIMITS[key], PICTURE_FRAME_DEFAULTS[key]);
  }
  out.pictures = oneOf(source.pictures, PICTURE_FRAME_PICTURES, PICTURE_FRAME_DEFAULTS.pictures);
  out.outline = oneOf(source.outline, PICTURE_FRAME_OUTLINES, PICTURE_FRAME_DEFAULTS.outline);
  out.profile = oneOf(source.profile, PICTURE_FRAME_PROFILES, PICTURE_FRAME_DEFAULTS.profile);
  out.edge = oneOf(source.edge, PICTURE_FRAME_EDGES, PICTURE_FRAME_DEFAULTS.edge);
  out.glass = oneOf(source.glass, PICTURE_FRAME_GLASSES, PICTURE_FRAME_DEFAULTS.glass);
  out.hangers = oneOf(source.hangers, PICTURE_FRAME_HANGERS, PICTURE_FRAME_DEFAULTS.hangers);
  out.turnButtons = oneOf(source.turnButtons, PICTURE_FRAME_TURN_BUTTONS, PICTURE_FRAME_DEFAULTS.turnButtons);
  // Hinged frames from before this setting (1.211 and 1.212) are stored without it: they keep the hinge they had.
  out.hingeFlat = typeof source.hingeFlat === "boolean" ? source.hingeFlat : out.pictures !== "hinge";
  out.mat = typeof source.mat === "boolean" ? source.mat : PICTURE_FRAME_DEFAULTS.mat;
  return out;
}

/** A stable text of the settings, for cache keys and comparisons. */
export function pictureFrameSettingsKey(input?: PictureFrameSettings | null): string {
  const settings = normalizePictureFrameSettings(input);
  return (Object.keys(PICTURE_FRAME_DEFAULTS) as (keyof NormalizedPictureFrameSettings)[]).map((key) => `${key}:${settings[key]}`).join("|");
}

export function pictureFrameSettingsEqual(a?: PictureFrameSettings | null, b?: PictureFrameSettings | null) {
  if (a === b) return true;
  return pictureFrameSettingsKey(a) === pictureFrameSettingsKey(b);
}

/** Every measure that follows from the settings. */
export type PictureFrameDims = {
  /** The sight opening, what is seen of the picture from the front. */
  sightWidth: number;
  sightHeight: number;
  /** A mat's window (0 without a mat). */
  windowWidth: number;
  windowHeight: number;
  /** The rabbet's inside size: what glass, mat and backing may be at most (a photo without a mat is its own size). */
  rabbetWidth: number;
  rabbetHeight: number;
  /** The rabbet's depth from the back: holders, backing, photo, mat, glass and a little room. */
  rabbet: number;
  /** How far the rabbet's wall lies outside the sight opening: the overlap and the room round the picture. */
  lipU: number;
  /** The face's lowest allowed height: the rabbet, and the lip over it. */
  minFace: number;
  /** The moulding's height and width as built; raised or widened where the rabbet needs it. */
  height: number;
  heightRaised: boolean;
  faceWidth: number;
  faceWidened: boolean;
  /** How far the outer edge's pattern reaches out (0 for a plain edge). */
  edgeAmplitude: number;
  /** The outside size of the frame round one picture; two pictures are wider (framePair.ts). */
  outerWidth: number;
  outerHeight: number;
  /** Whether the picture is too small for the overlap or the mat: no body can be built then. */
  tooSmall: boolean;
};

/** The measures of a frame with these settings. */
export function pictureFrameDims(input?: PictureFrameSettings | null): PictureFrameDims {
  const p = normalizePictureFrameSettings(input);
  const build = PICTURE_FRAME_BUILD;
  const matThickness = p.mat ? p.matThickness : 0;
  // From the back to the face: the holders' room, backing, photo, mat, glass, a little air.
  const rabbet = build.holderRoom + p.backerThickness + p.artThickness + matThickness + PICTURE_FRAME_GLASS_THICKNESS[p.glass] + build.stackPlay;
  const lipU = p.overlap + build.paperPlay;
  const minFace = rabbet + build.lipMin;
  let sightWidth: number, sightHeight: number, windowWidth = 0, windowHeight = 0;
  if (p.mat) {
    // The mat's window lies a little over the photo, and its border shows round it inside the frame.
    windowWidth = p.artWidth - 2 * build.matOverlap;
    windowHeight = p.artHeight - 2 * build.matOverlap;
    sightWidth = windowWidth + 2 * p.matBorder;
    sightHeight = windowHeight + 2 * p.matBorder;
  } else {
    sightWidth = p.artWidth - 2 * p.overlap;
    sightHeight = p.artHeight - 2 * p.overlap;
  }
  const height = Math.max(p.profileHeight, minFace + 1);
  const faceWidth = Math.max(p.profileWidth, lipU + build.minWall);
  const edgeAmplitude = p.edge === "plain" ? 0 : p.edgeAmplitude;
  const tooSmall = sightWidth < 10 || sightHeight < 10;
  return {
    sightWidth: Math.max(10, sightWidth),
    sightHeight: Math.max(10, sightHeight),
    windowWidth: Math.max(0, windowWidth),
    windowHeight: Math.max(0, windowHeight),
    rabbetWidth: Math.max(10, sightWidth) + 2 * lipU,
    rabbetHeight: Math.max(10, sightHeight) + 2 * lipU,
    rabbet,
    lipU,
    minFace,
    height,
    heightRaised: height > p.profileHeight + 1e-9,
    faceWidth,
    faceWidened: faceWidth > p.profileWidth + 1e-9,
    edgeAmplitude,
    outerWidth: Math.max(10, sightWidth) + 2 * (faceWidth + edgeAmplitude),
    outerHeight: Math.max(10, sightHeight) + 2 * (faceWidth + edgeAmplitude),
    tooSmall,
  };
}

/**
 * The profiles whose curves meet at the mitred corners of a square frame in a way the kernel's offset never got past, each
 * measured grown and shrunk, by 0.2 and 1 mm. The straight ones it does at once, the bead slowly.
 */
const STOPS_OFFSET: ReadonlySet<PictureFrameProfile> = new Set(["cove", "ogee", "channel", "astragal"]);

/** Whether the kernel is known to fail on offsetting this frame. `sideways`: sides only, which it does for the astragal. */
export function pictureFrameStopsOffset(settings: PictureFrameSettings | null | undefined, sideways: boolean) {
  const { outline, profile } = normalizePictureFrameSettings(settings ?? undefined);
  return outline === "rect" && STOPS_OFFSET.has(profile) && !(sideways && profile === "astragal");
}
