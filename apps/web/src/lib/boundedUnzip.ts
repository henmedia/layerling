import { Inflate, inflateSync, strFromU8 } from "fflate";

export type BoundedZipEntry = {
  name: string;
  originalSize: number;
  size: number;
  /** The checksum of its content the directory gives. */
  crc32: number;
};

export type BoundedUnzipOptions = {
  filter?: (entry: BoundedZipEntry) => boolean;
  maxTotalBytes?: number;
  onTooLarge?: () => Error;
  /** Read names without the UTF-8 mark as the programs mean them that leave it out (unmarkedZipName), for a ZIP of a person's files. */
  unmarkedNames?: boolean;
};

/** The upper half of code page 850, in which Windows Explorer writes the names in a ZIP on a Western European PC. */
const DOS_LETTERS = "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00ad±‗¾¶§÷¸°¨·¹³²■\u00a0";

/** A name without the mark: UTF-8 when its bytes are that (macOS leaves the mark out), else the DOS code page of Windows. */
function unmarkedZipName(bytes: Uint8Array) {
  if (bytes.every((byte) => byte < 0x80)) return strFromU8(bytes, true);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return Array.from(bytes, (byte) => (byte < 0x80 ? String.fromCharCode(byte) : DOS_LETTERS[byte - 0x80])).join("");
  }
}

// 16 KB of a deflate stream inflate to at most about 17 MB: no piece runs long before it is checked.
const INFLATE_CHUNK_BYTES = 16 * 1024;
/** Deflate packs no more than 1032 bytes into one. */
export const MAX_DEFLATE_RATIO = 1032;

/**
 * Inflates a raw deflate stream without trusting its declared size: fed in 16 KB pieces and stopped
 * as soon as the output would exceed `maxBytes`. A stream that inflates past what its ZIP directory
 * declared fails at once instead of holding the thread busy for the whole bomb.
 */
export function inflateBounded(packed: Uint8Array, maxBytes: number, name: string): Uint8Array {
  // An empty file some programs mark as deflated without writing a stream for it.
  if (packed.byteLength === 0) {
    if (maxBytes === 0) return new Uint8Array(0);
    throw new Error(`'${name}' is damaged`);
  }
  // Only preallocate on the fast path when the claimed size is small or plausible for the packed length:
  // a few bytes claiming 16 MB in the directory would otherwise allocate and pin a 16 MB backing ArrayBuffer.
  const fastCap = Math.min(INFLATE_CHUNK_BYTES * MAX_DEFLATE_RATIO, Math.max(65_536, packed.byteLength * 16));
  if (packed.byteLength <= INFLATE_CHUNK_BYTES && maxBytes <= fastCap) {
    // A small file at once, several times as fast for the many small ones of a package. What does not fit the room is
    // dropped while it inflates, at most 16 MB of it, and the byte of room too many tells that there was more.
    const data = inflateSync(packed, { out: new Uint8Array(maxBytes + 1) });
    if (data.byteLength > maxBytes) throw new Error(`'${name}' holds more than its directory says`);
    if (data.buffer.byteLength > 65_536 && data.byteLength * 2 < data.buffer.byteLength) return data.slice();
    return data;
  }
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
  if (chunks.length === 1) return chunks[0];
  const out = new Uint8Array(filled);
  let cursor = 0;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  return out;
}

function readUint64(view: DataView, at: number) {
  return view.getUint32(at, true) + view.getUint32(at + 4, true) * 4_294_967_296;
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
  let entryCount = view.getUint16(eocd + 10, true);
  let centralOffset = view.getUint32(eocd + 16, true);
  // ZIP64: some 3MF writers use it for files of any size (lib3mf does), and then the directory's place and the entries'
  // sizes may stand in the records made for it.
  const locator = eocd - 20;
  if (locator >= 0 && view.getUint32(locator, true) === 0x07064b50) {
    const record = readUint64(view, locator + 8);
    if (record + 56 <= bytes.byteLength && view.getUint32(record, true) === 0x06064b50) {
      entryCount = readUint64(view, record + 32);
      centralOffset = readUint64(view, record + 48);
    }
  }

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
    const checksum = view.getUint32(offset + 16, true);
    let packed = view.getUint32(offset + 20, true);
    let expanded = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    let local = view.getUint32(offset + 42, true);
    const end = offset + 46 + nameLength + extraLength + commentLength;
    if (end > bytes.byteLength) throw new Error("invalid zip data");
    const nameBytes = bytes.subarray(offset + 46, offset + 46 + nameLength);
    const name = options.unmarkedNames && !(flags & 2048) ? unmarkedZipName(nameBytes) : strFromU8(nameBytes, !(flags & 2048));
    // The sizes and the place too large for their field, or written as ZIP64 anyway, in this order in the extra field 1.
    if (packed === 0xffffffff || expanded === 0xffffffff || local === 0xffffffff) {
      const extraEnd = offset + 46 + nameLength + extraLength;
      for (let at = offset + 46 + nameLength; at + 4 <= extraEnd; at += 4 + view.getUint16(at + 2, true)) {
        if (view.getUint16(at, true) !== 1) continue;
        const fieldEnd = Math.min(extraEnd, at + 4 + view.getUint16(at + 2, true));
        let value = at + 4;
        const next = () => {
          if (value + 8 > fieldEnd) throw new Error("invalid zip data");
          value += 8;
          return readUint64(view, value - 8);
        };
        if (expanded === 0xffffffff) expanded = next();
        if (packed === 0xffffffff) packed = next();
        if (local === 0xffffffff) local = next();
        break;
      }
    }
    offset = end;

    if (options.filter && !options.filter({ name, originalSize: expanded, size: packed, crc32: checksum })) continue;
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
