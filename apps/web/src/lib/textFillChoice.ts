import { DEFAULT_SKETCH_STROKE, MAX_SKETCH_STROKE_WIDTH, MIN_SKETCH_STROKE_WIDTH, normalizeSketchStroke } from "@/lib/sketchStroke";
import { normalizeTagCable } from "@/lib/tagCable";
import { maxTextEdgeSize, MIN_TEXT_EDGE, normalizeTextEdge, textEdgeSide, textHasEdge } from "@/lib/textEdge";
import { textFillIsEmpty } from "@/lib/textFill";
import { textFillExtent, textFillPatch, textKeyringsOf, textTakesPlate } from "@/lib/textGeometry";
import { textLogoOf } from "@/lib/textLogo";
import { shapeHasShapeDeform } from "@/lib/workplaneShapes";
import type { ShellEdges, SketchStroke, SketchStrokeAlign, WorkplaneShape } from "@/types/layerling";

/**
 * The fill of a plain text in one list, as similar tools name it (#215): the filled letters, a line
 * centred on their outline, a line outside it and a line inside it, then the filled letters made
 * wider or narrower by the line width all round, as a sketch body has them (Discussion #3097) - the
 * stroke aligns the text fill modes already have.
 */
export type TextFillChoice = "filled" | "outline" | "outer" | "inner" | "wider" | "narrower";
export const TEXT_FILL_CHOICES: readonly { choice: TextFillChoice; align: SketchStrokeAlign | null }[] = [
  { choice: "filled", align: null },
  { choice: "outline", align: "center" },
  { choice: "outer", align: "outside" },
  { choice: "inner", align: "inside" },
  { choice: "wider", align: "grow" },
  { choice: "narrower", align: "shrink" },
];

/**
 * How much "Narrower" takes off the letters at first, on each side: a clearance for an inlay. The line's
 * usual 2 mm would eat letters of the usual size whole, as their strokes are hardly wider than that.
 */
export const DEFAULT_NARROWER_WIDTH = 0.2;

/** Which entry of the list a text's stroke is. */
export function textFillChoice(textStroke: unknown): TextFillChoice {
  const stroke = normalizeSketchStroke(textStroke);
  if (!stroke) return "filled";
  return TEXT_FILL_CHOICES.find((entry) => entry.align === stroke.align)?.choice ?? "filled";
}

/**
 * The stroke an entry of the list makes; line width and corners stay as they were. Only a width nobody has
 * changed goes along with the entry: "Narrower" starts with its own, and so does a line chosen after it.
 */
export function textStrokeForChoice(choice: TextFillChoice, textStroke: unknown): SketchStroke | undefined {
  const align = TEXT_FILL_CHOICES.find((entry) => entry.choice === choice)?.align ?? null;
  if (!align) return undefined;
  const { side: _side, ...stroke } = normalizeSketchStroke(textStroke) ?? DEFAULT_SKETCH_STROKE;
  const startWidth = (of: SketchStrokeAlign) => (of === "shrink" ? DEFAULT_NARROWER_WIDTH : DEFAULT_SKETCH_STROKE.width);
  const width = stroke.width === startWidth(stroke.align) ? startWidth(align) : stroke.width;
  return { ...stroke, width, align };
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
  if (!stroke) return distance <= MAX_SKETCH_STROKE_WIDTH ? { width: distance, align, join: edges === "sharp" ? "miter" : "round", cap: "flat" } : null;
  // The corners stay the line's own: round ones round a mitred body would cut into its corners.
  if (stroke.align === align) {
    const width = stroke.width + distance;
    return width <= MAX_SKETCH_STROKE_WIDTH ? { ...stroke, width } : null;
  }
  if (stroke.align === "center" && !shrink) {
    const width = stroke.width + 2 * distance;
    return width <= MAX_SKETCH_STROKE_WIDTH ? { ...stroke, width } : null;
  }
  return null;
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
 * and place - cut out with a clearance, the part then touched its own cavity. Those go through the kernel.
 * A round or chamfered edge of the letters keeps its size on purpose: the slope then stands off a little more than the
 * distance. Made larger with the letters it would be exact there, but the facets at their corners took up to 0.07 mm of
 * a clearance of 0.5 (measured 25.12.2026), and a cavity must never have less room than asked for.
 */
export function textOffsetAsFill(shape: WorkplaneShape, distance: number, shrink: boolean, edges: ShellEdges, sideways = false): WorkplaneShape | null {
  if (shape.kind !== "text" || (shape.bevel ?? 0) > 0) return null;
  const hasCable = !shape.textCurved && !shape.textVertical && Boolean(normalizeTagCable(shape.textCable));
  // Growing an unbridged text+logo flips textFillExtent from 0 to >0, which adds a solid bridge across the logo gap.
  const wouldBridgeLogo = !shrink && !textTakesPlate(shape) && textLogoOf(shape)?.draw === "with" && textFillExtent(shape) <= 0;
  if (shapeHasShapeDeform(shape) || textKeyringsOf(shape).length > 0 || shape.textBack || shape.textBackFill || shape.textFlush?.pocket || hasCable || wouldBridgeLogo) return null;
  const grownBy = sideways ? 0 : distance;
  const height = shape.height + (shrink ? -2 : 2) * grownBy;
  if (distance < MIN_SKETCH_STROKE_WIDTH || height <= 0) return null;
  const textStroke = offsetTextStroke(shape.textStroke, distance, shrink, edges);
  if (!textStroke) return null;
  const edge = textHasEdge(shape) ? normalizeTextEdge(shape.textEdge) : undefined;
  let clampedEdge: WorkplaneShape["textEdge"];
  if (edge) {
    const side = textEdgeSide(edge);
    const built = Math.min(edge.size, maxTextEdgeSize(shape.height, side));
    if (built < MIN_TEXT_EDGE) return null;
    if (shrink && built - maxTextEdgeSize(height, side) > 0.58 * distance) return null;
    if (built < edge.size) clampedEdge = { ...edge, size: built };
  }
  const result: WorkplaneShape = { ...shape, ...textFillPatch(shape, { textStroke }), ...(clampedEdge ? { textEdge: clampedEdge } : {}), height, elevation: (shape.elevation ?? 0) + (shrink ? grownBy : -grownBy) };
  if (shrink && textFillIsEmpty(result) === true) return null;
  return result;
}

