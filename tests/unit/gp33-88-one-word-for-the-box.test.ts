import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { slugify } from "../../scripts/build-guide.mjs";
import { MESSAGES_DE } from "@/lib/messages.de";
import whatsNew from "@/lib/whatsNew.json";

const guideDir = (language: string) => resolve(process.cwd(), "docs/guide", language);
const chapter = (language: string, number: string) => {
  const file = readdirSync(guideDir(language)).find((name) => name.startsWith(`${number}-`));
  return readFileSync(resolve(guideDir(language), file ?? ""), "utf8");
};
const messages = async (language: string) => Object.values(await import(`../../apps/web/src/lib/messages.${language}.ts`))[0] as Record<string, string>;
const buildGuide = readFileSync(resolve(process.cwd(), "scripts/build-guide.mjs"), "utf8");

describe("German: the basic shape is a Quader everywhere", () => {
  // Only the texts that mean the basic shape: a box with a lid, a Gridfinity box or the Nordic Box keep their word.
  it.each([
    "shell.outwardEdgesHint", "shell.errorRoundedEdges", "inspector.surfaceMarginHint", "edge.concaveHint", "edge.horizontalEdgesHint",
  ])("message %s", (key) => {
    const text = (MESSAGES_DE as Record<string, string>)[key];
    expect(text).toMatch(/Quader/);
    expect(text).not.toMatch(/\bBox/);
  });

  it.each([
    ["03", "Auf einem Quader mit {{ui:surfaceTexture.allRound}}"],
    ["03", "wie beim {{ui:shape.roundedBox}}"],
    ["04", "etwa ein flacher Quader)"],
    ["04", "„Kanten von Quader gerundet (5 mm)“"],
    ["05", "„Quader (X2 Y1)“"],
    ["05", "etwa ein Quader auf einem anderen"],
    ["06", "wie die ausgehöhlten Ecken eines Quaders"],
    ["06", "Ein Quader mit Neigung"],
    ["06", "Bei einem abgerundeten Quader, dessen Ober- und Unterkanten"],
    ["10", "Bei einem ausgehöhlten Quader ist das die Wand, bei einem massiven Quader der ganze Quader"],
    ["18", "### Wie runde ich die Ecken eines Quaders oder einer Platte ab?"],
    ["18", "etwa einen Quader oder eine Kapsel"],
    ["19", "„Kanten von Quader gerundet (5 mm)“"],
    ["19", "wie die ausgehöhlten Ecken eines Quaders"],
  ])("guide chapter %s: %s", (number, text) => {
    expect(chapter("de", number)).toContain(text);
  });

  it("the cards of earlier versions name the shape as the library does", () => {
    const texts = (whatsNew as { items: { title: Record<string, string>; body?: Record<string, string> }[] }[])
      .flatMap((entry) => entry.items).map((item) => `${item.title.de}\n${item.body?.de ?? ""}`);
    for (const wrong of [/Boxrahmen/, /Box als offener Rahmen/, /abgerundete[nr]? Box/i, /Rounded Box/, /wie bei der Box mit runden Ecken/, /Kanten von Box/, /Box verschoben/, /„Box \(12:32\)“/, /Ecken einer Box/, /mit einer Box gruppiert/]) {
      expect(texts.filter((text) => wrong.test(text))).toEqual([]);
    }
  });
});

describe("other languages: a text that tells to take or resize the shape calls it as the library does", () => {
  it.each([
    ["fr", "inspector.surfaceMaskTip", "une boîte"],
    ["it", "welcome.step2Body", "un cubo"],
    ["it", "inspector.surfaceMaskTip", "un cubo"],
    ["it", "prop.cornerReliefDiameterHint", "il cubo"],
    ["it", "export.step.note", "cubi"],
    ["ja", "inspector.surfaceMaskTip", "直方体"],
    ["ja", "prop.cornerReliefDiameterHint", "直方体"],
    ["nl", "inspector.surfaceMaskTip", "een blok"],
    ["pt-pt", "welcome.step2Body", "um bloco"],
    ["pt-pt", "guide.shapes.add", "um bloco"],
    ["pt-pt", "inspector.surfaceMaskTip", "um bloco"],
    ["pt-pt", "prop.cornerReliefDiameterHint", "o bloco"],
    ["ro", "prop.cornerReliefDiameterHint", "cutia"],
    ["ro", "export.step.note", "cutiile"],
    ["ru", "inspector.surfaceMaskTip", "куб"],
    ["sv", "welcome.step2Body", "en box"],
    ["sv", "guide.shapes.add", "en box"],
    ["sv", "export.step.note", "boxar"],
    ["zh-cn", "inspector.surfaceMaskTip", "长方体"],
    ["zh-tw", "guide.shapes.add", "長方體"],
    ["zh-tw", "inspector.surfaceMaskTip", "長方體"],
    ["zh-tw", "export.step.note", "長方體"],
  ])("%s %s", async (language, key, word) => {
    expect((await messages(language))[key]).toContain(word);
  });

  it.each([
    ["fr", "la boîte devient un tube carré"],
    ["he", "הקופסה הופכת לצינור מרובע"],
    ["it", "il cubo diventa un tubo quadro"],
    ["pt-pt", "o bloco torna-se um tubo quadrado"],
    ["ru", "куб становится квадратной трубой"],
    ["sv", "blir boxen ett fyrkantsrör"],
  ])("%s guide: the shape made a frame", (language, text) => {
    expect(chapter(language, "03")).toContain(text);
  });

  it.each([
    ["fr", /pavé/i, ["transforme la {{ui:shape.box}}", "Une boîte inclinée, rétrécie ou effilée", "Une {{ui:shape.roundedBox}} peut", "sur une {{ui:shape.box}} simple"]],
    ["it", /parallelepiped/i, ["trasforma il {{ui:shape.box}}", "Un cubo inclinato, ristretto o rastremato", "Anche un {{ui:shape.roundedBox}} può", "su un {{ui:shape.box}} semplice"]],
    ["pt-pt", /caixa/i, ["transforma o {{ui:shape.box}} numa", "Um bloco inclinado, estreitado ou afunilado", "Também um {{ui:shape.roundedBox}} pode", "num {{ui:shape.box}} simples, o primeiro arrasto transforma-o num {{ui:shape.roundedBox}}"]],
    ["he", /תיב/, ["את ה-{{ui:shape.box}}", "שלה. {{ui:prop.boxFrameX}}", "קופסה משופעת", "ב-{{ui:shape.box}} רגילה"]],
    ["ru", /параллелепипед/i, ["Куб с наклоном"]],
    ["sv", /låd/i, ["En box som lutar"]],
  ] as [string, RegExp, string[]][])("%s guide: one word in the whole paragraph on the frame, with its gender", (language, old, texts) => {
    const paragraph = chapter(language, "03").split(/\r?\n/).find((line) => line.startsWith("{{ui:prop.boxFrame}} "))!;
    expect(paragraph).not.toMatch(old);
    for (const text of texts) expect(paragraph).toContain(text);
  });
});

it("links given out to the renamed question still land", () => {
  const now = "Wie runde ich die Ecken eines Quaders oder einer Platte ab?";
  expect(chapter("de", "18")).toContain(`### ${now}\n`);
  expect(buildGuide).toContain(`"${slugify(now)}": ["${slugify("Wie runde ich die Ecken einer Box oder Platte ab?")}"]`);
});
