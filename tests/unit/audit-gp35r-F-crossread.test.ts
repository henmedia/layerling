import { describe, expect, it } from "vitest";
import { drawingToPdf, generateDrawing, type DrawingLabels } from "@/lib/drawingExport";
import { canvasLinePainter, drawingTextOutliner, type LinePainter } from "@/lib/drawingTextOutlines";
import { MESSAGES_AR as ar } from "@/lib/messages.ar";

const corners = [-20, 20].flatMap((x) => [-6, 6].flatMap((y) => [-10, 10].map((z) => [x, y, z] as [number, number, number])));
const box = {
  vertices: corners,
  faces: ([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]] as const).flatMap(([a, b, c, d]) => [[a, b, c], [a, c, d]] as Array<[number, number, number]>),
};
const DAY = new Date(2026, 11, 26);
const labelsOf = (messages: Partial<Record<string, string>>): DrawingLabels => {
  const m = (key: string) => messages[`drawing.${key}`]!;
  return {
    front: m("front"), top: m("top"), right: m("right"), bores: m("bores"), id: m("id"), view: m("view"), diameter: m("diameter"),
    firstAngle: m("firstAngle"), customSheet: m("customSheet"), revision: m("revision"), drawnBy: m("drawnBy"),
    scale: m("scale"), units: m("units"), sheet: m("sheet"), notes: m("notes"), notesLines: [1, 2, 3, 4, 5].map((i) => m(`note${i}`)),
  };
};
const bytesAsText = (pdf: Uint8Array) => Array.from(pdf, (byte) => String.fromCharCode(byte)).join("");

function withStubDocument(createCanvas: () => unknown, run: () => void) {
  const hadDocument = "document" in globalThis;
  const previous = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = { createElement: createCanvas };
  try {
    run();
  } finally {
    if (hadDocument) (globalThis as { document?: unknown }).document = previous;
    else delete (globalThis as { document?: unknown }).document;
  }
}

describe("Audit gp35r-F cross-read regressions", () => {
  it("returns null instead of throwing when canvas readback is refused (SecurityError) and releases canvas", () => {
    const canvas = {
      width: 0,
      height: 0,
      lang: "",
      getContext: () => ({
        fillRect: () => {},
        getImageData: () => { throw new Error("SecurityError: canvas tainted"); },
      }),
    };
    withStubDocument(() => canvas, () => {
      expect(canvasLinePainter("ar")).toBeNull();
      expect(canvas.width).toBe(0);
      expect(canvas.height).toBe(0);
    });
  });

  it("releases canvas backing store after painting and returns null if mid-export readback throws", () => {
    let calls = 0;
    const canvas = {
      width: 0,
      height: 0,
      lang: "",
      getContext: () => ({
        font: "", textAlign: "", textBaseline: "", direction: "", fillStyle: "",
        fillRect: () => {},
        fillText: () => {},
        measureText: () => ({ width: 20, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 20, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 2 }),
        getImageData: (_x: number, _y: number, w: number, h: number) => {
          calls += 1;
          if (calls === 1) {
            const data = new Uint8ClampedArray(w * h * 4);
            for (let i = 0; i < w * h; i += 1) data[i * 4 + 3] = i % 16 < 8 ? 255 : 0;
            return { data };
          }
          if (calls === 2) return { data: new Uint8ClampedArray(w * h * 4) };
          throw new Error("SecurityError: readback blocked");
        },
      }),
    };
    withStubDocument(() => canvas, () => {
      const paint = canvasLinePainter("ar");
      expect(paint).not.toBeNull();
      expect(canvas.width).toBe(0);
      expect(canvas.height).toBe(0);
      expect(paint!("أمامي", 48, true)).not.toBeNull();
      expect(canvas.width).toBe(0);
      expect(canvas.height).toBe(0);
      expect(paint!("علوي", 48, true)).toBeNull();
      expect(canvas.width).toBe(0);
      expect(canvas.height).toBe(0);
    });
  });

  it("does not leave raw isolate marks in PDF text if outlining fails mid-export", () => {
    const arLabels = labelsOf(ar);
    // Painter passes the missing-glyph probe (single chars), then fails on full lines.
    const failingPainter: LinePainter = (text, size) => {
      if ([...text].length > 1) return null;
      const boxChar = text === "\u0378";
      const w = 24, h = 24, wide = boxChar ? 12 : 8, alpha = new Uint8Array(w * h);
      for (let y = 4; y < 14; y += 1) for (let x = 4; x < 4 + wide; x += 1) {
        if (!boxChar || x === 4 || x === 4 + wide - 1 || y === 4 || y === 13) alpha[y * w + x] = 255;
      }
      return { width: w, height: h, alpha, originX: 4, baseline: 14, advance: size * (boxChar ? 0.5 : 0.4) };
    };
    const drawing = generateDrawing([box], "Part", arLabels, {}, DAY, "A4", drawingTextOutliner("ar", failingPainter));
    const pdf = bytesAsText(drawingToPdf(drawing, "ar"));
    // Isolate markers around ASCII fragments like "Part" and "1:1" must not leak as stray "?" around them.
    expect(pdf).not.toContain("?Part?");
    expect(pdf).not.toContain("?1:1?");
  });

  it("clamps outline paint size to at least 1px on extreme line widths instead of dividing by zero", () => {
    const hugePainter: LinePainter = (_text, size) => {
      expect(size).toBeGreaterThanOrEqual(1);
      const width = size > 1 ? 500_000 : 40;
      return { width, height: 20, alpha: new Uint8Array(width * 20), originX: 2, baseline: 16, advance: width - 4 };
    };
    const out = drawingTextOutliner("de", hugePainter)!.outline("Деталь");
    expect(out).not.toBeNull();
    expect(Number.isFinite(out!.width)).toBe(true);
  });
});
