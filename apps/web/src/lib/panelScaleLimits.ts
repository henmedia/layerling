/** What panelScale.ts allows and starts with, in a file of its own: the start page checks saved settings with it (workplaneSettings.ts) and needs nothing else of panelScale.ts. */

import { sliceStartSafe } from "@/lib/exportNames";

export type PanelScaleType = "dial" | "linear";
export type PanelScaleNumbers = "outside" | "left" | "right" | "none";

export const PANEL_SCALE_TYPES: readonly PanelScaleType[] = ["dial", "linear"];
export const PANEL_SCALE_NUMBER_MODES: readonly PanelScaleNumbers[] = ["outside", "left", "right", "none"];

export const PANEL_SCALE_DEFAULTS = {
  panelScaleType: "dial" as PanelScaleType,
  panelScaleDiameter: 24,
  panelScaleAngle: 270,
  /** Turns the arc clockwise round the knob, in degrees; 0 has the gap at the bottom. */
  panelScaleRotation: 0,
  panelScaleLength: 60,
  panelScaleFrom: 0,
  panelScaleTo: 10,
  panelScaleSteps: 10,
  panelScaleMinor: 1,
  panelScaleTickLength: 4,
  panelScaleTickWidth: 0.8,
  panelScaleTextSize: 4.5,
  panelScaleNumbers: "outside" as PanelScaleNumbers,
  panelScaleArc: false,
  /** Words in place of the numbers, separated by commas (AUX, CD, Radio); empty for numbers. */
  panelScaleLabels: "",
};

export type PanelScaleSettings = typeof PANEL_SCALE_DEFAULTS;
export type PanelScaleNumberKey = {
  [K in keyof PanelScaleSettings]: PanelScaleSettings[K] extends number ? K : never;
}[keyof PanelScaleSettings];

export const PANEL_SCALE_KEYS = Object.keys(PANEL_SCALE_DEFAULTS) as (keyof PanelScaleSettings)[];

export const PANEL_SCALE_CHOICES = {
  panelScaleType: PANEL_SCALE_TYPES,
  panelScaleNumbers: PANEL_SCALE_NUMBER_MODES,
} as const satisfies Partial<Record<keyof PanelScaleSettings, readonly string[]>>;
export type PanelScaleChoiceKey = keyof typeof PANEL_SCALE_CHOICES;
export const isPanelScaleChoice = (key: string): key is PanelScaleChoiceKey => key in PANEL_SCALE_CHOICES;

export const PANEL_SCALE_SWITCHES = ["panelScaleArc"] as const;
export type PanelScaleSwitchKey = (typeof PANEL_SCALE_SWITCHES)[number];
export const isPanelScaleSwitch = (key: string): key is PanelScaleSwitchKey =>
  (PANEL_SCALE_SWITCHES as readonly string[]).includes(key);

/** The one setting that is typed text. */
export type PanelScaleTextKey = "panelScaleLabels";
export const isPanelScaleText = (key: string): key is PanelScaleTextKey => key === "panelScaleLabels";
/** How many characters the words may have together, separators included. */
export const PANEL_SCALE_LABELS_MAX_LENGTH = 250;

/** The typed words as kept: one line, cut to the limit without halving a character; undefined for what is no text. */
export function normalizePanelScaleLabels(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return sliceStartSafe(value.replace(/[\r\n\t]+/g, " "), PANEL_SCALE_LABELS_MAX_LENGTH);
}

/** What each number setting may be, in mm, degrees or count. */
export const PANEL_SCALE_LIMITS: Record<PanelScaleNumberKey, { min: number; max: number }> = {
  panelScaleDiameter: { min: 6, max: 300 },
  panelScaleAngle: { min: 30, max: 360 },
  panelScaleRotation: { min: -180, max: 180 },
  panelScaleLength: { min: 10, max: 400 },
  panelScaleFrom: { min: -10000, max: 10000 },
  panelScaleTo: { min: -10000, max: 10000 },
  panelScaleSteps: { min: 1, max: 60 },
  panelScaleMinor: { min: 0, max: 9 },
  panelScaleTickLength: { min: 1, max: 30 },
  panelScaleTickWidth: { min: 0.3, max: 5 },
  panelScaleTextSize: { min: 2, max: 30 },
};
