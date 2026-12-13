import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const ROOT = resolve(process.cwd());
const GUIDE = join(ROOT, "docs", "guide");

function githubSlug(heading: string): string {
  return heading
    .trim()
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/ /g, "-");
}

function walkMarkdown(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "images") continue;
      out.push(...walkMarkdown(full));
    } else if (entry.name.endsWith(".md")) {
      out.push(full);
    }
  }
  return out;
}

describe("audit gp-05: docs, guide links, and whatsNew hygiene", () => {
  it("keeps whatsNew cards free of literal markdown asterisk emphasis", () => {
    const asteriskEmphasis = /\*\*[^*]+\*\*|(?<!\*)\*[^*\s][^*]*\*(?!\*)/;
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
              if (typeof text === "string" && asteriskEmphasis.test(text)) {
                hits.push(`${rel} (${ver}) ${field}.${lang}`);
              }
            }
          }
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it("points every GitHub blob/main link in docs/guide to an existing file and heading", () => {
    const repoLink = /https:\/\/github\.com\/henmedia\/layerling\/blob\/main\/([^)\s#]+)(?:#([^)\s]+))?/g;
    const headingCache = new Map<string, Set<string>>();
    const broken: string[] = [];

    for (const file of walkMarkdown(GUIDE)) {
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(repoLink)) {
        const [, relPath, anchor] = match;
        const target = join(ROOT, relPath);
        if (!existsSync(target)) {
          broken.push(`${file}: missing target ${relPath}`);
          continue;
        }
        if (anchor) {
          let headings = headingCache.get(target);
          if (!headings) {
            const content = readFileSync(target, "utf8");
            headings = new Set(
              Array.from(content.matchAll(/^#{1,6}\s+(.+)$/gm), (m) => githubSlug(m[1])),
            );
            headingCache.set(target, headings);
          }
          if (!headings.has(anchor)) {
            broken.push(`${file}: missing anchor ${relPath}#${anchor}`);
          }
        }
      }
    }
    expect(broken).toEqual([]);
  });

  it("resolves every relative markdown link in docs/CHANGELOG.md and README*.md", () => {
    const files = [
      join(ROOT, "docs", "CHANGELOG.md"),
      ...readdirSync(ROOT)
        .filter((name) => /^README(?:\.[a-z-]+)?\.md$/.test(name))
        .map((name) => join(ROOT, name)),
    ];
    const broken: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
        const href = match[1];
        if (/^(https?:|mailto:|#)/.test(href)) continue;
        const targetPart = href.split("#")[0];
        if (!targetPart) continue;
        const resolved = resolve(dirname(file), targetPart);
        if (!existsSync(resolved)) {
          broken.push(`${file}: ${href}`);
        }
      }
    }
    expect(broken).toEqual([]);
  });
});
