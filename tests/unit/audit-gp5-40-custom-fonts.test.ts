import { afterEach, describe, expect, it } from "vitest";
import { CustomFontError, typefaceFromFontFile } from "@/lib/customFonts";
import { customFontErrorMessage } from "@/lib/customFontFile";
import { setLanguage } from "@/lib/i18n";

/** Builds a minimal valid TrueType font (SFNT with glyf/loca) containing .notdef (0), 'A' (1), 'B' (2). */
function buildMinimalTtf(): ArrayBuffer {
  const pad4 = (n: number) => (n + 3) & ~3;
  const u16 = (arr: number[], v: number) => arr.push((v >> 8) & 0xff, v & 0xff);
  const s16 = (arr: number[], v: number) => u16(arr, v < 0 ? 0x10000 + v : v);
  const u32 = (arr: number[], v: number) => arr.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);

  // Simple triangle glyph: 1 contour, 3 on-curve points: (0,0), (250,700), (500,0)
  const makeSimpleGlyph = (pts: Array<[number, number]>) => {
    const b: number[] = [];
    s16(b, 1); // numberOfContours
    s16(b, 0); s16(b, 0); s16(b, 500); s16(b, 700); // bbox
    u16(b, pts.length - 1); // endPtsOfContours[0]
    u16(b, 0); // instructionLength
    for (let i = 0; i < pts.length; i++) b.push(0x01); // flags: on-curve, 16-bit deltas
    let px = 0;
    for (const [x] of pts) { s16(b, x - px); px = x; }
    let py = 0;
    for (const [, y] of pts) { s16(b, y - py); py = y; }
    while (b.length % 4) b.push(0);
    return new Uint8Array(b);
  };

  const g0 = makeSimpleGlyph([[0, 0], [500, 0], [500, 700], [0, 700]]);
  const g1 = makeSimpleGlyph([[0, 0], [250, 700], [500, 0]]);
  const g2 = makeSimpleGlyph([[0, 0], [400, 0], [400, 700], [0, 700]]);
  const glyf = new Uint8Array(g0.length + g1.length + g2.length);
  glyf.set(g0, 0);
  glyf.set(g1, g0.length);
  glyf.set(g2, g0.length + g1.length);

  // loca (long format, indexToLocFormat = 1): 4 uint32 offsets
  const locaArr: number[] = [];
  u32(locaArr, 0);
  u32(locaArr, g0.length);
  u32(locaArr, g0.length + g1.length);
  u32(locaArr, glyf.length);
  const loca = new Uint8Array(locaArr);

  // head (54 bytes)
  const head = new Uint8Array(54);
  const hdv = new DataView(head.buffer);
  hdv.setUint32(0, 0x00010000); // version
  hdv.setUint32(12, 0x5f0f3cf5); // magicNumber
  hdv.setUint16(18, 1000); // unitsPerEm
  hdv.setInt16(36, 0); hdv.setInt16(38, 0); hdv.setInt16(40, 500); hdv.setInt16(42, 700);
  hdv.setInt16(50, 1); // indexToLocFormat = 1 (32-bit)

  // hhea (36 bytes)
  const hhea = new Uint8Array(36);
  const hhdv = new DataView(hhea.buffer);
  hhdv.setUint32(0, 0x00010000);
  hhdv.setInt16(4, 800); // ascender
  hhdv.setInt16(6, -200); // descender
  hhdv.setUint16(34, 3); // numberOfHMetrics

  // maxp (6 bytes version 0.5 or 32 bytes version 1.0)
  const maxp = new Uint8Array(32);
  const mdv = new DataView(maxp.buffer);
  mdv.setUint32(0, 0x00010000);
  mdv.setUint16(4, 3); // numGlyphs

  // hmtx (3 * 4 bytes)
  const hmtxArr: number[] = [];
  for (let i = 0; i < 3; i++) { u16(hmtxArr, 600); s16(hmtxArr, 0); }
  const hmtx = new Uint8Array(hmtxArr);

  // cmap: format 4 mapping 'A' (65) -> 1, 'B' (66) -> 2
  const cmapArr: number[] = [];
  u16(cmapArr, 0); u16(cmapArr, 1); // version, numTables
  u16(cmapArr, 3); u16(cmapArr, 1); u32(cmapArr, 12); // Windows Unicode BMP, offset 12
  // format 4 subtable: 2 segments (65..66, 0xFFFF)
  u16(cmapArr, 4); u16(cmapArr, 32); u16(cmapArr, 0); // format, length, language
  u16(cmapArr, 4); u16(cmapArr, 4); u16(cmapArr, 1); u16(cmapArr, 0); // segCountX2, searchRange, entrySelector, rangeShift
  u16(cmapArr, 66); u16(cmapArr, 0xffff); // endCode
  u16(cmapArr, 0); // reservedPad
  u16(cmapArr, 65); u16(cmapArr, 0xffff); // startCode
  s16(cmapArr, -64); s16(cmapArr, 1); // idDelta (65 - 64 = 1, 66 - 64 = 2)
  u16(cmapArr, 0); u16(cmapArr, 0); // idRangeOffset
  const cmap = new Uint8Array(cmapArr);

  // post (32 bytes, format 3.0)
  const post = new Uint8Array(32);
  new DataView(post.buffer).setUint32(0, 0x00030000);

  // name (minimal empty)
  const name = new Uint8Array(6);

  const tables: Array<[string, Uint8Array]> = [
    ["cmap", cmap], ["glyf", glyf], ["head", head], ["hhea", hhea],
    ["hmtx", hmtx], ["loca", loca], ["maxp", maxp], ["name", name], ["post", post],
  ];
  const headerSize = 12 + tables.length * 16;
  let totalSize = headerSize;
  for (const [, data] of tables) totalSize += pad4(data.length);
  const out = new Uint8Array(totalSize);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x00010000); // sfntVersion
  dv.setUint16(4, tables.length);
  let dataOff = headerSize;
  tables.forEach(([tag, data], i) => {
    const rec = 12 + i * 16;
    for (let j = 0; j < 4; j++) out[rec + j] = tag.charCodeAt(j);
    dv.setUint32(rec + 8, dataOff);
    dv.setUint32(rec + 12, data.length);
    out.set(data, dataOff);
    dataOff += pad4(data.length);
  });
  return out.buffer;
}

function findTable(buf: ArrayBuffer, tag: string) {
  const dv = new DataView(buf);
  const numTables = dv.getUint16(4);
  for (let i = 0; i < numTables; i++) {
    const off = 12 + i * 16;
    const t = String.fromCharCode(dv.getUint8(off), dv.getUint8(off + 1), dv.getUint8(off + 2), dv.getUint8(off + 3));
    if (t === tag) return { entryOff: off, offset: dv.getUint32(off + 8), length: dv.getUint32(off + 12) };
  }
  throw new Error(`Table ${tag} not found`);
}

describe("Audit gp5-40: custom font damaged TTFs and localized storage errors", () => {
  afterEach(() => {
    setLanguage("en");
  });

  it("imports a valid minimal TTF cleanly", async () => {
    const ttf = buildMinimalTtf();
    const result = await typefaceFromFontFile(ttf, "minimal.ttf");
    expect(result.name).toBe("minimal");
    expect(Object.keys(result.data.glyphs)).toContain("A");
    expect(Object.keys(result.data.glyphs)).toContain("B");
  });

  it("throws CustomFontError('font-unreadable') instead of raw RangeError when glyf table offset is past EOF", async () => {
    const ttf = buildMinimalTtf();
    const glyf = findTable(ttf, "glyf");
    new DataView(ttf).setUint32(glyf.entryOff + 8, ttf.byteLength + 1024);
    await expect(typefaceFromFontFile(ttf, "broken-glyf.ttf")).rejects.toThrow(CustomFontError);
    await expect(typefaceFromFontFile(ttf, "broken-glyf.ttf")).rejects.toMatchObject({ message: "font-unreadable" });
  });

  it("skips a single glyph with a broken loca offset and keeps the valid sibling glyph", async () => {
    const ttf = buildMinimalTtf();
    const loca = findTable(ttf, "loca");
    // Corrupt glyph 1 ('A') loca offset to point past EOF while glyph 2 ('B') stays valid
    new DataView(ttf).setUint32(loca.offset + 4, 0x7fffffff);
    const result = await typefaceFromFontFile(ttf, "broken-loca-one.ttf");
    expect(Object.keys(result.data.glyphs)).toContain("B");
  });

  it("does not leak a raw TypeError on a composite glyph referencing an out-of-range glyph index", async () => {
    const ttf = buildMinimalTtf();
    const glyf = findTable(ttf, "glyf");
    const loca = findTable(ttf, "loca");
    const dv = new DataView(ttf);
    const g1Off = glyf.offset + dv.getUint32(loca.offset + 4);
    // Replace glyph 1 ('A') with a composite glyph referencing glyph 60000
    dv.setInt16(g1Off, -1); // composite
    dv.setUint16(g1Off + 10, 0x0002); // ARGS_ARE_XY_VALUES
    dv.setUint16(g1Off + 12, 60000); // out-of-range glyph index
    dv.setInt8(g1Off + 14, 0);
    dv.setInt8(g1Off + 15, 0);
    const result = await typefaceFromFontFile(ttf, "composite-oob.ttf");
    expect(Object.keys(result.data.glyphs)).toContain("B");
  });

  it("translates storage-full and missing-IndexedDB errors in customFontErrorMessage", () => {
    setLanguage("de");
    const noDbMsg = customFontErrorMessage(new Error("This browser keeps no local database"));
    expect(noDbMsg).not.toContain("This browser keeps no local database");
    expect(noDbMsg).toContain("Datenbank");

    const quotaErr = new DOMException("The quota has been exceeded.", "QuotaExceededError");
    const quotaMsg = customFontErrorMessage(quotaErr);
    expect(quotaMsg).not.toContain("The quota has been exceeded");
    expect(quotaMsg).toContain("Platz");
  });
});
