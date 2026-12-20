import { deflateSync, strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { inflateBounded, unzipBoundedEntries } from "@/lib/boundedUnzip";

describe("audit gp23-08: boundedUnzip buffer allocation and stored size integrity", () => {
  it("does not pin a multi-megabyte backing buffer when a small deflate entry inflates far below its claimed size", () => {
    const packed = deflateSync(strToU8("hello"));
    const inflated = inflateBounded(packed, 16_000_000, "small.txt");
    expect(strFromU8(inflated)).toBe("hello");
    expect(inflated.byteLength).toBe(5);
    expect(inflated.buffer.byteLength).toBeLessThan(65_536);
  });

  it("still rejects deflate streams that expand beyond their declared directory size", () => {
    const packed = deflateSync(new Uint8Array(50_000).fill(65));
    expect(() => inflateBounded(packed, 100, "bomb.txt")).toThrow(/holds more than its directory says/);
  });

  it("rejects stored ZIP entries whose directory expanded size disagrees with packed size", () => {
    const zip = zipSync({ "a.txt": [new Uint8Array(4096).fill(65), { level: 0 }] });
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    let eocd = zip.byteLength - 22;
    while (view.getUint32(eocd, true) !== 0x06054b50) eocd -= 1;
    const cd = view.getUint32(eocd + 16, true);
    view.setUint32(cd + 24, 0, true);
    expect(() => unzipBoundedEntries(zip, { maxTotalBytes: 100_000 })).toThrow(/holds more than its directory says/);
  });

  it("keeps normal deflated and stored entries byte-identical to fflate", () => {
    const source = {
      "model.xml": strToU8("<mesh>".repeat(500)),
      "stored.bin": [new Uint8Array([1, 2, 3, 4, 5]), { level: 0 }] as [Uint8Array, { level: 0 }],
    };
    const zip = zipSync(source);
    const expected = unzipSync(zip);
    const actual = unzipBoundedEntries(zip);
    expect(Object.keys(actual)).toEqual(Object.keys(expected));
    for (const key of Object.keys(expected)) {
      expect(Array.from(actual[key])).toEqual(Array.from(expected[key]));
    }
  });
});
