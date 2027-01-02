import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isMainScript } from "./is-main-script.mjs";
import { TOOL_CARDS } from "../apps/web/src/lib/toolCards.ts";
import { shownVersion } from "../apps/web/src/lib/shownVersion.mjs";
import {
  SHAPE_LIBRARY_SECTIONS,
  SHAPE_LIBRARY_SECTION_LABELS,
  shapeLibraryIcon,
  shapeLibraryLabelKey,
} from "../apps/web/src/lib/shapeLibraryData.ts";

// Builds the user guide: plain static pages from docs/guide/<language>/*.md,
// written into apps/web/public so the export carries them next to the program.
//
// The wording of buttons is never typed into a chapter. {{ui:key}} pulls it
// from the interface's own catalogue, so renaming a button renames it in the
// guide too, and a key that no longer exists stops the build instead of
// leaving a stale name behind. Numbers the program decides by work the same
// way: {{value:NAME}} reads NAME from apps/web/src/lib/roundness.ts and
// writes it as the language writes numbers (0,005 / 0.005).
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const guideSource = join(root, "docs", "guide");
const publicDirectory = join(root, "apps", "web", "public");
const SITE = "https://layerling.com";

// The languages and what the guide needs to know about each one live in
// apps/web/src/lib/languages.ts (shared with the interface) and
// apps/web/src/lib/guideLanguageTexts.ts (build-only guide chrome strings).
const registry = await import(pathToFileURL(join(root, "apps", "web", "src", "lib", "languages.ts")).href);
const guideTexts = await import(pathToFileURL(join(root, "apps", "web", "src", "lib", "guideLanguageTexts.ts")).href);
export const LANGUAGE_CODES = registry.LANGUAGES;
export const LANGUAGE_INFO = registry.LANGUAGE_INFO;
export const GUIDE_LANGUAGE_TEXTS = guideTexts.GUIDE_LANGUAGE_TEXTS;

/** What a guide page needs of a language: its folder, tag, quotes and community, and the words of the page, English where the language has not written them. */
export const GUIDE_LANGUAGES = Object.fromEntries(
  LANGUAGE_CODES.map((code) => {
    const info = LANGUAGE_INFO[code];
    return [code, { dir: info.guideDir, htmlLang: info.htmlLang, quotes: info.quotes, ...GUIDE_LANGUAGE_TEXTS.en, ...GUIDE_LANGUAGE_TEXTS[code] }];
  }),
);

/** Languages written right to left; their guide pages get dir="rtl". */
const RTL_LANGUAGES = new Set(["ar", "fa", "he", "ur"]);

/** KEY=VALUE lines of an env file; comments and empty lines are skipped. */
export function parseEnv(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (match) values[match[1]] = match[2].replace(/^"(.*)"$/, "$1");
  }
  return values;
}

async function readEnvironment() {
  let file = {};
  try {
    file = parseEnv(await readFile(join(root, "apps", "web", ".env.local"), "utf8"));
  } catch {
    // no local settings: the guide then shows only what every installation has
  }
  return { ...file, ...process.env };
}

const PRINTER_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/></svg>';

/** The link to the whole guide for printing, with a printer in front: in the chapter list and on the overview. */
function printLink(strings, className = "") {
  return `<p class="print-link${className ? ` ${className}` : ""}"><a href="/${strings.dir}/${PRINT_ALL_PAGE}">${PRINTER_ICON}<span>${escapeHtml(strings.printAll)}</span></a></p>`;
}

/** The page with every chapter in a row, for printing; one in each guide folder. */
export const PRINT_ALL_PAGE = "print-all.html";

const SOURCE_CODE = "https://github.com/henmedia/layerling";

/**
 * Where this installation's donation links lead, or "" when it has none. Same rule as the program: an address of the
 * operator's own wins, otherwise the project's support page, unless NEXT_PUBLIC_SUPPORT_HINT=off. The project's page
 * and a page of the installation's own are told the language.
 */
export function supportUrl(environment, language) {
  const own = environment.NEXT_PUBLIC_SPONSOR_URL?.trim();
  const off = environment.NEXT_PUBLIC_SUPPORT_HINT?.trim().toLowerCase() === "off";
  const url = own || (off ? "" : "https://layerling.com/support.html");
  if (!url || (own && !url.startsWith("/"))) return url;
  return `${url}${url.includes("?") ? "&" : "?"}lang=${language}`;
}

const FACEBOOK_GROUP = "https://www.facebook.com/groups/1652302960025098/";

const HEART_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';

/**
 * The footer of the start page, for the guide's pages: the same links in the same order (AppFooter.tsx), from the same
 * settings (apps/web/.env.local), so an installation shows its own legal notice and privacy policy here too. Entries
 * that are not set are left out, and so are those only the running program has (announcement, welcome, update notice).
 * The addresses start with "/", so they hold from any folder.
 */
export function renderFooter({ language, messages, environment, version, chapterSlugs = {} }) {
  const link = (href, label, extra = "") => `<a href="${escapeHtml(href)}"${extra}>${escapeHtml(label)}</a>`;
  const external = ' rel="noopener"';
  const title = (key) => (messages[key] ? ` title="${escapeHtml(messages[key])}"` : "");
  const info = LANGUAGE_INFO[language];
  const guide = `/${info.guideDir}`;
  const left = [];
  const sponsorUrl = supportUrl(environment, language);
  if (sponsorUrl) {
    const label = environment.NEXT_PUBLIC_SPONSOR_LABEL?.trim() || messages["dashboard.sponsor"];
    left.push(`<a class="sponsor" href="${escapeHtml(sponsorUrl)}"${external}>${HEART_ICON}${escapeHtml(label)}</a>`);
  }
  left.push(link(`${guide}/index.html`, messages["dashboard.userGuide"]));
  left.push(link(`${guide}/${chapterSlugs.shortcuts ?? "shortcuts"}.html`, messages["dashboard.shortcutsLink"]));
  left.push(link(`${guide}/${chapterSlugs.faq ?? "faq"}.html`, messages["dashboard.faq"]));
  left.push(link(info.communityUrl, messages["dashboard.forum"], external));
  if (info.discord) left.push(link(info.discord.url, "Discord", `${external} title="${escapeHtml(info.discord.hint)}"`));
  left.push(link(FACEBOOK_GROUP, "Facebook", `${external}${title("dashboard.facebookGroup")}`));
  left.push(link(`/pdfs.html?lang=${language}`, "PDFs", ` target="_blank"${external}${title("dashboard.pdfsLink")}`));
  left.push(link(`/logos.html?lang=${language}`, "Logos", title("dashboard.logosLink")));
  const right = [
    link(`${SOURCE_CODE}/blob/main/${info.readme}`, "GitHub", `${external}${title("dashboard.projectOnGitHub")}`),
    link("/#whats-new", messages["whatsNew.footerLink"]),
    link(`${SOURCE_CODE}/releases`, (messages["dashboard.releaseNotes"] ?? "").replace("{version}", shownVersion(version)), `${external}${title("dashboard.releaseNotesTitle")}`),
  ];
  const legal = [];
  const imprintUrl = environment.NEXT_PUBLIC_IMPRINT_URL?.trim();
  if (imprintUrl) legal.push(link(imprintUrl, environment.NEXT_PUBLIC_IMPRINT_LABEL?.trim() || info.legal.imprint));
  const privacyUrl = environment.NEXT_PUBLIC_PRIVACY_URL?.trim();
  if (privacyUrl) legal.push(link(privacyUrl, environment.NEXT_PUBLIC_PRIVACY_LABEL?.trim() || info.legal.privacy));
  if (messages["footer.trademark"]) legal.push(`<span>${escapeHtml(messages["footer.trademark"])}</span>`);
  const dots = (items) => items.join('<span class="dot" aria-hidden="true">&middot;</span>');
  const trademark = legal.length ? `<p class="trademark">${dots(legal)}</p>` : "";
  return `<footer class="site-footer"><div>${dots(left)}</div><div>${dots(right)}</div>${trademark}</footer>`;
}

const HTML_ESCAPE = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };

export function escapeHtml(text) {
  return /[&<>"]/.test(text) ? text.replace(/[&<>"]/g, (ch) => HTML_ESCAPE[ch]) : text;
}

/**
 * Cyrillic has no letters of its own in an id, and the rule below drops what it
 * cannot keep: a Russian heading would leave an empty id, and every heading of a
 * chapter would share it. The letters are spelled out instead, the way the old
 * branch wrote them, so the ids of the Russian guide do not change.
 */
const CYRILLIC_TRANSLITERATION = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i",
  й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t",
  у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y",
  ь: "", э: "e", ю: "yu", я: "ya", є: "ye", і: "i", ї: "yi", ґ: "g",
};

export function slugify(text) {
  return text
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/č/g, "c").replace(/š/g, "s").replace(/ž/g, "z").replace(/đ/g, "d").replace(/ł/g, "l")
    // Cyrillic is spelled out first - the accent stripping below would take the
    // breve off "й" and leave "и", which would spell "Настройки" as "nastroiki"
    // and move the id a Russian heading already had.
    .replace(/[а-яёєіїґ]/g, (letter) => CYRILLIC_TRANSLITERATION[letter] ?? letter)
    // Other accents lose their mark, so Dutch "geïmporteerde" reads "geimporteerde", not "ge-mporteerde".
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Width and height of a PNG file, read from its IHDR chunk; null if unreadable. */
export function pngSize(buffer) {
  if (buffer.length < 24 || buffer.readUInt32BE(0) !== 0x89504e47 || buffer.readUInt32BE(4) !== 0x0d0a1a0a) return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

/** Width and height of a WebP file, read from its header; null if unreadable. */
export function webpSize(buffer) {
  if (buffer.length < 30 || buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WEBP") return null;
  const kind = buffer.toString("ascii", 12, 16);
  if (kind === "VP8 ") return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
  if (kind === "VP8L") {
    const bits = buffer.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (kind === "VP8X") return { width: buffer.readUIntLE(24, 3) + 1, height: buffer.readUIntLE(27, 3) + 1 };
  return null;
}

/** Splits the leading "key: value" block off a chapter. */
export function parseFrontMatter(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
  if (!match) return { meta: {}, body: source };
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (pair) meta[pair[1]] = pair[2].trim().replace(/^"(.*)"$/, "$1");
  }
  return { meta, body: source.slice(match[0].length) };
}

/**
 * Inline text. `context.messages` resolves {{ui:key}}, `context.values`
 * {{value:NAME}}, `context.language` sets
 * the quotation marks, `context.references` (optional) collects what was used.
 */
const NUMBER_FORMAT_CACHE = new Map();
function numberFormatFor(language) {
  const locale = LANGUAGE_INFO[language].numberLocale;
  let format = NUMBER_FORMAT_CACHE.get(locale);
  if (!format) {
    format = new Intl.NumberFormat(locale, { maximumFractionDigits: 6, useGrouping: false });
    NUMBER_FORMAT_CACHE.set(locale, format);
  }
  return format;
}

export function renderInline(text, context) {
  const spans = [];
  let work = text;
  if (work.includes("`")) {
    work = work.replace(/`([^`]+)`/g, (_, code) => {
      spans.push(`<code>${escapeHtml(code)}</code>`);
      return `\u0000${spans.length - 1}\u0000`;
    });
  }
  // {{icon:NAME}} is the picture a button of the program shows (#2297), drawn as the program draws it (readGuideIcons).
  if (work.includes("{{icon:")) {
    work = work.replace(/\{\{icon:([\w-]+)\}\}/g, (_, name) => {
      const svg = context.icons?.[name];
      if (!svg) throw new Error(`Unknown icon {{icon:${name}}}`);
      spans.push(`<span class="ui-icon">${svg}</span>`);
      return `\u0000${spans.length - 1}\u0000`;
    });
  }
  work = escapeHtml(work);
  // {{ui:key|10}} fills the {count} of a sentence that counts something, so "{count} grid steps" reads "10 grid steps".
  if (work.includes("{{ui:")) {
    // A card's title names its tool on its own, so it goes without the quotation marks a name in a sentence gets.
    const [open, close] = context.bareNames ? ["", ""] : GUIDE_LANGUAGES[context.language].quotes;
    work = work.replace(/\{\{ui:([A-Za-z0-9_.-]+)(?:\|(\d+))?\}\}/g, (_, key, count) => {
      const label = context.messages?.[key];
      context.references?.uiKeys.add(key);
      if (label === undefined) throw new Error(`Unknown interface text {{ui:${key}}}`);
      // Without a number a count in brackets is left out ("Show earlier versions ({count})" is a button whose
      // number changes); any other {count} needs its number, or the page would print the placeholder.
      const written = (count === undefined ? label.replace(/\s*[(（]\{count\}[)）]/g, "") : label).replace(/\{count\}/g, count ?? "{count}");
      if (written.includes("{count}")) throw new Error(`{{ui:${key}}} needs a number: {{ui:${key}|10}}`);
      // Hint and note entries are full explanatory sentences reused from the interface texts, not button names (#3043).
      if (/(?:Hint|Note)$/.test(key)) return escapeHtml(written);
      return `<strong class="ui">${open}${escapeHtml(written)}${close}</strong>`;
    });
  }
  if (work.includes("{{value:")) {
    work = work.replace(/\{\{value:([A-Za-z0-9_]+)\}\}/g, (_, name) => {
      const value = context.values?.[name];
      if (typeof value !== "number") throw new Error(`Unknown value {{value:${name}}}`);
      return numberFormatFor(context.language).format(value);
    });
  }
  // "+" joins keys, so [[Ctrl+K]] is two; on its own, [[+]] is the plus key.
  // A combination such as [[Ctrl]]+[[S]] keeps its left-to-right order on a right-to-left page too.
  if (work.includes("[[")) {
    const kbd = (keys) => keys.trim() === "+" ? "<kbd>+</kbd>" : keys.split("+").map((key) => `<kbd>${key.trim()}</kbd>`).join("+");
    work = work.replace(/\[\[([^\]]+)\]\](?:\+\[\[([^\]]+)\]\])*/g, (combo) => {
      const parts = [...combo.matchAll(/\[\[([^\]]+)\]\]/g)].map((match) => kbd(match[1]));
      const html = parts.join("+");
      return parts.length > 1 || /<\/kbd>\+<kbd>/.test(html) ? `<span dir="ltr">${html}</span>` : html;
    });
  }
  if (work.includes("](")) {
    work = work.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, target) => {
      // chapter:slug is a chapter, chapter:slug#heading-id one of its sections (the FAQ points into the chapters).
      const chapter = /^chapter:([\w-]+)(#[\w-]+)?$/.exec(target);
      if (chapter) {
        context.references?.chapters.add(chapter[1]);
        if (chapter[2]) context.references?.sections?.add(`${chapter[1]}${chapter[2]}`);
        // An English chapter shown in a language that has not translated it names the other chapters in English: the
        // link goes to that chapter under the language's own name (its headings answer to the English ids as well).
        const slug = context.chapterSlug?.(chapter[1]) ?? chapter[1];
        return `<a href="/${GUIDE_LANGUAGES[context.language].dir}/${slug}.html${chapter[2] ?? ""}">${label}</a>`;
      }
      // "support:" is this installation's donation page; a paragraph with it is left out where there is none.
      if (target === "support:") return `<a href="${escapeHtml(supportUrl(context.environment ?? {}, context.language))}" rel="noopener">${label}</a>`;
      const external = /^https?:\/\//.test(target);
      // A printable PDF opens beside the guide, as it does from the program.
      const pdf = external && /\.pdf$/i.test(target);
      return `<a href="${target}"${pdf ? ' target="_blank"' : ""}${external ? ' rel="noopener"' : ""}>${label}</a>`;
    });
  }
  if (work.includes("*")) {
    work = work.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  }
  return spans.length ? work.replace(/\u0000(\d+)\u0000/g, (_, index) => spans[Number(index)]) : work;
}

function renderTable(rows, context) {
  const cells = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
  const head = cells(rows[0]);
  const body = rows.slice(2).map(cells);
  const cell = (tag, value) => `<${tag}>${renderInline(value, context)}</${tag}>`;
  return `<div class="table-scroll"><table><thead><tr>${head.map((value) => cell("th", value)).join("")}</tr></thead><tbody>${body
    .map((row) => `<tr>${row.map((value) => cell("td", value)).join("")}</tr>`)
    .join("")}</tbody></table></div>`;
}

/**
 * A card: one tool, or one thing to do, with what to do one step to a line (#1322).
 *
 *     ::: icon=line {{ui:sketch.line}} | [[1]]
 *     = Draws straight lines from point to point.
 *     Click points one after another.
 *     => The length and angle of the new line show at the pointer.
 *     > A tip that belongs to this tool.
 *     :::
 *
 * The head is the title, after `icon=NAME` the picture the toolbar shows for that tool (the names of
 * sketchReferenceIcons in SecondaryToolbar.tsx, handed in as `context.toolIcons`), and after a bar
 * what goes on the right, such as its key. An optional leading `= ` line gives a one-sentence summary
 * shown under the title and used for the tool's hover card. Every other line of the body is one step;
 * `=>` marks what happens then, `>` a tip. A line indented by two spaces carries on the one above it.
 */
export function renderCard(head, body, context) {
  const parts = /^:::\s*(?:icon=([\w-]+)\s+)?(.+?)\s*$/.exec(head);
  if (!parts) throw new Error(`A card needs a title: "${head}"`);
  const [, icon, heading] = parts;
  const [title, aside] = heading.split(/\s+\|\s+/);
  let picture = "";
  if (icon) {
    const file = context.toolIcons?.[icon];
    if (!file) throw new Error(`Unknown tool picture icon=${icon}`);
    picture = `<span class="card-icon"><img src="/assets/editor/${file}" alt="" width="30" height="30" loading="lazy"></span>`;
  }
  let lead = "";
  const items = [];
  for (const line of body) {
    if (!line.trim()) continue;
    if (/^ {2,}\S/.test(line)) {
      if (items.length) {
        items[items.length - 1].text += ` ${line.trim()}`;
        continue;
      }
      if (lead) {
        lead += ` ${line.trim()}`;
        continue;
      }
    }
    const text = line.trim();
    const result = /^=>\s*(.*)$/.exec(text);
    const tip = /^>\s?(.*)$/.exec(text);
    const summary = !result && !lead && !items.length ? /^=\s+(.*)$/.exec(text) : null;
    if (summary) {
      lead = summary[1];
      continue;
    }
    items.push(result ? { kind: "result", text: result[1] } : tip ? { kind: "tip", text: tip[1] } : { kind: "step", text: text.replace(/^[-*]\s+/, "") });
  }
  if (!items.length && !lead) throw new Error(`The card "${head}" is empty`);
  const leadHtml = lead ? `<p class="card-lead">${renderInline(lead, context)}</p>` : "";
  const steps = items.length ? `<ul class="card-steps">${items.map((item) => `<li class="${item.kind}">${renderInline(item.text, context)}</li>`).join("")}</ul>` : "";
  const keys = aside ? `<span class="card-keys">${renderInline(aside, context)}</span>` : "";
  return `<div class="tool-card${icon ? "" : " no-icon"}"><div class="card-head">${picture}<span class="card-title">${renderInline(title, { ...context, bareNames: true })}</span>${keys}</div>${leadHtml}${steps}</div>`;
}

/**
 * Block level. Understands headings, paragraphs, lists, block quotes (used for
 * tips), tables, fenced code, rules and pictures written as ![text](shot:name),
 * or ![text](still:name) for one taken by hand that no scene retakes (a window
 * outside layerling, say), and cards between ::: lines (see renderCard).
 * Returns the HTML and the h2 headings for the page's own table of contents.
 */
/** Unique heading ids from pre-parsed heading entries; a repeated id becomes "" so renderBlocks falls back to English. */
function headingIdsFromEntries(entries) {
  const seen = new Set();
  return entries.map((entry) => {
    if (seen.has(entry.id)) return "";
    seen.add(entry.id);
    return entry.id;
  });
}

/** The ids the headings of a chapter get, in order: what slugify makes of each, outside code blocks. */
export function headingIds(markdown) {
  return headingIdsFromEntries(headingEntries(markdown));
}

/** The headings of a chapter in order, each with its id and level. */
function headingEntries(markdown) {
  const entries = [];
  let inCode = false;
  for (const line of markdown.replace(/\r\n/g, "\n").split("\n")) {
    if (/^```/.test(line)) inCode = !inCode;
    const heading = !inCode && /^(#{1,3}) (.+)$/.exec(line);
    if (heading) entries.push({ id: slugify(heading[2]), level: heading[1].length });
  }
  return entries;
}

/** Pair translated and English pre-parsed heading entries in section order. */
function englishHeadingPairsFromEntries(own, theirs) {
  const pairs = own.map(() => []);
  const positions = (entries, level) => entries.flatMap((entry, position) => (entry.level === level ? [position] : []));
  const children = (entries, position) => {
    const found = [];
    for (let next = position + 1; next < entries.length && entries[next].level > 2; next += 1) if (entries[next].level === 3) found.push(next);
    return found;
  };
  const titles = [positions(own, 1), positions(theirs, 1)];
  if (titles[0].length === titles[1].length) titles[0].forEach((position, index) => pairs[position].push(theirs[titles[1][index]].id));
  const sections = [positions(own, 2), positions(theirs, 2)];
  if (sections[0].length !== sections[1].length) return pairs;
  sections[0].forEach((position, index) => {
    const englishSection = sections[1][index];
    pairs[position].push(theirs[englishSection].id);
    const mine = children(own, position);
    const matching = children(theirs, englishSection);
    if (mine.length === matching.length) mine.forEach((child, childIndex) => pairs[child].push(theirs[matching[childIndex]].id));
    else matching.forEach((child) => pairs[position].push(theirs[child].id));
  });
  return pairs;
}

/**
 * For each heading of a translated chapter, the ids of the English headings it stands for (often none): titles
 * and sections are paired in order when the chapter has as many of them as the English one, and the sub-headings
 * of a paired section likewise. Where a translated section has fewer or more sub-headings, the English ones point
 * at the section itself, so a help link lands at least there instead of at the top of the chapter.
 */
export function englishHeadingPairs(translated, english) {
  return englishHeadingPairsFromEntries(headingEntries(translated), headingEntries(english));
}

/**
 * The id of a heading whose own text gives none - an Arabic heading loses every letter in slugify.
 * It takes the id of the English heading it stands for (englishHeadingPairs), so links that use the
 * English anchor still land; otherwise a numbered one.
 */
function fallbackHeadingId(context, position) {
  return context.englishHeadingIds?.[position]?.[0] || `section-${position + 1}`;
}

/**
 * The ids headings had before they were renamed, by the id they have now. They stay as second anchors, so links given
 * out earlier still land.
 */
const FORMER_HEADING_IDS = {
  "antigravity": ["gemini-antigravity", "gemini-y-antigravity", "gemini-e-antigravity", "gemini-i-antigravity"],
  "ribbon-size-and-buttons": ["appearance-buttons-in-the-ribbon"],
  "controls-selecting-and-moving": ["appearance-selecting-and-moving"],
  "appearance-theme-and-view-cube": ["appearance-theme-toolbar-and-view-cube"],
  "pas-nastroju-velikost-a-tlacitka": ["vzhled-tlacitka-na-pasu-nastroju"],
  "ovladani-vyber-a-presouvani": ["vzhled-vyber-a-presouvani"],
  "vzhled-motiv-a-krychle": ["vzhled-motiv-pas-nastroju-a-krychle"],
  "band-st-rrelse-og-knapper": ["udseende-knapper-i-bandet"],
  "betjening-markering-og-flytning": ["udseende-markering-og-flytning"],
  "udseende-tema-og-visningskube": ["udseende-tema-v-rkt-jsbj-lke-og-visningskube"],
  "menueband-groesse-und-knoepfe": ["darstellung-knoepfe-im-menueband"],
  "bedienung-auswaehlen-und-verschieben": ["darstellung-auswaehlen-und-verschieben"],
  "darstellung-thema-und-ansichtswuerfel": ["darstellung-thema-leiste-und-ansichtswuerfel"],
  "cinta-tamano-y-botones": ["aspecto-botones-de-la-cinta"],
  "controles-seleccionar-y-mover": ["aspecto-seleccionar-y-mover"],
  "aspecto-tema-y-cubo-de-vista": ["aspecto-tema-barra-de-herramientas-y-cubo-de-vista"],
  "ruban-taille-et-boutons": ["apparence-boutons-du-ruban"],
  "commandes-selectionner-et-deplacer": ["apparence-selectionner-et-deplacer"],
  "apparence-theme-et-cube-de-vue": ["apparence-theme-barre-d-outils-et-cube-de-vue"],
  "szalag-meret-es-gombok": ["megjelenes-gombok-a-szalagon"],
  "kezeles-kijeloeles-es-mozgatas": ["megjelenes-kijeloeles-es-mozgatas"],
  "megjelenes-tema-es-nezetkocka": ["megjelenes-tema-szalag-es-nezetkocka"],
  "barra-dimensione-e-pulsanti": ["aspetto-pulsanti-della-barra-multifunzione"],
  "comandi-selezione-e-spostamento": ["aspetto-selezione-e-spostamento"],
  "aspetto-tema-e-cubo-di-visualizzazione": ["aspetto-tema-barra-degli-strumenti-e-cubo-di-visualizzazione"],
  "lint-grootte-en-knoppen": ["weergave-knoppen-in-het-lint"],
  "bediening-selecteren-en-verplaatsen": ["weergave-selecteren-en-verplaatsen"],
  "weergave-thema-en-kubus": ["weergave-thema-werkbalk-en-kubus"],
  "wstazka-rozmiar-i-przyciski": ["wyglad-przyciski-na-wstazce"],
  "sterowanie-zaznaczanie-i-przesuwanie": ["wyglad-zaznaczanie-i-przesuwanie"],
  "wyglad-motyw-i-kostka-widoku": ["wyglad-motyw-pasek-narzedzi-i-kostka-widoku"],
  "faixa-de-ferramentas-tamanho-e-botoes": ["aspeto-botoes-da-faixa-de-ferramentas"],
  "controlos-selecionar-e-mover": ["aspeto-selecionar-e-mover"],
  "aspeto-tema-e-cubo-de-vistas": ["aspeto-tema-faixa-de-ferramentas-e-cubo-de-vistas"],
  "lenta-razmer-i-knopki": ["vneshniy-vid-knopki-na-lente"],
  "upravlenie-vydelenie-i-peremeshchenie": ["vneshniy-vid-vydelenie-i-peremeshchenie"],
  "vneshniy-vid-tema-i-kub": ["vneshniy-vid-tema-panel-instrumentov-i-kub"],
  "orodna-vrstica-velikost-in-gumbi": ["videz-gumbi-v-orodni-vrstici"],
  "upravljanje-izbiranje-in-premikanje": ["videz-izbiranje-in-premikanje"],
  "videz-tema-in-kocka": ["videz-tema-orodna-vrstica-in-kocka"],
  "verktygsfaelt-storlek-och-knappar": ["utseende-knappar-i-verktygsfaeltet"],
  "styrning-markera-och-flytta": ["utseende-markera-och-flytta"],
  "utseende-tema-och-vykub": ["utseende-tema-verktygsfaelt-och-vykub"],
  "wie-runde-ich-die-ecken-eines-quaders-oder-einer-platte-ab": ["wie-runde-ich-die-ecken-einer-box-oder-platte-ab"],
  "3d-farem-alg-lanm-yor-veya-ters-yoene-doenueyor-ne-yapabilirim": ["3b-farem-alg-lanm-yor-veya-ters-yoene-doenueyor-ne-yapabilirim"],
  "renommer-le-design": ["renommer-la-conception"],
  "nom-du-design": ["nom-du-modele"],
  "nouveau-design-depuis-la-selection": ["nouveau-projet-depuis-la-selection"],
  "motifs-rangee-et-cercle": ["modeles-rangee-et-cercle"],
  "evider-des-corps": ["corps-creux"],
  "couches-et-badges-nominatifs": ["calques-et-balises-de-nom"],
  "transition": ["lissage"],
  "queue-d-aronde": ["prisme-trapezoidal"],
  "le-ruban-a-mesurer": ["le-metre-ruban"],
  "l-equerre": ["le-carre-de-cadrage"],
  "ou-vivent-vos-designs": ["ou-vivent-vos-creations"],
  "vos-designs-votre-sauvegarde": ["vos-dessins-votre-sauvegarde"],
  "des-dossiers-pour-vos-designs": ["des-dossiers-pour-vos-dessins"],
  "comment-reutiliser-des-pieces-dans-d-autres-designs": ["comment-reutiliser-des-pieces-dans-d-autres-projets"],
  "quelle-taille-peut-avoir-un-design": ["quelle-taille-peut-avoir-un-projet"],
  "pourquoi-les-copies-d-un-motif-circulaire-sont-elles-si-eloignees": ["pourquoi-les-copies-d-un-modele-circulaire-sont-elles-si-eloignees"],
  "mon-3mf-s-ouvre-sur-un-seul-plateau-dans-le-trancheur-comment-obtenir-un-plateau-par-piece": ["mon-3mf-s-ouvre-sur-un-seul-plateau-dans-le-slicer-comment-obtenir-un-plateau-par-piece"],
  "comment-mes-couleurs-arrivent-elles-dans-le-trancheur": ["comment-mes-couleurs-arrivent-elles-dans-le-slicer"],
  "mi-3mf-se-abre-en-una-sola-placa-en-el-laminador-como-consigo-una-placa-por-pieza": ["mi-3mf-se-abre-en-una-sola-placa-en-el-slicer-como-consigo-una-placa-por-pieza"],
  "profilna-balka": ["profilniy-brus"],
  "kub-vida": ["kub-orientatsii"],
  "gibkiy-kabel-kanal": ["kabel-kanal"],
  "olhando-para-tras-a-vista-do-historico": ["olhando-para-tras-a-visualizacao-do-historico"],
  "novo-projeto-a-partir-da-selecao": ["novo-desenho-a-partir-da-selecao"],
  "rodar-e-definir-o-ponto-de-rotacao": ["rodar-e-definir-o-pivo"],
  "targyasztalok": ["nyomtatotalcak"],
  "lohenpyrstoe": ["lastanpaeae"],
  "omat-pikanaeppaeimet": ["omat-naeppaeimet"],
  "luknja-za-navojni-vlozek": ["luknja-za-navojno-vlozko"],
  "porocilo-o-napaki": ["prijava-napake"],
  "moj-3mf-se-v-rezalniku-odpre-na-eni-plosci-kako-dobim-plosco-za-vsak-kos": ["moj-3mf-se-v-slicerju-odpre-na-eni-plosci-kako-dobim-plosco-za-vsak-kos"],
  "ulir": ["benang"],
  "ulir-untuk-percetakan-3d": ["benang-untuk-percetakan-3d"],
  "standardvaerden-foer-former": ["formstandarder"],
  "hur-goer-jag-botten-pa-en-urgroept-kropp-tjockare-aen-vaeggarna": ["hur-goer-jag-botten-pa-en-urholkad-kropp-tjockare-aen-vaeggarna"],
  "rifling": ["riffling"],
  "skriverens-spillerom-pasningstesten": ["skriverens-spillrom-pasningstesten"],
};

export function renderBlocks(markdown, context) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const html = [];
  const headings = [];
  let index = 0;
  // Counted across the tips rendered inside this chapter as well, as headingIds counts them.
  context.headingCount ??= { value: 0 };
  const startsBlock = (line) => /^(#{1,3} |> ?|= |\s*[-*] |\s*\d+\. |```|---+$|\||:::|\{\{(?:shortcuts|print-table|shape-sheet)\}\}\s*$)/.test(line) || /^!\[[^\]]*\]\((?:shot|still):/.test(line);

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }

    const heading = /^(#{1,3}) (.+)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const position = context.headingCount.value++;
      // A second heading with the same id (in Arabic or Chinese only a Latin word such as "AI" is left of it)
      // counts as one without an id of its own, or the contents list would lead to the first of them.
      context.usedHeadingIds ??= new Set();
      const own = slugify(heading[2]);
      const id = own && !context.usedHeadingIds.has(own) ? own : fallbackHeadingId(context, position);
      context.usedHeadingIds.add(id);
      const renderedHeading = renderInline(heading[2], context);
      const plain = () => renderedHeading.replace(/<[^>]+>/g, "");
      if (level === 2) headings.push({ id, text: plain(), children: [] });
      // The sub-headings of a section, for a chapter whose contents list names them too (the FAQ: every question).
      else if (level === 3 && headings.length) headings[headings.length - 1].children.push({ id, text: plain() });
      // The English id as a second anchor, so a help link that knows only the English name of a section still lands on it.
      const alias = [...new Set([...(context.englishHeadingIds?.[position] ?? []), ...(FORMER_HEADING_IDS[id] ?? [])])]
        .filter((englishId) => englishId !== id && !context.ownHeadingIds?.has(englishId))
        .map((englishId) => `<span class="heading-alias" id="${englishId}"></span>`)
        .join("");
      html.push(`<h${level} id="${id}">${alias}${renderedHeading}</h${level}>`);
      index += 1;
      continue;
    }
    if (/^```/.test(line)) {
      const code = [];
      index += 1;
      while (index < lines.length && !/^```/.test(lines[index])) { code.push(lines[index]); index += 1; }
      index += 1;
      html.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
      continue;
    }
    if (/^---+$/.test(line)) { html.push("<hr>"); index += 1; continue; }
    if (/^\{\{shortcuts\}\}\s*$/.test(line)) {
      html.push(context.shortcutsHtml ?? "");
      index += 1;
      continue;
    }
    const sectionLead = /^=\s+(.*)$/.exec(line);
    if (sectionLead) {
      html.push(`<p class="section-lead">${renderInline(sectionLead[1].trim(), context)}</p>`);
      index += 1;
      continue;
    }
    if (/^:::/.test(line)) {
      if (/^:::\s*$/.test(line)) throw new Error("A ::: that closes no card");
      const head = line;
      const body = [];
      index += 1;
      while (index < lines.length && !/^:::\s*$/.test(lines[index])) {
        if (/^:::/.test(lines[index])) throw new Error(`A card inside a card: "${lines[index]}" (after "${head}")`);
        body.push(lines[index]);
        index += 1;
      }
      if (index >= lines.length) throw new Error(`The card "${head}" has no closing :::`);
      index += 1;
      html.push(renderCard(head, body, context));
      continue;
    }

    const picture = /^!\[([^\]]*)\]\((?:shot|still):([\w-]+)\)\s*$/.exec(line);
    if (picture) {
      const [, alt, name] = picture;
      context.references?.shots.add(name);
      const size = context.imageSize?.(name);
      const dimensions = size ? ` width="${size.width}" height="${size.height}"` : "";
      // A language that has no picture of its own uses the English one where it
      // lies, instead of a copy of it in its own folder (see the copy below).
      const source = context.imageSrc?.(name) ?? `/${GUIDE_LANGUAGES[context.language].dir}/img/${name}.webp`;
      const caption = renderInline(alt, context);
      // A caption may be the tool's name alone (`{{ui:…}}`), which the alt text needs in words too.
      const spoken = alt.includes("{{") ? caption.replace(/<[^>]*>/g, "") : escapeHtml(alt);
      html.push(`<figure${/\/tool-[\w-]+\.webp/.test(source) ? ' class="tool-picture"' : ""}><img src="${source}" alt="${spoken}"${dimensions} loading="lazy"><figcaption>${caption}</figcaption></figure>`);
      index += 1;
      continue;
    }
    if (/^>/.test(line)) {
      const quote = [];
      while (index < lines.length && /^>/.test(lines[index])) { quote.push(lines[index].replace(/^> ?/, "")); index += 1; }
      html.push(`<aside class="tip">${renderBlocks(quote.join("\n"), { ...context, references: context.references }).html}</aside>`);
      continue;
    }
    // {{print-table}} before a table gives it a button that prints that table alone (#2297).
    if (/^\{\{print-table\}\}\s*$/.test(line)) {
      let next = index + 1;
      while (next < lines.length && !lines[next].trim()) next += 1;
      if (!/^\|/.test(lines[next] ?? "")) throw new Error("{{print-table}} must stand right before a table");
      const rows = [];
      index = next;
      while (index < lines.length && /^\|/.test(lines[index])) { rows.push(lines[index]); index += 1; }
      // A reference table names each button on its own, as a card's title does, without quotation marks.
      html.push(renderPrintSheet(renderTable(rows, { ...context, bareNames: true }), context));
      continue;
    }
    // {{shape-sheet}} draws the whole shape library in sections, printable on its own with a line for notes (#3194).
    if (/^\{\{shape-sheet\}\}\s*$/.test(line)) {
      const sheet = context.shapeSheetHtml ?? renderShapeSheet({ messages: context.messages });
      html.push(`<!-- noindex-search -->${renderPrintSheet(sheet, context, "shape-sheet-wrap")}<!-- /noindex-search -->`);
      index += 1;
      continue;
    }
    if (/^\|/.test(line) && /^\|?[\s:|-]+\|?$/.test(lines[index + 1] ?? "")) {
      const rows = [];
      while (index < lines.length && /^\|/.test(lines[index])) { rows.push(lines[index]); index += 1; }
      html.push(renderTable(rows, context));
      continue;
    }
    const list = /^(\s*)([-*]|\d+\.) (.*)$/.exec(line);
    if (list) {
      const ordered = /\d/.test(list[2]);
      const items = [];
      while (index < lines.length) {
        const item = /^\s*([-*]|\d+\.) (.*)$/.exec(lines[index]);
        if (!item || /\d/.test(item[1]) !== ordered) break;
        let text = item[2];
        index += 1;
        // A continuation line is indented and belongs to the item above it.
        while (index < lines.length && /^ {2,}\S/.test(lines[index]) && !/^\s*([-*]|\d+\.) /.test(lines[index])) {
          text += ` ${lines[index].trim()}`;
          index += 1;
        }
        items.push(`<li>${renderInline(text, context)}</li>`);
      }
      html.push(`<${ordered ? "ol" : "ul"}>${items.join("")}</${ordered ? "ol" : "ul"}>`);
      continue;
    }
    const paragraph = [line.trim()];
    index += 1;
    while (index < lines.length && lines[index].trim() && !startsBlock(lines[index])) { paragraph.push(lines[index].trim()); index += 1; }
    const written = paragraph.join(" ");
    if (written.includes("](support:)") && !supportUrl(context.environment ?? {}, context.language)) continue;
    html.push(`<p>${renderInline(written, context)}</p>`);
  }
  return { html: html.join("\n"), headings };
}

/**
 * The pictures of the sketch tools, by name, as the toolbar shows them
 * (sketchReferenceIcons in SecondaryToolbar.tsx): a card with icon=line shows
 * the same picture as the button, and a picture that goes away stops the build.
 */
export async function readToolIcons() {
  const source = await readFile(join(root, "apps", "web", "src", "components", "workplane", "SecondaryToolbar.tsx"), "utf8");
  const table = /sketchReferenceIcons\s*=\s*\{([^}]*)\}/.exec(source);
  if (!table) throw new Error("sketchReferenceIcons not found in SecondaryToolbar.tsx");
  const icons = Object.fromEntries([...table[1].matchAll(/(\w+):\s*"([^"]+)"/g)].map((match) => [match[1], match[2]]));
  for (const file of Object.values(icons)) {
    if (!existsSync(join(publicDirectory, "assets", "editor", file))) throw new Error(`Tool picture ${file} is missing in apps/web/public/assets/editor`);
  }
  return icons;
}

/**
 * The program's own icons that are drawn by hand, by component name, and the file under apps/web/src/components that
 * holds each. Everything else in {{icon:NAME}} is a Lucide icon by its file name (house, crosshair, scan-eye).
 */
const OWN_ICON_FILES = {
  GridEyeIcon: "GridEyeIcon.tsx",
  ViewScrollbarsIcon: "ViewScrollbarsIcon.tsx",
  FramingSquareIcon: "FramingSquareIcon.tsx",
  ProtractorIcon: "ProtractorIcon.tsx",
  ToolbarNoteIcon: "toolbarIcons.tsx",
  BrickUnitIcon: "BrickUnitIcon.tsx",
};

const SVG_OPEN = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

/**
 * One of the program's hand-drawn icons as SVG, from its component's source: the shapes it always draws, with
 * strokeWidth={1.5} written as an attribute and {...SOLID} as the faint fill of the toolbar set. A shape drawn only
 * on a condition (the eye's strike) is left out.
 */
export function ownIconSvg(source, name) {
  const start = source.indexOf(`export function ${name}(`);
  if (start < 0) throw new Error(`Icon ${name} not found`);
  const rest = source.slice(start + 1);
  const end = rest.search(/\nexport function |\nfunction /);
  const body = end < 0 ? rest : rest.slice(0, end);
  const toolbarSet = body.includes("<ToolbarVectorIcon");
  const viewBox = /viewBox="([^"]+)"/.exec(body)?.[1] ?? (toolbarSet ? "0 0 48 48" : "0 0 24 24");
  const shapes = body
    .split("\n")
    .filter((line) => !line.includes("?"))
    .flatMap((line) => [...line.matchAll(/<(path|rect|circle|line|polyline|polygon|ellipse)\b([^>]*?)\/>/g)])
    .map(([, tag, attributes]) => {
      const written = attributes
        .replace(/\{\.\.\.SOLID\}/g, 'fill="currentColor" opacity="0.14" stroke="none"')
        .replace(/(\w+)=\{([\d.]+)\}/g, (_, key, value) => `${key}="${value}"`)
        .replace(/\b([a-z]+)([A-Z])(\w*)=/g, (_, head, capital, tail) => `${head}-${capital.toLowerCase()}${tail}=`);
      return `<${tag}${written.trimEnd()} />`;
    });
  if (!shapes.length) throw new Error(`Icon ${name} draws nothing that can be read`);
  return `${SVG_OPEN} viewBox="${viewBox}" stroke-width="${toolbarSet ? "2.6" : "2"}">${shapes.join("")}</svg>`;
}

/** A Lucide icon as SVG, from the shapes lucide-react draws it with. */
export async function lucideIconSvg(name) {
  // lucide-react 1.x ships .mjs modules with the shapes in __iconData.node; 0.x had .js and __iconNode.
  const folder = join(root, "node_modules", "lucide-react", "dist", "esm", "icons");
  const file = [`${name}.mjs`, `${name}.js`].map((leaf) => join(folder, leaf)).find((path) => existsSync(path));
  if (!file) throw new Error(`Unknown icon {{icon:${name}}}: no Lucide icon of that name`);
  const icon = await import(pathToFileURL(file).href);
  const nodes = icon.__iconData?.node ?? icon.__iconNode;
  if (!Array.isArray(nodes)) throw new Error(`Icon {{icon:${name}}}: lucide-react no longer says how it is drawn`);
  const shapes = nodes.map(([tag, attributes]) => `<${tag}${Object.entries(attributes).filter(([key]) => key !== "key").map(([key, value]) => ` ${key}="${escapeHtml(String(value))}"`).join("")} />`);
  return `${SVG_OPEN} viewBox="0 0 24 24" stroke-width="2">${shapes.join("")}</svg>`;
}

/** Every {{icon:NAME}} the chapters use, drawn once (#2297). */
export async function readGuideIcons(bodies) {
  const names = new Set(bodies.flatMap((body) => [...body.matchAll(/\{\{icon:([\w-]+)\}\}/g)].map((match) => match[1])));
  const icons = {};
  for (const name of names) {
    const own = OWN_ICON_FILES[name];
    icons[name] = own ? ownIconSvg(await readFile(join(root, "apps", "web", "src", "components", own), "utf8"), name) : await lucideIconSvg(name);
  }
  return icons;
}

/** Wraps a printable block ({{print-table}} or {{shape-sheet}}) with its shared print button. */
function renderPrintSheet(content, context, extraClass = "") {
  const label = context.messages?.["shortcuts.print"] ?? "Print";
  const classes = extraClass ? `print-sheet ${extraClass}` : "print-sheet";
  return `<div class="${classes}"><p class="print-sheet-actions"><button type="button" class="print-sheet-button">${PRINTER_ICON}<span>${escapeHtml(label)}</span></button></p><div class="print-sheet-body">${content}</div></div>`;
}

/**
 * Renders the whole shape library as a printable sheet: per section a heading with its translated name,
 * below it a grid of tiles, each with picture, translated library name and a writing line for print (#3194).
 * Fails loudly if a shape has no picture, no name, or no section.
 */
export function renderShapeSheet({
  sections = SHAPE_LIBRARY_SECTIONS,
  sectionLabels = SHAPE_LIBRARY_SECTION_LABELS,
  labelKey = shapeLibraryLabelKey,
  iconPath = shapeLibraryIcon,
  iconExists = (relativePath) => existsSync(join(publicDirectory, relativePath)),
  messages = {},
  knownShapeIds,
} = {}) {
  const seen = new Set();
  const renderedSections = sections.map((section) => {
    const sectionKey = sectionLabels[section.id];
    if (!sectionKey) throw new Error(`Shape sheet: section "${section.id}" has no label key`);
    const sectionName = messages[sectionKey];
    if (!sectionName || !sectionName.trim()) throw new Error(`Shape sheet: section "${section.id}" has no name (${sectionKey})`);
    const tiles = section.shapes.map((id) => {
      if (seen.has(id)) throw new Error(`Shape sheet: shape "${id}" appears more than once`);
      seen.add(id);
      const key = labelKey(id);
      if (!key) throw new Error(`Shape sheet: shape "${id}" has no label key`);
      const name = messages[key];
      if (!name || !name.trim()) throw new Error(`Shape sheet: shape "${id}" has no name (${key})`);
      const icon = iconPath(id);
      if (!icon || !iconExists(icon)) throw new Error(`Shape sheet: shape "${id}" has no picture (${icon || "none"})`);
      const src = `/${icon.replace(/^\/+/, "")}`;
      return `<li class="shape-sheet-tile"><div class="shape-sheet-top"><span class="shape-sheet-pic"><img src="${escapeHtml(src)}" alt="" width="48" height="48" loading="lazy"></span><span class="shape-sheet-name">${escapeHtml(name)}</span></div><span class="shape-sheet-notes" aria-hidden="true"></span></li>`;
    }).join("");
    return `<section class="shape-sheet-section"><h3 class="shape-sheet-heading">${escapeHtml(sectionName)}</h3><ul class="shape-sheet-grid">${tiles}</ul></section>`;
  }).join("\n");
  if (knownShapeIds) {
    for (const id of knownShapeIds) {
      if (!seen.has(id)) throw new Error(`Shape sheet: shape "${id}" has no section`);
    }
  }
  return `<div class="shape-sheet">${renderedSections}</div>`;
}

/** Upper limit in ms to wait for lazy images before printing a sheet, well inside Firefox and Safari user-gesture windows. */
export const PRINT_SHEET_IMAGE_TIMEOUT_MS = 4000;

/**
 * Prints one {{print-table}} or {{shape-sheet}} alone: a copy stands in for the page while the browser prints.
 * When the sheet holds lazy images, forces them eager and waits for load and decode (capped by a timeout)
 * before calling window.print(), so clicking Print without scrolling still prints every picture.
 */
export const PRINT_SHEET_SCRIPT = `(function(){var LIMIT=${PRINT_SHEET_IMAGE_TIMEOUT_MS};function waitImg(img){return new Promise(function(done){var settled=false;function fin(){if(settled)return;settled=true;if(typeof img.decode==="function"){img.decode().then(done,done);}else{done();}}function fail(){if(settled)return;settled=true;done();}if(img.complete&&img.naturalWidth>0){fin();return;}img.addEventListener("load",fin,{once:true});img.addEventListener("error",fail,{once:true});if(img.complete&&img.naturalWidth===0){var s=img.getAttribute("src");if(s)img.setAttribute("src",s);}});}function waitImages(root){var imgs=Array.prototype.slice.call(root.querySelectorAll("img"));if(!imgs.length)return null;imgs.forEach(function(img){img.removeAttribute("loading");img.loading="eager";});return new Promise(function(done){var finished=false;function go(){if(finished)return;finished=true;clearTimeout(timer);done();}var timer=setTimeout(go,LIMIT);Promise.all(imgs.map(waitImg)).then(go,go);});}document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".print-sheet-button");if(!b||b.disabled)return;var s=b.closest(".print-sheet");if(!s)return;var h=s;while(h&&!/^H[23]$/.test(h.tagName))h=h.previousElementSibling;h=h||document.querySelector("main h1");var c=document.createElement("div");c.className="print-sheet-copy"+(s.classList.contains("shape-sheet-wrap")?" shape-sheet-copy":"");c.setAttribute("aria-hidden","true");if(h){var t=document.createElement("h2");t.textContent=h.textContent;c.appendChild(t);}var body=s.querySelector(".print-sheet-body")||s.querySelector(".table-scroll");if(!body)return;Array.prototype.forEach.call(s.querySelectorAll("img"),function(img){img.removeAttribute("loading");img.loading="eager";});var clone=body.cloneNode(true);c.appendChild(clone);document.body.appendChild(c);var pending=waitImages(clone);var cleaned=false;var done=function(){if(cleaned)return;cleaned=true;document.documentElement.classList.remove("printing-sheet");c.remove();b.disabled=false;window.removeEventListener("afterprint",done);};function runPrint(){document.documentElement.classList.add("printing-sheet");window.addEventListener("afterprint",done);try{window.print();}catch(err){done();}}b.disabled=true;if(!pending){runPrint();return;}pending.then(runPrint);});})();`;

/**
 * The keyboard shortcuts as the editor lists them, read from the same table
 * the in-app dialog draws (ShortcutsModal.tsx) - so this page cannot fall
 * behind the program.
 */
export async function readShortcutGroups() {
  const source = await readFile(join(root, "apps", "web", "src", "components", "workplane", "ShortcutsModal.tsx"), "utf8");
  const groups = [];
  // A group's title is any message key (the split and paint tools take their own names), and a combo may be "[" or "]".
  const token = /title:\s*"([\w.]+)"|\{\s*combos:\s*\[((?:\s*"[^"]*"\s*,?)*)\],\s*label:\s*"((?:shortcuts|sketch|split)\.\w+)"\s*\}/g;
  for (const match of source.matchAll(token)) {
    if (match[1]) {
      groups.push({ title: match[1], entries: [] });
    } else if (groups.length) {
      const combos = [...match[2].matchAll(/"([^"]+)"/g)].map((combo) => combo[1]);
      groups.at(-1).entries.push({ combos, label: match[3] });
    }
  }
  return groups.filter((group) => group.entries.length);
}

export function renderShortcuts(groups, messages, language) {
  const names = LANGUAGE_INFO[language]?.keyNames ?? {};
  // The mouse as the in-app dialog names it (keyLabel in ShortcutsModal.tsx), where the language has no key name of its own.
  const mouse = { Click: "shortcuts.click", RightClick: "shortcuts.rightClick", MiddleClick: "shortcuts.middleClick", Drag: "shortcuts.drag", Wheel: "shortcuts.wheel" };
  const fallback = { PgUp: "Page Up", PgDn: "Page Down" };
  // The mouse first, as keyLabel does (lib/keyNames.ts), so the dialog and this page name a click alike.
  const keyName = (name) => (mouse[name] ? messages[mouse[name]] : undefined) ?? names[name] ?? (fallback[name] ? names[fallback[name]] : undefined) ?? name;
  // "PgUp / PgDn" and "← / → / ↑ / ↓" are keys side by side: each is named on its own.
  const key = (name) => (name.includes(" / ") ? name.split(" / ").map((part) => key(part.trim())).join(" / ") : `<kbd>${escapeHtml(keyName(name))}</kbd>`);
  const combo = (text) => (text === "+" || text === "−" ? key(text) : text.includes("+") ? `<span dir="ltr">${text.split("+").map((part) => key(part.trim())).join("+")}</span>` : key(text.trim()));
  const or = messages["shortcuts.or"] ?? "or";
  return groups
    .map((group) => {
      const rows = group.entries
        .map((entry) => `<tr><td>${entry.combos.map(combo).join(` ${escapeHtml(or)} `)}</td><td>${escapeHtml(messages[entry.label] ?? entry.label)}</td></tr>`)
        .join("");
      const title = messages[group.title] ?? group.title;
      // A title that loses every letter in slugify (Arabic) takes its message key as its id.
      return `<h2 id="${slugify(title) || slugify(group.title)}">${escapeHtml(title)}</h2>\n<div class="table-scroll"><table class="keys"><tbody>${rows}</tbody></table></div>`;
    })
    .join("\n");
}

export const STYLE = `
:root {
  color-scheme: light;
  --ground: #fbf8f0; --card: #ffffff; --ink: #231a11; --muted: #6f5c48; --edge: #ede4d4;
  --accent: #965204; --accent-ink: #ffffff; --tint: #f6ecd9; --code: #f3ece0;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
    --ground: #17130e; --card: #201a13; --ink: #f1e9dc; --muted: #b8a993; --edge: #362d21;
    --accent: #f0a23a; --accent-ink: #1c1408; --tint: #2b2116; --code: #2a2218;
  }
}
:root[data-theme="dark"] {
  color-scheme: dark;
  --ground: #17130e; --card: #201a13; --ink: #f1e9dc; --muted: #b8a993; --edge: #362d21;
  --accent: #f0a23a; --accent-ink: #1c1408; --tint: #2b2116; --code: #2a2218;
}
/* Graphite is the dark theme with the warm browns turned grey (the program's own Graphite, see scripts/generate-graphite-theme.mjs); the orange accent stays. */
:root[data-theme="dark"][data-palette="graphite"] {
  --ground: #1a1a1a; --card: #202020; --ink: #e7e7e7; --muted: #929292; --edge: #303030;
  --accent-ink: #191919; --tint: #262626; --code: #272727;
}
/* Silver is the light theme with the warm beige/sepia turned neutral grey; the orange accent stays. */
:root[data-theme="light"][data-palette="silver"] {
  --ground: #f5f5f5; --card: #ffffff; --ink: #242424; --muted: #5a5a5a; --edge: #dcdcdc;
  --accent-ink: #ffffff; --tint: #ededed; --code: #efefef;
}
* { box-sizing: border-box; }
html { scroll-padding-top: 76px; }
body { margin: 0; background: var(--ground); color: var(--ink); font: 16px/1.7 "Avenir Next", Avenir, "Segoe UI", "Helvetica Neue", Arial, sans-serif; }
a { color: var(--accent); }
.bar { position: sticky; top: 0; z-index: 5; background: var(--ground); border-bottom: 1px solid var(--edge); }
.bar-inner { max-width: 1100px; margin: 0 auto; padding: 10px 16px; display: flex; align-items: center; gap: 14px; }
.brand { display: flex; align-items: center; gap: 10px; margin-right: auto; }
.brand a { color: inherit; text-decoration: none; }
.brand-home { display: flex; align-items: center; gap: 10px; }
.brand img { width: 34px; height: 34px; }
.brand b { font-size: 19px; letter-spacing: -0.03em; }
.brand .brand-note { position: relative; top: 2px; color: var(--muted); font-size: 13px; font-weight: 600; }
.brand .brand-note:hover { color: var(--accent); text-decoration: underline; }
.guide-search { position: relative; flex: 0 1 280px; min-width: 0; margin: 0; }
.guide-search input { width: 100%; padding: 7px 12px; border: 1px solid var(--edge); border-radius: 8px; background: var(--card); color: var(--ink); font: inherit; font-size: 14px; }
.guide-search input:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.guide-results { position: absolute; left: 0; right: 0; top: calc(100% + 6px); max-height: min(70vh, 460px); overflow-y: auto; background: var(--card); border: 1px solid var(--edge); border-radius: 8px; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.14); z-index: 7; }
.guide-results[hidden] { display: none; }
.guide-results a { display: block; padding: 8px 12px; color: var(--ink); text-decoration: none; border-bottom: 1px solid var(--edge); }
.guide-results a:last-child { border-bottom: 0; }
.guide-results a:hover, .guide-results a:focus-visible { background: var(--tint); outline: none; }
.guide-results b { display: block; font-size: 14px; }
.guide-results span { display: block; color: var(--muted); font-size: 13px; line-height: 1.45; }
.guide-results mark { background: transparent; color: var(--accent); font-weight: 800; }
.guide-results p { margin: 0; padding: 10px 12px; color: var(--muted); font-size: 14px; }
mark.guide-hit { background: #ffd54a; color: #231a11; border-radius: 2px; padding: 0 1px; cursor: pointer; }
.editor-elsewhere { max-width: 1100px; margin: 0 auto; padding: 0 16px 10px; color: var(--muted); font-size: 14px; text-align: right; }
.editor-elsewhere[hidden] { display: none; }
.bar a.button { padding: 7px 14px; border-radius: 8px; background: var(--accent); color: var(--accent-ink); font-weight: 700; font-size: 14px; text-decoration: none; }
.bar .lang-menu { position: relative; font-size: 14px; font-weight: 600; }
.bar .lang-menu summary { color: var(--muted); cursor: pointer; list-style: none; }
.bar .lang-menu summary::-webkit-details-marker { display: none; }
.bar .lang-menu summary::after { content: " \\25BE"; font-size: 11px; }
.bar .lang-menu ul { position: absolute; right: 0; margin: 8px 0 0; padding: 4px; list-style: none; min-width: 9em; background: var(--card); border: 1px solid var(--edge); border-radius: 8px; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.14); }
.bar .lang-menu a { display: block; padding: 5px 10px; border-radius: 6px; color: var(--ink); text-decoration: none; }
.bar .lang-menu a:hover { background: var(--tint); }
.bar .lang-menu a[aria-current] { font-weight: 800; }
.not-translated { margin: 0 0 20px; padding: 10px 14px; border-radius: 8px; background: var(--tint); color: var(--ink); font-size: 15px; }
.shell { max-width: 1100px; margin: 0 auto; padding: 24px 16px 72px; display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 40px; align-items: start; }
nav.chapters { position: sticky; top: 76px; font-size: 14px; }
nav.chapters h2 { margin: 0 0 8px; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
nav.chapters ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
nav.chapters a { display: block; padding: 5px 10px; border-radius: 7px; color: var(--ink); text-decoration: none; line-height: 1.35; }
nav.chapters a:hover { background: var(--tint); }
nav.chapters a[aria-current="page"] { background: var(--tint); color: var(--accent); font-weight: 700; }
main { min-width: 0; max-width: 760px; }
h1 { margin: 0 0 8px; font-size: 34px; line-height: 1.15; letter-spacing: -0.025em; text-wrap: balance; }
h2 { margin: 40px 0 8px; font-size: 23px; letter-spacing: -0.015em; text-wrap: balance; }
h3 { margin: 26px 0 6px; font-size: 17px; }
.lead { color: var(--muted); font-size: 18px; margin: 0 0 20px; }
p, ul, ol { margin: 0 0 14px; }
li { margin-bottom: 4px; }
strong.ui { font-weight: 700; }
kbd { padding: 1px 6px; border: 1px solid var(--edge); border-bottom-width: 2px; border-radius: 5px; background: var(--card); font: 600 0.86em/1.5 ui-monospace, Consolas, monospace; }
code { padding: 1px 5px; border-radius: 5px; background: var(--code); font: 0.9em ui-monospace, Consolas, monospace; }
pre { overflow-x: auto; padding: 14px 16px; border-radius: 8px; background: var(--code); direction: ltr; text-align: left; }
pre code { padding: 0; background: none; }
figure { margin: 22px 0; }
figure.tool-picture { max-width: 480px; }
figure img { display: block; width: 100%; height: auto; border: 1px solid var(--edge); border-radius: 8px; background: var(--card); }
figcaption { margin-top: 6px; color: var(--muted); font-size: 13.5px; }
aside.tip { margin: 18px 0; padding: 12px 16px; border-radius: 8px; background: var(--tint); border: 1px solid var(--edge); }
aside.tip > :last-child { margin-bottom: 0; }
/* A card: one tool, one step to a line (#1322). The picture sits on a light tile in every theme, as the
   toolbar button shows it; the steps line up under the tool's name. */
.tool-card { margin: 12px 0; padding: 12px 16px 10px; border: 1px solid var(--edge); border-radius: 12px; background: var(--card); }
.card-head { display: flex; align-items: center; gap: 12px; margin-bottom: 4px; }
.card-icon { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 10px; background: #ffffff; border: 1px solid var(--edge); }
.card-icon img { width: 30px; height: 30px; object-fit: contain; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) .card-icon { background: #ece4d6; border-color: transparent; } }
:root[data-theme="dark"] .card-icon { background: #ece4d6; border-color: transparent; }
:root[data-theme="dark"][data-palette="graphite"] .card-icon { background: #e4e4e4; }
.card-title { font-size: 17px; font-weight: 700; line-height: 1.35; }
.card-keys { margin-inline-start: auto; color: var(--muted); font-size: 14px; white-space: nowrap; }
.card-lead { margin: 2px 0 6px; color: var(--muted); font-size: 15px; line-height: 1.45; }
.section-lead { margin: 4px 0 10px; color: var(--muted); font-size: 15.5px; line-height: 1.5; }
.section-lead + .section-lead { margin-top: -6px; }
.tool-card:not(.no-icon) .card-lead { padding-inline-start: 52px; }
.card-steps { list-style: none; margin: 0; padding: 0; }
.tool-card:not(.no-icon) .card-steps { padding-inline-start: 52px; }
.card-steps li { position: relative; margin: 0; padding: 3px 0; padding-inline-start: 20px; }
.card-steps li.step::before { content: ""; position: absolute; inset-inline-start: 5px; top: 0.82em; width: 6px; height: 6px; border-radius: 50%; background: var(--muted); opacity: 0.6; }
.card-steps li.result::before { content: "\\2192"; position: absolute; inset-inline-start: 0; top: 3px; color: var(--accent); font-weight: 700; }
[dir="rtl"] .card-steps li.result::before { content: "\\2190"; }
.card-steps li.result { color: var(--accent); }
.card-steps li.result a { text-decoration: underline; }
.card-steps li.tip { margin: 6px 0 4px; padding: 7px 12px; border-radius: 8px; background: var(--tint); font-size: 15px; }
@media (max-width: 560px) { .tool-card:not(.no-icon) .card-lead, .tool-card:not(.no-icon) .card-steps { padding-inline-start: 0; } }
.table-scroll { overflow-x: auto; margin: 0 0 16px; }
table { border-collapse: collapse; font-size: 15px; min-width: 100%; }
table.keys { table-layout: fixed; }
table.keys td:first-child { width: 42%; }
th, td { padding: 7px 12px; border-bottom: 1px solid var(--edge); text-align: start; vertical-align: top; }
th { color: var(--muted); font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; }
/* Where a link from the program lands, the section is outlined from its heading to its end. */
.guide-part:has(> :is(h2, h3):is(:target, :has(.heading-alias:target))) { outline: 3px solid var(--accent); outline-offset: 10px; border-radius: 6px; }
:is(h2, h3):is(:target, :has(.heading-alias:target)), .heading-alias:target { scroll-margin-top: 24px; }
.toc { margin: 0 0 24px; padding: 12px 16px; border: 1px solid var(--edge); border-radius: 8px; background: var(--card); font-size: 14.5px; }
.toc b { display: block; margin-bottom: 4px; color: var(--muted); font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; }
.toc ul { margin: 0; padding-inline-start: 18px; }
.toc-deep > ul > li { margin-top: 8px; font-weight: 600; }
.toc-deep ul ul { font-weight: 400; }
.faq-link { margin: 0 0 18px; }
.faq-link a { display: block; padding: 12px 16px; border: 1px solid var(--accent); border-radius: 8px; background: var(--card); text-decoration: none; }
.faq-link b { display: block; }
.faq-link span { color: var(--muted); font-size: 14.5px; }
.pager { display: flex; justify-content: space-between; gap: 12px; margin-top: 44px; padding-top: 18px; border-top: 1px solid var(--edge); }
.pager a { display: block; max-width: 48%; padding: 10px 14px; border: 1px solid var(--edge); border-radius: 8px; background: var(--card); text-decoration: none; color: var(--ink); }
.pager a small { display: block; color: var(--muted); font-size: 12px; }
.pager a.next { margin-inline-start: auto; text-align: end; }
.cards { list-style: none; margin: 24px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
.cards a { display: block; height: 100%; padding: 14px 16px; border: 1px solid var(--edge); border-radius: 8px; background: var(--card); text-decoration: none; color: var(--ink); }
.cards a:hover { border-color: var(--accent); }
.cards b { display: block; margin-bottom: 2px; }
.cards span { color: var(--muted); font-size: 14px; line-height: 1.45; display: block; }
.site-footer { max-width: 1100px; margin: 0 auto; padding: 14px 16px 40px; border-top: 1px solid var(--edge); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px 24px; color: var(--muted); font-size: 13px; font-weight: 700; }
.site-footer > div { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.site-footer .trademark { flex: 1 0 100%; margin: 0; font-size: 12px; font-weight: 500; line-height: 1.45; }
.site-footer .trademark .dot { margin: 0 8px; }
.site-footer a { color: var(--muted); text-decoration: none; }
.site-footer a:hover { color: var(--accent); text-decoration: underline; }
.site-footer .dot { font-weight: 400; opacity: 0.6; }
.site-footer a.sponsor { display: inline-flex; align-items: center; gap: 6px; margin-block: -5px; padding: 5px 12px; border: 1px solid var(--accent); border-radius: 999px; background: var(--tint); color: var(--accent); }
.site-footer a.sponsor:hover { text-decoration: none; }
@media (max-width: 820px) {
  .shell { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  nav.chapters { position: static; }
  nav.chapters ol { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }
  h1 { font-size: 28px; }
  .brand { flex-direction: column; align-items: flex-start; gap: 0; }
  .brand-home b { position: relative; top: -7px; }
  .brand .brand-note { top: 0; margin-top: -13px; padding-inline-start: 44px; font-size: 12px; line-height: 1.25; white-space: nowrap; }
}
@media (max-width: 720px) {
  .bar-inner { flex-wrap: wrap; }
  .guide-search { order: 5; flex: 1 1 100%; }
}
.print-link { margin: 0 0 14px; }
.print-link a, nav.chapters .print-link a { display: flex; align-items: center; gap: 9px; padding: 9px 12px; border: 1px solid var(--accent); border-radius: 8px; background: var(--tint); color: var(--accent); font-weight: 700; line-height: 1.3; text-decoration: none; }
.print-link a:hover, .print-link a:focus-visible, nav.chapters .print-link a:hover, nav.chapters .print-link a:focus-visible { background: var(--accent); color: var(--accent-ink); }
.print-link svg { flex: none; }
.print-link.in-page { margin: 0 0 22px; max-width: 360px; }
.print-actions { margin: 0 0 24px; }
.print-actions button { padding: 8px 16px; border: 0; border-radius: 8px; background: var(--accent); color: var(--accent-ink); font: inherit; font-weight: 700; cursor: pointer; }
.ui-icon { display: inline-flex; vertical-align: -5px; color: var(--ink); }
.ui-icon svg { width: 22px; height: 22px; }
.print-sheet-actions { margin: 0 0 10px; }
.print-sheet-button { display: inline-flex; align-items: center; gap: 8px; padding: 7px 14px; border: 1px solid var(--accent); border-radius: 8px; background: var(--tint); color: var(--accent); font: inherit; font-weight: 700; cursor: pointer; }
.print-sheet-button:hover, .print-sheet-button:focus-visible { background: var(--accent); color: var(--accent-ink); }
.print-sheet-button:disabled { opacity: 0.65; cursor: progress; }
.print-sheet-copy { position: fixed; inset-inline-start: -99999px; top: 0; width: 1px; height: 1px; overflow: hidden; opacity: 0; pointer-events: none; }
.print-all .print-sheet-actions { display: none; }
/* Printable overview of the shape library (#3194): responsive grid on screen, compact wall sheet with writing lines in print. */
.shape-sheet-section { margin: 22px 0 0; }
.shape-sheet-section:first-child { margin-top: 8px; }
.shape-sheet .shape-sheet-heading { margin: 0 0 8px; padding-bottom: 4px; border-bottom: 1px solid var(--edge); font-size: 16px; line-height: 1.3; color: var(--ink); }
.shape-sheet-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.shape-sheet-tile { display: flex; flex-direction: column; margin: 0; padding: 7px 9px; border: 1px solid var(--edge); border-radius: 8px; background: var(--card); color: var(--ink); }
.shape-sheet-top { display: flex; align-items: center; gap: 9px; min-width: 0; }
.shape-sheet-pic { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 6px; background: #ffffff; }
.shape-sheet-pic img { display: block; width: 40px; height: 40px; object-fit: contain; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) .shape-sheet-pic { background: #ece4d6; } }
:root[data-theme="dark"] .shape-sheet-pic { background: #ece4d6; }
:root[data-theme="dark"][data-palette="graphite"] .shape-sheet-pic { background: #e4e4e4; }
.shape-sheet-name { min-width: 0; font-size: 13.5px; font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; hyphens: auto; white-space: pre-line; text-align: start; }
.shape-sheet-notes { display: none; }
.print-chapter { margin-top: 56px; padding-top: 8px; border-top: 1px solid var(--edge); }
.print-chapter > h2 { margin-top: 20px; font-size: 28px; }
.print-contents { margin: 0 0 24px; padding-inline-start: 22px; columns: 2; column-gap: 32px; }
.print-contents li { break-inside: avoid; }
@media (max-width: 560px) { .print-contents { columns: 1; } }
@page shape-sheet { margin: 11mm 10mm; }
@media print {
  @page { margin: 16mm 14mm; }
  :root, :root[data-theme="dark"], :root[data-theme="dark"][data-palette="graphite"], :root[data-theme="light"][data-palette="silver"] {
    color-scheme: light;
    --ground: #ffffff; --card: #ffffff; --ink: #1a1a1a; --muted: #5c5c5c; --edge: #cfcfcf;
    --accent: #8a4d04; --tint: #f1f1f1; --code: #f1f1f1;
  }
  body { font-size: 11pt; line-height: 1.55; }
  .bar, nav.chapters, .pager, .print-actions { display: none; }
  mark.guide-hit { background: none; color: inherit; padding: 0; }
  .shell { display: block; padding: 0; }
  main { max-width: none; }
  h2, h3, h4 { break-after: avoid; }
  figure, table, pre, aside.tip, .tool-card { break-inside: avoid; }
  figure img { max-height: 120mm; width: auto; max-width: 100%; }
  .print-all .site-footer { display: none; }
  .print-chapter { margin-top: 0; padding-top: 0; border-top: 0; break-before: page; }
  .print-sheet-actions { display: none; }
  /* The table or shape sheet of a print button alone (#2297, #3194). */
  html.printing-sheet body > * { display: none !important; }
  html.printing-sheet body > .print-sheet-copy { display: block !important; position: static; inset: auto; width: auto; height: auto; overflow: visible; opacity: 1; font-size: 9.5pt; line-height: 1.35; }
  .print-sheet-copy h2 { margin: 0 0 8px; font-size: 15pt; }
  .print-sheet-copy .table-scroll { overflow: visible; }
  .print-sheet-copy table { width: 100%; }
  .print-sheet-copy th, .print-sheet-copy td { padding: 3px 6px; }
  .print-sheet-copy .ui-icon svg { width: 18px; height: 18px; }
  .print-sheet-copy tr { break-inside: avoid; }
  .shape-sheet-copy { page: shape-sheet; }
  .shape-sheet-copy > h2 { margin: 0 0 3mm; font-size: 13.5pt; }
  .shape-sheet-section { margin: 2.8mm 0 0; }
  .shape-sheet-section:first-child { margin-top: 0; }
  .shape-sheet .shape-sheet-heading { margin: 0 0 1.4mm; padding-bottom: 0.6mm; border-bottom: 0.6pt solid #999; font-size: 9.2pt; font-weight: 700; line-height: 1.2; break-after: avoid; page-break-after: avoid; }
  .shape-sheet-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1.6mm; }
  .shape-sheet-tile { padding: 1.2mm 1.8mm 1.5mm; border: 0.5pt solid #ccc; border-radius: 1.5mm; background: transparent; break-inside: avoid; page-break-inside: avoid; justify-content: space-between; gap: 1mm; }
  .shape-sheet-top { gap: 1.6mm; align-items: center; }
  .shape-sheet-pic { width: 9.8mm; height: 9.8mm; border-radius: 0; background: transparent !important; }
  .shape-sheet-pic img { width: 9.8mm; height: 9.8mm; }
  .shape-sheet-name { font-size: 7.8pt; line-height: 1.15; font-weight: 600; hyphens: auto; }
  .shape-sheet-notes { display: block; width: 100%; height: 4.3mm; border-bottom: 0.6pt solid #777; }
}
`;

/**
 * The guide opens in a tab of its own next to layerling. If layerling answers
 * in another tab, "Open the editor" closes the guide instead of opening the
 * editor a second time (#103); see tabPresence.ts for the channel. A browser
 * that will not let the tab close gets a note, and a second click opens the
 * editor here after all.
 */
function editorButtonScript(strings) {
  return `(function(){var b=document.getElementById("open-editor");if(!b||typeof BroadcastChannel==="undefined")return;var elsewhere=false,c=new BroadcastChannel("layerling-tabs"),id="guide-"+Math.random().toString(36).slice(2);c.onmessage=function(e){var m=e.data;if(m&&m.kind==="here"&&m.tabId!==id&&!elsewhere){elsewhere=true;b.textContent=${JSON.stringify(strings.backToEditor)};}};c.postMessage({kind:"ask",tabId:id});b.addEventListener("click",function(e){if(!elsewhere)return;e.preventDefault();window.close();setTimeout(function(){elsewhere=false;b.textContent=${JSON.stringify(strings.openEditor)};var n=document.getElementById("editor-elsewhere");if(n)n.hidden=false;},400);});})();`;
}

const HEADING_PATTERN = /<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g;

const HTML_ENTITIES = { "&nbsp;": " ", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&amp;": "&" };

/** The text of some rendered HTML, as one line. */
export function plainText(html) {
  let out = html;
  if (out.includes("<")) {
    out = out
      .replace(/<\/(p|li|tr|td|th|h[1-6]|div|aside|figcaption|figure|pre)>/g, " ")
      .replace(/<[^>]+>/g, "");
  }
  if (out.includes("&")) {
    out = out.replace(/&(?:nbsp|lt|gt|quot|#39|amp);/g, (entity) => HTML_ENTITIES[entity]);
  }
  return out.replace(/\s+/g, " ").trim();
}

/**
 * What the guide search looks through: one entry per section of a chapter (the part before its first
 * heading counts as the chapter's own), each with the address to jump to. `c` is the chapter, `h`
 * the section heading ("" for the chapter itself), `u` the address and `t` the plain text.
 */
export function searchEntries({ title, summary, html, path }) {
  const searchable = html.replace(/<!-- noindex-search -->[\s\S]*?<!-- \/noindex-search -->/g, "");
  const matches = [...searchable.matchAll(HEADING_PATTERN)];
  const entries = [{ c: title, h: "", u: path, t: [summary, plainText(searchable.slice(0, matches[0]?.index ?? searchable.length))].filter(Boolean).join(" ") }];
  matches.forEach((match, position) => {
    const end = matches[position + 1]?.index ?? searchable.length;
    entries.push({ c: title, h: plainText(match[3]), u: `${path}#${match[2]}`, t: plainText(searchable.slice(match.index + match[0].length, end)) });
  });
  return entries;
}

/** The longest text of a tool's help card, in Latin letters; a first sentence much longer than this is cut at a word. */
export const TOOL_CARD_LENGTH = 230;
/** The same for a card of TOOL_CARDS with `long`, as far as the sentence that names the tool. */
const TOOL_CARD_LENGTH_LONG = 460;
/** How far a single sentence may go over it before it is cut. */
const TOOL_CARD_SLACK = 60;

/** How much room a text takes, in Latin letters: a Chinese, Japanese or Korean sign is about two of them wide. */
function textRoom(text) {
  let room = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) i += 1;
    }
    room += code >= 0x1100 && (code <= 0x11ff || (code >= 0x3000 && code <= 0x9fff) || (code >= 0xac00 && code <= 0xd7af) || (code >= 0xff00 && code <= 0xff60)) ? 2 : 1;
  }
  return room;
}

/** The sentences of a plain text. An abbreviation ("z. B.", "e.g. a lid") ends none, a full-width mark ends one without a space. */
export function sentencesOf(text) {
  const sentences = [];
  let start = 0;
  for (const match of text.matchAll(/[.!?\u061f]+["'\u201d\u201c\u00bb\u00ab)\]]*(?=\s)|[\u3002\uff01\uff1f]+[\u300d\u300f\uff09]*/g)) {
    const end = match.index + match[0].length;
    if (/^\./.test(match[0])) {
      const word = /([\p{L}\p{M}\p{N}.%\u00b0]*)$/u.exec(text.slice(start, match.index))?.[1] ?? "";
      // One letter before the point, or a small letter after it: an abbreviation, not the end.
      if (/^\p{L}$/u.test(word) || /\.\p{L}$/u.test(word) || /^\s+\p{Ll}/u.test(text.slice(end))) continue;
    }
    sentences.push(text.slice(start, end).trim());
    start = end;
  }
  const rest = text.slice(start).trim();
  if (rest) sentences.push(rest);
  return sentences;
}

/**
 * The first sentences of a text that fit on a card. `name` is the tool's, and with `fromName` the card begins at the
 * sentence that has it; `after`: it begins behind the sentence with this name; `most`: at most so many sentences; `long`:
 * room for more words, up to the sentence with the tool's name.
 */
export function toolCardText(text, { name = "", fromName = false, after = "", most = Infinity, long = false } = {}) {
  const all = sentencesOf(text);
  const place = (wanted) => (wanted ? all.findIndex((sentence) => sentence.includes(wanted)) : -1);
  const from = fromName ? Math.max(place(name), 0) : place(after) + 1;
  const sentences = all.slice(from < all.length ? from : 0).slice(0, most);
  // Thai writes no full stops: its one long sentence begins at the tool's name, with the quotation mark before it.
  const at = name && (fromName || after) && sentences[0] ? sentences[0].indexOf(name) : -1;
  if (at > TOOL_CARD_LENGTH / 2 && textRoom(sentences[0]) > TOOL_CARD_LENGTH + TOOL_CARD_SLACK) sentences[0] = sentences[0].slice(at - 1);
  // "In the window you choose the kind:" leads into a list the card does not have.
  while (sentences.length > 1 && /[:\uff1a]$/.test(sentences[sentences.length - 1])) sentences.pop();
  let card = sentences[0] ?? "";
  // Chinese and Japanese sentences follow each other without a space.
  const gap = /[\u3002\uff01\uff1f][\u300d\u300f\uff09]*$/.test(card) ? "" : " ";
  for (const sentence of sentences.slice(1)) {
    const longer = `${card}${gap}${sentence}`;
    // A card does not end with a question, nor a long one before the tool's name: what follows comes in and is cut below.
    const needed = /[?\uff1f\u061f]["'\u201d\u201c\u00bb\u00ab)\]\u300d\u300f\uff09]*$/.test(card) || (long && name && !card.includes(name));
    if (!needed && textRoom(longer) > TOOL_CARD_LENGTH) break;
    card = longer;
  }
  const limit = long && name && textRoom(card.slice(0, Math.max(card.indexOf(name), 0))) > TOOL_CARD_LENGTH / 3 ? TOOL_CARD_LENGTH_LONG : TOOL_CARD_LENGTH;
  if (textRoom(card) <= limit + TOOL_CARD_SLACK) return card;
  let end = 0;
  for (let i = 0, room = 0; i < card.length; i += 1) {
    const code = card.charCodeAt(i);
    let step = 1;
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < card.length) {
      const next = card.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) step = 2;
    }
    const width = code >= 0x1100 && (code <= 0x11ff || (code >= 0x3000 && code <= 0x9fff) || (code >= 0xac00 && code <= 0xd7af) || (code >= 0xff00 && code <= 0xff60)) ? 2 : 1;
    if (room + width > limit) break;
    room += width;
    if (step === 2) i += 1;
    end = i + 1;
  }
  // "... as an exact CAD body: a bore becomes ...": the words before the colon are a sentence of their own.
  const colon = Math.max(card.lastIndexOf(": ", end), card.lastIndexOf("\uff1a", end));
  if (colon > end / 2) return `${card.slice(0, colon).trimEnd()}${/[\u3000-\u9fff]/.test(card) ? "\u3002" : /[\u0e00-\u0e7f]/.test(card) ? "" : "."}`;
  // Back to the end of a word, where the language has spaces between them.
  const words = card.slice(0, end).replace(/\s+\S*$/, "");
  return `${(words.length > end / 2 ? words : card.slice(0, end)).replace(/[\s,;:\u3001\uff0c-]+$/, "")} \u2026`;
}

/** The texts under one heading of a chapter - paragraphs, list items and tips, without pictures, tables and code. */
export function sectionTexts(markdown, position) {
  const texts = [];
  let heading = -1;
  let code = false;
  let open = false;
  for (const line of markdown.replace(/\r\n/g, "\n").split("\n")) {
    if (/^```/.test(line)) { code = !code; open = false; continue; }
    if (code) continue;
    if (/^#{1,3} /.test(line)) { heading += 1; open = false; continue; }
    if (heading !== position) continue;
    if (!line.trim() || /^(\||:::|= |---+$|!\[|\{\{(?:shortcuts|print-table|shape-sheet)\}\}\s*$)/.test(line)) { open = false; continue; }
    const item = /^\s*(?:[-*]|\d+\.) (.*)$/.exec(line);
    const text = (item ? item[1] : line.replace(/^> ?/, "")).trim();
    if (open && !item) texts[texts.length - 1] += ` ${text}`;
    else texts.push(text);
    open = true;
  }
  return texts;
}

/** The data rows of Markdown tables under one heading of a chapter, each as its trimmed cells. */
export function sectionTableRows(markdown, position) {
  const rows = [];
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let heading = -1;
  let code = false;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (/^```/.test(line)) { code = !code; continue; }
    if (code) continue;
    if (/^#{1,3} /.test(line)) { heading += 1; continue; }
    if (heading !== position) continue;
    if (/^\|/.test(line) && /^\|?[\s:|-]+\|?$/.test(lines[index + 1] ?? "")) {
      index += 2;
      while (index < lines.length && /^\|/.test(lines[index])) {
        rows.push(lines[index].trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim()));
        index += 1;
      }
      index -= 1;
    }
  }
  return rows;
}

/** The `:::` tool cards under one heading of a chapter, each with its head, optional `= ` lead line, and body steps. */
export function sectionCards(markdown, position) {
  const cards = [];
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let heading = -1;
  let code = false;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (/^```/.test(line)) { code = !code; continue; }
    if (code) continue;
    if (/^#{1,3} /.test(line)) { heading += 1; continue; }
    if (heading !== position) continue;
    if (/^:::/.test(line) && !/^:::\s*$/.test(line)) {
      const head = line;
      let lead = "";
      const steps = [];
      index += 1;
      while (index < lines.length && !/^:::\s*$/.test(lines[index])) {
        const bodyLine = lines[index];
        if (bodyLine.trim()) {
          if (/^ {2,}\S/.test(bodyLine)) {
            if (steps.length) steps[steps.length - 1] += ` ${bodyLine.trim()}`;
            else if (lead) lead += ` ${bodyLine.trim()}`;
          } else {
            const text = bodyLine.trim();
            const result = /^=>\s*(.*)$/.exec(text);
            const tip = /^>\s?(.*)$/.exec(text);
            const summary = !result && !lead && !steps.length ? /^=\s+(.*)$/.exec(text) : null;
            if (summary) lead = summary[1];
            else steps.push(result ? result[1] : tip ? tip[1] : text.replace(/^[-*]\s+/, ""));
          }
        }
        index += 1;
      }
      cards.push({ head, lead, steps });
    }
  }
  return cards;
}

/** The standalone `= ` lead lines under one heading of a chapter, outside code blocks and `:::` cards. */
export function sectionLeads(markdown, position) {
  const leads = [];
  let heading = -1;
  let code = false;
  let card = false;
  for (const line of markdown.replace(/\r\n/g, "\n").split("\n")) {
    if (/^```/.test(line)) { code = !code; continue; }
    if (code) continue;
    if (/^:::/.test(line)) { card = !/^:::\s*$/.test(line); continue; }
    if (card) continue;
    if (/^#{1,3} /.test(line)) { heading += 1; continue; }
    if (heading !== position) continue;
    const lead = /^=\s+(.*)$/.exec(line);
    if (lead) leads.push(lead[1].trim());
  }
  return leads;
}

function allSectionTexts(lines) {
  const byPosition = new Map();
  let heading = -1;
  let code = false;
  let open = false;
  let texts = null;
  for (const line of lines) {
    if (/^```/.test(line)) { code = !code; open = false; continue; }
    if (code) continue;
    if (/^#{1,3} /.test(line)) { heading += 1; open = false; texts = null; continue; }
    if (heading < 0) continue;
    if (!line.trim() || /^(\||:::|= |---+$|!\[|\{\{(?:shortcuts|print-table|shape-sheet)\}\}\s*$)/.test(line)) { open = false; continue; }
    if (!texts) { texts = []; byPosition.set(heading, texts); }
    const item = /^\s*(?:[-*]|\d+\.) (.*)$/.exec(line);
    const text = (item ? item[1] : line.replace(/^> ?/, "")).trim();
    if (open && !item) texts[texts.length - 1] += ` ${text}`;
    else texts.push(text);
    open = true;
  }
  return byPosition;
}

function allSectionTableRows(lines) {
  const byPosition = new Map();
  let heading = -1;
  let code = false;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (/^```/.test(line)) { code = !code; continue; }
    if (code) continue;
    if (/^#{1,3} /.test(line)) { heading += 1; continue; }
    if (heading < 0) continue;
    if (/^\|/.test(line) && /^\|?[\s:|-]+\|?$/.test(lines[index + 1] ?? "")) {
      let rows = byPosition.get(heading);
      if (!rows) { rows = []; byPosition.set(heading, rows); }
      index += 2;
      while (index < lines.length && /^\|/.test(lines[index])) {
        rows.push(lines[index].trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim()));
        index += 1;
      }
      index -= 1;
    }
  }
  return byPosition;
}

function allSectionCards(lines) {
  const byPosition = new Map();
  let heading = -1;
  let code = false;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (/^```/.test(line)) { code = !code; continue; }
    if (code) continue;
    if (/^#{1,3} /.test(line)) { heading += 1; continue; }
    if (heading < 0) continue;
    if (/^:::/.test(line) && !/^:::\s*$/.test(line)) {
      const head = line;
      let lead = "";
      const steps = [];
      index += 1;
      while (index < lines.length && !/^:::\s*$/.test(lines[index])) {
        const bodyLine = lines[index];
        if (bodyLine.trim()) {
          if (/^ {2,}\S/.test(bodyLine)) {
            if (steps.length) steps[steps.length - 1] += ` ${bodyLine.trim()}`;
            else if (lead) lead += ` ${bodyLine.trim()}`;
          } else {
            const text = bodyLine.trim();
            const result = /^=>\s*(.*)$/.exec(text);
            const tip = /^>\s?(.*)$/.exec(text);
            const summary = !result && !lead && !steps.length ? /^=\s+(.*)$/.exec(text) : null;
            if (summary) lead = summary[1];
            else steps.push(result ? result[1] : tip ? tip[1] : text.replace(/^[-*]\s+/, ""));
          }
        }
        index += 1;
      }
      let cards = byPosition.get(heading);
      if (!cards) { cards = []; byPosition.set(heading, cards); }
      cards.push({ head, lead, steps });
    }
  }
  return byPosition;
}

function allSectionLeads(lines) {
  const byPosition = new Map();
  let heading = -1;
  let code = false;
  let card = false;
  for (const line of lines) {
    if (/^```/.test(line)) { code = !code; continue; }
    if (code) continue;
    if (/^:::/.test(line)) { card = !/^:::\s*$/.test(line); continue; }
    if (card) continue;
    if (/^#{1,3} /.test(line)) { heading += 1; continue; }
    if (heading < 0) continue;
    const lead = /^=\s+(.*)$/.exec(line);
    if (lead) {
      let leads = byPosition.get(heading);
      if (!leads) { leads = []; byPosition.set(heading, leads); }
      leads.push(lead[1].trim());
    }
  }
  return byPosition;
}

/**
 * The help cards of the editor in one language (Discussion #3140): for each tool of TOOL_CARDS the words the guide has
 * about it, the address of their section and the tool's picture (toolPictureName). The text is
 * found by what a translation keeps: the place of its heading and the name of the button, `{{ui:key}}`.
 */
export function toolCards({ cards, chapters, english, messages, language, imageSrc, imageSize, shapeIcon, headingEntriesCache }) {
  const result = {};
  const chapterByNumber = new Map(chapters.map((entry) => [entry.number, entry]));
  const englishByNumber = new Map(english.map((entry) => [entry.number, entry]));
  const entriesCache = headingEntriesCache ?? new Map();
  const entriesFor = (body) => {
    let entries = entriesCache.get(body);
    if (!entries) {
      entries = headingEntries(body);
      entriesCache.set(body, entries);
    }
    return entries;
  };
  const chapterCache = new Map();
  const infoFor = (chapter, original) => {
    let info = chapterCache.get(chapter);
    if (!info) {
      const ownEntries = entriesFor(chapter.body);
      const ownHeadingIds = headingIdsFromEntries(ownEntries);
      const positions = new Map();
      if (chapter.body === original.body) {
        ownHeadingIds.forEach((id, idx) => {
          if (!positions.has(id)) positions.set(id, idx);
        });
      } else {
        const pairs = englishHeadingPairsFromEntries(ownEntries, entriesFor(original.body));
        pairs.forEach((ids, idx) => {
          for (const id of ids) {
            if (!positions.has(id)) positions.set(id, idx);
          }
        });
      }
      let lines = null;
      const linesOf = () => (lines ??= chapter.body.replace(/\r\n/g, "\n").split("\n"));
      let tables = null;
      let cardsMap = null;
      let leads = null;
      let texts = null;
      info = {
        ownHeadingIds,
        positions,
        tableRows: (pos) => (tables ??= allSectionTableRows(linesOf())).get(pos) ?? [],
        cards: (pos) => (cardsMap ??= allSectionCards(linesOf())).get(pos) ?? [],
        leads: (pos) => (leads ??= allSectionLeads(linesOf())).get(pos) ?? [],
        texts: (pos) => (texts ??= allSectionTexts(linesOf())).get(pos) ?? [],
      };
      chapterCache.set(chapter, info);
    }
    return info;
  };
  for (const [id, source] of Object.entries(cards)) {
    const where = `${language}: the help card of "${id}"`;
    const chapter = chapterByNumber.get(source.chapter);
    const original = englishByNumber.get(source.chapter);
    if (!chapter || !original) throw new Error(`${where} finds no chapter ${source.chapter}`);
    const info = infoFor(chapter, original);
    const position = info.positions.get(source.section) ?? -1;
    if (position < 0) throw new Error(`${where} finds no section ${source.section}`);
    const token = source.key ? `{{ui:${source.key}}}` : "";
    let written;
    if (source.from === "table") {
      const rows = info.tableRows(position);
      const row = rows.find((cells) => cells.slice(0, -1).some((cell) => cell.includes(token)));
      const cellIndex = row ? row.slice(0, -1).findIndex((cell) => cell.includes(token)) : -1;
      written = cellIndex >= 0 ? row[cellIndex + 1] : undefined;
    } else if (source.from === "card") {
      const sectionCardList = info.cards(position);
      const card = sectionCardList.find((entry) => entry.head.includes(token));
      written = card ? (card.lead || card.steps[0]) : undefined;
    } else if (source.from === "lead") {
      const leads = info.leads(position);
      written = source.key
        ? (leads.find((lead) => lead.includes(token)) ?? (leads.length === 1 ? leads[0] : undefined))
        : leads[0];
    } else {
      const texts = info.texts(position);
      written = source.key ? texts.find((text) => text.includes(token)) : texts[0];
    }
    if (!written) throw new Error(`${where} finds no text about it in ${source.section}`);
    const text = plainText(renderInline(written, { language, messages, references: undefined }));
    const picture = toolPictureName(id);
    const size = imageSize(picture);
    const fallbackIcon = !size && id.startsWith("shape-") ? shapeIcon?.(id.slice("shape-".length)) : null;
    const heading = info.ownHeadingIds[position];
    result[id] = {
      t: toolCardText(text, { name: messages[source.key], fromName: source.fromKey, after: messages[source.after], most: source.sentences, long: source.long }),
      u: `/${GUIDE_LANGUAGES[language].dir}/${chapter.slug}.html#${heading || source.section}`,
      ...(size ? { p: imageSrc(picture), w: size.width, h: size.height } : fallbackIcon ? { p: fallbackIcon.src, w: fallbackIcon.width, h: fallbackIcon.height } : {}),
    };
  }
  return result;
}

/** The file name of a tool's picture: small letters and hyphens only, as every picture of the guide has. */
export function toolPictureName(id) {
  return `tool-${id.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

/**
 * Wraps every section of a chapter (a heading and what follows it up to the next heading of the same
 * or a higher level) in an element of its own, so the section a link points at can be outlined as a
 * whole: `.guide-part:has(> h2:target)`. Only the chapter page gets this, the search index and the
 * print page keep the plain text.
 */
export function wrapSections(html) {
  const open = [];
  let out = "";
  let last = 0;
  for (const match of html.matchAll(HEADING_PATTERN)) {
    out += html.slice(last, match.index);
    const level = Number(match[1]);
    while (open.length && open[open.length - 1] >= level) { open.pop(); out += "</section>"; }
    open.push(level);
    out += '<section class="guide-part">';
    last = match.index;
  }
  out += html.slice(last);
  while (open.length) { open.pop(); out += "</section>"; }
  return out;
}

/**
 * The matching, kept apart from the page so a test can run it and the editor's Interactive Help can
 * use it: the functions live in apps/web/src/lib/guideSearchCore.ts, and this is their text, which
 * every page embeds. Written for browsers, so plain ES5 and no backslashes there.
 */
const searchCore = await import(pathToFileURL(join(root, "apps", "web", "src", "lib", "guideSearchCore.ts")).href);
export const GUIDE_SEARCH_CORE = "\n" + searchCore.GUIDE_SEARCH_CORE_FUNCTIONS.map((fn) => fn.toString()).join("\n") + "\n";

const GUIDE_SEARCH_PAGE = `
function guideSnippet(hit){
  var text=hit.entry.t,first=-1;
  hit.forms.forEach(function(group){var f=guideFind(hit.folded,group,0);if(f&&(first<0||f.at<first))first=f.at;});
  var from=first>40?first-40:0;
  if(from>0){var gap=text.indexOf(" ",from);if(gap>=0&&gap<first)from=gap+1;}
  var end=Math.min(text.length,from+150),marked=[];
  for(var i=from;i<end;i++)marked.push(false);
  hit.forms.forEach(function(group){var f=guideFind(hit.folded,group,from);while(f&&f.at<end){for(var j=f.at;j<f.at+f.len&&j<end;j++)marked[j-from]=true;f=guideFind(hit.folded,group,f.at+f.len);}});
  var parts=[],run="",state=false;
  if(from>0)parts.push({text:"... ",mark:false});
  for(var m=0;m<marked.length;m++){if(marked[m]!==state&&run){parts.push({text:run,mark:state});run="";}state=marked[m];run+=text.charAt(from+m);}
  if(run)parts.push({text:run,mark:state});
  if(end<text.length)parts.push({text:" ...",mark:false});
  return parts;
}
function guideUnmarkPage(){
  Array.prototype.forEach.call(document.querySelectorAll("mark.guide-hit"),function(mark){var parent=mark.parentNode;parent.replaceChild(document.createTextNode(mark.textContent),mark);parent.normalize();});
}
function guideMarkPage(query,umlauts,anchor){
  var main=document.querySelector("main");if(!main)return;
  guideUnmarkPage();
  var walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT,null),nodes=[],node,marks=[];
  while((node=walker.nextNode()))if(node.nodeValue.trim()&&!node.parentNode.closest("script,style"))nodes.push(node);
  nodes.forEach(function(node){
    var text=node.nodeValue,ranges=guideRanges(guideFold(text),query,umlauts);if(!ranges.length)return;
    var piece=document.createDocumentFragment(),pos=0;
    ranges.forEach(function(r){
      if(r.at>pos)piece.appendChild(document.createTextNode(text.slice(pos,r.at)));
      var mark=document.createElement("mark");mark.className="guide-hit";mark.textContent=text.slice(r.at,r.at+r.len);piece.appendChild(mark);marks.push(mark);pos=r.at+r.len;
    });
    if(pos<text.length)piece.appendChild(document.createTextNode(text.slice(pos)));
    node.parentNode.replaceChild(piece,node);
  });
  if(!marks.length)return;
  var target=anchor?document.getElementById(anchor):null,first=marks[0];
  if(target)for(var i=0;i<marks.length;i++){if(target.compareDocumentPosition(marks[i])&Node.DOCUMENT_POSITION_FOLLOWING){first=marks[i];break;}}
  first.scrollIntoView({block:"center"});
}
(function(){
  var form=document.getElementById("guide-search");if(!form||!window.fetch)return;
  var input=form.querySelector("input"),box=document.getElementById("guide-results"),prepared=null,loading=null;
  var umlauts=form.getAttribute("data-umlauts")==="true";
  function remember(link){
    try{sessionStorage.setItem("layerling.guideHit",JSON.stringify({q:input.value,p:link.pathname}));}catch(e){}
    if(link.pathname===location.pathname)setTimeout(markRemembered,0);
  }
  function markRemembered(){
    var hit=null;try{hit=JSON.parse(sessionStorage.getItem("layerling.guideHit")||"null");sessionStorage.removeItem("layerling.guideHit");}catch(e){}
    if(!hit||hit.p!==location.pathname||!guideTokens(hit.q||"").length)return;
    var anchor="";try{anchor=decodeURIComponent(location.hash.slice(1));}catch(e){}
    guideMarkPage(hit.q,umlauts,anchor);
  }
  if(document.readyState==="complete")markRemembered();else window.addEventListener("load",markRemembered);
  document.addEventListener("keydown",function(e){if(e.key==="Escape")guideUnmarkPage();});
  document.addEventListener("click",function(e){if(e.target.closest&&e.target.closest("mark.guide-hit"))guideUnmarkPage();});
  function load(){if(!loading){loading=fetch(form.getAttribute("data-index")).then(function(r){return r.json();}).then(function(list){prepared=guidePrepare(list);}).catch(function(){loading=null;});}return loading;}
  function close(){box.hidden=true;input.setAttribute("aria-expanded","false");}
  function render(){
    if(!guideTokens(input.value).length){close();return;}
    if(!prepared){load().then(function(){if(prepared)render();});return;}
    var hits=guideSearch(prepared,input.value,8,umlauts);
    box.textContent="";
    if(!hits.length){var none=document.createElement("p");none.textContent=form.getAttribute("data-nothing");box.appendChild(none);}
    hits.forEach(function(hit){
      var link=document.createElement("a"),title=document.createElement("b"),line=document.createElement("span");
      link.href=hit.entry.u;link.addEventListener("click",function(){remember(link);});
      title.textContent=hit.entry.h?hit.entry.c+" > "+hit.entry.h:hit.entry.c;
      guideSnippet(hit).forEach(function(part){if(part.mark){var mark=document.createElement("mark");mark.textContent=part.text;line.appendChild(mark);}else line.appendChild(document.createTextNode(part.text));});
      link.appendChild(title);link.appendChild(line);box.appendChild(link);
    });
    box.hidden=false;input.setAttribute("aria-expanded","true");
  }
  input.addEventListener("input",render);
  input.addEventListener("focus",function(){load();if(input.value)render();});
  input.addEventListener("keydown",function(e){
    if(e.key==="ArrowDown"){var first=box.querySelector("a");if(first){e.preventDefault();first.focus();}}
    else if(e.key==="Escape"){input.value="";close();}
  });
  form.addEventListener("submit",function(e){e.preventDefault();var first=box.querySelector("a");if(first){remember(first);window.location.href=first.href;}});
  box.addEventListener("keydown",function(e){
    var current=document.activeElement;
    if(e.key==="ArrowDown"&&current.nextElementSibling){e.preventDefault();current.nextElementSibling.focus();}
    else if(e.key==="ArrowUp"){e.preventDefault();if(current.previousElementSibling)current.previousElementSibling.focus();else input.focus();}
    else if(e.key==="Escape"){input.focus();close();}
  });
  box.addEventListener("click",close);
  document.addEventListener("click",function(e){if(!form.contains(e.target))close();});
})();
`;

const GUIDE_SEARCH_SCRIPT = GUIDE_SEARCH_CORE + GUIDE_SEARCH_PAGE;

function guideSearchScript() {
  return GUIDE_SEARCH_SCRIPT;
}

/** The search box in the header of a guide page; the script fills it with results. */
function searchForm(strings, language) {
  return `<form class="guide-search" id="guide-search" role="search" data-index="/${strings.dir}/search-index.json" data-nothing="${escapeHtml(strings.searchNothing)}" data-umlauts="${LANGUAGE_INFO[language].asciiUmlauts ? "true" : "false"}"><input type="search" id="guide-search-input" name="q" placeholder="${escapeHtml(strings.search)}" aria-label="${escapeHtml(strings.search)}" aria-controls="guide-results" aria-expanded="false" autocomplete="off" spellcheck="false"><div class="guide-results" id="guide-results" hidden></div></form>`;
}

export const THEME_SCRIPT = `try{var t=localStorage.getItem("layerling.theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;else if(t==="graphite"){document.documentElement.dataset.theme="dark";document.documentElement.dataset.palette="graphite"}else if(t==="silver"){document.documentElement.dataset.theme="light";document.documentElement.dataset.palette="silver"}}catch(e){}`;

/** The alternates with the English page as x-default too, the one for every language not among them (Antigravity). */
export function withDefaultLanguage(alternates) {
  const english = alternates[GUIDE_LANGUAGES.en.htmlLang];
  return english ? { ...alternates, "x-default": english } : alternates;
}

function pageShell({ language, title, description, path, alternates, chapters, current, body, languageLinks, footer, englishPath, noindex = false, bodyClass = "" }) {
  const strings = GUIDE_LANGUAGES[language];
  const nav = chapters
    .map((chapter) => `<li><a href="/${strings.dir}/${chapter.slug}.html"${chapter.slug === current ? ' aria-current="page"' : ""}>${escapeHtml(chapter.title)}</a></li>`)
    .join("");
  // A page kept out of search (one showing English text, the print page) names no other languages: its canonical is
  // the English page, and alternates on it would contradict that (Antigravity).
  const alternateLinks = englishPath || noindex ? "" : Object.entries(withDefaultLanguage(alternates))
    .map(([code, href]) => `<link rel="alternate" hreflang="${code}" href="${SITE}${href}">`)
    .join("\n    ");
  return `<!doctype html>
<html lang="${strings.htmlLang}"${RTL_LANGUAGES.has(strings.htmlLang.split("-")[0]) ? ' dir="rtl"' : ""}>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}">
    <link rel="canonical" href="${SITE}${englishPath ?? path}">
    ${englishPath || noindex ? '<meta name="robots" content="noindex">\n    ' : ""}${alternateLinks}
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:image" content="${SITE}/assets/layerling/layerling-social.png">
    <link rel="icon" href="/assets/layerling/layerling-logo.svg">
    <script>${THEME_SCRIPT}</script>
    <style>${STYLE}</style>
  </head>
  <body${bodyClass ? ` class="${bodyClass}"` : ""}>
    <header class="bar"><div class="bar-inner">
      <div class="brand"><a class="brand-home" href="/"><img src="/assets/layerling/layerling-logo.svg" alt=""><b>layerling</b></a><a class="brand-note" href="/${strings.dir}/index.html">${escapeHtml(strings.home)}</a></div>
      ${searchForm(strings, language)}
      ${languageMenu(languageLinks, language, strings)}
      <a class="button" id="open-editor" href="/">${escapeHtml(strings.openEditor)}</a>
    </div><p class="editor-elsewhere" id="editor-elsewhere" role="status" hidden>${escapeHtml(strings.editorElsewhere)}</p></header>
    <div class="shell">
      <nav class="chapters" aria-label="${escapeHtml(strings.chapters)}"><h2>${escapeHtml(strings.chapters)}</h2>${printLink(strings)}<ol>${nav}</ol></nav>
      <main>
${body}
      </main>
    </div>
    ${footer}
    <script>${editorButtonScript(strings)}</script>
    <script>${guideSearchScript()}</script>
  </body>
</html>
`;
}

/** The language menu of a guide page: the language it is in, and a link to the same page in each of the others. */
function languageMenu(links, language, strings) {
  const items = links
    .map((entry) => `<li><a href="${escapeHtml(entry.href)}" hreflang="${entry.htmlLang}" lang="${entry.htmlLang}"${entry.code === language ? ' aria-current="true"' : ""}>${escapeHtml(entry.name)}</a></li>`)
    .join("");
  return `<details class="lang-menu"><summary aria-label="${escapeHtml(strings.languageMenu)}">${escapeHtml(LANGUAGE_INFO[language].name)}</summary><ul>${items}</ul></details>`;
}

/**
 * Every chapter one after the other on one page, for printing the guide or saving it as a PDF. The
 * chapters keep their text; what changes is that their anchors are prefixed with the chapter (two
 * chapters may use the same heading), links between chapters point into the page, the headings sit one
 * level lower under the chapter's own title, and the pictures load at once - a printout needs them all.
 */
export function renderPrintAll({ language, chapters, printable, footer, languageLinks }) {
  const strings = GUIDE_LANGUAGES[language];
  const dir = strings.dir;
  const slugs = new Set(chapters.map((chapter) => chapter.slug));
  const chapterHrefPattern = new RegExp(` href="/${dir}/([\\w-]+)\\.html(?:#([^"]*))?"`, "g");
  const inPage = (html, slug) => html
    .replace(/<(\/?)h([2-5])\b/g, (_, close, level) => `<${close}h${Number(level) + 1}`)
    .replace(/ id="([^"]+)"/g, (_, id) => ` id="${slug}--${id}"`)
    .replace(/ href="#([^"]+)"/g, (_, id) => ` href="#${slug}--${id}"`)
    .replace(chapterHrefPattern, (whole, target, anchor) =>
      slugs.has(target) ? ` href="#${anchor ? `${target}--${anchor}` : `chapter-${target}`}"` : whole)
    .replace(/ loading="lazy"/g, "");
  const contents = chapters.map((chapter, position) => `<li><a href="#chapter-${chapter.slug}">${escapeHtml(chapter.title)}</a></li>`).join("");
  const sections = printable.map(({ chapter, html }, position) => {
    const notice = chapter.fallback ? `<p class="not-translated" role="note" lang="${strings.htmlLang}">${escapeHtml(strings.notTranslated)}</p>\n` : "";
    return `<section class="print-chapter" id="chapter-${chapter.slug}">\n<h2>${position + 1}. ${escapeHtml(chapter.title)}</h2>\n<p class="lead">${escapeHtml(chapter.summary)}</p>\n${notice}${inPage(html, chapter.slug)}\n</section>`;
  }).join("\n");
  const body = `<h1>${escapeHtml(strings.printAllTitle)}</h1>\n<p class="lead">${escapeHtml(strings.printAllLead)}</p>\n<p class="print-actions"><button type="button" id="print-now">${escapeHtml(strings.printButton)}</button></p>\n<h2 class="print-contents-title">${escapeHtml(strings.printContents)}</h2>\n<ol class="print-contents">${contents}</ol>\n${sections}`;
  return pageShell({
    language, title: `${strings.printAllTitle} - ${strings.site}`, description: strings.printAllLead, path: `/${dir}/${PRINT_ALL_PAGE}`,
    alternates: {}, chapters, current: "", footer: `${footer}\n    <script>document.getElementById("print-now").addEventListener("click",function(){window.print();});</script>`,
    body, languageLinks, noindex: true, bodyClass: "print-all",
  });
}

/** The chapters of one language, in reading order, each with its number prefix as pairing key. */
export async function readChapters(language) {
  const directory = join(guideSource, language);
  if (!existsSync(directory)) return [];
  const files = (await readdir(directory)).filter((name) => /^\d+-.+\.md$/.test(name)).sort();
  const chapters = [];
  for (const file of files) {
    const [, number, slug] = /^(\d+)-(.+)\.md$/.exec(file);
    const { meta, body } = parseFrontMatter(await readFile(join(directory, file), "utf8"));
    // `contents: questions` in the head of a chapter lists its sub-headings in "On this page" as well.
    chapters.push({ file, number, slug, title: meta.title ?? slug, summary: meta.summary ?? "", body, deepContents: meta.contents === "questions" });
  }
  return chapters;
}

/** The numbers a chapter may quote with {{value:NAME}}: every numeric export of roundness.ts. */
export async function loadValues() {
  const module = await import(pathToFileURL(join(root, "apps", "web", "src", "lib", "roundness.ts")).href);
  return Object.fromEntries(Object.entries(module).filter(([, value]) => typeof value === "number"));
}

const RAW_MESSAGES_CACHE = new Map();
const MERGED_MESSAGES_CACHE = new Map();

export async function loadMessages(language) {
  let merged = MERGED_MESSAGES_CACHE.get(language);
  if (merged) return merged;
  const load = async (code) => {
    let raw = RAW_MESSAGES_CACHE.get(code);
    if (!raw) {
      const module = await import(pathToFileURL(join(root, "apps", "web", "src", "lib", `messages.${code}.ts`)).href);
      raw = module[`MESSAGES_${code.toUpperCase().replace(/-/g, "_")}`];
      RAW_MESSAGES_CACHE.set(code, raw);
    }
    return raw;
  };
  const english = await load("en");
  merged = language === "en" ? english : { ...english, ...(await load(language)) };
  MERGED_MESSAGES_CACHE.set(language, merged);
  return merged;
}

/**
 * The chapters a language's guide has: its own where it translated them, the English ones for the
 * rest, marked as such. Every language therefore has every chapter and every link into the guide
 * lands, whatever stage the translation is at.
 */
export function effectiveChapters(language, chaptersByLanguage) {
  const english = chaptersByLanguage.en ?? [];
  if (language === "en") return english.map((chapter) => ({ ...chapter, fallback: false }));
  const own = chaptersByLanguage[language] ?? [];
  const merged = english.map((chapter) => {
    const mine = own.find((entry) => entry.number === chapter.number);
    return mine ? { ...mine, fallback: false } : { ...chapter, fallback: true };
  });
  // A chapter only this language has (German once had some) stays, in its place by number.
  for (const chapter of own) if (!english.some((entry) => entry.number === chapter.number)) merged.push({ ...chapter, fallback: false });
  return merged.sort((a, b) => a.number.localeCompare(b.number));
}

/**
 * Links into a section of a chapter (chapter:slug#id) whose section is not there: the heading was renamed, or a
 * translation spelled the id differently (ko/18-faq.md had #fingers-and-stylus). The link then only opens the top of
 * the page. Checked against the ids the pages really carry, the English ones and former ones included (Antigravity).
 */
export function brokenSectionLinks(language, renderedPages) {
  const { dir } = GUIDE_LANGUAGES[language];
  const broken = [];
  const linkPattern = new RegExp(` href="/${dir}/([\\w-]+)\\.html(?:#([^"]+))?"`, "g");
  const idsBySlug = new Map();
  const idsFor = (slug, html) => {
    let ids = idsBySlug.get(slug);
    if (!ids) {
      ids = new Set();
      for (const match of html.matchAll(/ id="([^"]+)"/g)) ids.add(match[1]);
      idsBySlug.set(slug, ids);
    }
    return ids;
  };
  for (const { file, html } of renderedPages.values()) {
    for (const [, slug, anchor] of html.matchAll(linkPattern)) {
      const target = renderedPages.get(slug);
      if (!target) broken.push(`${language}/${file}: link to ${slug} finds no such chapter`);
      else if (anchor && !idsFor(slug, target.html).has(anchor)) broken.push(`${language}/${file}: link to ${slug}#${anchor} finds no such section`);
    }
    const stripped = html.replace(/<code[\s\S]*?<\/code>/g, "").replace(/<pre[\s\S]*?<\/pre>/g, "");
    for (const [, raw] of stripped.matchAll(/\(chapter:([^)\s<]+)/g)) {
      broken.push(`${language}/${file}: unrendered chapter:${raw} link`);
    }
  }
  return broken;
}

export async function buildGuide({ log = console.log } = {}) {
  const result = { pages: [], warnings: [] };
  const [shortcutGroups, toolIcons, environment, version, chaptersEntries, values, englishWebpFiles, oldAddresses] = await Promise.all([
    readShortcutGroups(),
    readToolIcons(),
    readEnvironment(),
    readFile(join(root, "package.json"), "utf8").then((raw) => JSON.parse(raw).version),
    Promise.all(LANGUAGE_CODES.map(async (language) => [language, await readChapters(language)])),
    loadValues(),
    readdir(join(guideSource, "images", "en")).then((files) => files.filter((file) => file.endsWith(".webp"))),
    readFile(join(root, "apps", "web", "src", "lib", "guideOldAddresses.json"), "utf8").then((raw) => JSON.parse(raw)),
  ]);
  const chaptersByLanguage = Object.fromEntries(chaptersEntries);
  // Every language has every chapter: its own, or the English one where it has not translated it yet.
  const effective = Object.fromEntries(LANGUAGE_CODES.map((code) => [code, effectiveChapters(code, chaptersByLanguage)]));
  const english = GUIDE_LANGUAGES.en;
  const englishImageDir = join(guideSource, "images", "en");
  const englishImageBytes = new Map();
  const [guideIcons, englishImageSizes] = await Promise.all([
    readGuideIcons(Object.values(chaptersByLanguage).flat().map((chapter) => chapter.body)),
    Promise.all(englishWebpFiles.map(async (file) => {
      const bytes = await readFile(join(englishImageDir, file));
      const name = file.slice(0, -5);
      englishImageBytes.set(file, bytes);
      return [name, webpSize(bytes)];
    })).then((entries) => new Map(entries)),
  ]);
  const shapeIconCache = new Map();
  const shapeIconExists = new Set();
  for (const section of SHAPE_LIBRARY_SECTIONS) {
    for (const id of section.shapes) {
      const rel = shapeLibraryIcon(id);
      const full = join(publicDirectory, rel);
      if (existsSync(full)) {
        shapeIconExists.add(rel);
        const size = pngSize(await readFile(full));
        if (size) shapeIconCache.set(id, { src: `/${rel.replace(/^\/+/, "")}`, width: size.width, height: size.height });
      }
    }
  }

  const headingEntriesCache = new Map();
  const entriesFor = (body) => {
    let entries = headingEntriesCache.get(body);
    if (!entries) {
      entries = headingEntries(body);
      headingEntriesCache.set(body, entries);
    }
    return entries;
  };
  const englishChaptersByNumber = new Map(effective.en.map((chapter) => [chapter.number, chapter]));
  const englishNumberBySlug = new Map(chaptersByLanguage.en.map((chapter) => [chapter.slug, chapter.number]));
  const effectiveSlugByLangAndNumber = new Map(
    LANGUAGE_CODES.map((code) => [code, new Map(effective[code].map((chapter) => [chapter.number, chapter.slug]))]),
  );
  const ownSlugByLangAndNumber = new Map(
    LANGUAGE_CODES.map((code) => [code, new Map((chaptersByLanguage[code] ?? []).map((chapter) => [chapter.number, chapter.slug]))]),
  );
  const languageLinksByNumber = new Map();
  const languageLinksFor = (number) => {
    let links = languageLinksByNumber.get(number);
    if (!links) {
      links = LANGUAGE_CODES.map((code) => {
        const target = GUIDE_LANGUAGES[code];
        const slug = number === null ? null : effectiveSlugByLangAndNumber.get(code)?.get(number);
        return { code, name: LANGUAGE_INFO[code].name, htmlLang: target.htmlLang, href: `/${target.dir}/${slug ?? "index"}.html` };
      });
      languageLinksByNumber.set(number, links);
    }
    return links;
  };
  const alternatesByNumber = new Map();
  const alternatesFor = (number) => {
    let alternates = alternatesByNumber.get(number);
    if (!alternates) {
      alternates = {};
      for (const code of LANGUAGE_CODES) {
        const slug = ownSlugByLangAndNumber.get(code)?.get(number);
        if (slug) alternates[GUIDE_LANGUAGES[code].htmlLang] = `/${GUIDE_LANGUAGES[code].dir}/${slug}.html`;
      }
      alternatesByNumber.set(number, alternates);
    }
    return alternates;
  };
  const indexAlternates = Object.fromEntries(LANGUAGE_CODES.map((code) => [GUIDE_LANGUAGES[code].htmlLang, `/${GUIDE_LANGUAGES[code].dir}/index.html`]));
  const printAllLanguageLinks = LANGUAGE_CODES.map((code) => ({
    code, name: LANGUAGE_INFO[code].name, htmlLang: GUIDE_LANGUAGES[code].htmlLang, href: `/${GUIDE_LANGUAGES[code].dir}/${PRINT_ALL_PAGE}`,
  }));

  // Every language sits in a folder under guide/ (English in guide/ itself), so the whole tree goes at once,
  // before any of it is written. The folders the languages had in the top folder until 1.216 go too: a checkout
  // that was built before would otherwise still export them.
  await Promise.all(["guide", ...Object.keys(oldAddresses.folders)].map((folder) => rm(join(publicDirectory, folder), { recursive: true, force: true })));
  await Promise.all(Object.values(GUIDE_LANGUAGES).map((strings) => mkdir(join(publicDirectory, strings.dir, "img"), { recursive: true })));

  let pendingWrites = null;
  for (const [language, strings] of Object.entries(GUIDE_LANGUAGES)) {
    const chapters = effective[language];
    const messages = await loadMessages(language);
    const shortcutsHtml = renderShortcuts(shortcutGroups, messages, language);
    const shapeSheetHtml = renderShapeSheet({ messages, iconExists: (rel) => shapeIconExists.has(rel) });
    const chapterSlugByNumber = effectiveSlugByLangAndNumber.get(language);
    const chapterSlug = (number) => chapterSlugByNumber?.get(number);
    const footer = renderFooter({ language, messages, environment, version, chapterSlugs: { shortcuts: chapterSlug("13"), faq: chapterSlug("18") } });
    const outputRoot = join(publicDirectory, strings.dir);

    // The pictures are shared: a language copies only the ones it has of its own,
    // and every other picture is taken where the English guide keeps it. Copying
    // them into each language folder cost 3 MB per language in the export, which
    // the desktop package pays for in its budget.
    const ownPictures = new Set();
    const imageSizes = new Map(englishImageSizes);
    const ownImageDirectory = join(guideSource, "images", language);
    if (language === "en") {
      await Promise.all([...englishImageBytes.entries()].map(async ([file, bytes]) => {
        const name = file.slice(0, -5);
        ownPictures.add(name);
        await writeFile(join(outputRoot, "img", file), bytes);
      }));
      englishImageBytes.clear();
    } else if (existsSync(ownImageDirectory)) {
      const ownFiles = (await readdir(ownImageDirectory)).filter((file) => file.endsWith(".webp"));
      await Promise.all(ownFiles.map(async (file) => {
        const name = file.slice(0, -5);
        ownPictures.add(name);
        const bytes = await readFile(join(ownImageDirectory, file));
        await writeFile(join(outputRoot, "img", file), bytes);
        imageSizes.set(name, webpSize(bytes));
      }));
    }

    /** For each heading of this language's own chapter, the id of the English heading it stands for (see englishHeadingPairs). */
    const englishHeadingIdsFor = (chapter) => {
      if (language === "en" || chapter.fallback) return null;
      const source = englishChaptersByNumber.get(chapter.number);
      return source ? englishHeadingPairsFromEntries(entriesFor(chapter.body), entriesFor(source.body)) : null;
    };

    const searchIndex = [];
    const printable = [];
    const writes = [];
    // Each page's rendered text by its slug, for checking the links into sections once all pages of the language are there.
    const renderedPages = new Map();
    for (const [position, chapter] of chapters.entries()) {
      const context = {
        language,
        environment,
        messages,
        values,
        shortcutsHtml,
        shapeSheetHtml,
        toolIcons,
        icons: guideIcons,
        imageSize: (name) => imageSizes.get(name) ?? null,
        imageSrc: (name) => (ownPictures.has(name) ? `/${strings.dir}/img/${name}.webp` : `/${GUIDE_LANGUAGES.en.dir}/img/${name}.webp`),
        references: { uiKeys: new Set(), shots: new Set(), chapters: new Set() },
        englishHeadingIds: englishHeadingIdsFor(chapter),
        ownHeadingIds: new Set(headingIdsFromEntries(entriesFor(chapter.body))),
        chapterSlug: chapter.fallback
          ? (englishSlug) => {
              const number = englishNumberBySlug.get(englishSlug);
              return number === undefined ? undefined : chapterSlugByNumber?.get(number);
            }
          : undefined,
      };
      let rendered;
      try {
        rendered = renderBlocks(chapter.body, context);
      } catch (error) {
        throw new Error(`${language}/${chapter.file}: ${error.message}`);
      }
      for (const name of context.references.shots) {
        if (!imageSizes.has(name)) result.warnings.push(`${language}/${chapter.file}: picture "${name}" is missing`);
      }
      const path = `/${strings.dir}/${chapter.slug}.html`;
      // Only the languages that really translated this chapter are alternates of each other; a page showing English text points at the English one.
      const alternates = alternatesFor(chapter.number);
      const englishPath = chapter.fallback ? `/${english.dir}/${chapter.slug}.html` : undefined;
      const previous = chapters[position - 1];
      const next = chapters[position + 1];
      const toc = rendered.headings.length > 2
        ? `<div class="toc${chapter.deepContents ? " toc-deep" : ""}"><b>${escapeHtml(strings.onThisPage)}</b><ul>${rendered.headings.map((heading) => `<li><a href="#${heading.id}">${heading.text}</a>${chapter.deepContents && heading.children?.length ? `<ul>${heading.children.map((child) => `<li><a href="#${child.id}">${child.text}</a></li>`).join("")}</ul>` : ""}</li>`).join("")}</ul></div>`
        : "";
      const pager = `<div class="pager">${previous ? `<a href="/${strings.dir}/${previous.slug}.html"><small>${escapeHtml(strings.previous)}</small>${escapeHtml(previous.title)}</a>` : ""}${next ? `<a class="next" href="/${strings.dir}/${next.slug}.html"><small>${escapeHtml(strings.next)}</small>${escapeHtml(next.title)}</a>` : ""}</div>`;
      const notice = chapter.fallback ? `<p class="not-translated" role="note" lang="${strings.htmlLang}">${escapeHtml(strings.notTranslated)}</p>\n` : "";
      const body = `<h1>${escapeHtml(chapter.title)}</h1>\n<p class="lead">${escapeHtml(chapter.summary)}</p>\n${notice}${toc}\n${wrapSections(rendered.html)}\n${pager}`;
      const page = pageShell({
        language, title: `${chapter.title} - ${strings.site}`, description: chapter.summary, path, alternates, chapters,
        current: chapter.slug, body,
        footer: rendered.html.includes("print-sheet-button") ? `${footer}
    <script>${PRINT_SHEET_SCRIPT}</script>` : footer,
        languageLinks: languageLinksFor(chapter.number), englishPath,
      });
      writes.push(writeFile(join(outputRoot, `${chapter.slug}.html`), page));
      printable.push({ chapter, html: rendered.html });
      renderedPages.set(chapter.slug, { file: chapter.file, html: rendered.html });
      searchIndex.push(...searchEntries({ title: chapter.title, summary: chapter.summary, html: rendered.html, path }));
      // A page that only shows English text is no page of its own for a search engine.
      if (!chapter.fallback) result.pages.push({ path, alternates });
    }

    result.warnings.push(...brokenSectionLinks(language, renderedPages));
    writes.push(writeFile(join(outputRoot, PRINT_ALL_PAGE), renderPrintAll({ language, chapters, printable, footer, languageLinks: printAllLanguageLinks })));

    const cards = chapters
      .map((chapter) => `<li><a href="/${strings.dir}/${chapter.slug}.html"><b>${escapeHtml(chapter.title)}</b><span>${escapeHtml(chapter.summary)}</span></a></li>`)
      .join("");
    // The frequent questions, named above the chapters too: who comes with a question need not find the last card.
    const faq = chapters.find((chapter) => chapter.deepContents);
    const faqLink = faq ? `<p class="faq-link"><a href="/${strings.dir}/${faq.slug}.html"><b>${escapeHtml(faq.title)}</b><span>${escapeHtml(faq.summary)}</span></a></p>\n` : "";
    const indexPath = `/${strings.dir}/index.html`;
    const indexPage = pageShell({
      language, title: strings.site, description: strings.overviewLead, path: indexPath,
      alternates: indexAlternates, chapters, current: "", footer,
      body: `<h1>${escapeHtml(strings.site)}</h1>\n<p class="lead">${escapeHtml(strings.overviewLead)}</p>\n${faqLink}${printLink(strings, "in-page")}\n<ul class="cards">${cards}</ul>`,
      languageLinks: languageLinksFor(null),
    });
    writes.push(writeFile(join(outputRoot, "index.html"), indexPage));
    writes.push(writeFile(join(outputRoot, "search-index.json"), JSON.stringify(searchIndex)));
    const helpCards = toolCards({
      cards: TOOL_CARDS, chapters, english: effective.en, messages, language,
      imageSrc: (name) => `/${ownPictures.has(name) ? strings.dir : GUIDE_LANGUAGES.en.dir}/img/${name}.webp`,
      imageSize: (name) => imageSizes.get(name) ?? null,
      shapeIcon: (shapeId) => shapeIconCache.get(shapeId) ?? null,
      headingEntriesCache,
    });
    writes.push(writeFile(join(outputRoot, "tool-cards.json"), JSON.stringify(helpCards)));
    if (pendingWrites) await pendingWrites;
    pendingWrites = Promise.all(writes);
    result.pages.unshift({ path: indexPath, alternates: indexAlternates });
  }
  if (pendingWrites) await pendingWrites;

  // The app, support, PDF and logo pages are indexed and linked from every guide; each is one URL that picks its
  // language itself (?lang= only chooses it), so each goes in once with x-default only.
  const urls = [
    { path: "/", alternates: { "x-default": "/" } },
    { path: "/support.html", alternates: { "x-default": "/support.html" } },
    { path: "/pdfs.html", alternates: { "x-default": "/pdfs.html" } },
    { path: "/logos.html", alternates: { "x-default": "/logos.html" } },
    ...result.pages,
  ];
  const entry = ({ path, alternates }) => {
    const links = Object.entries(withDefaultLanguage(alternates)).map(([code, href]) => `\n    <xhtml:link rel="alternate" hreflang="${code}" href="${SITE}${href}"/>`).join("");
    return `  <url>\n    <loc>${SITE}${path}</loc>${links}\n  </url>`;
  };
  await writeFile(
    join(publicDirectory, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.map(entry).join("\n")}\n</urlset>\n`,
  );
  for (const warning of result.warnings) log(`Guide: ${warning}`);
  log(`Guide: ${result.pages.length} pages built`);
  return result;
}

if (isMainScript(import.meta.url)) {
  await buildGuide();
}
