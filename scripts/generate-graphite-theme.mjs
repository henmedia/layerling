#!/usr/bin/env node
/*
 * Builds apps/web/public/assets/theme/graphite-theme.css from globals.css and
 * the style sheets split off from it (GRAPHITE_SOURCES, in the order
 * layout.tsx loads them).
 * The app links it only while Graphite is selected (see appTheme.ts), so
 * nobody else downloads it.
 *
 * Graphite is the dark theme with neutral grey surfaces and text instead of
 * the warm brown and beige ones; the orange accents stay. Rather than a second
 * hand-kept copy of the dark theme, every colour declaration of globals.css is
 * repeated once, in the same order, under a selector that only matches in
 * Graphite and has exactly the specificity of the original (the extra
 * condition sits inside :where()). Because the copy is linked after
 * globals.css, each repeated declaration wins over its original and over
 * nothing else, so the cascade in Graphite is the cascade of the dark theme,
 * only with the warm neutrals turned grey. That also covers light-theme
 * colours the dark theme never overrides.
 *
 * It is written on every dev start, build and static export (predev, prebuild,
 * build-static-export.mjs), like the guide, and not kept in Git, so it can never
 * fall behind (Discussion #2470). While the dev server runs, a colour change
 * shows in Graphite after:  npm run theme:graphite
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const GRAPHITE = '[data-theme="dark"][data-palette="graphite"]';
const SILVER = '[data-theme="light"][data-palette="silver"]';
const DARK_PREFIX = 'html[data-theme="dark"]';
const LIGHT_PREFIX = 'html[data-theme="light"]';
const COLOR_PATTERN = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|rgba?\([^)]*\)/g;
const COLOR_PROPERTY = /^(?:--.+|color|background(?:-color|-image)?|border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?(?:-color)?|outline(?:-color)?|fill|stroke|box-shadow|text-shadow|filter|caret-color|accent-color|text-decoration(?:-color)?|column-rule(?:-color)?|stop-color|flood-color|lighting-color)$/;

/** HSL of an sRGB colour, h in degrees, s and l in 0..1. */
function toHsl(r, g, b) {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: h * 60, s, l };
}

/**
 * A warm neutral (brown, beige, cream, khaki) becomes a grey; anything else is
 * returned unchanged as null. Strong mid-light oranges and yellows are accents
 * and stay. Mid greys come out a little darker, so inactive text sits further
 * back than on the brown ground.
 */
export function graphiteGrey(r, g, b) {
  const { h, s, l } = toHsl(r, g, b);
  if (s < 0.02 || h < 10 || h > 60) return null;
  const paleBeige = l >= 0.74 && s < 0.75;
  const accent = s >= 0.5 && l >= 0.22 && l <= 0.85 && !paleBeige;
  if (accent) return null;
  let grey = l;
  if (grey < 0.35) grey += 0.035 * (1 - grey / 0.35);
  else if (grey <= 0.65) grey *= 0.88;
  const value = Math.round(grey * 255);
  return [value, value, value];
}

/**
 * Silver's version: the same, except that a dark, only moderately saturated brown (the ink of the light theme's
 * icons and text, rgb(90, 57, 23) and its kin) turns grey too; on a light ground it read as brown, not as an
 * accent. Dark oranges with strong saturation (the accent text, rgb(138, 74, 0)) stay.
 */
export function silverGrey(r, g, b) {
  const { h, s, l } = toHsl(r, g, b);
  if (s >= 0.02 && h >= 10 && h <= 60 && l < 0.3 && s < 0.75) {
    const value = Math.round(l * 255);
    return [value, value, value];
  }
  return graphiteGrey(r, g, b);
}

function hex(value) {
  return value.toString(16).padStart(2, "0");
}

export function graphiteColors(value, toGrey = graphiteGrey) {
  return value.replace(COLOR_PATTERN, (match) => {
    if (match.startsWith("#")) {
      let digits = match.slice(1);
      if (digits.length <= 4) digits = [...digits].map((digit) => digit + digit).join("");
      const [r, g, b] = [0, 2, 4].map((index) => parseInt(digits.slice(index, index + 2), 16));
      const grey = toGrey(r, g, b);
      return grey ? `#${grey.map(hex).join("")}${digits.slice(6, 8)}` : match;
    }
    const parts = match.slice(match.indexOf("(") + 1, -1).split(",").map((part) => part.trim());
    if (parts.length < 3 || parts.slice(0, 3).some((part) => !/^[0-9.]+$/.test(part))) return match;
    const grey = toGrey(Number(parts[0]), Number(parts[1]), Number(parts[2]));
    if (!grey) return match;
    return parts.length === 4 ? `rgba(${grey.join(", ")}, ${parts[3]})` : `rgb(${grey.join(", ")})`;
  });
}

/** The same selector, matching only in Graphite, with unchanged specificity. */
export function graphiteSelector(selector) {
  if (selector.startsWith(DARK_PREFIX)) {
    return `${DARK_PREFIX}:where([data-palette="graphite"])${selector.slice(DARK_PREFIX.length)}`;
  }
  const root = /^(:root|html)(?=$|[\s.#[:>+~])/.exec(selector);
  if (root) return `${root[1]}:where(${GRAPHITE})${selector.slice(root[1].length)}`;
  return `:where(html${GRAPHITE}) ${selector}`;
}

/** The same selector, matching only in Silver (neutral light), with unchanged specificity. */
export function silverSelector(selector) {
  if (selector.startsWith(LIGHT_PREFIX)) {
    return `${LIGHT_PREFIX}:where([data-palette="silver"])${selector.slice(LIGHT_PREFIX.length)}`;
  }
  const root = /^(:root|html)(?=$|[\s.#[:>+~])/.exec(selector);
  if (root) return `${root[1]}:where(${SILVER})${selector.slice(root[1].length)}`;
  return `:where(html${SILVER}) ${selector}`;
}

function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, "");
}

function skipCommentOrString(css, cursor) {
  if (css.startsWith("/*", cursor)) {
    const end = css.indexOf("*/", cursor + 2);
    return end < 0 ? css.length : end + 2;
  }
  const quote = css[cursor];
  if (quote === '"' || quote === "'") {
    let i = cursor + 1;
    while (i < css.length) {
      if (css[i] === "\\") i += 2;
      else if (css[i] === quote) return i + 1;
      else i += 1;
    }
    return css.length;
  }
  return -1;
}

/** Top-level blocks of a stylesheet: [prelude, body] pairs. */
function blocks(css) {
  const result = [];
  let index = 0;
  while (index < css.length) {
    let open = -1;
    let scan = index;
    while (scan < css.length) {
      const next = skipCommentOrString(css, scan);
      if (next >= 0) {
        scan = next;
        continue;
      }
      if (css[scan] === "{") {
        open = scan;
        break;
      }
      scan += 1;
    }
    if (open < 0) break;
    const prelude = stripComments(css.slice(index, open)).trim();
    let depth = 1;
    let cursor = open + 1;
    while (depth > 0 && cursor < css.length) {
      const next = skipCommentOrString(css, cursor);
      if (next >= 0) {
        cursor = next;
        continue;
      }
      if (css[cursor] === "{") depth += 1;
      else if (css[cursor] === "}") depth -= 1;
      cursor += 1;
    }
    result.push([prelude, css.slice(open + 1, depth === 0 ? cursor - 1 : cursor)]);
    index = cursor;
  }
  return result;
}

function splitSelectors(prelude) {
  const selectors = [];
  let depth = 0;
  let current = "";
  for (const character of prelude) {
    if (character === "(" || character === "[") depth += 1;
    if (character === ")" || character === "]") depth -= 1;
    if (character === "," && depth === 0) {
      selectors.push(current.trim());
      current = "";
    } else {
      current += character;
    }
  }
  if (current.trim()) selectors.push(current.trim());
  return selectors;
}

function declarations(body) {
  const result = [];
  let depth = 0;
  let current = "";
  for (const character of stripComments(body)) {
    if (character === "(") depth += 1;
    if (character === ")") depth -= 1;
    if (character === ";" && depth === 0) {
      result.push(current.trim());
      current = "";
    } else {
      current += character;
    }
  }
  if (current.trim()) result.push(current.trim());
  return result
    .filter((declaration) => declaration.includes(":"))
    .map((declaration) => {
      const colon = declaration.indexOf(":");
      return [declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim()];
    });
}

/** White space across lines, as in a selector or value written over several lines, becomes one space. */
function oneLine(text) {
  return text.replace(/\s*\n\s*/g, " ");
}

/**
 * The repeated rules, written without the indents and line breaks of a hand-kept sheet: only the browser reads the
 * file, and every rule repeats a long selector (Antigravity).
 */
function transform(css, excludedPrefix = LIGHT_PREFIX, rewriteSelector = graphiteSelector, toGrey = graphiteGrey) {
  const out = [];
  for (const [prelude, body] of blocks(css)) {
    if (prelude.startsWith("@media") || prelude.startsWith("@supports") || prelude.startsWith("@container")) {
      const inner = transform(body, excludedPrefix, rewriteSelector, toGrey);
      if (inner.length) out.push(`${oneLine(prelude)}{${inner.join("")}}`);
      continue;
    }
    if (prelude.startsWith("@")) continue;
    const selectors = splitSelectors(prelude).filter((selector) => !selector.startsWith(excludedPrefix));
    if (!selectors.length) continue;
    const kept = declarations(body).filter(([property, value]) => {
      COLOR_PATTERN.lastIndex = 0;
      return COLOR_PROPERTY.test(property) || COLOR_PATTERN.test(value);
    });
    if (!kept.length) continue;
    out.push(
      `${selectors.map((selector) => rewriteSelector(oneLine(selector))).join(",")}{`
      + kept.map(([property, value]) => `${property}:${oneLine(graphiteColors(value, toGrey))}`).join(";")
      + "}",
    );
  }
  return out;
}

/*
 * Deliberate differences from the dark/light themes, after the repeated rules: the
 * tool group tiles lose their faint group tint (on grey it read as brown under
 * the orange groups); the coloured group borders stay.
 */
const EXTRAS = `:where(html${GRAPHITE}) .toolbar-section-tools,:where(html${GRAPHITE}) .toolbar-section .action-buttons{background:var(--toolbar-tile)}`;
const SILVER_EXTRAS = `:where(html${SILVER}) .toolbar-section-tools,:where(html${SILVER}) .toolbar-section .action-buttons{background:var(--toolbar-tile)}`;

export function graphiteThemeCss(sourceCss) {
  return [
    "/*",
    " * Generated by scripts/generate-graphite-theme.mjs from globals.css and the",
    " * sheets split off from it on every dev start, build and export - do not",
    " * edit by hand; it is not kept in Git.",
    " */",
    transform(sourceCss, LIGHT_PREFIX, graphiteSelector).join("\n"),
    EXTRAS,
    "",
  ].join("\n");
}

export function silverThemeCss(sourceCss) {
  return [
    "/*",
    " * Generated by scripts/generate-graphite-theme.mjs from globals.css and the",
    " * sheets split off from it on every dev start, build and export - do not",
    " * edit by hand; it is not kept in Git.",
    " */",
    transform(sourceCss, DARK_PREFIX, silverSelector, silverGrey).join("\n"),
    SILVER_EXTRAS,
    "",
  ].join("\n");
}

/** The style sheets the app loads, in the order layout.tsx imports them. */
export const GRAPHITE_SOURCES = ["apps/web/src/app/globals.css", "apps/web/src/app/dashboard.css", "apps/web/src/app/historyView.css", "apps/web/src/app/notes.css", "apps/web/src/app/tape.css", "apps/web/src/app/myShapes.css", "apps/web/src/app/shapeLibrary.css", "apps/web/src/app/attachments.css", "apps/web/src/app/viewCube.css", "apps/web/src/app/secondView.css", "apps/web/src/app/viewScrollbars.css", "apps/web/src/app/shortcuts.css", "apps/web/src/app/ribbonButtons.css", "apps/web/src/app/sketchImage.css", "apps/web/src/app/sketchLock.css", "apps/web/src/app/dashboardSelect.css", "apps/web/src/app/focusMode.css", "apps/web/src/app/fileBackups.css", "apps/web/src/app/drawingDimensions.css"];
export const GRAPHITE_TARGET = "apps/web/public/assets/theme/graphite-theme.css";
export const SILVER_TARGET = "apps/web/public/assets/theme/silver-theme.css";

/** The app's style sheets as one text, in the order they apply. */
export function readGraphiteSources(root) {
  return GRAPHITE_SOURCES.map((source) => readFileSync(path.join(root, source), "utf8")).join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const sources = readGraphiteSources(root);
  mkdirSync(path.dirname(path.join(root, GRAPHITE_TARGET)), { recursive: true });
  writeFileSync(path.join(root, GRAPHITE_TARGET), graphiteThemeCss(sources));
  console.log(`Wrote ${GRAPHITE_TARGET}`);
  writeFileSync(path.join(root, SILVER_TARGET), silverThemeCss(sources));
  console.log(`Wrote ${SILVER_TARGET}`);
}
