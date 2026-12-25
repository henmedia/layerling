import { DEFAULT_SKETCH_STROKE, MIN_SKETCH_STROKE_WIDTH, normalizeSketchStroke } from "@/lib/sketchStroke";
import { MAX_TEXT_EDGE, maxTextEdgeSize, MIN_TEXT_EDGE, normalizeTextEdge, textEdgeSide, textHasEdge } from "@/lib/textEdge";
import { textFillPatch, textKeyringsOf } from "@/lib/textGeometry";
import { shapeHasShapeDeform } from "@/lib/workplaneShapes";
import type { ShellEdges, SketchStroke, SketchStrokeAlign, TextEdge, WorkplaneShape } from "@/types/layerling";

/**
 * The fill of a plain text in one list, as similar tools name it (#215): the filled letters, a line
 * centred on their outline, a line outside it and a line inside it - the stroke aligns the text
 * fill modes already have. "Wider" is the filled letters grown by the line width, so it reads as
 * filled here and has its own switch.
 */
export type TextFillChoice = "filled" | "outline" | "outer" | "inner";
export const TEXT_FILL_CHOICES: readonly { choice: TextFillChoice; align: SketchStrokeAlign | null }[] = [
  { choice: "filled", align: null },
  { choice: "outline", align: "center" },
  { choice: "outer", align: "outside" },
  { choice: "inner", align: "inside" },
];

/** Which entry of the list a text's stroke is. */
export function textFillChoice(textStroke: unknown): TextFillChoice {
  const stroke = normalizeSketchStroke(textStroke);
  if (!stroke || stroke.align === "grow") return "filled";
  return TEXT_FILL_CHOICES.find((entry) => entry.align === stroke.align)?.choice ?? "filled";
}

/** The stroke an entry of the list makes; line width and corners stay as they were. */
export function textStrokeForChoice(choice: TextFillChoice, textStroke: unknown): SketchStroke | undefined {
  const align = TEXT_FILL_CHOICES.find((entry) => entry.choice === choice)?.align ?? null;
  if (!align) return undefined;
  return { ...(normalizeSketchStroke(textStroke) ?? DEFAULT_SKETCH_STROKE), align };
}

/** The "Wider" switch: the filled letters grown by the line width, or back to the plain letters. */
export function textStrokeWider(wider: boolean, textStroke: unknown): SketchStroke | undefined {
  return wider ? { ...(normalizeSketchStroke(textStroke) ?? DEFAULT_SKETCH_STROKE), align: "grow" } : undefined;
}

/**
 * Whether a line's settings - its width and its corners - stand right under the list, as in
 * similar tools: for Outline, Outer line and Inner line. Filled has no line; "Wider" keeps its
 * width there and its corners under "More", next to its switch.
 */
export function textLineSettingsInView(textStroke: unknown): boolean {
  return textFillChoice(textStroke) !== "filled";
}

/**
 * The fill a text has once its body is `distance` larger (smaller) all round, or null where no fill of the letters is
 * that body. "Wider" grown and "Narrower" shrunk add up, and an outline grown is a wider outline. The other way about
 * they do not (Facebook group, 25.12.2026): letters made narrower and then grown are not letters made less narrow, as a
 * hairline that went with the first does not come back, nor does a counter that closed open again; and a line outside
 * or inside the letters grows on both of its sides, which no such line does. Those go by the outline itself (outlineOffset.ts).
 */
function offsetTextStroke(textStroke: unknown, distance: number, shrink: boolean, edges: ShellEdges): SketchStroke | null {
  const stroke = normalizeSketchStroke(textStroke);
  const align = shrink ? "shrink" : "grow";
  if (!stroke) return { width: distance, align, join: edges === "sharp" ? "miter" : "round", cap: "flat" };
  // The corners stay the line's own: round ones round a mitred body would cut into its corners.
  if (stroke.align === align) return { ...stroke, width: stroke.width + distance };
  return stroke.align === "center" && !shrink ? { ...stroke, width: stroke.width + 2 * distance } : null;
}

/**
 * The letters' own edge once sides and ends have moved out (in) by `distance`: a round one has that much more radius, and
 * a chamfer's slope, moved as far as they, meets them 2 - √2 of the distance further on (Antigravity, 25.12.2026).
 * Undefined for letters without one, null where no edge of a text is that large or small.
 */
function offsetTextEdge(shape: WorkplaneShape, distance: number, shrink: boolean): TextEdge | null | undefined {
  const edge = textHasEdge(shape) ? normalizeTextEdge(shape.textEdge) : undefined;
  if (!edge || !distance) return undefined;
  const by = edge.kind === "round" ? distance : distance * (2 - Math.SQRT2);
  const size = Math.min(edge.size, maxTextEdgeSize(shape.height, textEdgeSide(edge))) + (shrink ? -by : by);
  return size < MIN_TEXT_EDGE || size > MAX_TEXT_EDGE ? null : { ...edge, size };
}

/**
 * A text offset as a text, for the letters whose body the kernel cannot offset - an A, B, M, N,
 * W or 9 (Discussion #1037): the letters made wider (narrower) by the distance, as the "Wider" fill
 * does with the letters' own outlines, and the text as much taller (lower) at both ends, about its
 * middle. Sharp edges give mitred corners, round ones round corners; a text with a fill mode keeps the corners
 * its line has, and takes this way where the fill can say the same thing (offsetTextStroke). Null for any other
 * shape, rounded lettering, and a distance too small for a fill or too large for the text's height. Sideways only
 * (#1057), the text keeps its height and place.
 * Null as well for a text the fill does not move with the letters: a taper, twist or lean is set against the
 * box and the height, which both grow, and a key ring hole, its ear and the text on a tag's back keep their size
 * and place - cut out with a clearance, the part then touched its own cavity. Nor for a pocket laid in flush, whose walls
 * would have to move the other way. Those go through the kernel.
 */
export function textOffsetAsFill(shape: WorkplaneShape, distance: number, shrink: boolean, edges: ShellEdges, sideways = false): WorkplaneShape | null {
  if (shape.kind !== "text" || (shape.bevel ?? 0) > 0) return null;
  if (shapeHasShapeDeform(shape) || textKeyringsOf(shape).length > 0 || shape.textBack || shape.textBackFill || shape.textFlush?.pocket) return null;
  const grownBy = sideways ? 0 : distance;
  const height = shape.height + (shrink ? -2 : 2) * grownBy;
  if (distance < MIN_SKETCH_STROKE_WIDTH || height <= 0) return null;
  const textStroke = offsetTextStroke(shape.textStroke, distance, shrink, edges);
  const textEdge = offsetTextEdge(shape, sideways ? 0 : distance, shrink);
  if (!textStroke || textEdge === null) return null;
  return { ...shape, ...textFillPatch(shape, { textStroke }), ...(textEdge ? { textEdge } : {}), height, elevation: (shape.elevation ?? 0) + (shrink ? grownBy : -grownBy) };
}

