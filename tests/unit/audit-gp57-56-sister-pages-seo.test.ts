import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

describe("Audit gp57-56: sister pages canonical, hreflang, robots, and sitemap", () => {
  const indexed = ["pdfs.html", "support.html", "logos.html"] as const;
  const noindex = ["view.html", "embed-notice.html", "orca-shell.html"] as const;

  for (const page of indexed) {
    it(`${page} declares canonical and x-default hreflang to its single URL only`, () => {
      const html = read(`apps/web/public/${page}`);
      const url = `https://layerling.com/${page}`;
      expect(html).toContain(`<link rel="canonical" href="${url}" />`);
      expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${url}" />`);
      // Must not claim separate per-language URLs that do not exist.
      const hreflangs = [...html.matchAll(/hreflang="([^"]+)"/g)].map((m) => m[1]);
      expect(hreflangs).toEqual(["x-default"]);
    });
  }

  for (const page of noindex) {
    it(`${page} is marked noindex and has no canonical/hreflang`, () => {
      const html = read(`apps/web/public/${page}`);
      expect(html).toMatch(/<meta\s+name="robots"\s+content="noindex/i);
      expect(html).not.toContain('rel="canonical"');
      expect(html).not.toContain("hreflang=");
    });
  }

  it("root layout.tsx and build-guide.mjs sitemap agree on x-default for single-URL pages", () => {
    const layout = read("apps/web/src/app/layout.tsx");
    expect(layout).toContain('alternates: { canonical: "/", languages: { "x-default": "/" } }');

    const guide = read("scripts/build-guide.mjs");
    for (const p of ["/", "/support.html", "/pdfs.html", "/logos.html"]) {
      expect(guide).toContain(`{ path: "${p}", alternates: { "x-default": "${p}" } }`);
    }
    for (const page of noindex) {
      expect(guide).not.toContain(`"/${page}"`);
    }
  });
});
