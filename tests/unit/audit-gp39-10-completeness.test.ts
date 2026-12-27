// @vitest-environment jsdom
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { COMMAND_KEYWORDS, SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import { resolveHelpTarget } from "@/lib/guideHelp";
import { ensureLanguageLoaded, t } from "@/lib/i18n";
import { LANGUAGES } from "@/lib/languages";
import { noticeHelpSection } from "@/lib/noticeHelp";
// @ts-expect-error build-guide.mjs is a plain ESM script
import { loadMessages, readChapters } from "../../scripts/build-guide.mjs";
// @ts-expect-error layerling-mcp-tools.mjs is a plain ESM script
import { tools as MCP_TOOLS } from "../../scripts/layerling-mcp-tools.mjs";

vi.setConfig({ testTimeout: 30_000 });

const ROOT = join(__dirname, "..", "..");

type Chapter = { file: string; number: string; slug: string; body: string };

const README_MOULDING_TERM: Record<string, string> = {
  "README.md": "moulding",
  "README.ar.md": "حلية",
  "README.de.md": "Zierleiste",
  "README.es.md": "moldura",
  "README.ja.md": "モールディング",
  "README.ko.md": "몰딩",
  "README.nl.md": "lijstwerk",
  "README.pl.md": "listwę ozdobną",
  "README.sv.md": "profillist",
  "README.zh-cn.md": "装饰线条",
  "README.zh-tw.md": "線板",
  "README.cs.md": "lištu",
  "README.da.md": "pynteliste",
  "README.fi.md": "koristelista",
  "README.fr.md": "moulure",
  "README.he.md": "סרגל נוי",
  "README.hu.md": "díszléc",
  "README.it.md": "modanatura",
  "README.ms.md": "kumai",
  "README.nb.md": "en list",
  "README.pt-br.md": "moldura",
  "README.pt-pt.md": "moldura",
  "README.ro.md": "baghetă",
  "README.ru.md": "молдинг",
  "README.sl.md": "okrasno letev",
  "README.th.md": "บัว",
  "README.tr.md": "süs çıtası",
  "README.uk.md": "молдинг",
};

function bulletCountsPerSection(markdown: string): number[] {
  const counts: number[] = [];
  let inSection = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith("## ")) {
      counts.push(0);
      inSection = true;
    } else if (inSection && line.startsWith("- ")) {
      counts[counts.length - 1] += 1;
    }
  }
  return counts;
}

describe("GP39-10 completeness regressions", () => {
  it("documents partial occlusion and multicolour-group skipping for picture paint in MCP and chapter 10 across all 28 languages", async () => {
    const refTool = (MCP_TOOLS as Array<{ name: string; description: string }>).find(
      (tool) => tool.name === "layerling_reference_image",
    );
    expect(refTool, "layerling_reference_image tool").toBeDefined();
    expect(refTool!.description).toContain("covered parts");
    expect(refTool!.description).toContain("groups showing their parts' colours");

    for (const lang of LANGUAGES) {
      const chapters = (await readChapters(lang)) as Chapter[];
      const ch10 = chapters.find((c) => c.number === "10")!;
      expect(ch10, `${lang}: chapter 10`).toBeDefined();
      const paintPara = ch10.body
        .split(/\r?\n/)
        .find((line) => line.includes("{{ui:referenceImage.paint}}") && !line.startsWith("#"));
      expect(paintPara, `${lang}/${ch10.file}: picture paint paragraph`).toBeDefined();
      if (lang === "en") {
        expect(paintPara).toContain("covers only part of a body");
        expect(paintPara).toContain("multicolour groups");
      }
    }
  });

  it("keeps quick-guide text/paint messages and chapter 06/08/07/14 updates consistent across all 28 languages", async () => {
    for (const lang of LANGUAGES) {
      const messages = (await loadMessages(lang)) as Record<string, string>;
      const growLabel = messages["prop.sketchFill.grow"];
      const shrinkLabel = messages["prop.sketchFill.shrink"];
      if (["en", "de", "nl", "fr", "es", "it", "pt-br", "pt-pt", "ja", "ko", "zh-cn", "zh-tw"].includes(lang)) {
        expect(messages["guide.shapes.text"], `${lang}: guide.shapes.text grow`).toContain(growLabel);
        expect(messages["guide.shapes.text"], `${lang}: guide.shapes.text shrink`).toContain(shrinkLabel);
      }
      if (lang === "en") {
        expect(messages["guide.shapes.paint"]).toContain("one or several bodies");
      }

      const chapters = (await readChapters(lang)) as Chapter[];
      const ch06 = chapters.find((c) => c.number === "06")!;
      const ch07 = chapters.find((c) => c.number === "07")!;
      const ch08 = chapters.find((c) => c.number === "08")!;
      const ch14 = chapters.find((c) => c.number === "14")!;

      expect(ch06.body, `${lang}/${ch06.file}: shrink key`).toContain("{{ui:prop.sketchFill.shrink}}");
      expect(ch08.body, `${lang}/${ch08.file}: grow key`).toContain("{{ui:prop.sketchFill.grow}}");
      expect(ch08.body, `${lang}/${ch08.file}: shrink key`).toContain("{{ui:prop.sketchFill.shrink}}");
      expect(ch08.body, `${lang}/${ch08.file}: textFill key`).toContain("{{ui:prop.textFill}}");

      const cutOutRow = ch14.body
        .split(/\r?\n/)
        .find((line) => line.includes("`layerling_cut_out`"));
      expect(cutOutRow, `${lang}/${ch14.file}: layerling_cut_out row`).toBeDefined();
      expect(cutOutRow, `${lang}/${ch14.file}: partIds in cut_out row`).toContain("partIds");

      const altRow = ch07.body
        .split(/\r?\n/)
        .find((line) => line.startsWith("|") && line.includes("[[Alt]]"));
      expect(altRow, `${lang}/${ch07.file}: Alt key row`).toBeDefined();
      expect(ch07.body, `${lang}/${ch07.file}: picture copy/move mentions Alt`).toContain("[[Alt]]");
    }
  });

  it("matches English section bullet counts in chapter 19 across all 28 languages and includes Moulding everywhere", async () => {
    const enChapters = (await readChapters("en")) as Chapter[];
    const en19 = enChapters.find((c) => c.number === "19")!;
    const enCounts = bulletCountsPerSection(en19.body);
    expect(enCounts).toHaveLength(4);

    for (const lang of LANGUAGES) {
      const chapters = (await readChapters(lang)) as Chapter[];
      const ch19 = chapters.find((c) => c.number === "19")!;
      expect(ch19, `${lang}: chapter 19`).toBeDefined();
      expect(bulletCountsPerSection(ch19.body), `${lang}/${ch19.file}: bullet counts`).toEqual(enCounts);

      const messages = (await loadMessages(lang)) as Record<string, string>;
      const mouldingName = messages["editor.tool.moulding"];
      expect(ch19.body, `${lang}/${ch19.file}: Moulding bullet`).toContain(`- **${mouldingName}**`);
    }

    const zhTwChapters = (await readChapters("zh-tw")) as Chapter[];
    const zhTw19 = zhTwChapters.find((c) => c.number === "19")!;
    expect(zhTw19.body).toContain("**偏移與挖出**");
    expect(zhTw19.body).not.toContain("**偏移與抽殼**");
  });

  it("maps generic close/apply buttons of new tool panels to the panel title in Interactive Help", () => {
    const cases: Array<[string, Parameters<typeof t>[0]]> = [
      ["Moulding along edges", "moulding.cancel"],
      ["Ruin", "ruin.cancel"],
      ["Ruin", "ruin.apply"],
      ["Cut one body out of another", "cutOut.cancel"],
      ["Mold & die", "mold.cancel"],
      ["Mold & die", "mold.apply"],
      ["Paint", "paint.close"],
      ["Tool insert", "toolInsert.ok"],
    ];

    for (const [panelTitle, key] of cases) {
      const label = t(key);
      document.body.innerHTML = `<aside data-help-panel="${panelTitle}" aria-label="${panelTitle}"><button id="b" aria-label="${label}">x</button><a class="guide-help-link" href="/guide/edges-and-hollowing.html"></a></aside>`;
      const target = resolveHelpTarget(document.getElementById("b"));
      expect(target?.name, `${panelTitle} / ${key}`).toBe(panelTitle);
    }
  });

  it("links cut-out, delete-face, and edge timeout errors to the FAQ across all 28 languages", async () => {
    const timeoutKeys = [
      "cutOut.errorTooSlow",
      "deleteFace.errorTooSlow",
      "edge.errorPrepareTimeout",
      "edge.errorPreviewTimeout",
    ] as const;

    for (const lang of LANGUAGES) {
      await ensureLanguageLoaded(lang);
      const messages = (await loadMessages(lang)) as Record<string, string>;
      for (const key of timeoutKeys) {
        expect(noticeHelpSection(messages[key], lang), `${lang}: ${key}`).toBe("faqStandsStill");
      }
    }

    for (const lang of ["zh-cn", "zh-tw"] as const) {
      const messages = (await loadMessages(lang)) as Record<string, string>;
      expect(noticeHelpSection(messages["notice.projectShapesLoadFailed"], lang), `${lang}: projectShapesLoadFailed`).toBe("faqOpensSlowly");
      expect(noticeHelpSection(messages["status.bedOverhangMany"].replace("{count}", "3").replace("{printer}", "Bambu"), lang), `${lang}: bedOverhangMany`).toBe("faqPrinterFit");
    }
  });

  it("includes new DE/EN command and shape keywords for Moulding, Ruin, slip mold, picture paint, labels, and brick figures", () => {
    expect(COMMAND_KEYWORDS.moulding).toEqual(expect.arrayContaining(["sockelleiste", "fensterrahmen", "profil"]));
    expect(COMMAND_KEYWORDS.ruin).toEqual(expect.arrayContaining(["brick wall", "ziegelmauer", "einstürzen"]));
    expect(COMMAND_KEYWORDS.mold).toEqual(expect.arrayContaining(["slip cast", "ceramic", "schlickerguss", "henkel"]));
    expect(COMMAND_KEYWORDS.paint).toEqual(expect.arrayContaining(["several", "picture", "mehrere", "bild"]));
    expect(SHAPE_KEYWORDS.toolInsert).toEqual(expect.arrayContaining(["label", "engrave", "beschriftung", "gravieren"]));
    expect(SHAPE_KEYWORDS["brick-figure"]).toEqual(expect.arrayContaining(["minifig", "movable", "figur", "beweglich"]));
    expect(SHAPE_KEYWORDS["brick-movingFigure"]).toEqual(expect.arrayContaining(["minifig", "movable", "figur", "beweglich"]));
  });

  it("mentions mouldings in the edge-finishing bullet of every README", () => {
    const readmeFiles = readdirSync(ROOT)
      .filter((name) => /^README(?:\.[a-z-]+)?\.md$/.test(name))
      .sort();
    expect(readmeFiles).toEqual(Object.keys(README_MOULDING_TERM).sort());

    for (const file of readmeFiles) {
      const lines = readFileSync(join(ROOT, file), "utf8").split(/\r?\n/);
      // The list of what layerling can do: ready to use, simple shapes, then the edges.
      const edgeBullet = lines.filter((line) => line.startsWith("- **"))[2];
      expect(edgeBullet, `${file}: third bullet`).toContain(README_MOULDING_TERM[file]);
    }
  });
});
