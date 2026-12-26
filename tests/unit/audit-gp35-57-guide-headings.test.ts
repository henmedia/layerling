import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { guideHref, type GuideSection } from "@/lib/guideLinks";
import type { Language } from "@/lib/languages";
// @ts-expect-error the guide build is a plain .mjs module
import { loadMessages, loadValues, readChapters, readGuideIcons, readToolIcons, renderBlocks } from "../../scripts/build-guide.mjs";

const root = resolve(__dirname, "../..");

const RENAMED_PINNED_HEADINGS: Array<{
  language: Language;
  section: GuideSection;
  chapterFile: string;
  newId: string;
  oldId: string;
}> = [
  { language: "uk", section: "profileBar", chapterFile: "03-shapes.md", newId: "profilna-balka", oldId: "profilniy-brus" },
  { language: "ru", section: "viewCube", chapterFile: "02-view-and-workplane.md", newId: "kub-vida", oldId: "kub-orientatsii" },
  { language: "ru", section: "energyChain", chapterFile: "09-threads-and-mechanics.md", newId: "gibkiy-kabel-kanal", oldId: "kabel-kanal" },
  { language: "pt-br", section: "historyView", chapterFile: "04-select-and-arrange.md", newId: "olhando-para-tras-a-vista-do-historico", oldId: "olhando-para-tras-a-visualizacao-do-historico" },
  { language: "pt-pt", section: "newFromSelection", chapterFile: "03-shapes.md", newId: "novo-projeto-a-partir-da-selecao", oldId: "novo-desenho-a-partir-da-selecao" },
  { language: "pt-pt", section: "rotating", chapterFile: "04-select-and-arrange.md", newId: "rodar-e-definir-o-ponto-de-rotacao", oldId: "rodar-e-definir-o-pivo" },
  { language: "hu", section: "buildPlates", chapterFile: "02-view-and-workplane.md", newId: "targyasztalok", oldId: "nyomtatotalcak" },
  { language: "sl", section: "threadInsert", chapterFile: "04-izbiranje-in-razporejanje.md", newId: "luknja-za-navojni-vlozek", oldId: "luknja-za-navojno-vlozko" },
  { language: "sv", section: "settingsShapes", chapterFile: "02-view-and-workplane.md", newId: "standardvaerden-foer-former", oldId: "formstandarder" },
];

describe("audit gp35-57: renamed guide headings keep old anchors reachable", () => {
  it("routes guideHref to the updated anchor and renders the former id as a heading-alias span", async () => {
    const values = await loadValues();
    const toolIcons = await readToolIcons();
    const icons = await readGuideIcons((await readChapters("en")).map((c: { body: string }) => c.body));

    for (const entry of RENAMED_PINNED_HEADINGS) {
      expect(guideHref(entry.language, undefined, entry.section)).toMatch(new RegExp(`#${entry.newId}$`));
      const messages = await loadMessages(entry.language);
      const body = readFileSync(join(root, "docs", "guide", entry.language, entry.chapterFile), "utf8");
      const { html } = renderBlocks(body, {
        language: entry.language,
        messages,
        values,
        toolIcons,
        icons,
        imageSize: () => null,
        shortcutsHtml: "",
        references: { uiKeys: new Set(), shots: new Set(), chapters: new Set() },
      });
      expect(html, `${entry.language}/${entry.chapterFile} new id`).toContain(`id="${entry.newId}"`);
      expect(html, `${entry.language}/${entry.chapterFile} former alias`).toContain(`<span class="heading-alias" id="${entry.oldId}"></span>`);
    }
  });
});
