import { gutterFromParams, gutterProfiles, normalizeGutter, type GutterSettings } from "@/lib/gutter";
import { MOULDING_PROFILES, mouldingProfile, mouldingProfileFromSketch, type CadMouldingRequest, type MouldingProfileId } from "@/lib/mouldingProfile";
import type { WorkplaneShape } from "@/types/layerling";

/** What the moulding panel is set to (Discussion #3106). `sketchId`: a sketch body of the design whose outline is the profile. */
export type MouldingSettings = {
  profile: MouldingProfileId | "sketch" | "gutter";
  sketchId: string | null;
  /** How far it stands out of the wall and how high it is, mm. */
  width: number;
  height: number;
  /** On the other of the two faces that meet at the edge. */
  otherFace: boolean;
  /** The roof gutter (Discussion #3130), with sizes of its own, from the first time it is chosen. */
  gutter?: GutterSettings;
};

/** The sizes a moulding takes, mm. */
export const MOULDING_SIZE = { min: 0.2, max: 200 };
export const MOULDING_NO_SKETCH_MESSAGE = "Choose the sketch whose outline is the profile";
const MOULDING_SETTINGS_KEY = "layerling.moulding.settings";

export const clampMouldingSize = (value: number) => Math.min(MOULDING_SIZE.max, Math.max(MOULDING_SIZE.min, value));

/** Refuses moulding sizes outside the tool's bounds and a non-boolean `otherFace`, for MCP input. */
export function validateMouldingParams(params: Record<string, unknown>) {
  if (params.profile === "gutter") {
    gutterFromParams(params);
    return;
  }
  for (const key of ["width", "height"] as const) {
    const raw = params[key];
    if (raw === undefined || raw === null) continue;
    if (typeof raw !== "number" || !Number.isFinite(raw) || raw < MOULDING_SIZE.min || raw > MOULDING_SIZE.max) {
      throw new Error(`${key} must be from ${MOULDING_SIZE.min} to ${MOULDING_SIZE.max} mm`);
    }
  }
  if (params.otherFace !== undefined && params.otherFace !== null && typeof params.otherFace !== "boolean") {
    throw new Error("otherFace must be true or false");
  }
}

/** Settings the tool can take, anything else left at the defaults for a body whose smallest side is `smallest` mm. */
export function normalizeMouldingSettings(value: unknown, smallest = 40): MouldingSettings {
  const stored = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const width = Math.min(3, Math.round(smallest) / 10);
  const size = (key: string, fallback: number) => {
    const number = stored[key];
    return clampMouldingSize(typeof number === "number" && Number.isFinite(number) ? number : fallback);
  };
  const known = stored.profile === "sketch" || stored.profile === "gutter" || (MOULDING_PROFILES as readonly unknown[]).includes(stored.profile);
  return {
    profile: known ? (stored.profile as MouldingSettings["profile"]) : "ogee",
    sketchId: typeof stored.sketchId === "string" ? stored.sketchId : null,
    width: size("width", width),
    height: size("height", (width * 4) / 3),
    otherFace: stored.otherFace === true,
    ...(stored.profile === "gutter" || stored.gutter ? { gutter: normalizeGutter(stored.gutter) } : {}),
  };
}

/** The settings last used in this browser. A sketch belongs to its design and the face to its body: neither is kept. */
export function readMouldingSettings(smallest: number): MouldingSettings {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(MOULDING_SETTINGS_KEY) ?? "null");
    const kept = normalizeMouldingSettings(stored, smallest);
    return { ...kept, profile: kept.profile === "sketch" ? "ogee" : kept.profile, sketchId: null, otherFace: false };
  } catch {
    return normalizeMouldingSettings(null, smallest);
  }
}

export function writeMouldingSettings(settings: MouldingSettings) {
  try {
    window.localStorage.setItem(MOULDING_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Blocked storage: the settings hold until the page is closed.
  }
}

/** The bodies whose sketch can be a profile. */
export function mouldingSketches(shapes: readonly WorkplaneShape[]) {
  return shapes.filter((shape) => (shape.sketchProfile?.segments.length ?? 0) > 1);
}

/** What the worker is asked for; throws where the sketch is missing or has no closed outline. */
export function mouldingRequest(settings: MouldingSettings, shapes: readonly WorkplaneShape[]): CadMouldingRequest {
  const { profile, width, height, otherFace } = settings;
  if (profile === "gutter") return { profile: gutterProfiles(normalizeGutter(settings.gutter)).outer, otherFace: false };
  if (profile !== "sketch") return { profile: mouldingProfile(profile, width, height), otherFace };
  const sketch = shapes.find((shape) => shape.id === settings.sketchId)?.sketchProfile;
  if (!sketch) throw new Error(MOULDING_NO_SKETCH_MESSAGE);
  return { profile: mouldingProfileFromSketch(sketch, width, height), otherFace };
}
