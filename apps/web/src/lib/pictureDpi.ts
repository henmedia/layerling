/*
 * The size a scanned picture has on paper (Discussion #2457): a PNG says it in its pHYs chunk, a JPG in its JFIF header or
 * its EXIF data, as dots per inch or per centimetre. A scanner writes its resolution there; a screenshot or a picture from
 * the web says 72 or 96 or nothing, and that tells nothing about a size.
 */

export type PictureHeader = { width: number; dpi: number | null };

/** Resolutions programs write as a default, not as a measure of the picture. */
// 120, 144 and 192 are the screens of Windows at 125, 150 and 200 % and of a Retina Mac.
const DEFAULT_DPI = new Set([72, 96, 120, 144, 192]);
const MIN_DPI = 50;
const MAX_DPI = 2400;
const INCH_MM = 25.4;
const MIN_WIDTH_MM = 5;
const MAX_WIDTH_MM = 1000;

function usableDpi(dpi: number | null) {
  if (dpi === null || !Number.isFinite(dpi)) return null;
  const rounded = Math.round(dpi);
  if (rounded < MIN_DPI || rounded > MAX_DPI || DEFAULT_DPI.has(rounded)) return null;
  return dpi;
}

function pngHeader(view: DataView): PictureHeader | null {
  if (view.byteLength < 24 || view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a) return null;
  const width = view.getUint32(16);
  let dpi: number | null = null;
  let offset = 8;
  while (offset + 12 <= view.byteLength) {
    const length = view.getUint32(offset);
    const type = view.getUint32(offset + 4);
    if (type === 0x70485973 && length >= 9 && offset + 17 <= view.byteLength && view.getUint8(offset + 16) === 1) {
      // pHYs: pixels per metre along x, then y, then the unit (1 = metre)
      dpi = (view.getUint32(offset + 8) * INCH_MM) / 1000;
      break;
    }
    // Chunks before the pixels; pHYs always comes ahead of IDAT.
    if (type === 0x49444154 || length > view.byteLength) break;
    offset += 12 + length;
  }
  return { width, dpi: usableDpi(dpi) };
}

/** XResolution and ResolutionUnit of the EXIF block (a TIFF structure), as dots per inch. */
function exifDpi(view: DataView, start: number, end: number): number | null {
  if (end - start < 14 || view.getUint32(start) !== 0x45786966 || view.getUint16(start + 4) !== 0) return null;
  const tiff = start + 6;
  const little = view.getUint16(tiff) === 0x4949;
  if (!little && view.getUint16(tiff) !== 0x4d4d) return null;
  const u16 = (at: number) => view.getUint16(at, little);
  const u32 = (at: number) => view.getUint32(at, little);
  const first = tiff + u32(tiff + 4);
  if (first + 2 > end) return null;
  const count = u16(first);
  let resolution: number | null = null;
  let unit = 2;
  for (let index = 0; index < count; index += 1) {
    const entry = first + 2 + index * 12;
    if (entry + 12 > end) break;
    const tag = u16(entry);
    if (tag === 0x011a) {
      const at = tiff + u32(entry + 8);
      if (at + 8 <= end) {
        const denominator = u32(at + 4);
        if (denominator > 0) resolution = u32(at) / denominator;
      }
    } else if (tag === 0x0128) {
      unit = u16(entry + 8);
    }
  }
  if (resolution === null) return null;
  if (unit === 3) return resolution * INCH_MM / 10;
  return unit === 2 ? resolution : null;
}

/** EXIF Orientation (1 to 8) of the EXIF block; 1 when it says none. Browsers draw 5 to 8 turned by a quarter. */
function exifOrientation(view: DataView, start: number, end: number): number {
  if (end - start < 14 || view.getUint32(start) !== 0x45786966 || view.getUint16(start + 4) !== 0) return 1;
  const tiff = start + 6;
  const little = view.getUint16(tiff) === 0x4949;
  if (!little && view.getUint16(tiff) !== 0x4d4d) return 1;
  const first = tiff + view.getUint32(tiff + 4, little);
  if (first + 2 > end) return 1;
  const count = view.getUint16(first, little);
  for (let index = 0; index < count; index += 1) {
    const entry = first + 2 + index * 12;
    if (entry + 12 > end) break;
    if (view.getUint16(entry, little) === 0x0112) return view.getUint16(entry + 8, little);
  }
  return 1;
}

function jpegHeader(view: DataView): PictureHeader | null {
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null;
  let width = 0;
  let height = 0;
  let turned = false;
  let jfif: number | null = null;
  let exif: number | null = null;
  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    if (view.getUint8(offset) !== 0xff) break;
    const marker = view.getUint8(offset + 1);
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = view.getUint16(offset + 2);
    const body = offset + 4;
    const end = Math.min(offset + 2 + length, view.byteLength);
    if (marker === 0xe0 && end - body >= 12 && view.getUint32(body) === 0x4a464946 && view.getUint8(body + 4) === 0) {
      const units = view.getUint8(body + 7);
      const density = view.getUint16(body + 8);
      if (units === 1) jfif = density;
      else if (units === 2) jfif = density * INCH_MM / 10;
    } else if (marker === 0xe1) {
      // A later APP1 (XMP) must not wipe what the EXIF one gave.
      exif = exifDpi(view, body, end) ?? exif;
      const orientation = exifOrientation(view, body, end);
      turned = turned || (orientation >= 5 && orientation <= 8);
    } else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      if (body + 5 <= view.byteLength) {
        height = view.getUint16(body + 1);
        width = view.getUint16(body + 3);
      }
      break;
    }
    if (length < 2) break;
    offset += 2 + length;
  }
  if (!width) return null;
  // The browser draws the picture turned by a quarter for Orientation 5 to 8, so its width is the file's height.
  return { width: turned && height > 0 ? height : width, dpi: usableDpi(exif) ?? usableDpi(jfif) };
}

/** The pixel width and the resolution a PNG or JPG file declares; null when its header cannot be read. */
export function pictureHeader(bytes: ArrayBuffer): PictureHeader | null {
  try {
    const view = new DataView(bytes);
    return pngHeader(view) ?? jpegHeader(view);
  } catch {
    return null;
  }
}

/** How wide the picture is on paper, in mm, when its file says so with a resolution that means something; else null. */
export function pictureWidthOnPaper(bytes: ArrayBuffer): number | null {
  const header = pictureHeader(bytes);
  if (!header || header.dpi === null || header.width <= 0) return null;
  const width = (header.width * INCH_MM) / header.dpi;
  return width >= MIN_WIDTH_MM && width <= MAX_WIDTH_MM ? Math.round(width * 100) / 100 : null;
}
