import { readFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { CustomFontError, customFontId, typefaceFromFontFile } from "@/lib/customFonts";

const kenpixelBytes = readFileSync(join(process.cwd(), "apps/web/src/fonts/three/ttf/kenpixel.ttf"));

function toArrayBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}

/** Replace or insert a table in an SFNT (TTF/OTF) buffer. */
function withSfntTable(sfnt: Buffer, tagStr: string, tableData: Buffer): Buffer {
  const numTables = sfnt.readUInt16BE(4);
  const tables: Array<{ tag: string; data: Buffer }> = [];
  let replaced = false;
  for (let i = 0; i < numTables; i += 1) {
    const off = 12 + i * 16;
    const tag = sfnt.toString("ascii", off, off + 4);
    const offset = sfnt.readUInt32BE(off + 8);
    const length = sfnt.readUInt32BE(off + 12);
    if (tag === tagStr) {
      tables.push({ tag, data: tableData });
      replaced = true;
    } else {
      tables.push({ tag, data: Buffer.from(sfnt.subarray(offset, offset + length)) });
    }
  }
  if (!replaced) {
    tables.push({ tag: tagStr, data: tableData });
    tables.sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));
  }
  const n = tables.length;
  let total = 12 + n * 16;
  const offsets: number[] = [];
  for (const t of tables) {
    offsets.push(total);
    total += (t.data.length + 3) & ~3;
  }
  const out = Buffer.alloc(total);
  sfnt.copy(out, 0, 0, 12);
  out.writeUInt16BE(n, 4);
  tables.forEach((t, i) => {
    const dir = 12 + i * 16;
    out.write(t.tag, dir, "ascii");
    out.writeUInt32BE(0, dir + 4);
    out.writeUInt32BE(offsets[i], dir + 8);
    out.writeUInt32BE(t.data.length, dir + 12);
    t.data.copy(out, offsets[i]);
  });
  return out;
}

/** Wrap an SFNT buffer in a WOFF 1.0 container. */
function toWoff1(sfnt: Buffer): Buffer {
  const sfntTag = sfnt.readUInt32BE(0);
  const numTables = sfnt.readUInt16BE(4);
  const tables: Array<{ tag: number; checksum: number; origLen: number; compData: Buffer }> = [];
  for (let i = 0; i < numTables; i += 1) {
    const off = 12 + i * 16;
    const tag = sfnt.readUInt32BE(off);
    const checksum = sfnt.readUInt32BE(off + 4);
    const offset = sfnt.readUInt32BE(off + 8);
    const length = sfnt.readUInt32BE(off + 12);
    const raw = sfnt.subarray(offset, offset + length);
    const deflated = deflateSync(raw);
    const compData = deflated.length < raw.length ? deflated : raw;
    tables.push({ tag, checksum, origLen: length, compData });
  }
  let dataOffset = 44 + numTables * 20;
  const offsets: number[] = [];
  for (const t of tables) {
    offsets.push(dataOffset);
    dataOffset += (t.compData.length + 3) & ~3;
  }
  const out = Buffer.alloc(dataOffset);
  out.write("wOFF", 0, "ascii");
  out.writeUInt32BE(sfntTag, 4);
  out.writeUInt32BE(dataOffset, 8);
  out.writeUInt16BE(numTables, 12);
  out.writeUInt16BE(0, 14);
  out.writeUInt32BE(sfnt.length, 16);
  out.writeUInt16BE(1, 20);
  out.writeUInt16BE(0, 22);
  tables.forEach((t, i) => {
    const entry = 44 + i * 20;
    out.writeUInt32BE(t.tag, entry);
    out.writeUInt32BE(offsets[i], entry + 4);
    out.writeUInt32BE(t.compData.length, entry + 8);
    out.writeUInt32BE(t.origLen, entry + 12);
    out.writeUInt32BE(t.checksum, entry + 16);
    t.compData.copy(out, offsets[i]);
  });
  return out;
}

/** Build an OpenType format-0 `name` table. */
function buildNameTable(records: Array<{ platformID: number; encodingID: number; languageID: number; nameID: number; text: string; utf16?: boolean }>): Buffer {
  let strLen = 0;
  const meta = records.map((r) => {
    let buf: Buffer;
    if (r.utf16) {
      buf = Buffer.alloc(r.text.length * 2);
      for (let i = 0; i < r.text.length; i += 1) buf.writeUInt16BE(r.text.charCodeAt(i), i * 2);
    } else {
      buf = Buffer.from(r.text, "latin1");
    }
    const entry = { ...r, offset: strLen, byteLength: buf.length, buf };
    strLen += buf.length;
    return entry;
  });
  const headerLen = 6 + meta.length * 12;
  const out = Buffer.alloc(headerLen + strLen);
  out.writeUInt16BE(0, 0);
  out.writeUInt16BE(meta.length, 2);
  out.writeUInt16BE(headerLen, 4);
  meta.forEach((m, i) => {
    const off = 6 + i * 12;
    out.writeUInt16BE(m.platformID, off);
    out.writeUInt16BE(m.encodingID, off + 2);
    out.writeUInt16BE(m.languageID, off + 4);
    out.writeUInt16BE(m.nameID, off + 6);
    out.writeUInt16BE(m.byteLength, off + 8);
    out.writeUInt16BE(m.offset, off + 10);
    m.buf.copy(out, headerLen + m.offset);
  });
  return out;
}

describe("Audit gp13-03: opentype.js 2.0.2 regressions", () => {
  it("reads a TTF and WOFF1 font whose CPAL table has >= 32768 color records (like Windows seguiemj.ttf)", async () => {
    const baseline = await typefaceFromFontFile(toArrayBuffer(kenpixelBytes), "kenpixel.ttf");
    // CPAL v0 header matching Windows seguiemj.ttf (numPaletteEntries = numColorRecords = 65429).
    // opentype.js 2.0.2 reads numColorRecords with signed parseShort() -> -107 -> RangeError: Invalid array length.
    const cpal = Buffer.alloc(16);
    cpal.writeUInt16BE(0, 0); // version
    cpal.writeUInt16BE(65429, 2); // numPaletteEntries
    cpal.writeUInt16BE(1, 4); // numPalettes
    cpal.writeUInt16BE(65429, 6); // numColorRecords
    cpal.writeUInt32BE(14, 8); // colorRecordsArrayOffset
    cpal.writeUInt16BE(0, 12); // colorRecordIndices[0]

    const ttfWithCpal = withSfntTable(kenpixelBytes, "CPAL", cpal);
    const ttfAb = toArrayBuffer(ttfWithCpal);
    const expectedTtfId = await customFontId(ttfAb);
    const snapshotBefore = new Uint8Array(ttfAb.slice(0));

    const parsedTtf = await typefaceFromFontFile(ttfAb, "emoji.ttf");
    expect(parsedTtf.name).toBe(baseline.name);
    expect(parsedTtf.id).toBe(expectedTtfId);
    expect(Object.keys(parsedTtf.data.glyphs as object)).toEqual(Object.keys(baseline.data.glyphs as object));
    expect((parsedTtf.data.glyphs as Record<string, { o: string }>).A.o).toBe((baseline.data.glyphs as Record<string, { o: string }>).A.o);
    // Caller's ArrayBuffer must not be mutated in place.
    expect(new Uint8Array(ttfAb)).toEqual(snapshotBefore);

    // Same CPAL issue inside a WOFF 1.0 container.
    const woffAb = toArrayBuffer(toWoff1(ttfWithCpal));
    const expectedWoffId = await customFontId(woffAb);
    const parsedWoff = await typefaceFromFontFile(woffAb, "emoji.woff");
    expect(parsedWoff.name).toBe(baseline.name);
    expect(parsedWoff.id).toBe(expectedWoffId);
    expect(Object.keys(parsedWoff.data.glyphs as object)).toEqual(Object.keys(baseline.data.glyphs as object));

    // A genuinely unreadable file is still refused with font-unreadable.
    await expect(typefaceFromFontFile(toArrayBuffer(Buffer.alloc(64, 0xaa)), "bad.ttf")).rejects.toThrow(CustomFontError);
  });

  it("skips blank or control-only name records and falls through to the next platform or fontFamily", async () => {
    const winBlankMacReal = withSfntTable(
      kenpixelBytes,
      "name",
      buildNameTable([
        { platformID: 3, encodingID: 1, languageID: 0x0409, nameID: 4, text: "   ", utf16: true },
        { platformID: 1, encodingID: 0, languageID: 0, nameID: 4, text: "MacRealFull", utf16: false },
      ]),
    );
    expect((await typefaceFromFontFile(toArrayBuffer(winBlankMacReal), "fallback.ttf")).name).toBe("MacRealFull");

    const fullCtrlFamilyReal = withSfntTable(
      kenpixelBytes,
      "name",
      buildNameTable([
        { platformID: 3, encodingID: 1, languageID: 0x0409, nameID: 4, text: "\u0000\u0007", utf16: true },
        { platformID: 3, encodingID: 1, languageID: 0x0409, nameID: 1, text: "WinRealFamily", utf16: true },
      ]),
    );
    expect((await typefaceFromFontFile(toArrayBuffer(fullCtrlFamilyReal), "fallback.ttf")).name).toBe("WinRealFamily");

    // Normal multilingual name table still prefers English over earlier non-Latin entries.
    const multilingual = withSfntTable(
      kenpixelBytes,
      "name",
      buildNameTable([
        { platformID: 3, encodingID: 1, languageID: 0x0804, nameID: 4, text: "中文字体", utf16: true },
        { platformID: 3, encodingID: 1, languageID: 0x0409, nameID: 4, text: "EnglishName", utf16: true },
      ]),
    );
    expect((await typefaceFromFontFile(toArrayBuffer(multilingual), "fallback.ttf")).name).toBe("EnglishName");
  });
});
