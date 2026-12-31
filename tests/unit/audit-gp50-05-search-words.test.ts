import { describe, expect, it } from "vitest";
import { SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import { searchShapeLibrary, shapeLibrarySections } from "@/lib/shapeLibrarySections";
import { toolbarShapeAssets } from "@/lib/shapeCatalog";
import { PULLEY_BELT_OPTIONS } from "@/lib/pulleyBelts";

const LANGUAGES = ["ar", "cs", "da", "de", "en", "es", "fi", "fr", "he", "hu", "it", "ja", "ko", "ms", "nb", "nl", "pl", "pt-br", "pt-pt", "ro", "ru", "sl", "sv", "th", "tr", "uk", "zh-cn", "zh-tw"];

const sections = shapeLibrarySections(toolbarShapeAssets);
const found = (query: string) => searchShapeLibrary(sections, query, (shape) => shape.name).flatMap((section) => section.shapes.map((shape) => shape.id));

describe("the shape library finds the belts and the keyway", () => {
  it.each(LANGUAGES)("by the program's own word for a keyway in %s", async (language) => {
    const messages = Object.values(await import(`../../apps/web/src/lib/messages.${language}.ts`)).find((value) => Boolean((value as Record<string, string>)?.["prop.boreFormKeyway"])) as Record<string, string>;
    expect(found(messages["prop.boreFormKeyway"])).toEqual(expect.arrayContaining(["pulley", "gear", "hirth", "turningKnob"]));
  });

  it("by a belt's name, with and without its space", () => {
    for (const { label } of PULLEY_BELT_OPTIONS) {
      expect(found(label), label).toContain("pulley");
      expect(found(label.replace(" ", "")), label).toContain("pulley");
    }
    expect(SHAPE_KEYWORDS.pulley).toContain("gt2");
  });
});
