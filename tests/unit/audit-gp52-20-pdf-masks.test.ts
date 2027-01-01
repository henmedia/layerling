import { zlibSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import { pdfImageSource } from "@/lib/editorToolInsert";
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

async function drawAll(file: Uint8Array) {
  const found = readPdfPage(file);
  const images: PdfImage[] = [];
  let loadCalls = 0;
  const canvas = {
    fillStyle: "", strokeStyle: "", lineWidth: 1,
    save: () => {}, restore: () => {}, transform: () => {},
    beginPath: () => {}, moveTo: () => {}, lineTo: () => {}, bezierCurveTo: () => {}, closePath: () => {},
    fill: () => {}, stroke: () => {}, clip: () => {},
    drawImage: (image: unknown) => { images.push(image as PdfImage); },
  };
  await found.draw(canvas as unknown as PdfCanvas, 1, async (img) => {
    loadCalls += 1;
    return img as unknown as CanvasImageSource;
  });
  return { images, loadCalls };
}

const JPEG = "\xff\xd8\xff\xd9";
const show = (image: string, mask: string, content = "q 100 0 0 100 0 0 cm /I Do Q") =>
  page(content, "/Resources << /XObject << /I 5 0 R >> >>", { 5: image, 6: mask });
const pixels = (image: unknown) => Array.from((image as { data: Uint8ClampedArray }).data);

describe("audit gp52-20: PDF image masks", () => {
  it("falls back to drawing the picture when its mask uses an unsupported filter", async () => {
    const { images } = await drawAll(show(
      stream("/Subtype /Image /Width 8 /Height 8 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Mask 6 0 R", JPEG),
      stream("/Subtype /Image /ImageMask true /Width 8 /Height 8 /BitsPerComponent 1 /Filter /CCITTFaxDecode", "xxxx"),
    ));
    expect(images).toHaveLength(1);
    expect("jpeg" in images[0]).toBe(true);
    expect(images[0].mask).toBeUndefined();
  });

  it("preserves /Decode on a JPEG soft mask and partial /Decode on a raw soft mask", async () => {
    const { images: jpegMasked } = await drawAll(show(
      stream("/Subtype /Image /Width 8 /Height 8 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /SMask 6 0 R", JPEG),
      stream("/Subtype /Image /Width 8 /Height 8 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /DCTDecode /Decode [1 0]", JPEG),
    ));
    expect(jpegMasked[0].mask?.decode).toEqual([1, 0]);

    const { images: rawMasked } = await drawAll(show(
      stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /SMask 6 0 R", Uint8Array.of(0, 0)),
      stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Decode [0.2 0.8]", Uint8Array.of(0, 255)),
    ));
    expect(pixels(rawMasked[0])).toEqual([0, 0, 0, 51, 0, 0, 0, 204]);
  });

  it("ignores /SMask and /Mask on a stencil picture and ignores a mask's own /SMask", async () => {
    // Stencil with a same-size SMask must keep its own stencil cutout, not overwrite alpha with SMask.
    const { images: stencilSame } = await drawAll(show(
      stream("/Subtype /Image /ImageMask true /Width 2 /Height 1 /BitsPerComponent 1 /SMask 6 0 R", Uint8Array.of(0b01000000)),
      stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8", Uint8Array.of(0, 255)),
    ));
    expect(stencilSame[0].mask).toBeUndefined();
    expect(pixels(stencilSame[0])).toEqual([0, 0, 0, 255, 0, 0, 0, 0]);

    // A mask that references itself as its own SMask must keep alpha=255, not square its grey values.
    const { images: selfMask } = await drawAll(show(
      stream("/Subtype /Image /Width 8 /Height 8 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /SMask 6 0 R", JPEG),
      stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /SMask 6 0 R", Uint8Array.of(128, 255)),
    ));
    expect(pixels(selfMask[0].mask)).toEqual([128, 128, 128, 255, 255, 255, 255, 255]);
  });

  it("un-premultiplies /Matte on same-size SMask and passes /Matte along for deferred masks", async () => {
    // Black tool (0) pre-blended on white matte [1 1 1] at alpha 128 (~0.502): stored pixel is 127.
    const { images: sameSize } = await drawAll(show(
      stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceRGB /BitsPerComponent 8 /SMask 6 0 R", Uint8Array.of(127, 127, 127, 255, 255, 255)),
      stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Matte [1 1 1]", Uint8Array.of(128, 0)),
    ));
    expect(pixels(sameSize[0]).slice(0, 4)).toEqual([0, 0, 0, 128]);

    // Deferred JPEG mask carries matte RGB along.
    const { images: jpegMatte } = await drawAll(show(
      stream("/Subtype /Image /Width 8 /Height 8 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /SMask 6 0 R", JPEG),
      stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Matte [1 1 1]", zlibSync(Uint8Array.of(0, 255))),
    ));
    expect(jpegMatte[0].mask?.matte).toEqual([255, 255, 255]);
  });

  it("decodes a picture used many times on a page only once", async () => {
    const { images, loadCalls } = await drawAll(show(
      stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8", Uint8Array.of(10, 20)),
      stream("/Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8", Uint8Array.of(255, 255)),
      "q 10 0 0 10 0 0 cm /I Do /I Do /I Do /I Do /I Do Q",
    ));
    expect(images).toHaveLength(5);
    expect(loadCalls).toBe(1);
    vi.restoreAllMocks();
  });

  it("caps huge masked images, applies decode and matte, and closes temporary ImageBitmaps", async () => {
    const created: Array<{ width: number; height: number; data: Uint8ClampedArray }> = [];
    const closed: string[] = [];
    const origDocument = globalThis.document;
    const origCreateImageBitmap = globalThis.createImageBitmap;
    const origImageData = globalThis.ImageData;
    try {
      // Minimal 2D canvas stub recording dimensions and pixel buffers.
      (globalThis as unknown as { ImageData: unknown }).ImageData = class {
        constructor(public data: Uint8ClampedArray, public width: number, public height: number) {}
      };
      (globalThis as unknown as { document: unknown }).document = {
        createElement: () => {
          const entry = { width: 0, height: 0, data: new Uint8ClampedArray(0) };
          created.push(entry);
          const canvas = {
            get width() { return entry.width; },
            set width(v: number) { entry.width = v; if (entry.width * entry.height > 0) entry.data = new Uint8ClampedArray(entry.width * entry.height * 4); },
            get height() { return entry.height; },
            set height(v: number) { entry.height = v; if (entry.width * entry.height > 0) entry.data = new Uint8ClampedArray(entry.width * entry.height * 4); },
            getContext: () => ({
              fillStyle: "",
              fillRect: () => {},
              drawImage: (src: { fill?: [number, number, number, number] }) => {
                const fill = src.fill ?? [127, 127, 127, 255];
                for (let i = 0; i < entry.data.length; i += 4) entry.data.set(fill, i);
              },
              getImageData: () => ({ data: entry.data, width: entry.width, height: entry.height }),
              putImageData: (img: { data: Uint8ClampedArray }) => { entry.data = img.data; },
            }),
          };
          return canvas;
        },
      };
      let call = 0;
      (globalThis as unknown as { createImageBitmap: unknown }).createImageBitmap = async () => {
        call += 1;
        if (call === 1) {
          return { width: 8000, height: 4000, fill: [127, 127, 127, 255], close: () => closed.push("picture") };
        }
        return { width: 100, height: 50, fill: [127, 127, 127, 255], close: () => closed.push("mask") };
      };

      const result = await pdfImageSource({
        jpeg: new Uint8Array([0xff, 0xd8]),
        mask: { jpeg: new Uint8Array([0xff, 0xd8]), decode: [1, 0], matte: [255, 255, 255] },
      }, 200);
      expect(result.width).toBe(200);
      expect(result.height).toBe(100);
      expect(closed).toEqual(["picture", "mask"]);
      // Temporary cover canvas was zeroed to release its backing store.
      expect(created[1].width).toBe(0);
      expect(created[1].height).toBe(0);
      // Mask raw 127 inverted by decode [1,0] -> alpha = 128; pixel 127 un-premultiplied against white matte 255 -> 0.
      expect(Array.from(created[0].data.slice(0, 4))).toEqual([0, 0, 0, 128]);
    } finally {
      (globalThis as unknown as { document: unknown }).document = origDocument;
      (globalThis as unknown as { createImageBitmap: unknown }).createImageBitmap = origCreateImageBitmap;
      (globalThis as unknown as { ImageData: unknown }).ImageData = origImageData;
    }
  });
});
