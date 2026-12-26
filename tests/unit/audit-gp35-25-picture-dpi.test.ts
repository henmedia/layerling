import { describe, expect, it } from "vitest";
import { pictureHeader, pictureWidthOnPaper } from "@/lib/pictureDpi";

const u32 = (v: number) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
const le16 = (v: number) => [v & 255, (v >> 8) & 255];
const le32 = (v: number) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];

function makePng(width: number, height: number, colorType: number, chunks: Array<[string, number[]]>) {
  const bytes: number[] = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const pushChunk = (type: string, data: number[]) =>
    bytes.push(...u32(data.length), ...[...type].map((c) => c.charCodeAt(0)), ...data, 0, 0, 0, 0);
  pushChunk("IHDR", [...u32(width), ...u32(height), 8, colorType, 0, 0, 0]);
  for (const [type, data] of chunks) pushChunk(type, data);
  pushChunk("IDAT", [0]);
  return new Uint8Array(bytes).buffer;
}

describe("Audit gp35-25: pictureDpi EXIF turned & PNG eXIf", () => {
  it("applies PNG eXIf Orientation 5-8 and reads eXIf DPI when pHYs is absent", () => {
    const phys300 = [...u32(11811), ...u32(11811), 1];
    const tiffOrient6 = [
      0x49, 0x49, 0x2a, 0, ...le32(8), ...le16(1),
      ...le16(0x0112), ...le16(3), ...le32(1), ...le16(6), 0, 0,
      ...le32(0),
    ];
    // 3508 x 2480 PNG turned by 90 deg -> 2480 wide at 300 dpi = ~209.97 mm (not 297.01 mm)
    const turnedPng = makePng(3508, 2480, 2, [["pHYs", phys300], ["eXIf", tiffOrient6]]);
    expect(pictureWidthOnPaper(turnedPng)).toBeCloseTo(209.97, 1);

    // PNG with eXIf DPI only (no pHYs)
    const tiffDpi300 = [
      0x49, 0x49, 0x2a, 0, ...le32(8), ...le16(2),
      ...le16(0x011a), ...le16(5), ...le32(1), ...le32(38),
      ...le16(0x0128), ...le16(3), ...le32(1), ...le16(2), 0, 0,
      ...le32(0), ...le32(300), ...le32(1),
    ];
    expect(pictureWidthOnPaper(makePng(2480, 3508, 2, [["eXIf", tiffDpi300]]))).toBeCloseTo(209.97, 1);
  });

  it("uses YResolution (and JFIF Ydensity / PNG yPpm) when EXIF Orientation turns the image 90 degrees", () => {
    // 3508 x 4960 JPEG with XResolution=300, YResolution=600, Orientation=6 -> drawn 4960 wide @ 600 dpi = 209.97 mm
    const tiffAsym = [
      0x49, 0x49, 0x2a, 0, ...le32(8), ...le16(4),
      ...le16(0x011a), ...le16(5), ...le32(1), ...le32(62),
      ...le16(0x011b), ...le16(5), ...le32(1), ...le32(70),
      ...le16(0x0128), ...le16(3), ...le32(1), ...le16(2), 0, 0,
      ...le16(0x0112), ...le16(3), ...le32(1), ...le16(6), 0, 0,
      ...le32(0), ...le32(300), ...le32(1), ...le32(600), ...le32(1),
    ];
    const exif = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiffAsym];
    const jpgAsym = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe1, 0, exif.length + 2, ...exif,
      0xff, 0xc0, 0, 11, 8, (4960 >> 8) & 255, 4960 & 255, (3508 >> 8) & 255, 3508 & 255, 1, 1, 0x11, 0,
    ]).buffer;
    expect(pictureHeader(jpgAsym)).toEqual({ width: 4960, dpi: 600 });
    expect(pictureWidthOnPaper(jpgAsym)).toBeCloseTo(209.97, 1);

    // PNG pHYs with asymmetric xPpm=11811 (300 dpi), yPpm=23622 (600 dpi) and eXIf Orientation 8
    const physAsym = [...u32(11811), ...u32(23622), 1];
    const tiffOrient8 = [
      0x49, 0x49, 0x2a, 0, ...le32(8), ...le16(1),
      ...le16(0x0112), ...le16(3), ...le32(1), ...le16(8), 0, 0,
      ...le32(0),
    ];
    const pngAsym = makePng(3508, 4960, 2, [["pHYs", physAsym], ["eXIf", tiffOrient8]]);
    expect(pictureWidthOnPaper(pngAsym)).toBeCloseTo(209.97, 1);
  });

  it("handles greyscale PNG, palette PNG (PLTE), and APNG (acTL+fcTL) headers", () => {
    const phys300 = [...u32(11811), ...u32(11811), 1];
    expect(pictureWidthOnPaper(makePng(2480, 3508, 0, [["pHYs", phys300]]))).toBeCloseTo(209.97, 1);
    expect(pictureWidthOnPaper(makePng(2480, 3508, 3, [["PLTE", [0, 0, 0, 255, 255, 255]], ["pHYs", phys300]]))).toBeCloseTo(209.97, 1);
    expect(pictureWidthOnPaper(makePng(2480, 3508, 6, [["acTL", [0, 0, 0, 2, 0, 0, 0, 0]], ["fcTL", new Array(26).fill(0)], ["pHYs", phys300]]))).toBeCloseTo(209.97, 1);
  });
});
