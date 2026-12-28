import type { SurfaceTexturePattern, SurfaceTextureSettings } from "@/lib/surfaceTexture";
import type { RoofKind } from "@/lib/surfaceTextureRoof";

/**
 * The model scale of a surface texture (Discussion #2924): bricks, boards, beams, stones and roof coverings at the size
 * the real ones have, brought to a scale such as 1:87 for H0, so they fit the windows and doors of the same scale (see
 * archPartShape.ts). The scale is kept as the number behind "1:", 0 for sizes set by hand.
 *
 * A scale fills in the sizes (SURFACE_TEXTURE_SIZE_KEYS) nobody has set; normalizeSurfaceTexture does that as it does
 * with a pattern's own start. A size changed afterwards is kept until a scale, a pattern or a covering is chosen anew.
 */
export const SURFACE_TEXTURE_SCALE_LIMITS = [10, 500] as const;

/** The sizes in mm a scale sets. */
export const SURFACE_TEXTURE_SIZE_KEYS = [
  "spacing", "depth", "brickHeight", "brickJoint", "brickPlasterHole", "brickPlasterDepth", "sidingGap", "timberHeight", "timberBeam", "stoneJoint", "roofWidth", "roofGap",
] as const satisfies readonly (keyof SurfaceTextureSettings)[];
type SizeKey = (typeof SURFACE_TEXTURE_SIZE_KEYS)[number];
type Sizes = Partial<Record<SizeKey, number>>;

/**
 * What the real things measure, mm. A brick with its joint is 225 x 75, the British one: between the American (about
 * 203 x 68) and the German (250 x 83), and three times as long as high as all of them.
 */
const REAL_SIZES: Partial<Record<SurfaceTexturePattern, Sizes>> = {
  bricks: { spacing: 225, brickHeight: 75, brickJoint: 10, depth: 10, brickPlasterHole: 1000, brickPlasterDepth: 20 },
  siding: { spacing: 200, sidingGap: 5, depth: 25 },
  timber: { spacing: 1000, timberHeight: 2600, timberBeam: 200, depth: 30 },
  stones: { spacing: 350, stoneJoint: 25, depth: 40 },
};
/** A roof's course by its covering, what a piece shows of itself (metal: from seam to seam), and how far it stands out. */
const REAL_ROOFS: Record<RoofKind, { spacing: number; depth: number }> = {
  shingles: { spacing: 145, depth: 10 },
  shakes: { spacing: 200, depth: 25 },
  slate: { spacing: 200, depth: 10 },
  tiles: { spacing: 340, depth: 60 },
  sTile: { spacing: 340, depth: 70 },
  beaver: { spacing: 150, depth: 20 },
  metal: { spacing: 500, depth: 30 },
};
const REAL_ROOF_GAP = 8;

/**
 * Joints and depths are never set finer than this, mm: a joint of 10 mm is 0.1 mm wide at 1:87, and neither its width
 * nor its depth would show in a print.
 */
export const SURFACE_TEXTURE_SCALE_FINEST = 0.2;
const FINE_KEYS: ReadonlySet<SizeKey> = new Set(["depth", "brickJoint", "brickPlasterDepth", "sidingGap", "stoneJoint", "roofGap"]);

/** Whether a pattern shows something with a real size, and so can be laid in a scale. */
export function surfaceTextureTakesScale(pattern: SurfaceTexturePattern) {
  return pattern === "roof" || REAL_SIZES[pattern] !== undefined;
}

/** A scale as a texture keeps it: the number behind "1:" within its limits, or 0 for none and for nonsense. */
export function normalizeSurfaceTextureScale(value: number) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const [lo, hi] = SURFACE_TEXTURE_SCALE_LIMITS;
  return Math.round(Math.min(hi, Math.max(lo, value)) * 100) / 100;
}

/** The sizes a pattern has in a scale, mm to a hundredth; none without a scale or for a pattern that takes none. */
export function surfaceTextureScaleSizes({ pattern, roofType, modelScale }: Pick<SurfaceTextureSettings, "pattern" | "roofType" | "modelScale">): Sizes {
  // A piece's width is left to the covering (0), which takes it from the course.
  const real: Sizes | undefined = pattern === "roof" ? { ...REAL_ROOFS[roofType], roofGap: REAL_ROOF_GAP, roofWidth: 0 } : REAL_SIZES[pattern];
  if (!real || !(modelScale > 0)) return {};
  return Object.fromEntries((Object.entries(real) as [SizeKey, number][]).map(([key, size]) => {
    const scaled = Math.round((size / modelScale) * 100) / 100;
    return [key, FINE_KEYS.has(key) ? Math.max(SURFACE_TEXTURE_SCALE_FINEST, scaled) : scaled];
  }));
}

/** Every size left open, to be laid over settings: normalizeSurfaceTexture then fills them in from the scale or the pattern's start. */
export function surfaceTextureSizesOpen(): Partial<SurfaceTextureSettings> {
  return Object.fromEntries(SURFACE_TEXTURE_SIZE_KEYS.map((key) => [key, undefined]));
}

/**
 * What a change of a texture leaves open of the sizes it had (for an assistant's call, which names only what it changes): all
 * of them when it names a scale, or another pattern or roof covering on a texture in a scale; else nothing. Taking the
 * scale off (0) keeps the sizes.
 */
export function surfaceTextureSizesToRefill(stored: Partial<SurfaceTextureSettings>, change: Record<string, unknown>): Partial<SurfaceTextureSettings> {
  const before = normalizeSurfaceTextureScale(stored.modelScale ?? 0);
  const named = change.modelScale !== undefined && normalizeSurfaceTextureScale(Number(change.modelScale)) > 0;
  const other = (key: "pattern" | "roofType") => change[key] !== undefined && change[key] !== stored[key];
  const patternNow = change.pattern ?? stored.pattern;
  return named || (before > 0 && (other("pattern") || (patternNow === "roof" && change.modelScale === undefined && other("roofType")))) ? surfaceTextureSizesOpen() : {};
}
