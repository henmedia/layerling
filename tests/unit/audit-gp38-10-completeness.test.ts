import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { CUSTOM_SHAPES_FOLDER } from "@/lib/customShapesServer";
import { GUIDE_CHAPTERS, GUIDE_SECTIONS } from "@/lib/guideLinks";
import { LANGUAGES } from "@/lib/languages";
import { whatsNewImageSrc, type WhatsNewItem } from "@/lib/whatsNew";
// @ts-expect-error build-guide.mjs is a plain ESM script
import { loadMessages, readChapters, webpSize } from "../../scripts/build-guide.mjs";
// @ts-expect-error layerling-mcp-tools.mjs is a plain ESM script
import { tools as MCP_TOOLS } from "../../scripts/layerling-mcp-tools.mjs";

vi.setConfig({ testTimeout: 30_000 });

const ROOT = join(__dirname, "..", "..");
const GUIDE_ROOT = join(ROOT, "docs", "guide");
const GUIDE_IMAGES = join(GUIDE_ROOT, "images");
const EASTERN_OR_PERSIAN_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/;

type Chapter = { file: string; number: string; slug: string; body: string };

const README_PRINT_SECTION: Record<string, string> = {
  "README.md": "print",
  "README.ar.md": "الطباعة",
  "README.de.md": "Drucken",
  "README.es.md": "imprimir",
  "README.ja.md": "印刷",
  "README.ko.md": "출력",
  "README.nl.md": "printen",
  "README.pl.md": "druku",
  "README.sv.md": "utskrift",
  "README.zh-cn.md": "打印",
  "README.zh-tw.md": "列印",
  "README.cs.md": "Tisk",
  "README.da.md": "print",
  "README.fi.md": "Tulostus",
  "README.fr.md": "Impression",
  "README.he.md": "הדפסה",
  "README.hu.md": "nyomtatás",
  "README.it.md": "Stampa",
  "README.ms.md": "cetak",
  "README.nb.md": "Utskrift",
  "README.pt-br.md": "Impressão",
  "README.pt-pt.md": "Impressão",
  "README.ro.md": "imprimare",
  "README.ru.md": "Печать",
  "README.sl.md": "tiska",
  "README.th.md": "การพิมพ์",
  "README.tr.md": "baskı",
  "README.uk.md": "Друк",
};

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function placeholdersOf(text: string): string[] {
  return Array.from(new Set(Array.from(text.matchAll(/\{([a-zA-Z0-9_]+)\}/g), (match) => match[1]))).sort();
}

function headingLevels(markdown: string): number[] {
  const levels: number[] = [];
  let inFence = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = line.match(/^(#{1,6})\s+/);
    if (match) levels.push(match[1].length);
  }
  return levels;
}

describe("GP38-10 completeness regressions", () => {
  it("lists the print ribbon section in the editor profile tools bullet of every README", () => {
    const toolbarSource = readFileSync(
      join(ROOT, "apps", "web", "src", "components", "workplane", "SecondaryToolbar.tsx"),
      "utf8",
    );
    expect(toolbarSource).toContain('shownLayoutTools(ordered("print", printTools))');

    const readmeFiles = readdirSync(ROOT)
      .filter((name) => /^README(?:\.[a-z-]+)?\.md$/.test(name))
      .sort();
    expect(readmeFiles).toEqual(Object.keys(README_PRINT_SECTION).sort());

    for (const file of readmeFiles) {
      const content = readFileSync(join(ROOT, file), "utf8");
      const toolsBullet = content
        .split(/\r?\n/)
        .find((line) => line.startsWith("- ") && line.includes("data-layerling-tool"));
      expect(toolsBullet, `${file}: missing data-layerling-tool bullet`).toBeDefined();
      expect(toolsBullet, `${file}: missing print section`).toContain(README_PRINT_SECTION[file]);
    }
  });

  it("keeps the literal English Custom shapes folder name in quick guide messages and chapter 12 across all 28 languages", async () => {
    expect(CUSTOM_SHAPES_FOLDER).toBe("Custom shapes");

    for (const lang of LANGUAGES) {
      const messages = (await loadMessages(lang)) as Record<string, string>;
      expect(messages["guide.files.storeOn"], `${lang}: guide.files.storeOn`).toContain(CUSTOM_SHAPES_FOLDER);

      const chapters = (await readChapters(lang)) as Chapter[];
      const ch12 = chapters.find((chapter) => chapter.number === "12");
      expect(ch12, `${lang}: missing chapter 12`).toBeDefined();
      expect(ch12!.body, `${lang}/${ch12!.file}`).toContain(CUSTOM_SHAPES_FOLDER);
    }

    const csMessages = (await loadMessages("cs")) as Record<string, string>;
    expect(csMessages["guide.files.import"]).toContain(csMessages["editor.section.surface"]);
  });

  it("documents multi-body workplane resizing, server backup restore copies, and STEP mesh limits in all 28 languages", async () => {
    const stepSource = readFileSync(join(ROOT, "apps", "web", "src", "lib", "stepExport.ts"), "utf8");
    const triLimit = Number(stepSource.match(/const EXACT_EXPORT_TRIANGLE_LIMIT\s*=\s*([\d_]+);/)?.[1]?.replace(/_/g, ""));
    const meshBudgetSec = Number(stepSource.match(/const EXACT_EXPORT_MESH_BUDGET_MS\s*=\s*([\d_]+);/)?.[1]?.replace(/_/g, "")) / 1000;
    expect(triLimit).toBe(200_000);
    expect(meshBudgetSec).toBe(20);

    for (const lang of LANGUAGES) {
      const chapters = (await readChapters(lang)) as Chapter[];
      const ch02 = chapters.find((chapter) => chapter.number === "02")!;
      const ch04 = chapters.find((chapter) => chapter.number === "04")!;
      const ch12 = chapters.find((chapter) => chapter.number === "12")!;

      const multiPara = ch04.body
        .split(/\r?\n/)
        .find((line) => line.includes("{{ui:scalePercent.title}}") && line.includes("[[S]]") && line.includes("[[H]]"));
      expect(multiPara, `${lang}/${ch04.file}: multi-body paragraph`).toBeDefined();
      const tailAfterH = multiPara!.slice(multiPara!.lastIndexOf("[[H]]") + 5).trim();
      expect(tailAfterH.length, `${lang}/${ch04.file}: workplane resize sentence`).toBeGreaterThan(45);

      const wpPara = ch02.body
        .split(/\r?\n/)
        .find(
          (line) =>
            !line.startsWith("- ") &&
            line.includes("{{ui:camera.placeWorkplane}}") &&
            !line.includes("{{ui:camera.lookOntoWorkplane}}") &&
            !line.includes("{{ui:camera.resetWorkplane}}") &&
            line.length > 260,
        );
      expect(wpPara, `${lang}/${ch02.file}: workplane multi-body paragraph`).toBeDefined();
      if (lang === "en") {
        expect(wpPara).toContain("Several selected bodies follow a workplane on a wall, an underside, a slope or turned on a face");
      }

      const serverPara = ch12.body
        .split(/\r?\n/)
        .find(
          (line) =>
            line.includes("{{ui:shared.trailRoot}}") &&
            line.includes("{{ui:dashboard.restoreBackup}}") &&
            line.includes("{{ui:dashboard.backupAll}}"),
        );
      expect(serverPara, `${lang}/${ch12.file}: server restore paragraph`).toBeDefined();
      expect(serverPara, `${lang}/${ch12.file}: copy token`).toContain("{{ui:backupDiffers.copy}}");

      const stepPara = ch12.body
        .split(/\r?\n/)
        .find((line) => line.includes("{{ui:editor.tool.makeExact}}") && line.includes("{{ui:inspector.multicolor}}"));
      expect(stepPara, `${lang}/${ch12.file}: STEP paragraph`).toBeDefined();
      expect(stepPara, `${lang}/${ch12.file}: 200k limit`).toMatch(/200[., ]?000/);
      expect(stepPara, `${lang}/${ch12.file}: 400k limit`).toMatch(/400[., ]?000/);
      expect(stepPara, `${lang}/${ch12.file}: per-mesh budget`).toContain(String(meshBudgetSec));
    }
  });

  it("ships a valid Danish profile-bar screenshot matching English dimensions across all localized profile-bar shots", () => {
    const enPath = join(GUIDE_IMAGES, "en", "profile-bar.webp");
    const daPath = join(GUIDE_IMAGES, "da", "profile-bar.webp");
    expect(existsSync(enPath)).toBe(true);
    expect(existsSync(daPath)).toBe(true);

    const enSize = webpSize(readFileSync(enPath));
    const daBytes = readFileSync(daPath);
    const daSize = webpSize(daBytes);
    expect(enSize).toEqual({ width: 1280, height: 800 });
    expect(daSize).toEqual(enSize);
    expect(daBytes.length).toBeGreaterThan(10_000);

    for (const dir of readdirSync(GUIDE_IMAGES)) {
      const candidate = join(GUIDE_IMAGES, dir, "profile-bar.webp");
      if (!existsSync(candidate)) continue;
      expect(webpSize(readFileSync(candidate)), `${dir}/profile-bar.webp`).toEqual(enSize);
    }
  });

  it("keeps all three SKILL.md copies identical, under 26,000 chars, and covering every MCP tool", () => {
    const copies = [
      join(ROOT, "docs", "skills", "layerling-mcp-skill", "SKILL.md"),
      join(ROOT, ".claude", "skills", "layerling-mcp-skill", "SKILL.md"),
      join(ROOT, ".agents", "skills", "layerling-mcp-skill", "SKILL.md"),
    ].map((filePath) => readFileSync(filePath, "utf8"));

    expect(copies[1]).toBe(copies[0]);
    expect(copies[2]).toBe(copies[0]);
    expect(copies[0].length).toBeLessThan(26_000);

    for (const tool of MCP_TOOLS as Array<{ name: string }>) {
      const shortName = tool.name.replace(/^layerling_/, "");
      expect(
        copies[0].includes(tool.name) || copies[0].includes(shortName),
        `SKILL.md missing ${tool.name}`,
      ).toBe(true);
    }
  });
});

describe("GP38-10 seeded completeness law", () => {
  it("holds across seeded random chapters, message keys, screenshots, and unreleased whatsNew cards", async () => {
    const rng = mulberry32(0x67703338);
    const allMessages = Object.fromEntries(
      await Promise.all(LANGUAGES.map(async (lang) => [lang, (await loadMessages(lang)) as Record<string, string>])),
    ) as Record<string, Record<string, string>>;
    const allChapters = Object.fromEntries(
      await Promise.all(LANGUAGES.map(async (lang) => [lang, (await readChapters(lang)) as Chapter[]])),
    ) as Record<string, Chapter[]>;

    const enChapters = allChapters.en;
    const enKeys = Object.keys(allMessages.en);

    // 40 seeded random (language, chapter) samples
    for (let i = 0; i < 40; i++) {
      const lang = LANGUAGES[Math.floor(rng() * LANGUAGES.length)];
      const enChapter = enChapters[Math.floor(rng() * enChapters.length)];
      const chapter = allChapters[lang].find((entry) => entry.number === enChapter.number);
      expect(chapter, `${lang}: missing chapter ${enChapter.number}`).toBeDefined();

      expect(headingLevels(chapter!.body), `${lang}/${chapter!.file}: heading levels`).toEqual(
        headingLevels(enChapter.body),
      );
      expect(EASTERN_OR_PERSIAN_DIGITS.test(chapter!.body), `${lang}/${chapter!.file}: digits`).toBe(false);

      const messages = allMessages[lang];
      for (const match of chapter!.body.matchAll(/\{\{ui:([^}|]+)(?:\|[^}]+)?\}\}/g)) {
        const key = match[1];
        expect(messages[key]?.trim(), `${lang}/${chapter!.file}: missing ui key ${key}`).toBeTruthy();
      }

      const lines = chapter!.body.split(/\r?\n/);
      lines.forEach((line, index) => {
        const shotMatch = line.match(/!\[[^\]]*\]\(shot:([^)]+)\)/);
        if (!shotMatch) return;
        const shotName = shotMatch[1];
        expect(
          existsSync(join(GUIDE_IMAGES, "en", `${shotName}.webp`)),
          `${lang}/${chapter!.file}:${index + 1}: missing shot ${shotName}`,
        ).toBe(true);
        const nextLine = lines[index + 1];
        expect(
          nextLine === undefined || nextLine.trim() === "",
          `${lang}/${chapter!.file}:${index + 1}: missing blank line after shot:${shotName}`,
        ).toBe(true);
      });
    }

    // 120 seeded random (language, messageKey) samples
    for (let i = 0; i < 120; i++) {
      const lang = LANGUAGES[Math.floor(rng() * LANGUAGES.length)];
      const key = enKeys[Math.floor(rng() * enKeys.length)];
      const value = allMessages[lang][key];
      expect(typeof value === "string" && value.trim().length > 0, `${lang}: empty ${key}`).toBe(true);
      expect(placeholdersOf(value), `${lang}: placeholders for ${key}`).toEqual(placeholdersOf(allMessages.en[key]));
      expect(EASTERN_OR_PERSIAN_DIGITS.test(value), `${lang}: digits in ${key}`).toBe(false);
    }

    // Current unreleased whatsNew cards (passes cleanly when empty)
    const unreleasedPath = join(ROOT, "docs", "whatsNew-unreleased.json");
    const unreleased = JSON.parse(readFileSync(unreleasedPath, "utf8")) as WhatsNewItem[];
    for (const item of unreleased) {
      const links = item.guide === undefined ? [] : Array.isArray(item.guide) ? item.guide : [item.guide];
      for (const link of links) {
        const known =
          (link.section !== undefined && link.section in GUIDE_SECTIONS) ||
          (link.chapter !== undefined && link.chapter in GUIDE_CHAPTERS);
        expect(known, `whatsNew-unreleased ${item.title.en}: ${JSON.stringify(link)}`).toBe(true);
      }
      if (item.image) {
        const imgPath = join(ROOT, "apps", "web", "public", whatsNewImageSrc(item.image).replace(/^\//, ""));
        expect(existsSync(imgPath) && statSync(imgPath).size > 0, `whatsNew-unreleased image ${item.image}`).toBe(true);
      }
    }
  });
});
