import type { CookieCutterSettings } from "@/components/workplane/CookieCutterPanel";
import type { LayerViewState } from "@/components/workplane/LayerCheckPanel";
import type { ScalePercentSettings } from "@/components/workplane/ScalePercentPanel";

/*
 * The settings tool panels start with, which the editor holds before a panel is opened: kept apart from the panels,
 * which load when they are opened (Antigravity round 22).
 */

export const LAYER_VIEW_DEFAULTS: LayerViewState = { open: false, layer: 1, mode: "upTo", from: 1, ghost: true, playing: false, speed: 10 };

export const DEFAULT_SCALE_PERCENT_SETTINGS: ScalePercentSettings = {
  percent: 100,
  mode: "together",
  by: "percent",
  ratio: 87,
  useRealSize: false,
  realSize: 10_000,
  axis: "height",
};

export const COOKIE_CUTTER_SETTINGS_DEFAULTS: CookieCutterSettings = {
  support: "bridges",
  plate: 1,
  fillet: 1,
  imprint: 0,
  mirror: true,
  stampClearance: 0.4,
  stampThickness: 4,
  stampRelief: 2,
  stampPattern: "lines",
  stampHandle: true,
  stampPocketFit: 0.15,
};

/** Brings stored cookie cutter settings into range so corrupted or foreign localStorage values fall back cleanly. */
export function normalizeCookieCutterSettings(value: unknown): CookieCutterSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ...COOKIE_CUTTER_SETTINGS_DEFAULTS };
  const raw = value as Record<string, unknown>;
  const clamped = (candidate: unknown, fallback: number, min: number, max: number) =>
    typeof candidate === "number" && Number.isFinite(candidate) ? Math.min(max, Math.max(min, candidate)) : fallback;
  return {
    support: raw.support === "plate" || raw.support === "bridges" || raw.support === "stamp" ? raw.support : COOKIE_CUTTER_SETTINGS_DEFAULTS.support,
    plate: clamped(raw.plate, COOKIE_CUTTER_SETTINGS_DEFAULTS.plate, 0.4, 5),
    fillet: clamped(raw.fillet, COOKIE_CUTTER_SETTINGS_DEFAULTS.fillet, 0, 3),
    imprint: clamped(raw.imprint, COOKIE_CUTTER_SETTINGS_DEFAULTS.imprint, 0, 12),
    mirror: typeof raw.mirror === "boolean" ? raw.mirror : COOKIE_CUTTER_SETTINGS_DEFAULTS.mirror,
    stampClearance: clamped(raw.stampClearance, COOKIE_CUTTER_SETTINGS_DEFAULTS.stampClearance, 0, 2),
    stampThickness: clamped(raw.stampThickness, COOKIE_CUTTER_SETTINGS_DEFAULTS.stampThickness, 1, 10),
    stampRelief: clamped(raw.stampRelief, COOKIE_CUTTER_SETTINGS_DEFAULTS.stampRelief, 0, 8),
    stampPattern: raw.stampPattern === "lines" || raw.stampPattern === "filled" ? raw.stampPattern : COOKIE_CUTTER_SETTINGS_DEFAULTS.stampPattern,
    stampHandle: typeof raw.stampHandle === "boolean" ? raw.stampHandle : COOKIE_CUTTER_SETTINGS_DEFAULTS.stampHandle,
    stampPocketFit: clamped(raw.stampPocketFit, COOKIE_CUTTER_SETTINGS_DEFAULTS.stampPocketFit, 0, 0.5),
  };
}
