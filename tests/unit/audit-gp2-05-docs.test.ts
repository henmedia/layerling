import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { brokenSectionLinks } from "../../scripts/build-guide.mjs";

const ROOT = resolve(process.cwd());
const GUIDE = join(ROOT, "docs", "guide");

function walkGuideMarkdown(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "images" || entry.name === "scenes") continue;
      out.push(...walkGuideMarkdown(full));
    } else if (entry.name.endsWith(".md") && entry.name !== "README.md") {
      out.push(full);
    }
  }
  return out;
}

describe("audit gp2-05: second-pass guide, README, and docs regressions", () => {
  it("brokenSectionLinks catches missing chapter slugs and unrendered (chapter:...) links", () => {
    const rendered = new Map([
      [
        "shapes",
        {
          file: "03-shapes.md",
          html: '<p><a href="/guide-fr/no-such-chapter.html">Bad</a> and [Label] (chapter:select-and-arrange) vs <code>(chapter:ok-in-code)</code></p>',
        },
      ],
    ]);
    expect(brokenSectionLinks("fr", rendered)).toEqual([
      "fr/03-shapes.md: link to no-such-chapter finds no such chapter",
      "fr/03-shapes.md: unrendered chapter:select-and-arrange link",
    ]);
  });

  it("has no malformed [label] ... (chapter:...) links in any guide language", () => {
    const malformed: string[] = [];
    for (const file of walkGuideMarkdown(GUIDE)) {
      const withoutCode = readFileSync(file, "utf8")
        .replace(/```[\s\S]*?```/g, "")
        .replace(/`[^`\n]+`/g, "");
      for (const match of withoutCode.matchAll(/(?<!\])\(chapter:([^)\s]+)\)/g)) {
        malformed.push(`${file}: (${match[0]})`);
      }
    }
    expect(malformed).toEqual([]);
  });

  it("keeps whatsNew cards free of literal markdown backticks", () => {
    const hits: string[] = [];
    for (const rel of ["apps/web/src/lib/whatsNew.json", "docs/whatsNew-unreleased.json"]) {
      const data = JSON.parse(readFileSync(join(ROOT, rel), "utf8"));
      for (const entry of data) {
        const ver = entry.version ?? "unreleased";
        const items = entry.items ?? [entry];
        for (const item of items) {
          for (const field of ["topic", "title", "body"] as const) {
            const map = item[field];
            if (!map || typeof map !== "object") continue;
            for (const [lang, text] of Object.entries(map)) {
              if (typeof text === "string" && text.includes("`")) {
                hits.push(`${rel} (${ver}) ${field}.${lang}`);
              }
            }
          }
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it("localizes shortcut key badges in German and Spanish guides", () => {
    const englishKeyInDe = /\[\[(?:[^[\]]*\+)?(?:Ctrl|Shift|Backspace|Delete)(?:\+[^[\]]*)?\]\]/;
    const englishKeyInEs = /\[\[(?:[^[\]]*\+)?(?:Shift|Backspace|Delete)(?:\+[^[\]]*)?\]\]/;
    const hits: string[] = [];

    for (const name of readdirSync(join(GUIDE, "de")).filter((f) => f.endsWith(".md"))) {
      const text = readFileSync(join(GUIDE, "de", name), "utf8");
      const m = text.match(englishKeyInDe);
      if (m) hits.push(`de/${name}: ${m[0]}`);
    }
    for (const name of readdirSync(join(GUIDE, "es")).filter((f) => f.endsWith(".md"))) {
      const text = readFileSync(join(GUIDE, "es", name), "utf8");
      const m = text.match(englishKeyInEs);
      if (m) hits.push(`es/${name}: ${m[0]}`);
    }
    expect(hits).toEqual([]);
  });

  it("lists silver under LAYERLING_DEFAULT_THEME and documents LAYERLING_EMBED_HOST_ORIGINS in all README*.md files", () => {
    const readmes = readdirSync(ROOT).filter((name) => /^README(?:\.[a-z-]+)?\.md$/.test(name));
    expect(readmes.length).toBe(11);
    for (const name of readmes) {
      const text = readFileSync(join(ROOT, name), "utf8");
      const themeLine = text.split("\n").find((line) => line.includes("LAYERLING_DEFAULT_THEME"));
      expect(themeLine, `${name} LAYERLING_DEFAULT_THEME line`).toContain("`silver`");
      expect(text, `${name} LAYERLING_EMBED_HOST_ORIGINS`).toContain("LAYERLING_EMBED_HOST_ORIGINS");
      expect(text, `${name} LAYERLING_ALLOWED_DEV_ORIGINS`).toContain("LAYERLING_ALLOWED_DEV_ORIGINS");
    }
  });

  it("documents LYLEDG1 and current undo-history rules in docs/LYL_PROJECT_FORMAT.md", () => {
    const formatDoc = readFileSync(join(ROOT, "docs", "LYL_PROJECT_FORMAT.md"), "utf8");
    expect(formatDoc).toContain("`LYLEDG1`");
    expect(formatDoc).not.toContain("64 MB of serialized history");
  });

  it("describes the view bar touch-handles switch instead of Shift multi-select in Ch 19 across all 27 languages", () => {
    const langs = readdirSync(GUIDE).filter(
      (d) => d !== "images" && d !== "scenes" && !d.endsWith(".md"),
    );
    expect(langs.length).toBe(27);
    const staleMultiSelect = /without a Shift key|ohne Umschalttaste|sin la tecla Mayús|sans touche Maj|Shift キーなしで|Shift 키 없이|没有 Shift 键|沒有 Shift 鍵/;
    const hits: string[] = [];
    for (const lang of langs) {
      const ch19 = readdirSync(join(GUIDE, lang)).find((f) => f.startsWith("19-"));
      expect(ch19, `Ch 19 for ${lang}`).toBeTruthy();
      const text = readFileSync(join(GUIDE, lang, ch19!), "utf8");
      if (staleMultiSelect.test(text)) hits.push(`${lang}/${ch19}`);
    }
    expect(hits).toEqual([]);
  });
});
