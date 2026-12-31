/** What braille.ts allows and starts with, in a file of its own: the start page checks saved settings with it (workplaneSettings.ts) and needs nothing else of braille.ts. */

export type BrailleGrade = "grade1" | "grade2" | "ascii";

/** ISO 17049 nominal values (mm). */
export const BRAILLE_ISO_DEFAULTS = {
  brailleDotDiameter: 1.5,
  brailleDotHeight: 0.5,
  brailleDotSpacing: 2.5,
  brailleCellSpacing: 6.0,
  brailleLineSpacing: 10.0,
} as const;

export const BRAILLE_DEFAULTS = {
  brailleText: "Braille",
  brailleGrade: "grade1" as BrailleGrade,
  ...BRAILLE_ISO_DEFAULTS,
  braillePlate: true,
  braillePlateThickness: 2.0,
  brailleMargin: 3.0,
} as const;

export const BRAILLE_LIMITS = {
  brailleDotDiameter: { min: 0.5, max: 4.0 },
  brailleDotHeight: { min: 0.15, max: 2.0 },
  brailleDotSpacing: { min: 1.2, max: 6.0 },
  brailleCellSpacing: { min: 3.0, max: 16.0 },
  brailleLineSpacing: { min: 6.0, max: 25.0 },
  braillePlateThickness: { min: 0.4, max: 50.0 },
  brailleMargin: { min: 0, max: 50.0 },
} as const;

export type BrailleNumberKey = keyof typeof BRAILLE_LIMITS;

export const BRAILLE_MAX_TEXT_LENGTH = 500;
export const BRAILLE_PLATE_MAX_SIZE = 5000;

export type BrailleSettings = {
  brailleText: string;
  brailleGrade: BrailleGrade;
  /** Pre-translated Unicode 6-dot braille cells (U+2800..U+283F + newlines) stored on Grade 2 shapes for synchronous geometry. */
  brailleCells?: string;
  brailleDotDiameter: number;
  brailleDotHeight: number;
  brailleDotSpacing: number;
  brailleCellSpacing: number;
  brailleLineSpacing: number;
  braillePlate: boolean;
  braillePlateThickness: number;
  brailleMargin: number;
  /** Optional explicit plate width (mm); unset = gridWidth + 2 × brailleMargin (never smaller than gridWidth). */
  braillePlateWidth?: number;
  /** Optional explicit plate depth (mm); unset = gridDepth + 2 × brailleMargin (never smaller than gridDepth). */
  braillePlateDepth?: number;
};

export const BRAILLE_KEYS: readonly (keyof BrailleSettings)[] = [
  "brailleText",
  "brailleGrade",
  "brailleCells",
  "brailleDotDiameter",
  "brailleDotHeight",
  "brailleDotSpacing",
  "brailleCellSpacing",
  "brailleLineSpacing",
  "braillePlate",
  "braillePlateThickness",
  "brailleMargin",
  "braillePlateWidth",
  "braillePlateDepth",
];

export function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function normalizeBrailleText(value: unknown): string {
  if (typeof value !== "string") return BRAILLE_DEFAULTS.brailleText;
  return value.replace(/\r\n?/g, "\n").slice(0, BRAILLE_MAX_TEXT_LENGTH);
}

/** Optional plate width/depth override in mm; unset or <= 0 means automatic (grid + 2 × margin). */
export function normalizeBraillePlateSize(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return undefined;
  return round3(Math.min(BRAILLE_PLATE_MAX_SIZE, numeric));
}
