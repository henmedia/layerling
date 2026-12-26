import { readFileSync } from "node:fs";
import { unzlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { drawingToPdf, generateDrawing, type DrawingLabels } from "@/lib/drawingExport";
import { canvasLinePainter, drawingTextOutliner, isolated, lettersAsTheyStand, outlinedLinesForPdf, type LinePainter } from "@/lib/drawingTextOutlines";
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

  it("replaces missing combining marks and control chars with '?' instead of tofu boxes, while keeping zero-ink VS marks", () => {
    const calls: string[] = [];
    const paint: LinePainter = (text, size) => {
      calls.push(text);
      const chars = [...text];
      const step = Math.round(size * 0.7), high = Math.round(size * 0.6);
      const width = chars.length * step + 8, height = high + 8;
      const alpha = new Uint8Array(width * height);
      chars.forEach((c, i) => {
        if (c === " " || c === "\ufe0e" || c === "\ufe0f") return;
        const missing = "\u0378\u1b13\u1b36\u0080".includes(c);
        const wide = Math.round(size * (missing ? 0.5 : 0.4));
        for (let y = 0; y < high; y += 1) for (let x = 0; x < wide; x += 1) {
          const inside = x >= 2 && x < wide - 2 && y >= 2 && y < high - 2;
          if (!missing || !inside) alpha[(y + 4) * width + 4 + i * step + x] = 255;
        }
      });
      return { width, height, alpha, originX: 4, baseline: 4 + high, advance: chars.length * step };
    };
    const outliner = drawingTextOutliner("de", paint)!;
    expect(outliner.has("\u1b36")).toBe(false);
    expect(outliner.has("\u0080")).toBe(false);
    expect(outliner.has("\u0e49")).toBe(true);
    expect(outliner.has("\ufe0e")).toBe(true);
    outliner.outline("a\u1b36 \u1b36 x\u0080y");
    expect(calls).toContain("a? ? x?y");
    // Without canvas, C1 controls like U+0080 must not be emitted as WinAnsi \200 (€).
    const pdf = bytesAsText(drawingToPdf(generateDrawing([box], "Part\u0080", undefined, {}, DAY)));
    expect(pdf).toContain("(Part?) Tj");
    expect(pdf).not.toContain("(Part\\200)");
  });

  it("keeps a tab or line break in a title a space, as the canvas paints it, not a question mark", () => {
    const lines: string[] = [];
    const paint: LinePainter = (text, size) => {
      lines.push(text);
      const chars = [...text], step = Math.round(size * 0.7), width = chars.length * step + 8, height = size + 8;
      const alpha = new Uint8Array(width * height);
      // Like a canvas: white space leaves no ink. The box for a letter no font has is narrower than the letters.
      chars.forEach((c, i) => { if (!/\s/.test(c)) for (let y = 4; y < size; y += 1) for (let x = 0; x < step - (c === "\u0378" ? 12 : 4); x += 1) alpha[y * width + 4 + i * step + x] = 255; });
      return { width, height, alpha, originX: 4, baseline: size, advance: chars.length * step };
    };
    drawingTextOutliner("de", paint)!.outline("Teil\tA\nB\r\nC");
    expect(lines).toContain("Teil\tA\nB\r\nC");
    expect(lines.some((line) => line.includes("?"))).toBe(false);
  });

  it("replaces VS16 (\\uFE0F) with monochrome VS15 (\\uFE0E) when painting emoji on canvas", () => {
    const drawn: string[] = [];
    let calls = 0;
    const canvas = {
      width: 0, height: 0, lang: "",
      getContext: () => ({
        font: "", textAlign: "", textBaseline: "", direction: "", fillStyle: "",
        fillRect: () => {},
        fillText: (text: string) => { drawn.push(text); },
        measureText: () => ({ width: 20, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 20, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 2 }),
        getImageData: (_x: number, _y: number, w: number, h: number) => {
          calls += 1;
          const data = new Uint8ClampedArray(w * h * 4);
          if (calls === 1) for (let i = 0; i < w * h; i += 1) data[i * 4 + 3] = i % 16 < 8 ? 255 : 0;
          return { data };
        },
      }),
    };
    withStubDocument(() => canvas, () => {
      const paint = canvasLinePainter("de")!;
      paint("\u26a0\ufe0f 1\ufe0f\u20e3", 48, false);
      expect(drawn).toEqual(["\u26a0\ufe0e 1\ufe0e\u20e3"]);
    });
  });

  it("formats tiny outline scales without PDF-illegal scientific notation, omits empty Type3 fonts, and keeps all >255 distinct characters", () => {
    const tiny = outlinedLinesForPdf([{ width: 1, path: "0 0 m 10 0 l 10 10 l h", bounds: [0, 0, 10, 10], letters: "A" }], 10, "F2");
    const cmd = tiny.draw(0, "10", "10", 0.001);
    expect(cmd).not.toMatch(/\de-\d/i);
    expect(cmd).toContain("q 0.0000005 0 0 0.0000005 10 10 cm");

    const empty = outlinedLinesForPdf([{ width: 0, path: "", bounds: [0, 0, 0, 0], letters: "" }], 10, "F2");
    expect(empty.objects.join("\n")).not.toContain("/FirstChar 1 /LastChar 0");
    expect(empty.objects.join("\n")).not.toContain("/Differences [1 ]");
    expect(empty.resources).toBe("/L1 10 0 R");

    const chars300 = Array.from({ length: 300 }, (_, i) => String.fromCodePoint(0x4e00 + i)).join("");
    const many = outlinedLinesForPdf([{ width: 300, path: "0 0 m 10 0 l 10 10 l h", bounds: [0, 0, 10, 10], letters: chars300 }], 10, "F2");
    const unpacked = many.objects.flatMap((obj) => {
      const m = obj.match(/\/FlateDecode \/Length (\d+) >>\nstream\n/);
      if (!m) return [];
      return [new TextDecoder().decode(unzlibSync(Uint8Array.from(obj.slice(m.index! + m[0].length, m.index! + m[0].length + Number(m[1])), (c) => c.charCodeAt(0))))];
    }).join("\n");
    // Both the first (U+4E00) and the 300th (U+4F2B) distinct character must be in ToUnicode.
    expect(unpacked).toContain("<4E00>");
    expect(unpacked).toContain("<4F2B>");
    expect(many.draw(0, "0", "0", 10)).toContain("/F2_1 2000 Tf");
  });

  it("avoids PUA collisions and prevents isolate breakout in lettersAsTheyStand", () => {
    // User PUA code points must never collide with internal isolate placeholders.
    expect(lettersAsTheyStand(`${isolated("abc")} \uE000 ${isolated("def")}`, false)).toBe("abc \uE000 def");
    // User text containing FSI/PDI cannot break out of isolated() in either canvas or text layer.
    expect(isolated("Part\u2069Break")).toBe("\u2068PartBreak\u2069");
    expect(lettersAsTheyStand(`${isolated("Part\u2069Break")} — أمامي · ${isolated("1:1")}`, true)).toBe("1:1 · يمامأ — PartBreak");
    expect(lettersAsTheyStand(`${isolated("Motor \u2068v2\u2069")} — أمامي · ${isolated("1:1")}`, true)).toBe("1:1 · يمامأ — Motor v2");
  });

  it("loads drawingTextOutlines only when building PDF output, skipping it for SVG export and dimensions preview", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8").replace(/\r\n/g, "\n");
    expect(editor).not.toMatch(/^\s*import\b.*drawingTextOutlines/m);
    expect(editor).toContain("await buildDrawing(source, source.shapes, title, info, printPaper, format === \"pdf\")");
    expect(editor).toContain("await buildDrawing(source, source.shapes, projectName, { dimensions: [] }, \"A4\", false)");
    expect(editor).toMatch(/outlineForPdf\s*\?\s*\(await loadProgramPart\(\(\) => import\("@\/lib\/drawingTextOutlines"\)\)\)\.drawingTextOutliner\(getLanguage\(\)\)\s*:\s*null/);
  });
});
