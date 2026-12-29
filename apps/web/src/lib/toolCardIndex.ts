import { LANGUAGE_INFO, type Language } from "@/lib/languages";
import type { HelpResult } from "@/lib/guideHelp";
import type { GuidePrepared } from "@/lib/guideSearchCore";
import { TOOL_CARDS } from "@/lib/toolCards";

/** What the card of a tool shows: the guide's words about it, their address and the tool's picture with its size. */
export type ToolCard = { t: string; u: string; p?: string; w?: number; h?: number };
export type ToolCardIndex = Record<string, ToolCard>;

/** The tool an element belongs to (`data-tool-card`, falling back to `data-favorite-id`), "" for one without a card. */
export function toolWithCard(element: Element | null): string {
  const marked = element?.closest("[data-tool-card], [data-favorite-id]");
  const id = marked?.getAttribute("data-tool-card") ?? marked?.getAttribute("data-favorite-id") ?? "";
  return Object.hasOwn(TOOL_CARDS, id) ? id : "";
}

export function toolCardsUrl(language: Language): string {
  return `/${(LANGUAGE_INFO[language] ?? LANGUAGE_INFO.en).guideDir}/tool-cards.json`;
}

/**
 * The answer of Interactive Help about a tool that has a card: the card's words and its section instead of the best match of
 * the search, which goes by the name alone; the other places the search found stay below it.
 */
export function helpWithToolCard(result: HelpResult, card: ToolCard | undefined, prepared: GuidePrepared[]): HelpResult {
  const entry = card && prepared.find((candidate) => candidate.e.u === card.u)?.e;
  if (!card || !entry) return result;
  const others = [result.best, ...result.more].filter((match) => match !== null && match.entry.u !== card.u) as HelpResult["more"];
  return { ...result, best: { entry, summary: card.t }, more: others.slice(0, 2) };
}

const indexes = new Map<string, Promise<ToolCardIndex | null>>();

/** The help cards in a language, fetched once and kept; null when there are none (the guide was never built), which is asked again next time. */
export function loadToolCards(language: Language, fetcher: typeof fetch = fetch): Promise<ToolCardIndex | null> {
  const url = toolCardsUrl(language);
  let loading = indexes.get(url);
  if (!loading) {
    loading = fetcher(url)
      .then((response) => (response.ok ? response.json() : null))
      .then((cards: ToolCardIndex | null) => (cards && typeof cards === "object" && !Array.isArray(cards) ? cards : null))
      .catch(() => null);
    loading.then((cards) => { if (!cards) indexes.delete(url); });
    indexes.set(url, loading);
  }
  return loading;
}
