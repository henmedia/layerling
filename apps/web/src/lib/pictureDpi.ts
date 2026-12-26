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

type TiffMeta = { xDpi: number | null; yDpi: number | null; orientation: number };

/** XResolution, YResolution, ResolutionUnit and Orientation of a TIFF block (JPEG EXIF and PNG eXIf). */
function tiffMeta(view: DataView, tiff: number, end: number): TiffMeta | null {
  if (end - tiff < 8) return null;
  const little = view.getUint16(tiff) === 0x4949;
  if (!little && view.getUint16(tiff) !== 0x4d4d) return null;
  const u16 = (at: number) => view.getUint16(at, little);
  const u32 = (at: number) => view.getUint32(at, little);
  const first = tiff + u32(tiff + 4);
  if (first + 2 > end) return null;
  const count = u16(first);
  let xRes: number | null = null;
  let yRes: number | null = null;
  let unit = 2;
  let orientation = 1;
  const readRational = (entry: number) => {
    const at = tiff + u32(entry + 8);
    if (at + 8 > end) return null;
    const denominator = u32(at + 4);
    return denominator > 0 ? u32(at) / denominator : null;
  };
  for (let index = 0; index < count; index += 1) {
    const entry = first + 2 + index * 12;
    if (entry + 12 > end) break;
    const tag = u16(entry);
    if (tag === 0x011a) xRes = readRational(entry) ?? xRes;
    else if (tag === 0x011b) yRes = readRational(entry) ?? yRes;
    else if (tag === 0x0128) unit = u16(entry + 8);
    else if (tag === 0x0112) orientation = u16(entry + 8);
  }
  const toDpi = (value: number | null) => {
    if (value === null) return null;
    if (unit === 3) return (value * INCH_MM) / 10;
    return unit === 2 ? value : null;
  };
  return { xDpi: toDpi(xRes), yDpi: toDpi(yRes), orientation };
}

function exifMeta(view: DataView, start: number, end: number): TiffMeta | null {
  if (end - start < 14 || view.getUint32(start) !== 0x45786966 || view.getUint16(start + 4) !== 0) return null;
  return tiffMeta(view, start + 6, end);
}

function pngHeader(view: DataView): PictureHeader | null {
  if (view.byteLength < 24 || view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a) return null;
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  let physX: number | null = null;
  let physY: number | null = null;
  let exifX: number | null = null;
  let exifY: number | null = null;
  let turned = false;
  let offset = 8;
  while (offset + 12 <= view.byteLength) {
    const length = view.getUint32(offset);
    const type = view.getUint32(offset + 4);
    const body = offset + 8;
    const end = Math.min(body + length, view.byteLength);
    if (type === 0x70485973 && length >= 9 && body + 9 <= view.byteLength && view.getUint8(body + 8) === 1) {
      // pHYs: pixels per metre along x, then y, then the unit (1 = metre)
      physX = (view.getUint32(body) * INCH_MM) / 1000;
      physY = (view.getUint32(body + 4) * INCH_MM) / 1000;
    } else if (type === 0x65584966 && length >= 8) {
      // eXIf: raw TIFF block; modern browsers apply Orientation 5 to 8 just as for JPEG.
      const meta = tiffMeta(view, body, end);
      if (meta) {
        exifX = meta.xDpi ?? exifX;
        exifY = meta.yDpi ?? exifY;
        turned = turned || (meta.orientation >= 5 && meta.orientation <= 8);
      }
    }
    // Chunks before the pixels; pHYs always comes ahead of IDAT.
    if (type === 0x49444154 || length > view.byteLength) break;
    offset += 12 + length;
  }
  const physDpi = turned ? (usableDpi(physY) ?? usableDpi(physX)) : usableDpi(physX);
  const exifDpi = turned ? (usableDpi(exifY) ?? usableDpi(exifX)) : usableDpi(exifX);
  return { width: turned && height > 0 ? height : width, dpi: physDpi ?? exifDpi };
}

function jpegHeader(view: DataView): PictureHeader | null {
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null;
  let width = 0;
  let height = 0;
  let turned = false;
  let jfifX: number | null = null;
  let jfifY: number | null = null;
  let exifX: number | null = null;
  let exifY: number | null = null;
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
      const dx = view.getUint16(body + 8);
      const dy = view.getUint16(body + 10);
      if (units === 1) {
        jfifX = dx;
        jfifY = dy;
      } else if (units === 2) {
        jfifX = (dx * INCH_MM) / 10;
        jfifY = (dy * INCH_MM) / 10;
      }
    } else if (marker === 0xe1) {
      // A later APP1 (XMP) must not wipe what the EXIF one gave.
      const meta = exifMeta(view, body, end);
      if (meta) {
        exifX = meta.xDpi ?? exifX;
        exifY = meta.yDpi ?? exifY;
        turned = turned || (meta.orientation >= 5 && meta.orientation <= 8);
      }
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
  // The browser draws the picture turned by a quarter for Orientation 5 to 8, so its width is the file's height and its horizontal DPI is the file's Y resolution.
  const exif = turned ? (usableDpi(exifY) ?? usableDpi(exifX)) : usableDpi(exifX);
  const jfif = turned ? (usableDpi(jfifY) ?? usableDpi(jfifX)) : usableDpi(jfifX);
  return { width: turned && height > 0 ? height : width, dpi: exif ?? jfif };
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
