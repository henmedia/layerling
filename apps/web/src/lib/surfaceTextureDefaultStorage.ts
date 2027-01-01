import type { SurfaceTextureSettings } from "@/lib/surfaceTexture";
import type { SurfaceTextureOwnImage } from "@/lib/surfaceTextureImages";

/**
 * Lightweight storage and validation for the saved default surface texture (Discussion #2676).
 * Kept free of runtime imports from `surfaceTexture.ts` (550 KB) so `settingsFile.ts` and the start page
 * can export, validate and restore the saved default without pulling the texture mesh engine into their bundle.
 * Full normalization always runs in `savedSurfaceTextureDefault()` via `normalizeSurfaceTexture`.
 */
export const SURFACE_TEXTURE_DEFAULT_STORAGE_KEY = "layerling.editor.surfaceTextureDefault";
export const SURFACE_TEXTURE_DEFAULT_EVENT = "layerling:surface-texture-default-changed";

/** Mirrors `SURFACE_TEXTURE_PATTERNS` in `surfaceTexture.ts` (verified by unit test). */
export const SURFACE_TEXTURE_DEFAULT_PATTERNS = [
  "grooves", "knurl", "honeycomb", "bumps", "cells", "hammered", "wrinkle", "topographic",
  "bricks", "siding", "timber", "stones", "roof", "squares", "triangles", "knit", "rope",
  "weave", "bark", "wood", "carbon", "grain", "image", "cracks", "text", "tufted",
] as const;

/** Mirrors `SURFACE_TEXTURE_LIMITS` in `surfaceTexture.ts` (verified by unit test). */
export const SURFACE_TEXTURE_DEFAULT_LIMITS: Record<string, readonly [number, number]> = {
  modelScale: [0, 500],
  spacing: [0.5, 200],
  depth: [0.05, 5],
  width: [0.1, 1],
  angle: [-90, 90],
  faceTurn: [-180, 180],
  bottomFree: [0, 90],
  topFree: [0, 90],
  zoneFrom: [0, 100],
  zoneTo: [0, 100],
  edgeAngle: [5, 90],
  fade: [0, 10],
  margin: [0, 30],
  crackCount: [0, 24],
  crackLength: [5, 300],
  crackWidth: [0.2, 8],
  crackBranch: [0, 1],
  crackJag: [0, 1],
  crackRough: [0, 1],
  crackSeed: [0, 99999],
  crackRecess: [0, 3],
  textSize: [2, 200],
  textAround: [-180, 180],
  textHeight: [0, 100],
  textTurn: [-180, 180],
  seed: [1, 9999],
  carbonCross: [0, 50],
  brickHeight: [0.5, 100],
  brickJoint: [0.1, 10],
  brickVary: [0, 1],
  brickSizes: [0, 1],
  brickPlaster: [0, 0.95],
  brickPlasterHole: [1, 100],
  brickPlasterDepth: [0.1, 5],
  sidingLap: [0, 1],
  sidingGap: [0, 10],
  timberHeight: [3, 300],
  timberBeam: [0.3, 30],
  timberRails: [0, 2],
  timberGrain: [0, 1],
  stoneVary: [0, 1],
  stoneRound: [0, 1],
  stoneJoint: [0.1, 10],
  roofWidth: [0, 200],
  roofGap: [0, 5],
  tileGap: [0.2, 50],
  tileChecker: [0, 1],
  ringWidth: [0.3, 20],
  woodKnots: [0, 12],
  woodWobble: [0, 1],
  tileHeight: [0, 200],
  imageTurn: [-180, 180],
  imageBlur: [0, 8],
  tuftHeight: [0, 200],
  tuftCurve: [0, 1],
  tuftPuff: [0, 1],
  tuftSeamWidth: [0.2, 10],
  tuftSeamDepth: [0, 1],
  tuftFolds: [0, 1],
  tuftSurfaceSize: [0.4, 20],
  tuftSurfaceDepth: [0.05, 2],
  tuftButtonSize: [0.8, 60],
  tuftButtonHeight: [0.05, 1],
  tuftButtonSurfaceSize: [0.4, 20],
  tuftButtonSurfaceDepth: [0.05, 2],
};

const INTEGER_KEYS = new Set(["crackCount", "crackSeed", "seed", "woodKnots", "timberRails"]);
const BOOLEAN_KEYS = new Set([
  "keepEdges", "outside", "inside", "crackGold", "patternPart", "brickLoose", "textVertical", "tileFromBottom", "imageInvert", "roofPerCourse", "tuftButtonPart",
]);
const CHOICE_KEYS = new Set([
  "profile", "bumpGrid", "capStyle", "capEdge", "direction", "projection", "axis", "detail",
  "topoStyle", "crackStyle", "crackStart", "carbonWeave", "brickBond", "sidingBoards",
  "timberBracing", "roofType", "barkType", "woodType", "woodCut", "image", "imageTiling",
  "tuftStyle", "tuftSeam", "tuftSurface", "tuftButton", "tuftButtonSurface",
]);
const FREE_TEXT_MAX: Record<string, number> = { textContent: 200, textFont: 120 };

const OWN_IMAGE_MAX_SIDE = 512;
const OWN_IMAGE_OUTLINE_UNITS = 8192;
const OWN_IMAGE_OUTLINE_MAX_POINTS = 20_000;

function sanitizeOwnImage(input: unknown): SurfaceTextureOwnImage | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const { width, height, data, outline } = input as { width?: unknown; height?: unknown; data?: unknown; outline?: unknown };
  if (typeof width !== "number" || typeof height !== "number" || typeof data !== "string") return null;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2) return null;
  if (width > OWN_IMAGE_MAX_SIDE || height > OWN_IMAGE_MAX_SIDE) return null;
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(data)) return null;
  const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
  if (Math.floor(((data.length - padding) * 3) / 4) !== width * height) return null;
  const rings: number[][] = [];
  if (Array.isArray(outline)) {
    let budget = OWN_IMAGE_OUTLINE_MAX_POINTS * 2;
    for (const ring of outline) {
      if (!Array.isArray(ring) || ring.length < 6 || ring.length % 2 !== 0 || ring.length > budget) continue;
      if (!ring.every((value) => Number.isInteger(value) && value >= 0 && value <= OWN_IMAGE_OUTLINE_UNITS)) continue;
      rings.push(ring.slice());
      budget -= ring.length;
    }
  }
  return rings.length ? { width, height, data, outline: rings } : { width, height, data };
}

/**
 * Validates and sanitizes a stored or imported default surface texture without loading the texture engine:
 * rejects non-objects and unknown patterns, clamps numeric limits, strips body-local fields and unused images.
 */
export function sanitizeStoredSurfaceTextureDefault(input: unknown): Partial<SurfaceTextureSettings> | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const source = input as Record<string, unknown>;
  const pattern = source.pattern;
  if (typeof pattern !== "string" || !(SURFACE_TEXTURE_DEFAULT_PATTERNS as readonly string[]).includes(pattern)) {
    return null;
  }
  const out: Record<string, unknown> = { pattern };
  for (const [key, [min, max]] of Object.entries(SURFACE_TEXTURE_DEFAULT_LIMITS)) {
    if (!Object.prototype.hasOwnProperty.call(source, key)) continue;
    const raw = source[key];
    if (key === "timberGrain" && (typeof raw === "boolean" || raw === "true" || raw === "false")) {
      out[key] = raw === true || raw === "true" ? 0.5 : 0;
      continue;
    }
    if (typeof raw !== "number" && typeof raw !== "string") continue;
    const n = typeof raw === "string" && raw.trim() === "" ? Number.NaN : Number(raw);
    if (!Number.isFinite(n)) continue;
    const clamped = Math.min(max, Math.max(min, n));
    out[key] = INTEGER_KEYS.has(key) ? Math.round(clamped) : clamped;
  }
  if (typeof out.zoneFrom === "number" && typeof out.zoneTo === "number" && out.zoneTo < out.zoneFrom) {
    [out.zoneFrom, out.zoneTo] = [out.zoneTo, out.zoneFrom];
  }
  for (const key of BOOLEAN_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(source, key)) continue;
    const raw = source[key];
    if (typeof raw === "boolean") out[key] = raw;
    else if (raw === "true" || raw === "false") out[key] = raw === "true";
  }
  for (const [key, maxLength] of Object.entries(FREE_TEXT_MAX)) {
    if (!Object.prototype.hasOwnProperty.call(source, key)) continue;
    if (typeof source[key] === "string") out[key] = source[key].slice(0, maxLength);
  }
  for (const key of CHOICE_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(source, key)) continue;
    const raw = source[key];
    if (typeof raw === "string" && raw.length > 0 && raw.length <= 32) out[key] = raw;
  }
  if (Object.prototype.hasOwnProperty.call(source, "patternColor")) {
    out.patternColor = typeof source.patternColor === "string" && /^#[0-9a-f]{6}$/i.test(source.patternColor)
      ? source.patternColor.toLowerCase()
      : "";
  }
  const showsImage = out.pattern === "image" || (out.pattern === "tufted" && out.tuftButton !== "none" && out.tuftButtonSurface === "image");
  const ownImage = showsImage && out.image === "own" ? sanitizeOwnImage(source.imageOwn) : null;
  out.imageOwn = ownImage;
  if (out.image === "own" && !ownImage) out.image = "topography";
  out.faces = [];
  out.exceptFaces = [];
  out.region = null;
  out.exceptRegions = [];
  out.masks = [];
  out.textOutline = [];
  return out as Partial<SurfaceTextureSettings>;
}

/** Reads and sanitizes the saved default surface texture from `storage`, or null when absent or invalid. */
export function readStoredSurfaceTextureDefault(storage: Pick<Storage, "getItem"> | null): Partial<SurfaceTextureSettings> | null {
  try {
    const raw = storage?.getItem(SURFACE_TEXTURE_DEFAULT_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeStoredSurfaceTextureDefault(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Writes or clears the saved default surface texture in `window.localStorage` and notifies open views in this tab
 * (used by settings file import).
 */
export function writeStoredSurfaceTextureDefault(value: Partial<SurfaceTextureSettings> | null): boolean {
  if (typeof window === "undefined") return false;
  let previousRaw: string | null = null;
  try {
    previousRaw = window.localStorage.getItem(SURFACE_TEXTURE_DEFAULT_STORAGE_KEY);
  } catch {
    previousRaw = null;
  }
  try {
    if (value === null) {
      window.localStorage.removeItem(SURFACE_TEXTURE_DEFAULT_STORAGE_KEY);
    } else {
      const clean = sanitizeStoredSurfaceTextureDefault(value);
      if (!clean) return false;
      window.localStorage.setItem(SURFACE_TEXTURE_DEFAULT_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    return false;
  }
  try {
    window.dispatchEvent(new CustomEvent(SURFACE_TEXTURE_DEFAULT_EVENT, { detail: { previousRaw } }));
  } catch {
    // Non-browser environment without CustomEvent support.
  }
  return true;
}
