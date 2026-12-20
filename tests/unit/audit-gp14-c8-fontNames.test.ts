import { expect, it } from "vitest";
import * as opentype from "opentype.js";
import { typefaceFromFontFile } from "@/lib/customFonts";

it("Audit gp14-c8: English name from the Mac record wins over a Windows record in another language, as with opentype.js 1.x", async () => {
  const ot: any = (opentype as any).Font ? opentype : (opentype as any).default;
  const notdef = new ot.Glyph({ name: ".notdef", unicode: 0, advanceWidth: 500, path: new ot.Path() });
  const path = new ot.Path(); path.moveTo(0, 0); path.lineTo(400, 0); path.lineTo(400, 600); path.lineTo(0, 600); path.close();
  const a = new ot.Glyph({ name: "A", unicode: 65, advanceWidth: 500, path });
  const font = new ot.Font({ familyName: "Tmp", styleName: "Regular", unitsPerEm: 1000, ascender: 800, descender: -200, glyphs: [notdef, a] });
  font.names.windows = { ...font.names.windows, fullName: { de: "Schrift Deutsch" }, fontFamily: { de: "Schrift" } };
  font.names.macintosh = { ...font.names.macintosh, fullName: { en: "English Name" }, fontFamily: { en: "English" } };
  const bytes = font.toArrayBuffer();
  const parsed = ot.parse(bytes);
  const result: any = await typefaceFromFontFile(bytes, "x.ttf");
  expect(result.name).toBe("English Name");
});
