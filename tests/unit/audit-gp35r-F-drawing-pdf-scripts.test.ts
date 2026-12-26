import { unzlibSync } from "fflate";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { drawingLabelsForPdf, drawingToPdf, drawingToSvg, DRAWING_LABELS_EN, generateDrawing, type DrawingLabels } from "@/lib/drawingExport";
import { drawingTextOutliner, isMissingLetterBox, isolated, lettersAsTheyStand, tracedLine, type LinePainter, type PaintedLine } from "@/lib/drawingTextOutlines";
import { MESSAGES_AR as ar } from "@/lib/messages.ar";
import { MESSAGES_CS as cs } from "@/lib/messages.cs";
import { MESSAGES_DE as de } from "@/lib/messages.de";
import { MESSAGES_RU as ru } from "@/lib/messages.ru";

/** A plate of 40 x 12 x 20 mm. */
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

/** Every letter a solid block 0.4 em wide on a 0.7 em advance; a letter in `missing` the hollow box, 0.5 em wide, of a device without a font for it. */
const painter = (missing = "\u0378", calls: string[] = []): LinePainter => (text, size) => {
  calls.push(text);
  const letters = [...text].filter((c) => !/\p{Cf}/u.test(c));
  const step = Math.round(size * 0.7), high = Math.round(size * 0.6);
  const width = letters.length * step + 8, height = high + 8;
  const alpha = new Uint8Array(width * height);
  letters.forEach((c, i) => {
    if (c === " ") return;
    const box = missing.includes(c), wide = Math.round(size * (box ? 0.5 : 0.4));
    for (let y = 0; y < high; y += 1) for (let x = 0; x < wide; x += 1) {
      const inside = x >= 2 && x < wide - 2 && y >= 2 && y < high - 2;
      if (!box || !inside) alpha[(y + 4) * width + 4 + i * step + x] = 255;
    }
  });
  return { width, height, alpha, originX: 4, baseline: 4 + high, advance: letters.length * step };
};
const bytesAsText = (pdf: Uint8Array) => Array.from(pdf, (byte) => String.fromCharCode(byte)).join("");
/** Every compressed stream of the PDF, unpacked. */
const unpacked = (pdf: string) => [...pdf.matchAll(/\/FlateDecode \/Length (\d+) >>\nstream\n/g)]
  .map((m) => new TextDecoder().decode(unzlibSync(Uint8Array.from(pdf.substr(m.index + m[0].length, Number(m[1])), (c) => c.charCodeAt(0)))));
const draw = (title: string, labels: DrawingLabels, language: string, paint: LinePainter | null = painter(), info = {}) =>
  generateDrawing([box], title, labels, info, DAY, "A4", drawingTextOutliner(language, paint));
const pageTexts = (drawing: ReturnType<typeof draw>) => drawing.pages.flatMap((page) => page.primitives.flatMap((p) => (p.kind === "text" ? [p.text] : [])));

describe("the drawing's PDF in letters its own fonts lack", () => {
  it("keeps the words of a Russian and an Arabic sheet instead of falling back to English", () => {
    for (const [language, messages] of [["ru", ru], ["ar", ar]] as const) {
      const labels = labelsOf(messages);
      const drawing = draw("Part", labels, language);
      expect(pageTexts(drawing)).toContain(labels.notes);
      expect(pageTexts(drawing)).not.toContain(DRAWING_LABELS_EN.notes);
      const pdf = bytesAsText(drawingToPdf(drawing, language));
      expect(pdf).not.toMatch(/\(\?+\) Tj/);
      // The offsets of the file still hold with the compressed shapes in it.
      expect(pdf.slice(Number(pdf.match(/startxref\n(\d+)/)![1])).startsWith("xref")).toBe(true);
      [...pdf.matchAll(/^(\d{10}) 00000 n /gm)].forEach((entry, i) => expect(pdf.slice(Number(entry[1]), Number(entry[1]) + 12)).toMatch(new RegExp(`^${i + 1} 0 obj`)));
    }
  });

  it("outlines a title in such letters on a German sheet, with its text under it, and leaves the other lines alone", () => {
    const labels = labelsOf(de);
    const drawing = draw("Деталь", labels, "de");
    const pdf = bytesAsText(drawingToPdf(drawing, "de"));
    expect(pdf).toContain("(HINWEISE) Tj");
    expect(pdf).not.toMatch(/\(\?+/);
    // Three captions and the title are the only shapes, and each letter of the title is named in the text layer.
    expect(pdf.match(/\/Subtype \/Form/g)).toHaveLength(4);
    const streams = unpacked(pdf);
    for (const c of "Деталь") expect(streams.some((s) => s.includes(`<${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}>`))).toBe(true);
    // A caption stands centred by the width it really has: 0.7 em a letter here.
    const caption = drawing.pages[0]!.primitives.find((p) => p.kind === "text" && p.text.includes("Деталь") && p.anchor === "middle");
    if (caption?.kind !== "text") throw new Error("no caption");
    const letters = [...caption.text].filter((c) => !/\p{Cf}/u.test(c)).length;
    const left = ((caption.at[0] - (letters * 0.7 * caption.size) / 2) * 72) / 25.4;
    expect([...pdf.matchAll(/ 0 0 [\d.]+ ([\d.]+) [\d.]+ cm \/L/g)].some((m) => Math.abs(Number(m[1]) - left) < 0.02)).toBe(true);
    expect(drawingToSvg(drawing)).toBe(drawingToSvg(generateDrawing([box], "Деталь", labels, {}, DAY)));
  });

  it("writes the same bytes as without outlines for every line its fonts can write", () => {
    const calls: string[] = [];
    for (const [title, language, messages] of [["Halter für Größe – 20 €", "de", de], ["取付プレート", "de", de], ["부품", "de", de]] as const) {
      const labels = labelsOf(messages);
      const plain = drawingToPdf(generateDrawing([box], title, labels, { drawnBy: "Jürgen" }, DAY), language);
      expect(drawingToPdf(draw(title, labels, language, painter("\u0378", calls), { drawnBy: "Jürgen" }), language)).toEqual(plain);
    }
    expect(calls).toEqual([]);
  });

  it("outlines only the lines with accents Helvetica lacks, and keeps the base letter where the device lacks them too", () => {
    const labels = labelsOf(cs);
    const drawing = draw("Díl", labels, "cs");
    const outlined = [...drawing.outlines!.keys()];
    expect(outlined).toContain(labels.scale); // MĚŘÍTKO
    const pdf = bytesAsText(drawingToPdf(drawing, "cs"));
    expect(pdf).not.toContain("MER\\315TKO");
    expect(unpacked(pdf).some((stream) => stream.includes("<011A>"))).toBe(true); // Ě in the text layer
    // Every line without such letters is written as before, byte for byte, also beside one with them in the bore table.
    const sheet = (file: string) => file.slice(file.indexOf("stream\n"), file.indexOf("endstream")).split("\n");
    const plate = () => {
      const shape = new THREE.Shape([[-30, -20], [30, -20], [30, 20], [-30, 20]].map(([x, y]) => new THREE.Vector2(x, y)));
      shape.holes.push(new THREE.Path().absarc(0, 0, 6, 0, Math.PI * 2));
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: 8, bevelEnabled: false, curveSegments: 32 });
      const at = geometry.getAttribute("position");
      const vertices = Array.from({ length: at.count }, (_, i) => [at.getX(i), at.getY(i), at.getZ(i)] as [number, number, number]);
      return { vertices, faces: Array.from({ length: at.count / 3 }, (_, i) => [i * 3, i * 3 + 1, i * 3 + 2] as [number, number, number]) };
    };
    const bored = (outliner: ReturnType<typeof drawingTextOutliner>) => sheet(bytesAsText(drawingToPdf(generateDrawing([plate()], "Díl", labels, {}, DAY, "A4", outliner), "cs")));
    const before = bored(null), after = bored(drawingTextOutliner("cs", painter()));
    expect(before.some((entry) => entry.includes("(Pohled) Tj"))).toBe(true);
    expect(after).toHaveLength(before.length);
    after.forEach((entry, i) => { if (!/ cm \/L\d+ Do/.test(entry)) expect(entry).toBe(before[i]); });
    expect(after.filter((entry) => / cm \/L\d+ Do/.test(entry)).length).toBeGreaterThan(8);
    const calls: string[] = [];
    drawingTextOutliner("cs", painter("\u0378Řł", calls))!.outline("MĚŘÍTKO łuk");
    expect(calls).toContain("MĚRÍTKO luk");
  });

  it("outlines a Chinese title whose letters the Japanese font lacks", () => {
    const drawing = draw("说明书", labelsOf(de), "de");
    expect([...(drawing.outlines?.keys() ?? [])].some((line) => line.includes("说明书"))).toBe(true);
    expect(draw("说明书", labelsOf(de), "zh-cn").outlines).toBeUndefined();
  });

  it("never draws the empty box of a letter the device has no font for", () => {
    const labels = labelsOf(ru);
    const calls: string[] = [];
    // The device lacks one letter of the labels: English, as without outlines.
    expect(drawingLabelsForPdf(labels, drawingTextOutliner("ru", painter("\u0378П")))).toBe(DRAWING_LABELS_EN);
    expect(drawingLabelsForPdf(labels, drawingTextOutliner("ru", painter()))).toBe(labels);
    // One letter of a title: a question mark in its place, the rest as typed.
    drawingTextOutliner("de", painter("\u0378Д", calls))!.outline("Деталь");
    expect(calls).toContain("?еталь");
    expect(calls.filter((line) => line.length > 1)).not.toContain("Деталь");
    // The marks of a letter that is missing are not painted by themselves; those of the others stay.
    drawingTextOutliner("de", painter("\u0378\u1b13", calls))!.outline("\u1b13\u1b36\u1b04 น้ำ");
    expect(calls).toContain("? น้ำ");
  });

  it("knows the box by its frame, also with a code written in it", () => {
    const paint = painter("\u0378Д");
    const empty = paint("\u0378", 48, false)!;
    const coded = paint("Д", 48, false)!;
    const alpha = Uint8Array.from(coded.alpha as Uint8Array);
    alpha[20 * coded.width + 12] = 255;
    expect(isMissingLetterBox({ ...coded, alpha }, empty)).toBe(true);
    expect(isMissingLetterBox(paint("Б", 48, false)!, { ...empty, alpha: Uint8Array.from(empty.alpha as Uint8Array, (v, i) => (i % empty.width === 4 ? 0 : v)) })).toBe(false);
    const blank: PaintedLine = { ...coded, alpha: new Uint8Array(alpha.length) };
    expect(isMissingLetterBox(blank, empty)).toBe(true);
  });

  it("traces a painted line to its size in em", () => {
    const line = tracedLine(painter()("Б", 160, false)!, 160, "Б");
    expect(line.width).toBeCloseTo(0.7, 6);
    // 0.4 em wide and 0.6 em high in 2000 units per em, to a pixel.
    const [left, bottom, right, top] = line.bounds;
    for (const [value, wanted] of [[left, 0], [bottom, 0], [right, 800], [top, 1200]] as const) expect(Math.abs(value - wanted)).toBeLessThan(1);
    expect(line.path.match(/ m\b/g)).toHaveLength(1);
  });

  it("keeps a date and a number in their order beside Arabic, on paper and in the text layer", () => {
    expect(lettersAsTheyStand(`${isolated("علي")} / ${isolated("2026-12-26")}`, true)).toBe("2026-12-26 / يلع");
    // A mark stands before its letter, so that it follows it once the word is turned round.
    expect(lettersAsTheyStand("يًا", true)).toBe("ا\u064bي");
    expect(lettersAsTheyStand(`${isolated("עברית (v2)")} — Vorne`, false)).toBe("(v2) תירבע — Vorne");
    const texts = pageTexts(draw("Part", labelsOf(ar), "ar", painter(), { drawnBy: "علي" }));
    expect(texts).toContain(`${isolated("علي")} / ${isolated("2026-12-26")}`);
    // A line the PDF writes itself carries no such marks.
    expect(texts).toContain("— / —");
    expect(texts).toContain("Part");
  });
});
