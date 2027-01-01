import { zlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { readPdfPage, type PdfCanvas, type PdfImage } from "@/lib/pdfPicture";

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

const JPEG = "\xff\xd8\xff\xd9";
const show = (image: string, mask: string) => page("q 100 0 0 100 0 0 cm /I Do Q", "/Resources << /XObject << /I 5 0 R >> >>", { 5: image, 6: mask });
const imageOf = async (file: Uint8Array) => (await drawn(file)).list.find((entry) => entry.kind === "image")!.image!;
const pixels = (image: unknown) => Array.from((image as { data: Uint8ClampedArray }).data);

describe("gp52-08: a picture in a PDF with its background taken away", () => {
  it("a JPEG takes its soft mask along, whatever the mask's size", async () => {
    const image = await imageOf(show(
      stream("/Subtype /Image /Width 8 /Height 8 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /SMask 6 0 R", JPEG),
      stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode", zlibSync(Uint8Array.of(0, 255))),
    ));
    expect("jpeg" in image).toBe(true);
    expect(pixels(image.mask)).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
  });
  it("so does one whose mask is a JPEG too", async () => {
    const image = await imageOf(show(
      stream("/Subtype /Image /Width 8 /Height 8 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /SMask 6 0 R", JPEG),
      stream("/Subtype /Image /Width 8 /Height 8 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /DCTDecode", JPEG),
    ));
    expect("jpeg" in image.mask!).toBe(true);
  });
  it("a stencil as the mask shows the picture where it paints", async () => {
    const image = await imageOf(show(
      stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Mask 6 0 R", Uint8Array.of(10, 20)),
      stream("/Subtype /Image /ImageMask true /Width 2 /Height 1 /BitsPerComponent 1", Uint8Array.of(0b01000000)),
    ));
    expect(pixels(image.mask)).toEqual([255, 255, 255, 255, 255, 255, 255, 0]);
  });
  it("a soft mask of the picture's own size stays worked into its pixels", async () => {
    const image = await imageOf(show(
      stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /SMask 6 0 R", Uint8Array.of(10, 20)),
      stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8", Uint8Array.of(0, 255)),
    ));
    expect(image.mask).toBeUndefined();
    expect(pixels(image)).toEqual([10, 10, 10, 0, 20, 20, 20, 255]);
  });
});
