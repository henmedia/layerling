import type { WorkplaneShape } from "@/types/layerling";

/**
 * A material look for a body in the 3D view (Discussion #1529): matte, glossy, metal, brushed metal, wood, stone or
 * glowing, as a cover with light behind it.
 * It is display only, like "Transparent": the body, its colour and every export stay as they are. The colour still
 * comes from the colour picker, so grey metal reads as steel and golden metal as brass.
 */
export const SHAPE_FINISHES = ["matte", "glossy", "metal", "brushed", "wood", "stone", "glow"] as const;

export type ShapeFinish = (typeof SHAPE_FINISHES)[number];

/** A pattern drawn over the colour per pixel: the rings and streaks of wood, the mottling and veins of stone, the fine lines of brushed metal. */
export type ShapeFinishPattern = "wood" | "stone" | "brushed";

export type ShapeFinishLook = {
  roughness: number;
  metalness: number;
  /** How strongly the soft studio surroundings show in the surface; metal needs them, or it looks black. */
  reflection: number;
  pattern?: ShapeFinishPattern;
  /** How much of its colour the surface sends out by itself, whatever light falls on it. */
  glow?: number;
};

/** The usual look of a body without a finish of its own, as it has always been drawn. */
export const STANDARD_FINISH_LOOK: ShapeFinishLook = { roughness: 0.57, metalness: 0.02, reflection: 0 };

const FINISH_LOOKS: Record<ShapeFinish, ShapeFinishLook> = {
  matte: { roughness: 0.95, metalness: 0, reflection: 0 },
  glossy: { roughness: 0.16, metalness: 0, reflection: 0.55 },
  metal: { roughness: 0.22, metalness: 1, reflection: 1.2 },
  brushed: { roughness: 0.4, metalness: 1, reflection: 1.2, pattern: "brushed" },
  wood: { roughness: 0.68, metalness: 0, reflection: 0.12, pattern: "wood" },
  stone: { roughness: 0.82, metalness: 0, reflection: 0.1, pattern: "stone" },
  glow: { roughness: 0.8, metalness: 0, reflection: 0, glow: 0.8 },
};

export function isShapeFinish(value: unknown): value is ShapeFinish {
  return typeof value === "string" && (SHAPE_FINISHES as readonly string[]).includes(value);
}

/** The finish a body is drawn with, or undefined for the usual look. A hole never has one: it is drawn as a hole. */
export function shapeFinish(shape: Pick<WorkplaneShape, "finish" | "hole">): ShapeFinish | undefined {
  return !shape.hole && isShapeFinish(shape.finish) ? shape.finish : undefined;
}

export function finishLook(finish: ShapeFinish | undefined): ShapeFinishLook {
  return finish ? FINISH_LOOKS[finish] : STANDARD_FINISH_LOOK;
}

/**
 * Ready materials for the finish card: a finish together with a colour that suits it. Picking one sets both, so a part
 * becomes steel or oak in one click; the colour can be changed afterwards as usual.
 */
export const FINISH_PRESETS = [
  { id: "steel", finish: "metal", color: "#b4b9bf" },
  { id: "brass", finish: "metal", color: "#c9a446" },
  { id: "copper", finish: "metal", color: "#b8734a" },
  { id: "aluminium", finish: "brushed", color: "#c8ccd0" },
  { id: "oak", finish: "wood", color: "#b98a56" },
  { id: "walnut", finish: "wood", color: "#6b4528" },
  { id: "granite", finish: "stone", color: "#8d8a86" },
  { id: "marble", finish: "stone", color: "#e6e2da" },
] as const satisfies readonly { id: string; finish: ShapeFinish; color: string }[];

export type FinishPresetId = (typeof FINISH_PRESETS)[number]["id"];

/** The preset a body matches exactly, so its swatch can show as chosen. */
export function matchingFinishPreset(shape: Pick<WorkplaneShape, "finish" | "hole" | "color">) {
  const finish = shapeFinish(shape);
  if (!finish) return undefined;
  const color = shape.color?.toLowerCase();
  return FINISH_PRESETS.find((preset) => preset.finish === finish && preset.color === color);
}
