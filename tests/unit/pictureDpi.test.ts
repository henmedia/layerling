import { describe, expect, it } from "vitest";
import { pictureHeader, pictureWidthOnPaper } from "@/lib/pictureDpi";

function png(width: number, ppm: number | null, unit = 1) {
  const bytes: number[] = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const u32 = (value: number) => [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
  const chunk = (type: string, data: number[]) => bytes.push(...u32(data.length), ...[...type].map((c) => c.charCodeAt(0)), ...data, 0, 0, 0, 0);
  chunk("IHDR", [...u32(width), ...u32(100), 8, 2, 0, 0, 0]);
  if (ppm !== null) chunk("pHYs", [...u32(ppm), ...u32(ppm), unit]);
  chunk("IDAT", [0]);
  return new Uint8Array(bytes).buffer;
}

function jfifJpeg(width: number, units: number, density: number) {
  const bytes = [0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, units, density >> 8, density & 255, density >> 8, density & 255, 0, 0, 0xff, 0xc0, 0, 11, 8, 0, 100, width >> 8, width & 255, 1, 1, 0x11, 0];
  return new Uint8Array(bytes).buffer;
}

/** A JPG whose resolution is in its EXIF block (little endian), as 600 dots per inch or per centimetre by `unit`. */
function exifJpeg(width: number, resolution: number, unit: number, options: { orientation?: number; xmp?: boolean; height?: number } = {}) {
  const le16 = (value: number) => [value & 255, value >> 8];
  const le32 = (value: number) => [value & 255, (value >> 8) & 255, (value >> 16) & 255, (value >>> 24) & 255];
  const tiff = [0x49, 0x49, 0x2a, 0, ...le32(8), ...le16(3),
    ...le16(0x011a), ...le16(5), ...le32(1), ...le32(50),
    ...le16(0x0128), ...le16(3), ...le32(1), ...le16(unit), 0, 0,
    ...le16(0x0112), ...le16(3), ...le32(1), ...le16(options.orientation ?? 1), 0, 0,
    ...le32(0), ...le32(resolution), ...le32(1)];
  const xmp = options.xmp ? [0xff, 0xe1, 0, 9, ...[..."http://"].map((c) => c.charCodeAt(0))] : [];
  const height = options.height ?? 100;
  const exif = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const bytes = [0xff, 0xd8, 0xff, 0xe1, 0, exif.length + 2, ...exif, ...xmp, 0xff, 0xc0, 0, 11, 8, height >> 8, height & 255, width >> 8, width & 255, 1, 1, 0x11, 0];
  return new Uint8Array(bytes).buffer;
}

describe("the size a picture has on paper", () => {
  it("reads a scan's resolution from a PNG and a JPG", () => {
    // 300 dpi = 11811 pixels per metre: 2480 px is an A4 sheet's width
    expect(pictureWidthOnPaper(png(2480, 11811))).toBeCloseTo(210, 0);
    expect(pictureWidthOnPaper(jfifJpeg(2480, 1, 300))).toBeCloseTo(209.97, 1);
    // dots per centimetre
    expect(pictureWidthOnPaper(jfifJpeg(1181, 2, 118))).toBeGreaterThan(95);
  });

  it("reads the EXIF resolution of a JPG, in inches and in centimetres", () => {
    expect(pictureWidthOnPaper(exifJpeg(2400, 300, 2))).toBeCloseTo(203.2, 1);
    expect(pictureWidthOnPaper(exifJpeg(1200, 118, 3))).toBeGreaterThan(95);
  });

  it("keeps the EXIF resolution when an XMP block follows, and swaps the sides of a picture the browser turns", () => {
    expect(pictureWidthOnPaper(exifJpeg(2480, 300, 2, { xmp: true }))).toBeCloseTo(209.97, 1);
    // 3508 x 2480 px with Orientation 6 is drawn 2480 wide
    expect(pictureWidthOnPaper(exifJpeg(3508, 300, 2, { orientation: 6, height: 2480 }))).toBeCloseTo(209.97, 1);
    expect(pictureWidthOnPaper(exifJpeg(3508, 300, 2, { orientation: 1, height: 2480 }))).toBeCloseTo(297.0, 0);
  });

  it("takes 72 and 96 dpi, no resolution and a size out of range for no information", () => {
    expect(pictureWidthOnPaper(png(2480, 2835))).toBeNull(); // 72 dpi
    expect(pictureWidthOnPaper(png(2480, 3780))).toBeNull(); // 96 dpi
    expect(pictureWidthOnPaper(png(2480, 5669))).toBeNull(); // 144 dpi, a Retina screenshot
    expect(pictureWidthOnPaper(png(2480, null))).toBeNull();
    expect(pictureWidthOnPaper(jfifJpeg(2480, 0, 300))).toBeNull(); // JFIF says "aspect ratio only"
    expect(pictureWidthOnPaper(png(20, 11811))).toBeNull(); // 1.7 mm
    expect(pictureWidthOnPaper(png(60000, 11811))).toBeNull(); // 5 m
  });

  it("does not fail on a file that is not a picture or is cut short", () => {
    expect(pictureHeader(new Uint8Array([1, 2, 3]).buffer)).toBeNull();
    expect(pictureWidthOnPaper(new Uint8Array([0xff, 0xd8, 0xff]).buffer)).toBeNull();
    expect(pictureWidthOnPaper(png(2480, 11811).slice(0, 30))).toBeNull();
  });
});
