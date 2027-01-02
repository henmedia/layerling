import fs from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import {
  BRAND_LOGO_DEFAULT,
  BRAND_LOGO_FAVICON_BOOT_SCRIPT,
  BRAND_LOGO_NEWYEAR,
  BRAND_LOGO_XMAS,
  getBrandLogoSrc,
  isChristmasSeason,
  isNewYear,
} from "@/lib/brandLogo";

function fixedDateClass(fixed: Date, BaseDate: typeof Date): typeof Date {
  return class FixedDate extends BaseDate {
    constructor(...args: ConstructorParameters<typeof Date>) {
      if (args.length === 0) {
        super(fixed.getTime());
      } else {
        super(...args);
      }
    }
    static override now(): number {
      return fixed.getTime();
    }
  } as unknown as typeof Date;
}

const DATE_CASES: Array<{ label: string; date: Date; expected: string }> = [
  { label: "Nov 30 23:59:59", date: new Date(2026, 10, 30, 23, 59, 59), expected: BRAND_LOGO_DEFAULT },
  { label: "Dec 1 00:00:00", date: new Date(2026, 11, 1, 0, 0, 0), expected: BRAND_LOGO_XMAS },
  { label: "Dec 24 12:00:00", date: new Date(2026, 11, 24, 12, 0, 0), expected: BRAND_LOGO_XMAS },
  { label: "Dec 30 23:59:59", date: new Date(2026, 11, 30, 23, 59, 59), expected: BRAND_LOGO_XMAS },
  { label: "Dec 31 00:00:00", date: new Date(2026, 11, 31, 0, 0, 0), expected: BRAND_LOGO_NEWYEAR },
  { label: "Dec 31 23:59:59", date: new Date(2026, 11, 31, 23, 59, 59), expected: BRAND_LOGO_NEWYEAR },
  { label: "Jan 1 00:00:00", date: new Date(2027, 0, 1, 0, 0, 0), expected: BRAND_LOGO_NEWYEAR },
  { label: "Jan 1 23:59:59", date: new Date(2027, 0, 1, 23, 59, 59), expected: BRAND_LOGO_NEWYEAR },
  { label: "Jan 2 00:00:00", date: new Date(2027, 0, 2, 0, 0, 0), expected: BRAND_LOGO_DEFAULT },
  { label: "Recurring Dec 31 (2028)", date: new Date(2028, 11, 31, 12, 0, 0), expected: BRAND_LOGO_NEWYEAR },
  { label: "Recurring Jan 1 (2029)", date: new Date(2029, 0, 1, 12, 0, 0), expected: BRAND_LOGO_NEWYEAR },
  { label: "Recurring Jan 2 (2029)", date: new Date(2029, 0, 2, 0, 0, 0), expected: BRAND_LOGO_DEFAULT },
];

describe("brandLogo", () => {
  it("switches to Christmas logo Dec 1-30, fireworks logo Dec 31-Jan 1, and default otherwise", () => {
    for (const { label, date, expected } of DATE_CASES) {
      expect(isChristmasSeason(date), label).toBe(expected === BRAND_LOGO_XMAS);
      expect(isNewYear(date), label).toBe(expected === BRAND_LOGO_NEWYEAR);
      expect(getBrandLogoSrc(date), label).toBe(expected);
    }
  });

  it("uses three distinct public SVG assets that all exist on disk", () => {
    expect(new Set([BRAND_LOGO_DEFAULT, BRAND_LOGO_XMAS, BRAND_LOGO_NEWYEAR]).size).toBe(3);
    expect(BRAND_LOGO_FAVICON_BOOT_SCRIPT).toContain(BRAND_LOGO_XMAS);
    expect(BRAND_LOGO_FAVICON_BOOT_SCRIPT).toContain(BRAND_LOGO_NEWYEAR);

    const publicDir = path.resolve(process.cwd(), "apps/web/public");
    for (const assetUrl of [BRAND_LOGO_DEFAULT, BRAND_LOGO_XMAS, BRAND_LOGO_NEWYEAR]) {
      const filePath = path.join(publicDir, assetUrl.replace(/^\//, ""));
      expect(fs.existsSync(filePath), `${filePath} should exist`).toBe(true);
      const svg = fs.readFileSync(filePath, "utf8");
      expect(svg).toContain("<svg");
      expect(svg).toContain('viewBox="0 0 64 64"');
      expect(svg).toContain('role="img"');
      expect(svg).toContain('aria-label="Layerling"');
      expect(svg).toContain("<title>Layerling</title>");
    }
  });

  it("applies the same date rule in BRAND_LOGO_FAVICON_BOOT_SCRIPT", () => {
    for (const { label, date, expected } of DATE_CASES) {
      const dom = new JSDOM(
        `<!doctype html><html><head><link rel="icon" type="image/svg+xml" href="${BRAND_LOGO_DEFAULT}"></head><body><script>${BRAND_LOGO_FAVICON_BOOT_SCRIPT}</script></body></html>`,
        {
          url: "https://layerling.com/",
          runScripts: "dangerously",
          beforeParse(win) {
            win.Date = fixedDateClass(date, win.Date);
          },
        },
      );
      const iconHref = dom.window.document.querySelector('link[rel="icon"][type="image/svg+xml"]')?.getAttribute("href");
      expect(iconHref, label).toBe(expected);
      dom.window.close();
    }
  });

  it("applies the same date rule in logos.html, support.html and pdfs.html inline scripts", () => {
    const publicDir = path.resolve(process.cwd(), "apps/web/public");
    for (const page of ["logos.html", "support.html", "pdfs.html"]) {
      const html = fs.readFileSync(path.join(publicDir, page), "utf8");
      for (const { label, date, expected } of DATE_CASES) {
        const dom = new JSDOM(html, {
          url: `https://layerling.com/${page}`,
          runScripts: "dangerously",
          beforeParse(win) {
            win.Date = fixedDateClass(date, win.Date);
          },
        });
        const doc = dom.window.document;
        const iconHref = doc.querySelector('link[rel="icon"]')?.getAttribute("href");
        const headerLogoSrc = doc.querySelector("header img")?.getAttribute("src");
        expect(iconHref, `${page} icon (${label})`).toBe(expected);
        expect(headerLogoSrc, `${page} header logo (${label})`).toBe(expected);
        dom.window.close();
      }
    }
  });

  it("ships the downloadable brand kit assets and logos.html page", () => {
    const publicDir = path.resolve(process.cwd(), "apps/web/public");
    const requiredFiles = [
      "logos.html",
      "assets/layerling/layerling-logo.svg",
      "assets/layerling/layerling-logo-512.png",
      "assets/layerling/layerling-logo-1024.png",
      "assets/layerling/layerling-wordmark-light.svg",
      "assets/layerling/layerling-wordmark-light.png",
      "assets/layerling/layerling-wordmark-dark.svg",
      "assets/layerling/layerling-wordmark-dark.png",
      "assets/layerling/layerling-icon.svg",
      "assets/layerling/layerling-icon-512.png",
      "assets/layerling/layerling-brand-kit.zip",
    ];
    for (const rel of requiredFiles) {
      const full = path.join(publicDir, rel);
      expect(fs.existsSync(full), `${rel} should exist`).toBe(true);
      expect(fs.statSync(full).size, `${rel} should be non-empty`).toBeGreaterThan(0);
    }
  });
});
