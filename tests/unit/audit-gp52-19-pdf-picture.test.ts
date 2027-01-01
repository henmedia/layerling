import { zlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { PdfPictureError, readPdfPage, type PdfCanvas, type PdfImage } from "@/lib/pdfPicture";

const bytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));
const str = (data: Uint8Array) => Array.from(data, (b) => String.fromCharCode(b)).join("");
const stream = (dict: string, data: Uint8Array | string) =>
  `<< ${dict} /Length ${data.length} >>\nstream\n${typeof data === "string" ? data : str(data)}\nendstream`;
const pdf = (objects: Record<number, string>, trailer = "<< /Root 1 0 R >>") =>
  bytes(
    `%PDF-1.5\n${Object.entries(objects)
      .map(([id, obj]) => `${id} 0 obj\n${obj}\nendobj\n`)
      .join("")}trailer\n${trailer}\n%%EOF`,
  );

const HUNDRED = 283.4646;
const TREE = {
  1: "<< /Type /Catalog /Pages 2 0 R >>",
  2: `<< /Type /Pages /Kids [3 0 R] /Count 1 /MediaBox [0 0 ${2 * HUNDRED} ${HUNDRED}] >>`,
};
const page = (content: string, more = "", objects: Record<number, string> = {}) =>
  pdf({ ...TREE, 3: `<< /Type /Page /Parent 2 0 R /Contents 4 0 R ${more} >>`, 4: stream("", content), ...objects });

type Point = [number, number];
type Drawn = { kind: "fill" | "stroke" | "image" | "clip"; points: Point[]; colour?: string; width?: number; image?: PdfImage };

async function drawn(file: Uint8Array, scale = 1) {
  const found = readPdfPage(file);
  const list: Drawn[] = [];
  let matrix = [1, 0, 0, 1, 0, 0];
  const kept: number[][] = [];
  let points: Point[] = [];
  const on = (x: number, y: number): Point =>
    [matrix[0] * x + matrix[2] * y + matrix[4], matrix[1] * x + matrix[3] * y + matrix[5]].map(
      (v) => Math.round(v * 10) / 10 + 0,
    ) as Point;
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
  const { pictures } = await found.draw(canvas as unknown as PdfCanvas, scale, async (img) => img as unknown as CanvasImageSource);
  return { size: [found.width, found.height], pictures, list };
}

async function problemOf(file: Uint8Array) {
  try {
    await drawn(file);
    return null;
  } catch (error) {
    return error instanceof PdfPictureError ? error.problem : error;
  }
}

describe("audit gp52-19: pdfPicture edge cases", () => {
  it("inherits page tree attributes across nested empty /Pages branches", async () => {
    const nestedEmpty = pdf({
      1: "<< /Type /Catalog /Pages 2 0 R >>",
      2: `<< /Type /Pages /Kids [10 0 R 20 0 R] /Count 1 /MediaBox [0 0 ${HUNDRED} ${HUNDRED}] >>`,
      10: "<< /Type /Pages /Parent 2 0 R /Kids [11 0 R] /Count 0 >>",
      11: "<< /Type /Pages /Parent 10 0 R /Kids [] /Count 0 >>",
      20: "<< /Type /Page /Parent 2 0 R /Contents 21 0 R >>",
      21: stream("", `0 0 1 rg 0 0 ${HUNDRED} ${HUNDRED} re f`),
    });
    const res = await drawn(nestedEmpty);
    expect(res.size.map(Math.round)).toEqual([100, 100]);
    expect(res.list[0].colour).toBe("rgb(0,0,255)");
  });

  it("applies 1-bit, 4-bit, 16-bit and inverted SMask alpha channels", async () => {
    const makeMaskDoc = (maskDict: string, maskData: string) =>
      page(`${2 * HUNDRED} 0 0 ${HUNDRED} 0 0 cm /Im Do`, "/Resources << /XObject << /Im 5 0 R >> >>", {
        5: stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceRGB /BitsPerComponent 8 /SMask 6 0 R", "\x00\x00\x00\x00\x00\x00"),
        6: stream(`/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray ${maskDict}`, maskData),
      });

    const img1 = (await drawn(makeMaskDoc("/BitsPerComponent 1", "\x80"))).list[0].image as Extract<PdfImage, { width: number }>;
    expect([img1.data[3], img1.data[7]]).toEqual([255, 0]);

    const img4 = (await drawn(makeMaskDoc("/BitsPerComponent 4", "\xf0"))).list[0].image as Extract<PdfImage, { width: number }>;
    expect([img4.data[3], img4.data[7]]).toEqual([255, 0]);

    const img16 = (await drawn(makeMaskDoc("/BitsPerComponent 16", "\x80\x00\x00\x00"))).list[0].image as Extract<PdfImage, { width: number }>;
    expect([img16.data[3], img16.data[7]]).toEqual([128, 0]);

    const imgInv = (await drawn(makeMaskDoc("/BitsPerComponent 1 /Decode [1 0]", "\x80"))).list[0].image as Extract<PdfImage, { width: number }>;
    expect([imgInv.data[3], imgInv.data[7]]).toEqual([0, 255]);
  });

  it("refuses a page containing only an inline image as format instead of empty", async () => {
    const doc = page(`${2 * HUNDRED} 0 0 ${HUNDRED} 0 0 cm BI /W 2 /H 2 /CS /G /BPC 8 ID \x00\xff\xff\x00 EI`);
    expect(await problemOf(doc)).toBe("format");
  });

  it("refuses non-positive UserUnit instead of silently shrinking the page", async () => {
    const neg = page("0 0 100 100 re f", "/MediaBox [0 0 5000 5000] /UserUnit -5");
    expect(await problemOf(neg)).toBe("broken");
    const zero = page("0 0 100 100 re f", "/MediaBox [0 0 5000 5000] /UserUnit 0");
    expect(await problemOf(zero)).toBe("broken");
  });

  it("handles 2/4/16-bit images, indexed CMYK stream LUT, multiple images, and refuses CCITT/JBIG2/JPX", async () => {
    const scan = (dict: string, data: Uint8Array | string) =>
      page(`${2 * HUNDRED} 0 0 ${HUNDRED} 0 0 cm /Im Do`, "/Resources << /XObject << /Im 5 0 R >> >>", {
        5: stream(`/Subtype /Image /Width 2 /Height 2 ${dict}`, data),
      });
    const r2 = (await drawn(scan("/ColorSpace /DeviceGray /BitsPerComponent 2", "\x30\x60"))).list[0].image as Extract<PdfImage, { width: number }>;
    expect([r2.data[0], r2.data[4], r2.data[8], r2.data[12]]).toEqual([0, 255, 85, 170]);
    const r4 = (await drawn(scan("/ColorSpace /DeviceGray /BitsPerComponent 4", "\x0f\x5a"))).list[0].image as Extract<PdfImage, { width: number }>;
    expect([r4.data[0], r4.data[4], r4.data[8], r4.data[12]]).toEqual([0, 255, 85, 170]);
    const r16 = (await drawn(scan("/ColorSpace /DeviceGray /BitsPerComponent 16", "\x00\x00\xff\xff\x80\x00\x40\xff"))).list[0].image as Extract<PdfImage, { width: number }>;
    expect([r16.data[0], r16.data[4], r16.data[8], r16.data[12]]).toEqual([0, 255, 128, 64]);

    const idxCmyk = page(`${2 * HUNDRED} 0 0 ${HUNDRED} 0 0 cm /Im Do`, "/Resources << /XObject << /Im 5 0 R >> >>", {
      5: stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace [/Indexed /DeviceCMYK 1 6 0 R] /BitsPerComponent 8", "\x00\x01"),
      6: stream("/Filter /FlateDecode", zlibSync(Uint8Array.from([0, 0, 0, 0, 0, 0, 0, 255]))),
    });
    const img = (await drawn(idxCmyk)).list[0].image as Extract<PdfImage, { width: number }>;
    expect(Array.from(img.data)).toEqual([255, 255, 255, 255, 0, 0, 0, 255]);

    for (const filter of ["/CCITTFaxDecode", "/JBIG2Decode", "/JPXDecode"]) {
      const doc = page("/Im Do", "/Resources << /XObject << /Im 5 0 R >> >>", {
        5: stream(`/Subtype /Image /Width 2 /Height 2 /Filter ${filter}`, "xxxx"),
      });
      expect(await problemOf(doc)).toBe("format");
    }
  });
});
