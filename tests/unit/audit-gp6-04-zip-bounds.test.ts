import { deflateSync, strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { designContentOf } from "@/lib/designContent";
import { thumbnailOfPackage } from "@/lib/fileBackups";
import { importLylProject } from "@/lib/lylProject";
import { unpackBackup } from "@/lib/projectBackup";
import { importedShapeFrom3mf } from "@/lib/threemfImport";

/**
 * Builds a minimal valid ZIP whose single deflated entry has a central-directory originalSize
 * smaller than the actual uncompressed stream (simulating a false-size entry).
 */
function zipWithFalseSize(name: string, actualBytes: Uint8Array, claimedSize: number): Uint8Array {
  const packed = deflateSync(actualBytes, { level: 9 });
  const nameBytes = strToU8(name);
  const localLen = 30 + nameBytes.length + packed.length;
  const cdLen = 46 + nameBytes.length;
  const out = new Uint8Array(localLen + cdLen + 22);
  const view = new DataView(out.buffer);

  // Local file header
  view.setUint32(0, 0x04034b50, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, 2048, true); // UTF-8
  view.setUint16(8, 8, true); // deflate
  view.setUint32(18, packed.length, true);
  view.setUint32(22, claimedSize, true);
  view.setUint16(26, nameBytes.length, true);
  out.set(nameBytes, 30);
  out.set(packed, 30 + nameBytes.length);

  // Central directory header
  const cd = localLen;
  view.setUint32(cd, 0x02014b50, true);
  view.setUint16(cd + 4, 20, true);
  view.setUint16(cd + 6, 20, true);
  view.setUint16(cd + 8, 2048, true);
  view.setUint16(cd + 10, 8, true);
  view.setUint32(cd + 20, packed.length, true);
  view.setUint32(cd + 24, claimedSize, true);
  view.setUint16(cd + 28, nameBytes.length, true);
  view.setUint32(cd + 42, 0, true);
  out.set(nameBytes, cd + 46);

  // End of central directory
  const eocd = localLen + cdLen;
  view.setUint32(eocd, 0x06054b50, true);
  view.setUint16(eocd + 8, 1, true);
  view.setUint16(eocd + 10, 1, true);
  view.setUint32(eocd + 12, cdLen, true);
  view.setUint32(eocd + 16, cd, true);
  return out;
}

describe("audit gp6-04: bounded ZIP decompression", () => {
  it("rejects .lyl entries whose deflate stream exceeds the directory size in browser import", async () => {
    // Starts with valid JSON prefix so truncation to claimedSize would not fail on inflation alone,
    // followed by padding that inflates far beyond claimedSize.
    const big = new Uint8Array(2 * 1024 * 1024);
    const prefix = strToU8('{"formatVersion":1} ');
    big.set(prefix, 0);
    const archive = zipWithFalseSize("project.json", big, prefix.length);

    await expect(importLylProject(archive)).rejects.toThrow(/holds more than its directory says/i);
  });

  it("rejects 3MF entries whose deflate stream exceeds the directory size", () => {
    const big = new Uint8Array(2 * 1024 * 1024);
    const xml = strToU8('<model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"></model>');
    big.set(xml, 0);
    const archive = zipWithFalseSize("3D/3dmodel.model", big, xml.length);

    expect(() => importedShapeFrom3mf("false-size.3mf", archive.buffer as ArrayBuffer)).toThrow(/could not be unzipped/i);
  });

  it("rejects backup entries whose deflate stream exceeds the directory size", () => {
    const big = new Uint8Array(2 * 1024 * 1024);
    const archive = zipWithFalseSize("design.lyl", big, 16);

    expect(() => unpackBackup(archive)).toThrow(/holds more than its directory says/i);
  });

  it("bounds designContentOf and thumbnailOfPackage against oversized directory claims", async () => {
    const base = zipSync({ "project.json": strToU8('{"a":1}'), "thumbnail.png": new Uint8Array([137, 80, 78, 71]) });
    // Inflate the claimed originalSize of thumbnail.png and project.json in the central directory to 1.5 GB.
    const tampered = base.slice();
    const view = new DataView(tampered.buffer, tampered.byteOffset, tampered.byteLength);
    let eocd = tampered.byteLength - 22;
    while (eocd >= 0 && view.getUint32(eocd, true) !== 0x06054b50) eocd -= 1;
    const count = view.getUint16(eocd + 10, true);
    let cd = view.getUint32(eocd + 16, true);
    for (let i = 0; i < count; i += 1) {
      view.setUint32(cd + 24, 1_500_000_000, true);
      cd += 46 + view.getUint16(cd + 28, true) + view.getUint16(cd + 30, true) + view.getUint16(cd + 32, true);
    }

    // Must fall back cleanly without attempting a 1.5 GB allocation.
    expect(designContentOf(tampered)).toBe(tampered);
    expect(await thumbnailOfPackage(tampered)).toBeNull();
  });
});
