import { beforeAll, describe, expect, it } from "vitest";
import { withCommaBelow, loadTextFonts, textFont } from "@/lib/textFonts";
import { MESSAGES_RO } from "@/lib/messages.ro";

const FONTS = ["Multilanguage", "Sans", "Serif", "Stencil", "Rounded", "Script", "Monospace"];

describe("Romanian letters in the built-in typefaces", () => {
  beforeAll(() => loadTextFonts());

  it.each(FONTS)("%s draws every letter the Romanian interface uses, none as a question mark", (name) => {
    const glyphs = (textFont(name).data as unknown as { glyphs: Record<string, { o?: string }> }).glyphs;
    const letters = new Set([..."ĂăÂâÎîȘșȚț", ...[...Object.values(MESSAGES_RO).join("")].filter((char) => /\p{Script=Latin}/u.test(char))]);
    expect([...letters].filter((char) => !glyphs[char])).toEqual([]);
    expect(glyphs["Ț"].o).toBeTruthy();
    expect(glyphs["Ț"].o).not.toBe(glyphs["?"].o);
  });

  it("leaves a letter the typeface has as it is", () => {
    const own = { ha: 1, o: "own" };
    const data = { glyphs: { "Ț": own, "Ţ": { ha: 2, o: "cedilla" }, "ţ": { ha: 3, o: "small" } } } as unknown as Parameters<typeof withCommaBelow>[0];
    const glyphs = withCommaBelow(data).glyphs as Record<string, unknown>;
    expect(glyphs["Ț"]).toBe(own);
    expect(glyphs["ț"]).toEqual({ ha: 3, o: "small" });
  });
});
