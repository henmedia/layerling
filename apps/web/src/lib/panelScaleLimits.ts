/** What panelScale.ts allows and starts with, in a file of its own: the start page checks saved settings with it (workplaneSettings.ts) and needs nothing else of panelScale.ts. */

export type PanelScaleType = "dial" | "linear";
export type PanelScaleNumbers = "outside" | "left" | "right" | "none";

export const PANEL_SCALE_TYPES: readonly PanelScaleType[] = ["dial", "linear"];
export const PANEL_SCALE_NUMBER_MODES: readonly PanelScaleNumbers[] = ["outside", "left", "right", "none"];

export const PANEL_SCALE_DEFAULTS = {
  panelScaleType: "dial" as PanelScaleType,
  panelScaleDiameter: 24,
  panelScaleAngle: 270,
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

/** What each number setting may be, in mm, degrees or count. */
export const PANEL_SCALE_LIMITS: Record<PanelScaleNumberKey, { min: number; max: number }> = {
  panelScaleDiameter: { min: 6, max: 300 },
  panelScaleAngle: { min: 30, max: 360 },
  panelScaleLength: { min: 10, max: 400 },
  panelScaleFrom: { min: -10000, max: 10000 },
  panelScaleTo: { min: -10000, max: 10000 },
  panelScaleSteps: { min: 1, max: 60 },
  panelScaleMinor: { min: 0, max: 9 },
  panelScaleTickLength: { min: 1, max: 30 },
  panelScaleTickWidth: { min: 0.3, max: 5 },
  panelScaleTextSize: { min: 2, max: 30 },
};
