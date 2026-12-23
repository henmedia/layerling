import { queryTokens, searchWords, wordHolds } from "@/lib/commandSearch";
import { HELD_TITLE } from "@/lib/penHoverTip";

/**
 * The search of the settings window. It reads what the window shows - label, hint and choices of every row - so a new
 * setting is found without being entered anywhere, in every language of the interface. The words it is also known by
 * come from settingsKeywords.ts.
 */

/** Wrappers that hold several settings: each setting inside is found on its own. */
const CONTAINERS = [
  ".workspace-dimensions",
  ".workspace-shape-card",
  ".workspace-shape-dimensions",
  ".workspace-shape-specials",
  ".workspace-shape-special-fields",
  ".workspace-backup-settings",
  ".ribbon-buttons-setting",
  ".ribbon-buttons-group",
  ".ribbon-buttons-tools",
].join(",");

/** The heading of a wrapper: shown with every hit inside, and a hit itself. */
const HEADINGS = [".workspace-shape-card-heading", ".workspace-shape-specials-heading", ".ribbon-buttons-head", "summary"].join(",");

/** Belongs to the setting above it: searched, shown and counted with it. */
const FOLLOWERS = ["p", ".workspace-history-custom"].join(",");

const SECTION = "[data-settings-section]";
const SECTION_HEADING = ".workspace-section-heading";
const HIGHLIGHT_NAME = "layerling-settings-search";
/** How many matching choices of a menu are named under it. */
const MAX_NAMED_OPTIONS = 3;

export const SETTINGS_SEARCH_ATTRIBUTES = {
  hidden: "data-search-hidden",
  hit: "data-search-hit",
  options: "data-search-options",
  opened: "data-search-opened",
} as const;
const ATTR = SETTINGS_SEARCH_ATTRIBUTES;

export type SettingsSearchCounts = Record<string, number>;

/** The words of a text, remembered: the list of printers alone is hundreds of texts, asked for at every key. */
const wordCache = new Map<string, string[]>();
function cachedWords(text: string): string[] {
  let found = wordCache.get(text);
  if (!found) {
    if (wordCache.size > 4000) wordCache.clear();
    found = searchWords(text);
    wordCache.set(text, found);
  }
  return found;
}

const wordsHold = (words: readonly string[], spellings: readonly string[]) => words.some((word) => spellings.some((token) => wordHolds(word, token)));

function matchSettingTokens(tokens: readonly (readonly string[])[], text: string, options: readonly string[]): { options: string[] } | null {
  if (tokens.length === 0) return null;
  const words = cachedWords(text);
  const rest = tokens.filter((spellings) => !wordsHold(words, spellings));
  if (rest.length === 0) return { options: [] };
  const found = options.filter((option) => {
    const optWords = cachedWords(option);
    return rest.every((spellings) => wordsHold(optWords, spellings));
  });
  return found.length > 0 ? { options: found } : null;
}

/**
 * Whether a setting matches: every typed word stands in its text, or the words its text leaves over stand together in
 * one of its choices ("printer bambu"). Those choices are named. `null`: no match.
 */
export function matchSetting(query: string, text: string, options: readonly string[]): { options: string[] } | null {
  return matchSettingTokens(queryTokens(query), text, options);
}

function matchRangesTokens(tokens: readonly string[], text: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  // An apostrophe in a Cyrillic word is part of it, as in the search itself (Ukrainian "прив’язка").
  for (const match of text.matchAll(/[\p{L}\p{N}\p{M}]+(?:['\u2018\u2019]\p{Script=Cyrillic}[\p{L}\p{N}\p{M}]*)*/gu)) {
    const word = match[0];
    const spellings = cachedWords(word);
    const token = tokens.find((entry) => spellings.some((spelling) => wordHolds(spelling, entry)));
    if (token === undefined) continue;
    const lower = word.toLowerCase();
    // A word whose spelling was folded ("Fläche" for "flaeche") has no such place in it: the whole word is marked.
    const at = lower.indexOf(token);
    if (at >= 0 && lower.length === word.length) ranges.push([match.index + at, match.index + at + token.length]);
    else ranges.push([match.index, match.index + word.length]);
  }
  return ranges;
}

/** The places of a text that answer the query, for marking them. */
export function matchRanges(query: string, text: string): Array<[number, number]> {
  return matchRangesTokens(queryTokens(query).flat(), text);
}

function textNodes(root: Element): Text[] {
  const hasSelect = root.getElementsByTagName("option").length > 0 || root.getElementsByTagName("optgroup").length > 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (!node.data.trim()) continue;
    if (hasSelect) {
      const parent = node.parentElement;
      if (parent && (parent.tagName === "OPTION" || parent.tagName === "OPTGROUP" || parent.closest("option, optgroup"))) continue;
    }
    nodes.push(node);
  }
  return nodes;
}

function rowTextsWithNodes(element: Element): { texts: string[]; nodes: Text[] } {
  const nodes = textNodes(element);
  const texts = nodes.map((node) => node.data);
  const inShapeCard = Boolean(element.closest(".workspace-shape-card"));
  const collect = (entry: Element) => {
    if (entry.matches(".ribbon-buttons-move, .guide-help-link")) return;
    // The fields of a shape carry the name of their tab as help, which would find all of them.
    const help = inShapeCard || entry.closest(".workspace-shape-card") ? null : entry.getAttribute("data-help");
    if (help) texts.push(help);
    const title = entry.getAttribute("title") ?? entry.getAttribute(HELD_TITLE);
    if (title) texts.push(title);
  };
  collect(element);
  for (const entry of element.querySelectorAll(`[data-help], [title], [${HELD_TITLE}]`)) collect(entry);
  return { texts, nodes };
}

function optionTexts(elements: readonly Element[]): string[] {
  const out: string[] = [];
  for (const element of elements) {
    const options = element.getElementsByTagName("option");
    for (let i = 0; i < options.length; i += 1) {
      const text = options[i].textContent?.trim();
      if (text) out.push(text);
    }
  }
  return out;
}

type Row = { element: Element; followers: Element[] };

const rowElements = (row: Row) => [row.element, ...row.followers];

export type SettingsSearchOptions = {
  query: string;
  /** "filter" shows the hits alone, "mark" leaves everything and marks them. */
  mode: "filter" | "mark";
  /** Extra words of a setting, by the texts it shows (its label, its help). */
  keywords: ReadonlyMap<string, readonly string[]>;
  /** What was shown for this query already: a setting does not vanish because changing it changed its hint. */
  kept: WeakSet<Element>;
};

/** Takes every trace of the search off the window again. */
export function clearSettingsSearch(root: Element) {
  for (const element of root.querySelectorAll(`[${ATTR.hidden}], [${ATTR.hit}], [${ATTR.options}]`)) {
    element.removeAttribute(ATTR.hidden);
    element.removeAttribute(ATTR.hit);
    element.removeAttribute(ATTR.options);
  }
  setHighlights([]);
}

/** Folds the groups the search opened shut again, except those that still hold a hit. */
export function closeSearchOpened(root: Element, except: ReadonlySet<Element> = new Set()) {
  for (const details of root.querySelectorAll<HTMLDetailsElement>(`details[${ATTR.opened}]`)) {
    if (except.has(details)) continue;
    details.open = false;
    details.removeAttribute(ATTR.opened);
  }
}

type HighlightRegistry = { set(name: string, value: unknown): void; delete(name: string): void };

/** Marks ranges without touching the DOM React owns. A browser without the interface shows the hits unmarked. */
function setHighlights(ranges: Range[]) {
  const registry = typeof CSS === "undefined" ? undefined : (CSS as unknown as { highlights?: HighlightRegistry }).highlights;
  const HighlightClass = (globalThis as unknown as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight;
  if (!registry || !HighlightClass) return;
  if (ranges.length === 0) registry.delete(HIGHLIGHT_NAME);
  else registry.set(HIGHLIGHT_NAME, new HighlightClass(...ranges));
}

/** Searches every section shown and returns the number of hits of each. */
export function applySettingsSearch(root: Element, { query, mode, keywords, kept }: SettingsSearchOptions): SettingsSearchCounts {
  clearSettingsSearch(root);
  const tokens = queryTokens(query);
  const flatTokens = tokens.flat();
  const filter = mode === "filter";
  const counts: SettingsSearchCounts = {};
  const ranges: Range[] = [];
  const openWith = new Set<Element>();
  const hide = (element: Element) => {
    if (filter) element.setAttribute(ATTR.hidden, "");
  };
  const markNodes = (nodes: readonly Text[]) => {
    if (flatTokens.length === 0) return;
    for (const node of nodes) {
      for (const [from, to] of matchRangesTokens(flatTokens, node.data)) {
        const range = document.createRange();
        range.setStart(node, from);
        range.setEnd(node, to);
        ranges.push(range);
      }
    }
  };
  const markWords = (element: Element) => markNodes(textNodes(element));
  const evaluate = (row: Row): { matched: boolean; nodesByElement: Text[][] } => {
    const elements = rowElements(row);
    const texts: string[] = [];
    const nodesByElement: Text[][] = [];
    for (const element of elements) {
      const info = rowTextsWithNodes(element);
      nodesByElement.push(info.nodes);
      for (const text of info.texts) texts.push(text);
    }
    const extra: string[] = [];
    for (const text of texts) {
      const found = keywords.get(text.trim());
      if (found) extra.push(...found);
    }
    const match = matchSettingTokens(tokens, extra.length ? `${texts.join(" ")} ${extra.join(" ")}` : texts.join(" "), optionTexts(elements));
    if (!match) return { matched: kept.has(row.element), nodesByElement };
    if (match.options.length > 0) {
      const named = match.options.slice(0, MAX_NAMED_OPTIONS).join(", ");
      row.element.setAttribute(ATTR.options, match.options.length > MAX_NAMED_OPTIONS ? `${named}, …` : named);
    }
    kept.add(row.element);
    return { matched: true, nodesByElement };
  };
  /** How many settings of this wrapper match. */
  const search = (container: Element): number => {
    const headings: Element[] = [];
    const rows: Row[] = [];
    const inner: Element[] = [];
    let last: Row | null = null;
    for (const child of container.children) {
      if (child.matches(SECTION_HEADING)) continue;
      if (child.matches("hr")) {
        hide(child);
      } else if (child.matches(HEADINGS)) {
        headings.push(child);
      } else if (child.matches(CONTAINERS)) {
        inner.push(child);
        last = null;
      } else if (last && child.matches(FOLLOWERS)) {
        last.followers.push(child);
      } else {
        last = { element: child, followers: [] };
        rows.push(last);
      }
    }
    let count = 0;
    for (const row of rows) {
      const { matched, nodesByElement } = evaluate(row);
      const elements = rowElements(row);
      if (matched) {
        count += 1;
        for (let i = 0; i < elements.length; i += 1) {
          elements[i].setAttribute(ATTR.hit, "");
          markNodes(nodesByElement[i]);
        }
      } else {
        elements.forEach(hide);
      }
    }
    for (const element of inner) count += search(element);
    if (count > 0 && container instanceof HTMLDetailsElement) {
      openWith.add(container);
      // Opened once: a group the user folds shut stays shut.
      if (!container.open && !container.hasAttribute(ATTR.opened)) {
        container.setAttribute(ATTR.opened, "");
        container.open = true;
      }
    }
    for (const element of headings) {
      const { matched, nodesByElement } = evaluate({ element, followers: [] });
      if (!matched) continue;
      count += 1;
      element.setAttribute(ATTR.hit, "");
      markNodes(nodesByElement[0]);
    }
    if (count === 0) hide(container);
    return count;
  };
  for (const section of root.querySelectorAll(SECTION)) {
    let count = search(section);
    const title = section.querySelector(`${SECTION_HEADING} strong`);
    // Typed the name of a tab: the whole of it, when nothing in it goes by that name.
    if (count === 0 && title && matchSettingTokens(tokens, title.textContent ?? "", [])) {
      for (const element of [section, ...section.querySelectorAll(`[${ATTR.hidden}]`)]) element.removeAttribute(ATTR.hidden);
      count = 1;
    }
    if (count > 0 && title) markWords(title);
    counts[section.getAttribute("data-settings-section") ?? ""] = count;
  }
  closeSearchOpened(root, openWith);
  setHighlights(ranges);
  return counts;
}
