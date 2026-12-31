/**
 * The catalogue's own sentences (docs/shape-catalogue/ui.<lang>.json), in the language of the build. Everything else the
 * catalogue says comes from the editor itself. Numbers are written as that language writes them.
 */
import english from "../../docs/shape-catalogue/ui.en.json";
import { numberLocale, shownNumber, t } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages.en";

export type CatalogueStrings = typeof english;
export type StringKey = Exclude<keyof CatalogueStrings, "howTo">;

let strings: CatalogueStrings = english;

export const useStrings = (next: CatalogueStrings) => {
  strings = next;
};

export const number = (value: number) => {
  const rounded = Math.round(value * 1000) / 1000;
  return Math.abs(rounded) >= 10000 ? rounded.toLocaleString(numberLocale(), { maximumFractionDigits: 3 }) : shownNumber(rounded);
};

/** `{t:key}` quotes the editor's own name for something, `{name}` takes the value given here. */
export function fill(template: string, values: Record<string, string | number> = {}): string {
  return template.replace(/\{(t:)?([\w.]+)\}/g, (match, editor: string | undefined, name: string) => {
    if (editor) return t(name as MessageKey);
    return Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match;
  });
}

export const say = (key: StringKey, values?: Record<string, string | number>) => fill(strings[key], values);

export const howToCards = (values: Record<string, string | number>): [string, string][] =>
  strings.howTo.map(([head, body]) => [fill(head, values), fill(body, values)]);

/** Every sentence of the pages, the editor's names filled in; the placeholders of the pages stay for the layout. */
export function pageStrings(values: Record<string, string | number>) {
  const flat = Object.fromEntries((Object.keys(strings) as (keyof CatalogueStrings)[]).filter((key) => key !== "howTo").map((key) => [key, fill(strings[key as StringKey])]));
  return { ...(flat as Record<StringKey, string>), howTo: howToCards(values) };
}
