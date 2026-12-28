import type { PresentationText } from "@/lib/presentationText";

/*
 * How the text of the presentation (Discussion #3173) is set: one way for the screen and for the saved turn, so the file
 * looks as the presentation did. Its size follows the picture, but never gets too small to read, so a small GIF breaks
 * the lines anew instead of shrinking them.
 */

const MIN_FONT = 13;
const MAX_FONT = 44;
/** Only for a long text in a low picture. */
const LEAST_FONT = 7;
/** Below this width the text may take nearly all of it. */
const NARROW = 600;
/** A letter of a script written from the right decides how its line runs, as the first letter with a direction. */
const FIRST_LETTER = /\p{L}/u;
const FROM_THE_RIGHT = /[\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u;

type Measure = Pick<CanvasRenderingContext2D, "font" | "measureText">;
export type PresentationTextLayout = {
  font: string;
  lines: { text: string; rtl: boolean }[];
  lineHeight: number;
  padding: number;
  radius: number;
  width: number;
  height: number;
  /** Where the box stands in the picture. */
  x: number;
  y: number;
};

function fontFamily() {
  return (typeof document !== "undefined" && getComputedStyle(document.body).fontFamily) || "system-ui, sans-serif";
}

/** Letters with the signs that belong to them, so a long word is not cut inside one. */
function lettersOf(word: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(word), (part) => part.segment);
  return Array.from(word);
}

function wrapped(measure: (text: string) => number, paragraph: string, room: number): string[] {
  const lines: string[] = [];
  let line = "";
  // The spaces between words stay as typed; those at a break go.
  for (const piece of paragraph.split(/(\s+)/)) {
    if (!piece) continue;
    if (measure(line + piece) <= room) {
      line += piece;
      continue;
    }
    if (/^\s/.test(piece)) {
      if (line) lines.push(line);
      line = "";
      continue;
    }
    if (line.trim()) lines.push(line.trimEnd());
    line = "";
    if (measure(piece) <= room) {
      line = piece;
      continue;
    }
    // Longer than a line: a number without spaces, or a script that has none.
    for (const letter of lettersOf(piece)) {
      if (line && measure(line + letter) > room) {
        lines.push(line);
        line = "";
      }
      line += letter;
    }
  }
  lines.push(line);
  return lines;
}

/** The lines and the box for a picture of this size, or null where there is nothing to show. */
export function presentationTextLayout(context: Measure, { on, text, corner }: PresentationText, width: number, height: number, family = fontFamily()): PresentationTextLayout | null {
  const shown = text.trimEnd();
  if (!on || !shown || width < 2 || height < 2) return null;
  const at = (size: number): PresentationTextLayout => {
    const font = `${size}px ${family}`;
    context.font = font;
    const measure = (line: string) => context.measureText(line).width;
    const padding = Math.round(size * 0.8);
    const margin = Math.round(size * 1.1);
    const room = Math.max(size, Math.min(width - 2 * margin, width * (width < NARROW ? 0.92 : 0.6)) - 2 * padding);
    const lines = shown.split("\n").flatMap((paragraph) => {
      const rtl = FROM_THE_RIGHT.test(FIRST_LETTER.exec(paragraph)?.[0] ?? "");
      return wrapped(measure, paragraph.trimEnd(), room).map((line) => ({ text: line, rtl }));
    });
    const lineHeight = Math.round(size * 1.35);
    const boxWidth = Math.ceil(Math.max(...lines.map((line) => measure(line.text)))) + 2 * padding;
    const boxHeight = lines.length * lineHeight + 2 * padding;
    return {
      font, lines, lineHeight, padding, radius: Math.round(size * 0.35), width: boxWidth, height: boxHeight,
      x: corner.endsWith("Left") ? margin : width - margin - boxWidth,
      y: corner.startsWith("top") ? margin : height - margin - boxHeight,
    };
  };
  let size = Math.min(MAX_FONT, Math.max(MIN_FONT, Math.round(Math.sqrt(width * height) * 0.016)));
  let layout = at(size);
  while (layout.height > height * 0.8 && size > LEAST_FONT) {
    size -= 1;
    layout = at(size);
  }
  return layout;
}

/** Draws the box with its upper left corner at 0, 0. */
export function drawPresentationText(context: CanvasRenderingContext2D, layout: PresentationTextLayout, { color, box }: Pick<PresentationText, "color" | "box">) {
  if (box) {
    context.fillStyle = box;
    context.beginPath();
    if (context.roundRect) context.roundRect(0, 0, layout.width, layout.height, layout.radius);
    else context.rect(0, 0, layout.width, layout.height);
    context.fill();
  }
  context.fillStyle = color;
  context.font = layout.font;
  context.textBaseline = "middle";
  layout.lines.forEach((line, index) => {
    context.direction = line.rtl ? "rtl" : "ltr";
    context.textAlign = line.rtl ? "right" : "left";
    context.fillText(line.text, line.rtl ? layout.width - layout.padding : layout.padding, layout.padding + (index + 0.5) * layout.lineHeight);
  });
}

export type PresentationTextPicture = { image: ImageData; x: number; y: number };

/** The text as pixels for a picture of this size, to lay over many of them. */
export function presentationTextPicture(text: PresentationText, width: number, height: number): PresentationTextPicture | null {
  if (!text.on || !text.text.trim()) return null;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const layout = context && presentationTextLayout(context, text, width, height);
  if (!context || !layout) return null;
  canvas.width = layout.width;
  canvas.height = layout.height;
  drawPresentationText(context, layout, text);
  return { image: context.getImageData(0, 0, layout.width, layout.height), x: layout.x, y: layout.y };
}

/** Lays the text over the pixels of a picture without a see-through part. */
export function layPresentationText(picture: Pick<ImageData, "data" | "width" | "height">, { image, x, y }: PresentationTextPicture) {
  const [from, to] = [image.data, picture.data];
  for (let row = Math.max(0, -y); row < image.height && y + row < picture.height; row += 1) {
    for (let column = Math.max(0, -x); column < image.width && x + column < picture.width; column += 1) {
      const source = (row * image.width + column) * 4;
      const alpha = from[source + 3];
      if (!alpha) continue;
      const goal = ((y + row) * picture.width + x + column) * 4;
      for (let part = 0; part < 3; part += 1) to[goal + part] = Math.round((from[source + part] * alpha + to[goal + part] * (255 - alpha)) / 255);
    }
  }
}
