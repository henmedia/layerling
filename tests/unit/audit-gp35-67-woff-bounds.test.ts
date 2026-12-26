import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { deflateSync, strToU8, zlibSync } from "fflate";
import { CustomFontError, MAX_CUSTOM_FONT_BYTES, typefaceFromFontFile } from "@/lib/customFonts";

function wrapTtfAsWoff(ttf: Uint8Array): ArrayBuffer {
  const pad4 = (n: number) => (n + 3) & ~3;
  const view = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength);
  const flavor = view.getUint32(0, false);
  const numTables = view.getUint16(4, false);
  const tables: Array<{ tag: number; checkSum: number; orig: Uint8Array; data: Uint8Array }> = [];
  for (let i = 0; i < numTables; i++) {
    const rec = 12 + i * 16;
    const tag = view.getUint32(rec, false);
    const checkSum = view.getUint32(rec + 4, false);
    const offset = view.getUint32(rec + 8, false);
    const length = view.getUint32(rec + 12, false);
    const orig = ttf.subarray(offset, offset + length);
    const zipped = zlibSync(orig);
    tables.push({ tag, checkSum, orig, data: zipped.length < orig.length ? zipped : orig });
  }
  const headerLen = 44 + numTables * 20;
  let totalLen = headerLen;
  for (const t of tables) totalLen += pad4(t.data.length);
  const out = new Uint8Array(totalLen);
  const dv = new DataView(out.buffer);
  out.set(strToU8("wOFF"), 0);
  dv.setUint32(4, flavor, false);
  dv.setUint32(8, totalLen, false);
  dv.setUint16(12, numTables, false);
  dv.setUint32(16, ttf.byteLength, false);
  let dataOff = headerLen;
  tables.forEach((t, i) => {
    const entry = 44 + i * 20;
    dv.setUint32(entry, t.tag, false);
    dv.setUint32(entry + 4, dataOff, false);
    dv.setUint32(entry + 8, t.data.length, false);
    dv.setUint32(entry + 12, t.orig.length, false);
    dv.setUint32(entry + 16, t.checkSum, false);
    out.set(t.data, dataOff);
    dataOff += pad4(t.data.length);
  });
  return out.buffer;
}

function buildWoffSingleTable(tag: string, rawPayload: Uint8Array, declaredTotalSfntSize = rawPayload.length): ArrayBuffer {
  const zBody = deflateSync(rawPayload, { level: 6 });
  const compLength = 2 + zBody.length + 4; // zlib header + deflate stream + adler32 placeholder
  const woff = new Uint8Array(44 + 20 + compLength);
  const dv = new DataView(woff.buffer);
  woff.set(strToU8("wOFF"), 0);
  dv.setUint32(4, 0x00010000); // TrueType flavor
  dv.setUint32(8, woff.length);
  dv.setUint16(12, 1); // numTables
  dv.setUint32(16, declaredTotalSfntSize);
  woff.set(strToU8(tag), 44);
  dv.setUint32(48, 64); // offset
  dv.setUint32(52, compLength);
  dv.setUint32(56, rawPayload.length);
  woff[64] = 0x78;
  woff[65] = 0x9c;
  woff.set(zBody, 66);
  return woff.buffer;
}

describe("Audit gp35-67: WOFF 1.0 decompressed size and hinting-table bomb guards", () => {
  it("still imports a real compressed WOFF 1.0 font cleanly", async () => {
    const ttf = new Uint8Array(readFileSync(join(process.cwd(), "apps/web/src/fonts/three/ttf/kenpixel.ttf")));
    const woffBuf = wrapTtfAsWoff(ttf);
    const face = await typefaceFromFontFile(woffBuf, "kenpixel.woff");
    expect(Object.keys(face.data.glyphs)).toContain("A");
    expect(Object.keys(face.data.glyphs)).toContain("Z");
  });

  it("rejects a small WOFF 1.0 file whose decompressed tables exceed MAX_CUSTOM_FONT_BYTES immediately", async () => {
    const payload = new Uint8Array(MAX_CUSTOM_FONT_BYTES + 1024 * 1024); // 41 MB zeros -> ~41 KB compressed
    const buf = buildWoffSingleTable("fpgm", payload, payload.length);
    expect(buf.byteLength).toBeLessThan(200_000);

    const started = performance.now();
    await expect(typefaceFromFontFile(buf, "bomb-41mb.woff")).rejects.toThrow(CustomFontError);
    await expect(typefaceFromFontFile(buf, "bomb-41mb.woff")).rejects.toMatchObject({ message: "font-too-large" });
    expect(performance.now() - started).toBeLessThan(200);
  });

  it("does not decompress an oversized unused hinting table (fpgm) inside a WOFF under MAX_CUSTOM_FONT_BYTES", async () => {
    const payload = new Uint8Array(24 * 1024 * 1024); // 24 MB zeros -> ~24 KB compressed
    const buf = buildWoffSingleTable("fpgm", payload, payload.length);
    expect(buf.byteLength).toBeLessThan(100_000);

    const started = performance.now();
    await expect(typefaceFromFontFile(buf, "bomb-fpgm-24mb.woff")).rejects.toThrow(CustomFontError);
    expect(performance.now() - started).toBeLessThan(250);
  });
});
