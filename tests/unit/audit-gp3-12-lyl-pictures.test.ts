import { describe, expect, it } from "vitest";
import { strToU8 } from "fflate";
import { importLylProject, LYL_SCHEMA_ID } from "@/lib/lylProject";
import { pictureHeader } from "@/lib/pictureDpi";
import { calibrateImage } from "@/lib/sketchImageTransform";

function jpegWithExifOrientation(width: number, height: number, orientation: number): ArrayBuffer {
  // Minimal JPEG: SOI + APP1(Exif, little-endian IFD with tag 0x0112 = orientation) + SOF0 + EOI
  const tiff = new Uint8Array(26);
  const tv = new DataView(tiff.buffer);
  tv.setUint16(0, 0x4949, false); // "II"
  tv.setUint16(2, 42, true);
  tv.setUint32(4, 8, true); // IFD0 offset
  tv.setUint16(8, 1, true); // 1 entry
  tv.setUint16(10, 0x0112, true); // Orientation
  tv.setUint16(12, 3, true); // SHORT
  tv.setUint32(14, 1, true);
  tv.setUint16(18, orientation, true);

  const app1Payload = new Uint8Array(6 + tiff.length);
  app1Payload.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 0); // "Exif\0\0"
  app1Payload.set(tiff, 6);

  const sof0Payload = new Uint8Array(7);
  const sv = new DataView(sof0Payload.buffer);
  sv.setUint8(0, 8);
  sv.setUint16(1, height, false);
  sv.setUint16(3, width, false);
  sv.setUint8(5, 1);

  const total = 2 + 4 + app1Payload.length + 4 + sof0Payload.length + 2;
  const out = new Uint8Array(total);
  const v = new DataView(out.buffer);
  let p = 0;
  v.setUint16(p, 0xffd8, false); p += 2;
  v.setUint16(p, 0xffe1, false); p += 2;
  v.setUint16(p, app1Payload.length + 2, false); p += 2;
  out.set(app1Payload, p); p += app1Payload.length;
  v.setUint16(p, 0xffc0, false); p += 2;
  v.setUint16(p, sof0Payload.length + 2, false); p += 2;
  out.set(sof0Payload, p); p += sof0Payload.length;
  v.setUint16(p, 0xffd9, false);
  return out.buffer;
}

describe("Audit gp3-12: LYL UTF-8 BOM and picture/image guards", () => {
  it("imports a legacy JSON .lyl file starting with a UTF-8 BOM", async () => {
    const legacyJson = JSON.stringify({
      schema: LYL_SCHEMA_ID,
      formatVersion: 0,
      project: { name: "BOM Legacy", createdAt: 1700000000000, modifiedAt: 1700000000000 },
      shapes: [],
      history: [{ shapes: [], selectedIds: [] }],
      historyIndex: 0,
    });
    const encoded = strToU8(legacyJson);
    const withBom = new Uint8Array(3 + encoded.length);
    withBom.set([0xef, 0xbb, 0xbf], 0);
    withBom.set(encoded, 3);

    const restored = await importLylProject(withBom);
    expect(restored.projectName).toBe("BOM Legacy");
    expect(restored.shapes).toEqual([]);
  });

  it("ignores out-of-range EXIF orientation values above 8 in pictureHeader", () => {
    expect(pictureHeader(jpegWithExifOrientation(800, 600, 6))?.width).toBe(600);
    expect(pictureHeader(jpegWithExifOrientation(800, 600, 9))?.width).toBe(800);
    expect(pictureHeader(jpegWithExifOrientation(800, 600, 255))?.width).toBe(800);
  });

  it("rejects non-finite length or measured distance in calibrateImage", () => {
    const image = {
      dataUrl: "data:image/png;base64,AA==",
      mimeType: "image/png",
      pixelWidth: 100,
      pixelHeight: 50,
      x: 0,
      z: 0,
      width: 100,
      depth: 50,
      opacity: 0.6,
    };
    expect(calibrateImage(image, { x: 0, z: 0 }, { x: 10, z: 0 }, Number.POSITIVE_INFINITY)).toBeNull();
    expect(calibrateImage(image, { x: 0, z: 0 }, { x: Number.POSITIVE_INFINITY, z: 0 }, 20)).toBeNull();
  });
});
