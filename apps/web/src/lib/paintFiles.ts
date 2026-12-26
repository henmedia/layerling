import * as THREE from "three";
import { normalizeHexColor } from "@/lib/coloredImport";
import type { PaintStroke } from "@/lib/paint";
import { PAINT_MAX_STROKES } from "@/lib/slicerPaint";

/*
 * How the paint of a body is divided into files of the project package (lylProject.ts), which every undo state holding
 * those strokes shares. The size of the history (historyStepSizes.ts) counts by the same parts.
 */

/**
 * A body has PAINT_MAX_STROKES laid by hand at most, and beside them a stroke for each colour of its parts or its file, as
 * many again: a step on a body painted to the limit can leave it more than can be laid.
 */
export const PAINT_MAX_STORED_STROKES = 2 * PAINT_MAX_STROKES;

const strokesInHex = new WeakMap<object, PaintStroke>();

/**
 * The strokes with every colour as "#rrggbb"; the list itself where it has no other, as almost always. Until 1.213.0 an
 * assistant's "red" was kept as it came, and a step on such parts gives the body paint of that name. It takes the colour
 * the view draws it in: the reader of a design refuses a stroke whose colour is none, and with it the whole design.
 */
export function paintInHexColors(paint: readonly PaintStroke[]): readonly PaintStroke[] {
  const named = (stroke: unknown) => {
    const color = (stroke as PaintStroke | null)?.color as unknown;
    return typeof color === "string" && !normalizeHexColor(color);
  };
  if (!paint.some(named)) return paint;
  return paint.map((stroke) => {
    if (!named(stroke)) return stroke;
    let known = strokesInHex.get(stroke);
    if (!known) strokesInHex.set(stroke, known = { ...stroke, color: `#${new THREE.Color(stroke.color!.trim()).getHexString()}` });
    return known;
  });
}

/** Strokes that follow each other share a file until it has this many characters. The rest at the end has none. */
const PAINT_FILE_CHARS = 32 * 1024;

/** How long each stroke is as text. The undo states share the strokes, which never change once they are painted. */
const paintStrokeChars = new WeakMap<object, number>();

export function paintStrokeLength(stroke: PaintStroke) {
  let chars = paintStrokeChars.get(stroke);
  if (chars === undefined) paintStrokeChars.set(stroke, chars = JSON.stringify(stroke).length);
  return chars;
}

/** The strokes of one file, known by the first: the same list for every state, so that it is encoded and hashed once. */
const paintFileStrokes = new WeakMap<object, readonly PaintStroke[]>();

function sharedPaintStrokes(strokes: readonly PaintStroke[]) {
  const known = paintFileStrokes.get(strokes[0]);
  if (known && known.length === strokes.length && known.every((stroke, index) => stroke === strokes[index])) return known;
  paintFileStrokes.set(strokes[0], strokes);
  return strokes;
}

/** The strokes of a body, those of each file and the rest. Divided from the first on: one painted on top leaves the files as they are. */
export function paintFileParts(paint: readonly PaintStroke[]): { files: Array<{ strokes: readonly PaintStroke[]; chars: number }>; rest: readonly PaintStroke[] } {
  const files: Array<{ strokes: readonly PaintStroke[]; chars: number }> = [];
  let strokes: PaintStroke[] = [];
  let chars = 0;
  for (const stroke of paint) {
    strokes.push(stroke);
    chars += paintStrokeLength(stroke);
    if (chars < PAINT_FILE_CHARS) continue;
    files.push({ strokes: sharedPaintStrokes(strokes), chars });
    strokes = [];
    chars = 0;
  }
  return { files, rest: strokes };
}
