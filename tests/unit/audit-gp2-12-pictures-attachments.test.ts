// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { pictureHeader } from "@/lib/pictureDpi";
import { svgEmbeddedPicture } from "@/lib/pictureIcon";
import { referenceImageShape } from "@/lib/referenceImage";
import { cleanAttachmentName, freeAttachmentName, type AttachmentType } from "@/lib/projectAttachments";
import type { ProjectAttachment } from "@/types/layerling";

function pngWithMalformedShortPhys(): ArrayBuffer {
  // 8-byte PNG signature + 25-byte IHDR (width=100) + 12-byte pHYs with length=0 + trailing bytes whose byte at +16 is 1
  const buf = new ArrayBuffer(8 + 25 + 12 + 20);
  const view = new DataView(buf);
  view.setUint32(0, 0x89504e47);
  view.setUint32(4, 0x0d0a1a0a);
  // IHDR: length=13, type="IHDR", width=100, height=100
  view.setUint32(8, 13);
  view.setUint32(12, 0x49484452);
  view.setUint32(16, 100);
  view.setUint32(20, 100);
  // Malformed pHYs at offset 33 with length=0 (too short to contain 9-byte payload)
  view.setUint32(33, 0);
  view.setUint32(37, 0x70485973);
  // Bytes at offset 33+8=41..49 belong to CRC + next chunk; place fake 300 dpi (11811 ppm) and unit=1 there
  view.setUint32(41, 11811);
  view.setUint8(49, 1);
  return buf;
}

function hasLoneSurrogate(text: string) {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

describe("audit gp2-12: pictureDpi, pictureIcon, referenceImage, and projectAttachments", () => {
  it("ignores a malformed PNG pHYs chunk shorter than 9 bytes", () => {
    const header = pictureHeader(pngWithMalformedShortPhys());
    expect(header).toEqual({ width: 100, dpi: null });
  });

  it("accepts RFC 2397 parameters and falls back from empty href to xlink:href in svgEmbeddedPicture", () => {
    const dataUrl = "data:image/png;charset=utf-8;base64,iVBORw0KGgo=";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><image href="" xlink:href="${dataUrl}"/></svg>`;
    expect(svgEmbeddedPicture(svg)).toBe(dataUrl);
  });

  it("clamps zero or non-finite pixelWidth in referenceImageShape instead of producing NaN dimensions", () => {
    const shape = referenceImageShape(
      { dataUrl: "data:image/png;base64,AA==", mimeType: "image/png", pixelWidth: 0, pixelHeight: 100 },
      "broken",
      "ref-1",
    );
    expect(Number.isFinite(shape.width)).toBe(true);
    expect(Number.isFinite(shape.depth)).toBe(true);
    expect(Number.isFinite(shape.size)).toBe(true);
    expect(shape.width).toBeGreaterThan(0);
    expect(shape.depth).toBeGreaterThan(0);
  });

  it("never splits UTF-16 surrogate pairs when truncating long attachment names", () => {
    // 116 'a' + emoji (2 UTF-16 units -> 118) + '.md' (3 -> 121, boundary splits the emoji at index 117!)
    const name = `${"a".repeat(116)}🚀.md`;
    const cleaned = cleanAttachmentName(name);
    expect(cleaned.length).toBeLessThanOrEqual(120);
    expect(cleaned.endsWith(".md")).toBe(true);
    expect(hasLoneSurrogate(cleaned)).toBe(false);

    const taken: ProjectAttachment[] = [{
      id: "att-1",
      name: cleaned,
      mediaType: "text/markdown" as AttachmentType["mediaType"],
      bytes: new Uint8Array([1]),
      byteLength: 1,
      sha256: "0".repeat(64),
    }];
    const free = freeAttachmentName(taken, `${"a".repeat(114)}🚀.md`);
    expect(free.length).toBeLessThanOrEqual(120);
    expect(hasLoneSurrogate(free)).toBe(false);
  });
});
