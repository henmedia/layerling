import type { MouldingProfile, MouldingSide } from "@/lib/mouldingProfile";

/** A roof gutter with downpipes (Discussion #3130), a choice of the moulding tool. */
export const GUTTER_SHAPES = ["round", "box"] as const;
export const GUTTER_PIPES = ["none", "left", "right", "both"] as const;

export type GutterSettings = {
  shape: (typeof GUTTER_SHAPES)[number];
  /** How far it stands out of the roof's edge and how deep a box gutter is, outside, mm. A half round one is half as deep as wide. */
  width: number;
  height: number;
  /** How thick its walls are, and those of a hollow pipe, mm. */
  wall: number;
  /** Seen from outside, standing before the wall. */
  pipes: (typeof GUTTER_PIPES)[number];
  /** The pipe's diameter, mm. */
  pipe: number;
  hollow: boolean;
  /** Two small brackets on the pipe, against the wall. */
  brackets: boolean;
};

export const GUTTER_DEFAULTS: Readonly<GutterSettings> = { shape: "round", width: 6, height: 4, wall: 1, pipes: "right", pipe: 3, hollow: false, brackets: false };
/** How far its rim lies below the edge of the roof, mm. */
export const GUTTER_DROP = 0.3;

type Size = "width" | "height" | "wall" | "pipe";

/**
 * The sizes that go with the others set: at least half of the width stays open between the walls, and a pipe is never
 * wider than that opening, as one almost as wide as the gutter cannot be joined to it.
 */
export function gutterLimits({ width, wall, hollow, pipes }: Pick<GutterSettings, "width" | "wall" | "hollow"> & Partial<Pick<GutterSettings, "pipes">>): Record<Size, { min: number; max: number }> {
  const hollowPipe = hollow && pipes !== "none";
  return {
    width: { min: 3, max: 200 },
    wall: { min: 0.4, max: Math.min(10, (width - (hollowPipe ? 0.2 : 0)) / 4) },
    height: { min: Math.max(1.5, wall * 1.5), max: 200 },
    pipe: { min: hollowPipe ? wall * 2 + 0.2 : 1, max: width - 2 * wall },
  };
}

const SIZES: Size[] = ["width", "wall", "height", "pipe"];
const isSize = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** Settings a gutter can be made with: each size as near to the one asked for as the others let it. */
export function normalizeGutter(value: unknown): GutterSettings {
  const stored = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const settings: GutterSettings = {
    ...GUTTER_DEFAULTS,
    shape: GUTTER_SHAPES.find((shape) => shape === stored.shape) ?? GUTTER_DEFAULTS.shape,
    pipes: GUTTER_PIPES.find((pipes) => pipes === stored.pipes) ?? GUTTER_DEFAULTS.pipes,
    hollow: stored.hollow === true,
    brackets: stored.brackets === true,
  };
  for (const key of SIZES) {
    const { min, max } = gutterLimits(settings)[key];
    const size = stored[key];
    settings[key] = Math.min(max, Math.max(min, isSize(size) ? size : GUTTER_DEFAULTS[key]));
  }
  return settings;
}

/** The names the MCP tool has for the sizes and choices. */
const MCP_NAMES = { width: "width", height: "height", wall: "wall", pipe: "pipeDiameter" } as const;

/** What only a gutter has of the MCP tool's settings. */
export const GUTTER_PARAMS = ["gutterShape", "wall", "pipes", "pipeDiameter", "hollowPipe", "pipeBrackets"] as const;

/** The gutter an MCP call asks for; refuses what the panel does not let a person set. */
export function gutterFromParams(params: Record<string, unknown>): GutterSettings {
  const choice = (key: string, options: readonly string[]) => {
    const value = params[key];
    if (value !== undefined && value !== null && !options.includes(value as string)) throw new Error(`${key} must be one of: ${options.join(", ")}`);
    return value;
  };
  const flag = (key: string) => {
    const value = params[key];
    if (value !== undefined && value !== null && typeof value !== "boolean") throw new Error(`${key} must be true or false`);
    return value;
  };
  if (flag("otherFace") === true) throw new Error('otherFace cannot be used with profile "gutter"; a roof gutter always hangs under the edge');
  const asked: Record<string, unknown> = { shape: choice("gutterShape", GUTTER_SHAPES), pipes: choice("pipes", GUTTER_PIPES), hollow: flag("hollowPipe"), brackets: flag("pipeBrackets") };
  for (const key of SIZES) asked[key] = params[MCP_NAMES[key]];
  const settings = normalizeGutter(asked);
  const limits = gutterLimits(settings);
  for (const key of SIZES) {
    const value = asked[key];
    if (value === undefined || value === null) continue;
    if (key === "height" && settings.shape === "round") {
      const half = settings.width / 2;
      if (!isSize(value) || Math.abs(value - half) > 1e-6) {
        throw new Error(`height cannot be set on a round gutter (it is always half the width, ${Number(half.toFixed(3))} mm); use gutterShape "box" to set height`);
      }
      continue;
    }
    const { min, max } = limits[key];
    if (!isSize(value) || value < min - 1e-9 || value > max + 1e-9) {
      const why = key === "pipe" ? " for this gutter: no wider than its opening, and a hollow pipe needs its walls" : key === "wall" ? " for this width" : "";
      throw new Error(`${MCP_NAMES[key]} must be from ${Number(min.toFixed(3))} to ${Number(max.toFixed(3))} mm${why}`);
    }
  }
  return settings;
}

/** How far the underside of the gutter lies below the edge of the roof. */
export const gutterFloor = ({ shape, width, height }: GutterSettings) => GUTTER_DROP + (shape === "box" ? height : width / 2);

/** The outside of the gutter, and the room in it, which goes on above the rim to cut it open. */
export function gutterProfiles(settings: GutterSettings): { outer: MouldingProfile; inner: MouldingProfile } {
  const line = (p: number, q: number): MouldingSide => ({ kind: "line", to: [p, q] });
  const { width: w, height: h, wall: t } = settings;
  const q = GUTTER_DROP, above = q - 2;
  if (settings.shape === "box") {
    return {
      outer: { start: [0, q], sides: [line(w, q), line(w, q + h), line(0, q + h), line(0, q)] },
      inner: { start: [t, above], sides: [line(w - t, above), line(w - t, q + h - t), line(t, q + h - t), line(t, above)] },
    };
  }
  const r = w / 2, heel = Math.PI * 0.75;
  return {
    // Flat at the back down to halfway round, so that it lies against the wall with a strip and not with a line.
    outer: {
      start: [0, q],
      sides: [
        line(w, q),
        { kind: "arc", via: [r + r * Math.cos(heel / 2), q + r * Math.sin(heel / 2)], to: [r + r * Math.cos(heel), q + r * Math.sin(heel)] },
        line(0, q + r * Math.sin(heel)),
        line(0, q),
      ],
    },
    inner: { start: [t, above], sides: [line(w - t, above), line(w - t, q), { kind: "arc", via: [r, q + r - t], to: [t, q] }, line(t, above)] },
  };
}
