import { readFileSync } from "node:fs";
import path from "node:path";
import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { COMMAND_KEYWORDS } from "@/lib/commandKeywords";
import { logosHref } from "@/lib/guideLinks";
import { precachePaths } from "../../scripts/generate-service-worker.mjs";

const publicDir = path.resolve(process.cwd(), "apps/web/public");
const assets = path.join(publicDir, "assets/layerling");
const BANNERS = ["light", "dark"].map((name) => `layerling-banner-makerworld-${name}.png`);
const BADGES = ["dark", "light", "plain-dark", "plain-light"].map((name) => `layerling-badge-made-in-${name}`);

/** Width, height and colour type from a PNG's header; colour type 6 has an alpha channel. */
function pngHeader(file: string) {
  const bytes = readFileSync(path.join(assets, file));
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), colorType: bytes[25] };
}

describe("community banners and badges", () => {
  it("have the sizes their platforms ask for", () => {
    for (const file of BANNERS) expect(pngHeader(file), file).toMatchObject({ width: 3000, height: 405 });
    for (const name of BADGES) expect(pngHeader(`${name}.png`), name).toEqual({ width: 1200, height: 360, colorType: 6 });
  });

  it("are in the brand kit as they are on the page", () => {
    const zip = unzipSync(readFileSync(path.join(assets, "layerling-brand-kit.zip")));
    const readme = new TextDecoder().decode(zip["README.txt"]);
    for (const file of [...BANNERS, ...BADGES.flatMap((name) => [`${name}.svg`, `${name}.png`])]) {
      expect(zip[file], file).toBeDefined();
      expect(Buffer.from(zip[file]).equals(readFileSync(path.join(assets, file))), file).toBe(true);
    }
    for (const name of [...BANNERS, ...BADGES]) expect(readme).toContain(name);
  });

  it("can be downloaded from logos.html, with every text in both languages", () => {
    const html = readFileSync(path.join(publicDir, "logos.html"), "utf8");
    for (const file of [...BANNERS, ...BADGES.flatMap((name) => [`${name}.svg`, `${name}.png`])]) {
      expect(html).toContain(`href="/assets/layerling/${file}" download="${file}"`);
    }
    const keys = new Set([...html.matchAll(/data-k="(\w+)"/g)].map((match) => match[1]));
    for (const key of keys) expect(html.match(new RegExp(`^ +${key}: "`, "gm")), key).toHaveLength(2);
  });

  it("stay out of the offline copy, the logo page's previews stay in", () => {
    const offline = precachePaths([...BANNERS, ...BADGES.flatMap((name) => [`${name}.svg`, `${name}.png`]), "layerling-brand-kit.zip", "layerling-logo-512.png"].map((file) => `assets/layerling/${file}`));
    expect(offline).toEqual([...BADGES.map((name) => `/assets/layerling/${name}.svg`), "/assets/layerling/layerling-logo-512.png"].sort());
  });

  it("give the same archive on every run: its entries carry a fixed date", () => {
    const zip = readFileSync(path.join(assets, "layerling-brand-kit.zip"));
    // The DOS date of the first entry: 1 January 2026, 00:00.
    expect(zip.readUInt16LE(10)).toBe(0);
    expect(zip.readUInt16LE(12)).toBe(((2026 - 1980) << 9) | (1 << 5) | 1);
  });

  it("are linked in the start page's main row and found by the command search", () => {
    const footer = readFileSync("apps/web/src/components/AppFooter.tsx", "utf8");
    expect(footer.indexOf('key="logos"')).toBeGreaterThan(footer.indexOf('key="facebook"'));
    expect(footer.indexOf('key="logos"')).toBeLessThan(footer.indexOf("dashboard-trademark"));
    expect(logosHref("pt-br")).toBe("/logos.html?lang=pt-br");
    expect(COMMAND_KEYWORDS.logos).toEqual(expect.arrayContaining(["logo", "logos", "banner", "badge", "makerworld", "brand"]));
  });
});
