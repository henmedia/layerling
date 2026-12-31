import { zlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { isPdfFile, PdfPictureError, readPdfPage, type PdfCanvas, type PdfImage } from "@/lib/pdfPicture";

/* The first page of a PDF, for the tool insert window (Discussion #3249): its size, and what is drawn where. */

const bytes = (text: string) => Uint8Array.from(text, (character) => character.charCodeAt(0));
const text = (data: Uint8Array) => Array.from(data, (byte) => String.fromCharCode(byte)).join("");
const stream = (dict: string, data: Uint8Array | string) => `<< ${dict} /Length ${data.length} >>\nstream\n${typeof data === "string" ? data : text(data)}\nendstream`;
/** A PDF of numbered objects, 1 the catalogue and 2 the page tree, without a table of contents: none is needed. */
const pdf = (objects: Record<number, string>, trailer = "<< /Root 1 0 R >>") => bytes(`%PDF-1.5\n${Object.entries(objects).map(([id, object]) => `${id} 0 obj\n${object}\nendobj\n`).join("")}trailer\n${trailer}\n%%EOF`);
const TREE = { 1: "<< /Type /Catalog /Pages 2 0 R >>", 2: "<< /Type /Pages /Kids [3 0 R] /Count 1 /MediaBox [0 0 595.276 841.89] >>" };
const page = (content: string, more = "", objects: Record<number, string> = {}) => pdf({ ...TREE, 3: `<< /Type /Page /Parent 2 0 R /Contents 4 0 R ${more} >>`, 4: stream("", content), ...objects });

type Point = [number, number];
type Drawn = { kind: "fill" | "stroke" | "image" | "clip"; points: Point[]; colour?: string; width?: number; image?: PdfImage };

/** A canvas that notes down where on the page, in pixels, everything is drawn. */
async function drawn(file: Uint8Array, scale = 1) {
  const found = readPdfPage(file);
  const list: Drawn[] = [];
  let matrix = [1, 0, 0, 1, 0, 0];
  const kept: number[][] = [];
  let points: Point[] = [];
  const on = (x: number, y: number): Point => [matrix[0] * x + matrix[2] * y + matrix[4], matrix[1] * x + matrix[3] * y + matrix[5]].map((value) => Math.round(value * 10) / 10 + 0) as Point;
  const canvas = {
    fillStyle: "", strokeStyle: "", lineWidth: 1,
    save: () => { kept.push(matrix); },
    restore: () => { matrix = kept.pop()!; },
    transform: (a: number, b: number, c: number, d: number, e: number, f: number) => {
      const [p, q, r, s, t, u] = matrix;
      matrix = [a * p + b * r, a * q + b * s, c * p + d * r, c * q + d * s, e * p + f * r + t, e * q + f * s + u];
    },
    beginPath: () => { points = []; },
    moveTo: (x: number, y: number) => { points.push(on(x, y)); },
    lineTo: (x: number, y: number) => { points.push(on(x, y)); },
    bezierCurveTo: (_a: number, _b: number, _c: number, _d: number, x: number, y: number) => { points.push(on(x, y)); },
    closePath: () => {},
    fill() { list.push({ kind: "fill", points, colour: String(this.fillStyle) }); },
    stroke() { list.push({ kind: "stroke", points, colour: String(this.strokeStyle), width: this.lineWidth }); },
    clip: () => { list.push({ kind: "clip", points }); },
    drawImage: (image: unknown) => { list.push({ kind: "image", points: [on(0, 0), on(1, 1)], image: image as PdfImage }); },
  };
  const { pictures } = await found.draw(canvas as unknown as PdfCanvas, scale, async (image) => image as unknown as CanvasImageSource);
  expect(kept).toEqual([]);
  return { size: [found.width, found.height], pictures, list };
}
const problemOf = async (file: Uint8Array) => {
  try {
    await drawn(file);
    return null;
  } catch (error) {
    return error instanceof PdfPictureError ? error.problem : error;
  }
};
/** 100 mm as the PDF counts them. */
const HUNDRED = 283.4646;

describe("a PDF's first page", () => {
  it("has the size it states, taken over from the page tree, and draws downwards from its top left corner", async () => {
    const { size, list, pictures } = await drawn(page(`1 0 0 rg 0 0 ${HUNDRED} ${HUNDRED} re f`));
    expect(size[0]).toBeCloseTo(210, 1);
    expect(size[1]).toBeCloseTo(297, 1);
    expect(pictures).toBe(0);
    expect(list).toEqual([{ kind: "fill", points: [[0, 297], [100, 297], [100, 197], [0, 197]], colour: "rgb(255,0,0)" }]);
  });

  it("is turned and cut as it says, and as large as its unit makes it", async () => {
    const square = `0 0 ${HUNDRED} ${HUNDRED} re f`;
    const box = `/MediaBox [0 0 ${2 * HUNDRED} ${HUNDRED}]`;
    // Turned clockwise by a quarter, the bottom left corner comes to the top left.
    const quarter = await drawn(page(square, `${box} /Rotate 90`));
    expect(quarter.size.map(Math.round)).toEqual([100, 200]);
    expect(quarter.list[0].points).toEqual([[0, 0], [0, 100], [100, 100], [100, 0]]);
    expect((await drawn(page(square, `${box} /Rotate 180`))).list[0].points[0]).toEqual([200, 0]);
    expect((await drawn(page(square, `${box} /Rotate -90`))).list[0].points[0]).toEqual([100, 200]);
    const cut = await drawn(page(square, `${box} /CropBox [${HUNDRED / 2} 0 5000 ${HUNDRED}]`));
    expect(cut.size.map(Math.round)).toEqual([150, 100]);
    expect(cut.list[0].points[0]).toEqual([-50, 100]);
    expect((await drawn(page(square, `${box} /UserUnit 2`))).size.map(Math.round)).toEqual([400, 200]);
  });

  it("fills an outline that is only drawn as a closed line, not an open line, and shows hairlines", async () => {
    const closed = await drawn(page("0 0 1 RG 0 w 0 0 m 100 0 l 100 100 l h S"), 2);
    expect(closed.list.map(({ kind, colour }) => [kind, colour])).toEqual([["fill", "rgb(0,0,255)"], ["stroke", "rgb(0,0,255)"]]);
    // A pixel and a half: 72 / 25.4 points to the millimetre, 2 pixels to it.
    expect(closed.list[1].width).toBeCloseTo((1.5 * 72) / 25.4 / 2, 3);
    expect((await drawn(page("0 0 m 100 0 l 100 100 l S"))).list.map(({ kind }) => kind)).toEqual(["stroke"]);
    expect((await drawn(page("0 0 m 100 0 l 5 5 10 10 re S"))).list.map(({ kind }) => kind)).toEqual(["stroke"]);
  });

  it("keeps places and colours apart with q and Q, and draws the forms a page is put together from", async () => {
    const form = stream("/Subtype /Form /Matrix [1 0 0 1 0 100]", "0 0 10 10 re f");
    const { list } = await drawn(page("0.5 g q 2 0 0 2 0 0 cm 1 g /F Do Q 0 0 10 10 re f Q", "/MediaBox [0 0 1000 1000] /Resources << /XObject << /F 5 0 R >> >>", { 5: form }), 72 / 25.4);
    expect(list.map(({ points, colour }) => [points[0], points[2], colour])).toEqual([[[0, 800], [20, 780], "rgb(255,255,255)"], [[0, 1000], [10, 990], "rgb(128,128,128)"]]);
  });

  it("leaves letters out, and clips", async () => {
    const { list } = await drawn(page("0 0 50 50 re W n BT /F1 12 Tf (0 0 9 9 re f \\) \\101) Tj ET 0 0 100 100 re f"));
    expect(list.map(({ kind }) => kind)).toEqual(["clip", "fill"]);
  });
});

describe("the pictures on it", () => {
  const scan = (dict: string, data: Uint8Array | string, content = `${2 * HUNDRED} 0 0 ${HUNDRED} 0 0 cm /Im Do`) => page(content, `/MediaBox [0 0 ${2 * HUNDRED} ${HUNDRED}] /Resources << /XObject << /Im 5 0 R >> >>`, { 5: stream(`/Subtype /Image /Width 2 /Height 2 ${dict}`, data) });
  const pixels = async (file: Uint8Array) => {
    const image = (await drawn(file)).list[0].image as Extract<PdfImage, { width: number }>;
    return Array.from({ length: image.width * image.height }, (_, index) => Array.from(image.data.slice(index * 4, index * 4 + 4)));
  };

  it("are handed on as JPEG files as they are, standing upright, and say how much of the page they cover", async () => {
    const { list, pictures } = await drawn(scan("/Filter /DCTDecode", "JPEG endstream? no"));
    expect(list[0].points).toEqual([[0, 0], [200, 100]]);
    expect(text((list[0].image as { jpeg: Uint8Array }).jpeg)).toBe("JPEG endstream? no");
    expect(pictures).toBeCloseTo(1, 3);
    expect((await drawn(scan("/Filter /DCTDecode", "J", `${HUNDRED} 0 0 ${HUNDRED} 0 0 cm /Im Do`))).pictures).toBeCloseTo(0.5, 3);
  });

  it("are unpacked with every kind of predicted row", async () => {
    // Two pixels a row in RGB, the rows 10 20 30 40 50 60 and 11 22 33 44 55 66.
    const first = [10, 20, 30, 40, 50, 60];
    const second = [11, 22, 33, 44, 55, 66];
    const paeth = second.map((value, index) => (value - first[index] + 256) % 256);
    const wanted = [[10, 20, 30, 255], [40, 50, 60, 255], [11, 22, 33, 255], [44, 55, 66, 255]];
    const dict = "/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode";
    const parms = (predictor: number) => `${dict} /DecodeParms << /Predictor ${predictor} /Colors 3 /Columns 2 >>`;
    expect(await pixels(scan(dict, zlibSync(Uint8Array.from([...first, ...second]))))).toEqual(wanted);
    expect(await pixels(scan(parms(15), zlibSync(Uint8Array.from([1, 10, 20, 30, 30, 30, 30, 2, ...paeth]))))).toEqual(wanted);
    expect(await pixels(scan(parms(12), zlibSync(Uint8Array.from([0, ...first, 1, 11, 22, 33, 33, 33, 33]))))).toEqual(wanted);
    // Average and Paeth: against half of the left and the upper value, and the nearest of left, above and above left.
    expect(await pixels(scan(parms(13), zlibSync(Uint8Array.from([0, ...first, 3, 6, 12, 18, 19, 19, 20]))))).toEqual(wanted);
    expect(await pixels(scan(parms(14), zlibSync(Uint8Array.from([0, ...first, 4, 1, 2, 3, 4, 5, 6]))))).toEqual(wanted);
    expect(await pixels(scan(parms(2), zlibSync(Uint8Array.from([10, 20, 30, 30, 30, 30, 11, 22, 33, 33, 33, 33]))))).toEqual(wanted);
  });

  it("are read in black and white, with a table of colours, as a stencil and turned light for dark", async () => {
    const white = [255, 255, 255, 255];
    const black = [0, 0, 0, 255];
    // One bit a pixel, every row in a byte of its own: 10, 01.
    expect(await pixels(scan("/ColorSpace /DeviceGray /BitsPerComponent 1", "\x80\x40"))).toEqual([white, black, black, white]);
    expect(await pixels(scan("/ColorSpace /DeviceGray /BitsPerComponent 1 /Decode [1 0]", "\x80\x40"))).toEqual([black, white, white, black]);
    expect(await pixels(scan("/ColorSpace [/Indexed /DeviceRGB 1 <FF0000 0000FF>] /BitsPerComponent 1", "\x80\x40"))).toEqual([[0, 0, 255, 255], [255, 0, 0, 255], [255, 0, 0, 255], [0, 0, 255, 255]]);
    // In a stencil a 0 is painted, in the colour of the page's areas.
    expect(await pixels(scan("/ImageMask true", "\x80\x40", "1 0 0 rg 10 0 0 10 0 0 cm /Im Do"))).toEqual([[255, 0, 0, 0], [255, 0, 0, 255], [255, 0, 0, 255], [255, 0, 0, 0]]);
    expect(await pixels(scan("/ColorSpace /DeviceCMYK /BitsPerComponent 8", "\0\0\0\0\0\0\0\xff\xff\0\0\0\0\xff\0\0"))).toEqual([white, black, [0, 255, 255, 255], [255, 0, 255, 255]]);
  });
});

describe("a PDF's file", () => {
  it("is read when its objects are packed together, and the later version of an object counts", async () => {
    const inside = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] >>", "<< /Type /Page /Contents 4 0 R /MediaBox [0 0 72 72] >>"];
    const places = inside.map((_, index) => `${index + 1} ${inside.slice(0, index).join(" ").length + (index ? 1 : 0)}`).join(" ");
    const packed = zlibSync(bytes(`${places} ${inside.join(" ")}`));
    const file = `%PDF-1.5\n4 0 obj\n${stream("", "0 0 9 9 re f")}\nendobj\n9 0 obj\n${stream(`/Type /ObjStm /N 3 /First ${places.length + 1} /Filter /FlateDecode`, packed)}\nendobj\n10 0 obj\n${stream("/Type /XRef /Root 1 0 R", "")}\nendobj\n`;
    expect((await drawn(bytes(file))).size[0]).toBeCloseTo(25.4, 3);
    expect((await drawn(bytes(`${file}3 0 obj\n<< /Type /Page /Contents 4 0 R /MediaBox [0 0 144 72] >>\nendobj\n`))).size[0]).toBeCloseTo(50.8, 3);
  });

  it("is read with a wrong or later stated length, and with its text in parts", async () => {
    const wrong = pdf({ ...TREE, 3: "<< /Type /Page /Contents [4 0 R 5 0 R] >>", 4: "<< /Length 3 >>\nstream\n0 0 9 9\nendstream", 5: "<< /Length 6 0 R >>\nstream\r\nre f\r\nendstream", 6: "4" });
    expect((await drawn(wrong)).list).toHaveLength(1);
  });

  it("is refused with the reason", async () => {
    expect(await problemOf(bytes("PNG, no PDF"))).toBe("broken");
    expect(await problemOf(bytes("%PDF-1.4\n"))).toBe("broken");
    expect(await problemOf(page(""))).toBe("empty");
    expect(await problemOf(page("BT (only letters) Tj ET"))).toBe("empty");
    expect(await problemOf(pdf({ ...TREE, 3: "<< /Type /Page >>" }, "<< /Root 1 0 R /Encrypt 9 0 R >>"))).toBe("locked");
    const fax = page("/Im Do", "/Resources << /XObject << /Im 5 0 R >> >>", { 5: stream("/Subtype /Image /Width 2 /Height 2 /Filter /CCITTFaxDecode", "xx") });
    expect(await problemOf(fax)).toBe("format");
    expect(await problemOf(page("0 0 9 9 re f", "/MediaBox [0 0 0 0]"))).toBe("broken");
  });

  it("is refused when it states rows far longer than its data, instead of asking for that much memory", async () => {
    const long = (predictor: number) => page("/Im Do", "/Resources << /XObject << /Im 5 0 R >> >>", { 5: stream(`/Subtype /Image /Width 2 /Height 2 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor ${predictor} /Columns 4000000000 >>`, zlibSync(Uint8Array.from([0, 1, 2, 0, 3, 4]))) });
    expect(await problemOf(long(15))).toBe("broken");
    expect(await problemOf(long(2))).toBe("broken");
  });

  it("is refused at once when its packed objects or a picture lie outside its data", async () => {
    const packed = (first: number) => bytes(`%PDF-1.5\n9 0 obj\n${stream(`/Type /ObjStm /N 1 /First ${first}`, "1 0 << /Pages 2 0 R >>")}\nendobj\ntrailer\n<< /Root 1 0 R >>\n`);
    const started = performance.now();
    expect(await problemOf(packed(-1e15))).toBe("broken");
    expect(await problemOf(packed(1e15))).toBe("broken");
    const picture = (size: string, data = "x") => page("/Im Do", "/Resources << /XObject << /Im 5 0 R >> >>", { 5: stream(`/Subtype /Image ${size} /ColorSpace /DeviceGray /BitsPerComponent 8`, data) });
    expect(await problemOf(picture("/Width 10000 /Height 12000"))).toBe("broken");
    expect(await problemOf(picture("/Width 10.5 /Height 10", "x".repeat(200)))).toBe("broken");
    expect(performance.now() - started).toBeLessThan(5000);
    // Only its end missing, the rest of the picture is drawn.
    expect((await drawn(picture("/Width 2 /Height 4", "xxxxxx"))).list).toHaveLength(1);
  });

  it("ends when a page draws itself, or its tree goes in a circle", async () => {
    const loop = stream("/Subtype /Form /Resources << /XObject << /F 5 0 R >> >>", "0 0 9 9 re f /F Do");
    expect((await drawn(page("/F Do", "/Resources << /XObject << /F 5 0 R >> >>", { 5: loop }))).list.length).toBeLessThan(20);
    expect(await problemOf(pdf({ 1: "<< /Pages 2 0 R >>", 2: "<< /Kids [2 0 R] >>" }))).toBe("broken");
  });

  it("is known by its type or its name", () => {
    expect(isPdfFile({ name: "scan.PDF" })).toBe(true);
    expect(isPdfFile({ name: "scan", type: "application/pdf" })).toBe(true);
    expect(isPdfFile({ name: "pdf.svg", type: "image/svg+xml" })).toBe(false);
  });
});
