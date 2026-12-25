import type { PaintStroke } from "@/lib/paint";

/*
 * How the paint of a body is divided into files of the project package (lylProject.ts), which every undo state holding
 * those strokes shares. The size of the history (historyStepSizes.ts) counts by the same parts.
 */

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
