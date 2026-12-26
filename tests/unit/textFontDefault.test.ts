import { afterEach, describe, expect, it } from "vitest";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { registerCustomFont, resetCustomFontsForTests } from "@/lib/textFonts";
import { normalizeWorkspaceSettings } from "@/lib/workplaneSettings";

const OWN = "custom:0123456789abcdef";
const registerOwn = () => registerCustomFont({ id: OWN, name: "Learning letters", data: { glyphs: {} } } as unknown as Parameters<typeof registerCustomFont>[0], true);

/** The font a new text starts in after "Save as default" on a text in `font`, with the settings written and read again. */
const savedDefault = (font: string) => {
  const text = { ...makeShapeFromAsset(shapeDefaultsAsset("text")!), font };
  const settings = normalizeWorkspaceSettings({ shapeCustomizations: { text: shapeDefaultsFromShape(text)! } });
  return normalizeWorkspaceSettings(JSON.parse(JSON.stringify(settings))).shapeCustomizations.text;
};
const newText = (font: string) => makeShapeFromAsset(shapeDefaultsAsset("text")!, undefined, savedDefault(font));

afterEach(() => resetCustomFontsForTests());

describe("the font saved as the default of new texts", () => {
  it("keeps a font of one's own and the Japanese one (forum, 633052)", () => {
    registerOwn();
    expect(newText(OWN).font).toBe(OWN);
    expect(newText("Japanese").font).toBe("Japanese");
    expect(newText("Serif").font).toBe("Serif");
  });

  it("starts in Sans where this browser does not have the font, and keeps the default for when it is back", () => {
    expect(savedDefault(OWN)?.font).toBe(OWN);
    expect(newText(OWN).font).toBe("Sans");
    registerOwn();
    expect(newText(OWN).font).toBe(OWN);
  });

  it("drops a name that is no font", () => {
    expect(savedDefault("Comic")?.font).toBeUndefined();
    expect(savedDefault("custom:nonsense")?.font).toBeUndefined();
  });
});
