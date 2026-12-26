import { describe, expect, it } from "vitest";
import { canvasLinePainter, tracedLine } from "@/lib/drawingTextOutlines";

/** A canvas that paints each letter as a bar half an em wide and, like Firefox, measures only the first `stretch` letters of a line for its box. */
function canvasStub(stretch: number) {
  let painted: { count: number; x: number; y: number; size: number } | null = null;
  const canvas = {
    width: 0, height: 0, lang: "",
    getContext: () => context,
  };
  const context = {
    font: "", textAlign: "", textBaseline: "", direction: "", fillStyle: "",
    fillRect: () => { painted = null; },
    measureText: (text: string) => {
      const size = parseFloat(context.font);
      return { width: text.length * size * 0.5, actualBoundingBoxLeft: 0, actualBoundingBoxRight: Math.min(stretch, text.length) * size * 0.5, actualBoundingBoxAscent: size, actualBoundingBoxDescent: 0 };
    },
    fillText: (text: string, x: number, y: number) => { painted = { count: text.length, x, y, size: parseFloat(context.font) }; },
    getImageData: (_x: number, _y: number, width: number, height: number) => {
      const data = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
        const on = painted
          ? y >= painted.y - painted.size && y < painted.y && x >= painted.x && x < painted.x + painted.count * painted.size * 0.5 && (x - painted.x) % (painted.size * 0.5) < painted.size * 0.3
          : x < 8;
        if (on) data[(y * width + x) * 4 + 3] = 255;
      }
      return { data };
    },
  };
  return canvas;
}

function boundsOf(text: string, stretch: number) {
  const before = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = { createElement: () => canvasStub(stretch) };
  try {
    const line = canvasLinePainter("ar")!(text, 40, true)!;
    return tracedLine(line, 40, text).bounds;
  } finally {
    if (before === undefined) delete (globalThis as { document?: unknown }).document;
    else (globalThis as { document?: unknown }).document = before;
  }
}

describe("a drawing's PDF made in Firefox", () => {
  it("keeps the whole of a line that mixes directions, though the browser measures only its first stretch", () => {
    const text = "محمد علي / 2026-12-26";
    const whole = boundsOf(text, text.length);
    // 21 letters of half an em, the last bar 0.3 em wide: up to 10.3 em of 2000 units.
    expect(whole[2]).toBeGreaterThan(20_400);
    expect(boundsOf(text, 10)).toEqual(whole);
  });
});
