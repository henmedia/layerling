import { Inflate, strFromU8 } from "fflate";

export type BoundedZipEntry = {
  name: string;
  originalSize: number;
  size: number;
};

export type BoundedUnzipOptions = {
  filter?: (entry: BoundedZipEntry) => boolean;
  maxTotalBytes?: number;
  onTooLarge?: () => Error;
};

const INFLATE_CHUNK_BYTES = 16 * 1024;

/**
 * Inflates a raw deflate stream without trusting its declared size: fed in 16 KB pieces and stopped
 * as soon as the output would exceed `maxBytes`. A stream that inflates past what its ZIP directory
 * declared fails at once instead of holding the thread busy for the whole bomb.
 */
export function inflateBounded(packed: Uint8Array, maxBytes: number, name: string): Uint8Array {
  const chunks: Uint8Array[] = [];
  let filled = 0;
  const inflater = new Inflate((chunk) => {
    if (filled + chunk.byteLength > maxBytes) {
      throw new Error(`'${name}' holds more than its directory says`);
    }
    if (chunk.byteLength > 0) {
      chunks.push(chunk);
      filled += chunk.byteLength;
    }
  });
  for (let at = 0; at < packed.byteLength; at += INFLATE_CHUNK_BYTES) {
    inflater.push(
      packed.subarray(at, Math.min(packed.byteLength, at + INFLATE_CHUNK_BYTES)),
      at + INFLATE_CHUNK_BYTES >= packed.byteLength,
    );
  }
  if (packed.byteLength === 0) inflater.push(new Uint8Array(0), true);
  if (chunks.length === 1) return chunks[0];
  const out = new Uint8Array(filled);
  let cursor = 0;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  return out;
}

/**
 * Unpacks selected entries of a ZIP archive while bounding both the sizes its directory claims and
 * the bytes each deflate stream actually produces. Returns a null-prototype map so archive entry
 * names cannot touch Object.prototype.
 */
export function unzipBoundedEntries(bytes: Uint8Array, options: BoundedUnzipOptions = {}): Record<string, Uint8Array> {
  if (bytes.byteLength < 22) throw new Error("invalid zip data");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const minimum = Math.max(0, bytes.byteLength - 65_557);
  for (let offset = bytes.byteLength - 22; offset >= minimum; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) throw new Error("invalid zip data");
  const entryCount = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  if (entryCount === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) {
    throw new Error("ZIP64 archives are not supported");
  }
  if (centralOffset + centralSize > bytes.byteLength) throw new Error("invalid zip data");

  const files: Record<string, Uint8Array> = Object.create(null);
  const maxTotal = options.maxTotalBytes ?? Infinity;
  let claimedTotal = 0;
  let actualTotal = 0;
  let offset = centralOffset;

  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > bytes.byteLength || view.getUint32(offset, true) !== 0x02014b50) {
      throw new Error("invalid zip data");
    }
    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const packed = view.getUint32(offset + 20, true);
    const expanded = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const local = view.getUint32(offset + 42, true);
    const end = offset + 46 + nameLength + extraLength + commentLength;
    if (end > bytes.byteLength) throw new Error("invalid zip data");
    const name = strFromU8(bytes.subarray(offset + 46, offset + 46 + nameLength), !(flags & 2048));
    offset = end;

    if (options.filter && !options.filter({ name, originalSize: expanded, size: packed })) continue;
    if (flags & 1) throw new Error("Encrypted ZIP archives are not supported");

    claimedTotal += expanded;
    if (claimedTotal > maxTotal) {
      throw options.onTooLarge ? options.onTooLarge() : new Error("ZIP archive exceeds size limit");
    }

    if (local + 30 > bytes.byteLength || view.getUint32(local, true) !== 0x04034b50) {
      throw new Error(`'${name}' is damaged`);
    }
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    if (start + packed > bytes.byteLength) throw new Error(`'${name}' is damaged`);

    let data: Uint8Array;
    if (method === 0) {
      if (packed !== expanded) throw new Error(`'${name}' holds more than its directory says`);
      data = bytes.slice(start, start + packed);
    } else if (method === 8) {
      data = inflateBounded(bytes.subarray(start, start + packed), expanded, name);
    } else {
      throw new Error(`unknown compression type ${method}`);
    }

    actualTotal += data.byteLength;
    if (actualTotal > maxTotal) {
      throw options.onTooLarge ? options.onTooLarge() : new Error("ZIP archive exceeds size limit");
    }
    files[name] = data;
  }

  return files;
}
