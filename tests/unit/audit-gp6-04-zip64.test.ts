import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { inflateBounded, unzipBoundedEntries } from "@/lib/boundedUnzip";

/** The same archive as a ZIP64 one, as lib3mf writes small files too: sizes, places and the directory in 64-bit fields. */
function asZip64(zip: Uint8Array) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const eocd = zip.byteLength - 22;
  const count = view.getUint16(eocd + 10, true);
  const start = view.getUint32(eocd + 16, true);
  const entries: Uint8Array[] = [];
  let at = start;
  for (let index = 0; index < count; index += 1) {
    const length = 46 + view.getUint16(at + 28, true);
    const entry = new Uint8Array(length + 28);
    entry.set(zip.subarray(at, at + length));
    const out = new DataView(entry.buffer);
    out.setUint16(30, 28, true);
    out.setUint16(length, 1, true);
    out.setUint16(length + 2, 24, true);
    [24, 20, 42].forEach((field, place) => {
      out.setUint32(length + 4 + 8 * place, view.getUint32(at + field, true), true);
      out.setUint32(field, 0xffffffff, true);
    });
    entries.push(entry);
    at += length + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  const size = entries.reduce((sum, entry) => sum + entry.byteLength, 0);
  const end = new Uint8Array(56 + 20 + 22);
  const out = new DataView(end.buffer);
  out.setUint32(0, 0x06064b50, true);
  out.setUint32(4, 44, true);
  out.setUint32(24, count, true);
  out.setUint32(32, count, true);
  out.setUint32(40, size, true);
  out.setUint32(48, start, true);
  out.setUint32(56, 0x07064b50, true);
  out.setUint32(64, start + size, true);
  out.setUint32(72, 1, true);
  out.setUint32(76, 0x06054b50, true);
  out.setUint16(84, 0xffff, true);
  out.setUint16(86, 0xffff, true);
  out.setUint32(88, 0xffffffff, true);
  out.setUint32(92, 0xffffffff, true);
  const file = new Uint8Array(start + size + end.byteLength);
  file.set(zip.subarray(0, start));
  let cursor = start;
  for (const part of [...entries, end]) {
    file.set(part, cursor);
    cursor += part.byteLength;
  }
  return file;
}

describe("Audit gp6-04: the bounded ZIP reader reads what fflate read", () => {
  const source = { "3D/3dmodel.model": strToU8("<model/>".repeat(5000)), "Metadata/plate \u00fc.config": [strToU8("stored"), { level: 0 }] as [Uint8Array, { level: 0 }], "empty.txt": new Uint8Array(0) };

  it("reads a plain archive and a ZIP64 one the same", () => {
    const plain = zipSync(source);
    for (const zip of [plain, asZip64(plain)]) {
      const expected = unzipSync(zip);
      const files = unzipBoundedEntries(zip);
      expect(Object.keys(files)).toEqual(Object.keys(expected));
      for (const name of Object.keys(expected)) expect(strFromU8(files[name])).toBe(strFromU8(expected[name]));
    }
    expect(Object.keys(unzipBoundedEntries(asZip64(plain)))).toHaveLength(3);
  });

  it("reads an empty file marked as deflated without a stream", () => {
    expect(inflateBounded(new Uint8Array(0), 0, "empty.txt")).toHaveLength(0);
  });

  it("still refuses a ZIP64 archive that claims too much", () => {
    expect(() => unzipBoundedEntries(asZip64(zipSync(source)), { maxTotalBytes: 1000 })).toThrow();
  });
});
