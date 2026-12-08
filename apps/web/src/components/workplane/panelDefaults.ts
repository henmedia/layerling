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

export const COOKIE_CUTTER_SETTINGS_DEFAULTS: CookieCutterSettings = { support: "bridges", plate: 1, fillet: 1, imprint: 0, mirror: true };
