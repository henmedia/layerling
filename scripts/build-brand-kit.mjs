import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { zipSync } from "fflate";
import { findChromium } from "./find-chromium.mjs";

/*
 * Erzeugt die herunterladbaren Marken-Dateien (Wortmarken-SVGs, transparente PNGs,
 * Profilbanner, "Made in layerling.com"-Badges und das Komplettpaket layerling-brand-kit.zip) direkt aus layerling-logo.svg.
 * Aufruf: node scripts/build-brand-kit.mjs
 */

const repositoryRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const assetsDir = resolve(repositoryRoot, "apps/web/public/assets/layerling");

const browser = findChromium(["CHROME_PATH"]);
if (!browser) {
  console.error("[brand-kit] Kein Chromium/Edge gefunden. Pfad ueber CHROME_PATH setzen.");
  process.exit(1);
}

const logoSvgPath = join(assetsDir, "layerling-logo.svg");
const logoSvg = readFileSync(logoSvgPath, "utf8");
const rects = [...logoSvg.matchAll(/<rect\b[^>]*\/>/g)].map((m) => m[0]);
if (rects.length === 0) {
  console.error(`[brand-kit] Keine <rect>-Elemente in ${logoSvgPath} gefunden.`);
  process.exit(1);
}

function buildWordmarkSvg(textColor, tldColor) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 365 80" width="365" height="80" role="img" aria-label="layerling.com">
  <title>layerling.com</title>
  <g transform="translate(8 8)">
    ${rects.join("\n    ")}
  </g>
  <text x="84" y="55" font-family="'Avenir Next', Avenir, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif" font-weight="800" letter-spacing="-1.6"><tspan font-size="48" fill="${textColor}">layerling</tspan><tspan font-size="26" font-weight="800" letter-spacing="-0.5" fill="${tldColor}">.com</tspan></text>
</svg>
`;
}

const wordmarkLightSvg = buildWordmarkSvg("#231a11", "#c96a08");
const wordmarkDarkSvg = buildWordmarkSvg("#fafaf9", "#ff9e2c");

writeFileSync(join(assetsDir, "layerling-wordmark-light.svg"), wordmarkLightSvg, "utf8");
writeFileSync(join(assetsDir, "layerling-wordmark-dark.svg"), wordmarkDarkSvg, "utf8");

const FONT_STACK = "'Avenir Next', Avenir, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif";

/** The mark in a square of `size`; on dark ground the base bar is light, or it would vanish. */
function markSvg(x, y, size, baseColor) {
  const bars = rects.map((rect) => rect.replace('fill="#4a2c07"', `fill="${baseColor}"`));
  return `<g transform="translate(${x} ${y}) scale(${size / 64})">
      ${bars.join("\n      ")}
    </g>`;
}

/** One line of text with a fixed width, so a substitute font cannot push it out of its place. */
function textSvg({ x, y, size, weight, spacing, width, fill, text }) {
  return `<text x="${x}" y="${y}" font-family="${FONT_STACK}" font-size="${size}" font-weight="${weight}" letter-spacing="${spacing}" textLength="${width}" lengthAdjust="spacingAndGlyphs" fill="${fill}">${text}</text>`;
}

const DARK_GROUND_BASE = "#d6c5b3";
const LIGHT_GROUND_BASE = "#4a2c07";

/*
 * MakerWorld shows a profile banner of 3000 x 405 px, cuts a little off at the top and bottom (keep 20 px free) and
 * puts the round avatar over its lower left corner (keep about 300 px free). The words sit a little right of the
 * middle, to balance the avatar.
 */
const BANNER_WIDTH = 3000;
const BANNER_HEIGHT = 405;

function buildBannerSvg({ stops, grid, pillFill, pillText, name, tagline, base }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BANNER_WIDTH} ${BANNER_HEIGHT}" width="${BANNER_WIDTH}" height="${BANNER_HEIGHT}">
  <defs>
    <linearGradient id="ground" gradientUnits="userSpaceOnUse" x1="648.75" y1="-648.75" x2="2351.25" y2="1053.75">
      <stop offset="0" stop-color="${stops[0]}"/><stop offset="0.55" stop-color="${stops[1]}"/><stop offset="1" stop-color="${stops[2]}"/>
    </linearGradient>
    <linearGradient id="fade"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.35" stop-color="#fff" stop-opacity="0.2"/><stop offset="1" stop-color="#fff" stop-opacity="0.9"/></linearGradient>
    <pattern id="grid" width="56" height="56" patternUnits="userSpaceOnUse"><path d="M0 0h56v2H2v54H0z" fill="${grid}"/></pattern>
    <mask id="gridFade"><rect width="${BANNER_WIDTH}" height="${BANNER_HEIGHT}" fill="url(#fade)"/></mask>
  </defs>
  <rect width="${BANNER_WIDTH}" height="${BANNER_HEIGHT}" fill="url(#ground)"/>
  <rect width="${BANNER_WIDTH}" height="${BANNER_HEIGHT}" fill="url(#grid)" mask="url(#gridFade)"/>
  <g opacity="0.22">
    <rect x="2732" y="160" width="180" height="20" rx="10" fill="#ffc93c"/>
    <rect x="2652" y="192" width="260" height="20" rx="10" fill="#ff9e2c"/>
    <rect x="2572" y="224" width="340" height="20" rx="10" fill="#ff5a47"/>
  </g>
  ${markSvg(1027, 90, 224, base)}
  <rect x="1306" y="72" width="280" height="50" rx="25" fill="${pillFill}"/>
  ${textSvg({ x: 1330, y: 106, size: 26, weight: 700, spacing: 2.08, width: 231.6, fill: pillText, text: "DESIGNED WITH" })}
  ${textSvg({ x: 1306, y: 252, size: 124, weight: 800, spacing: -3.72, width: 502.7, fill: name, text: "layerling" })}
  ${textSvg({ x: 1808.7, y: 252, size: 92, weight: 800, spacing: -3.72, width: 206, fill: "#e57a1f", text: ".com" })}
  ${textSvg({ x: 1306, y: 322, size: 40, weight: 500, spacing: 0.4, width: 806.4, fill: tagline, text: "Free &amp; open-source 3D CAD for 3D printing" })}
</svg>
`;
}

const banners = {
  "layerling-banner-makerworld-light": buildBannerSvg({
    stops: ["#fafaf9", "#f5efe6", "#fbe9d4"],
    grid: "rgba(160,120,70,0.08)",
    pillFill: "rgba(255,158,44,0.16)",
    pillText: "#9a4f0a",
    name: "#231a11",
    tagline: "#6c5a47",
    base: LIGHT_GROUND_BASE,
  }),
  "layerling-banner-makerworld-dark": buildBannerSvg({
    stops: ["#1b1714", "#261f1a", "#342419"],
    grid: "rgba(255,180,90,0.08)",
    pillFill: "rgba(255,158,44,0.2)",
    pillText: "#ffc93c",
    name: "#fafaf9",
    tagline: "#cbbba8",
    base: DARK_GROUND_BASE,
  }),
};

/* "Made in layerling.com" for the corner of a model photo: 400 x 120 units, 1200 x 360 px as PNG. */
function buildBadgeSvg({ pill, small, name, tld, base }) {
  const content = `${markSvg(28, 22, 76, base)}
    ${textSvg({ x: 126, y: 47, size: 20, weight: 700, spacing: 1.6, width: 97.5, fill: small, text: "MADE IN" })}
    ${textSvg({ x: 126, y: 88, size: 40, weight: 800, spacing: -0.8, width: 165.8, fill: name, text: "layerling" })}
    ${textSvg({ x: 291.8, y: 88, size: 31, weight: 800, spacing: -0.62, width: 71.9, fill: tld, text: ".com" })}`;
  // Without the frame the content takes the room the frame had.
  const body = pill
    ? `<rect x="3" y="3" width="394" height="114" rx="25" fill="${pill.fill}" fill-opacity="${pill.opacity}" stroke="${pill.stroke}" stroke-opacity="${pill.strokeOpacity}" stroke-width="2.7"/>
  <g>
    ${content}
  </g>`
    : `<g transform="translate(200 60) scale(1.14) translate(-199 -61)">
    ${content}
  </g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 120" width="400" height="120" role="img" aria-label="Made in layerling.com">
  <title>Made in layerling.com</title>
  ${body}
</svg>
`;
}

// "dark" and "light" name the badge itself: a dark badge goes on a bright photo, a light one on a dark photo.
const LIGHT_LETTERS = { small: "#ffc93c", name: "#ffffff", tld: "#ff9e2c", base: DARK_GROUND_BASE };
const DARK_LETTERS = { small: "#9a4f0a", name: "#231a11", tld: "#e57a1f", base: LIGHT_GROUND_BASE };
const badges = {
  "layerling-badge-made-in-dark": buildBadgeSvg({ ...LIGHT_LETTERS, pill: { fill: "#181411", opacity: 0.9, stroke: "#ffc93c", strokeOpacity: 0.45 } }),
  "layerling-badge-made-in-light": buildBadgeSvg({ ...DARK_LETTERS, pill: { fill: "#fafaf9", opacity: 0.95, stroke: "#4a2c07", strokeOpacity: 0.22 } }),
  "layerling-badge-made-in-plain-dark": buildBadgeSvg(DARK_LETTERS),
  "layerling-badge-made-in-plain-light": buildBadgeSvg(LIGHT_LETTERS),
};
for (const [name, svg] of Object.entries(badges)) writeFileSync(join(assetsDir, `${name}.svg`), svg, "utf8");

function runBrowser(args) {
  return new Promise((done) => {
    const child = spawn(browser, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", (error) => done({ status: 1, stderr: String(error) }));
    child.on("close", (status) => done({ status, stderr }));
  });
}

async function renderTransparentPng(svgContent, width, height, outPath) {
  const work = mkdtempSync(join(tmpdir(), "layerling-brand-"));
  try {
    const htmlPath = join(work, "render.html");
    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  html, body {
    margin: 0;
    padding: 0;
    width: ${width}px;
    height: ${height}px;
    background: transparent;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  svg {
    width: ${width}px;
    height: ${height}px;
    display: block;
  }
</style>
</head>
<body>${svgContent}</body>
</html>`;
    writeFileSync(htmlPath, html, "utf8");

    const res = await runBrowser([
      "--headless=new",
      "--disable-gpu",
      "--disable-extensions",
      "--no-first-run",
      "--disable-component-update",
      "--disable-background-networking",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      "--default-background-color=00000000",
      `--user-data-dir=${join(work, "profile")}`,
      `--window-size=${width},${height}`,
      `--screenshot=${outPath}`,
      pathToFileURL(htmlPath).href,
    ]);
    if (res.status !== 0 || !existsSync(outPath)) {
      console.error(`[brand-kit] Screenshot fehlgeschlagen fuer ${outPath}:`, res.stderr);
      process.exit(res.status ?? 1);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const jobs = [
  [logoSvg, 512, 512, "layerling-logo-512"],
  [logoSvg, 1024, 1024, "layerling-logo-1024"],
  [wordmarkLightSvg, 1460, 320, "layerling-wordmark-light"],
  [wordmarkDarkSvg, 1460, 320, "layerling-wordmark-dark"],
  ...Object.entries(banners).map(([name, svg]) => [svg, BANNER_WIDTH, BANNER_HEIGHT, name]),
  ...Object.entries(badges).map(([name, svg]) => [svg, 1200, 360, name]),
];
// Four browsers at a time: each picture starts its own, and most of the wait is the start.
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [svg, width, height, name] = job;
      await renderTransparentPng(svg, width, height, join(assetsDir, `${name}.png`));
    }
  }),
);

const readmeTxt = `layerling.com Brand Kit
=======================

Included files:
- layerling-logo.svg            Icon mark (vector, transparent background)
- layerling-logo-512.png        Icon mark (512x512 PNG, transparent)
- layerling-logo-1024.png       Icon mark (1024x1024 PNG, transparent)
- layerling-wordmark-light.svg  Icon + "layerling.com" for light backgrounds (vector)
- layerling-wordmark-light.png  Icon + "layerling.com" for light backgrounds (1460x320 PNG)
- layerling-wordmark-dark.svg   Icon + "layerling.com" for dark backgrounds (vector)
- layerling-wordmark-dark.png   Icon + "layerling.com" for dark backgrounds (1460x320 PNG)
- layerling-icon-512.png        App icon on solid dark tile (512x512 PNG)

Profile banners (3000x405 PNG, sized for MakerWorld):
- layerling-banner-makerworld-light.png
- layerling-banner-makerworld-dark.png

"Made in layerling.com" badges for the corner of a model photo
(1200x360 transparent PNG, and SVG):
- layerling-badge-made-in-dark         Dark frame, for bright or busy photos
- layerling-badge-made-in-light        Light frame, for dark photos
- layerling-badge-made-in-plain-dark   Dark lettering without a frame, for calm bright backgrounds
- layerling-badge-made-in-plain-light  Light lettering without a frame, for calm dark backgrounds
The SVGs use the fonts of your computer; the PNGs look the same everywhere.

Brand colors:
- Top layer (yellow):    #ffc93c
- Middle layer (orange): #ff9e2c
- Bottom layer (coral):  #ff5a47
- Base (dark brown):     #4a2c07
- Wordmark (light bg):   #231a11 (.com accent: #c96a08)
- Wordmark (dark bg):    #fafaf9 (.com accent: #ff9e2c)

Usage:
You are welcome to use these logos in articles, videos, tutorials, forum posts,
or project pages referring to layerling (https://layerling.com). The banners and
badges are free to use on your profile and with your models on MakerWorld,
Printables, YouTube and elsewhere. Please do not alter the proportions or
suggest official endorsement.
`;

const zipEntries = {
  "layerling-logo.svg": readFileSync(join(assetsDir, "layerling-logo.svg")),
  "layerling-logo-512.png": readFileSync(join(assetsDir, "layerling-logo-512.png")),
  "layerling-logo-1024.png": readFileSync(join(assetsDir, "layerling-logo-1024.png")),
  "layerling-wordmark-light.svg": readFileSync(join(assetsDir, "layerling-wordmark-light.svg")),
  "layerling-wordmark-light.png": readFileSync(join(assetsDir, "layerling-wordmark-light.png")),
  "layerling-wordmark-dark.svg": readFileSync(join(assetsDir, "layerling-wordmark-dark.svg")),
  "layerling-wordmark-dark.png": readFileSync(join(assetsDir, "layerling-wordmark-dark.png")),
  "layerling-icon-512.png": readFileSync(join(assetsDir, "layerling-icon-512.png")),
  ...Object.fromEntries(
    [
      ...Object.keys(banners).map((name) => `${name}.png`),
      ...Object.keys(badges).flatMap((name) => [`${name}.svg`, `${name}.png`]),
    ].map((file) => [file, readFileSync(join(assetsDir, file))]),
  ),
  "README.txt": Buffer.from(readmeTxt, "utf8"),
};

// A fixed date (local time, as the ZIP format stores it): the same files give the same archive, byte for byte.
const zipped = zipSync(zipEntries, { level: 9, mtime: new Date(2026, 0, 1) });
writeFileSync(join(assetsDir, "layerling-brand-kit.zip"), zipped);
console.log("[brand-kit] Fertig:", Object.keys(zipEntries).length, "Dateien in layerling-brand-kit.zip (", zipped.length, "Bytes)");
