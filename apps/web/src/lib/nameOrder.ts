import { numberLocale } from "@/lib/i18n";

/**
 * Arabic, Persian, Thai and full-width digits as 0 to 9 (each row of them starts at a multiple of 16): the browser counts their numbers too, but with a zero in front it gave three
 * names an order that went round in a circle.
 */
function plainDigits(name: string): string {
  return /[\u0660-\u0669\u06f0-\u06f9\u0e50-\u0e59\uff10-\uff19]/.test(name) ? name.replace(/[\u0660-\u0669\u06f0-\u06f9\u0e50-\u0e59\uff10-\uff19]/g, (digit) => String(digit.charCodeAt(0) & 15)) : name;
}

let collator: { locale: string; compare: (a: string, b: string) => number } | null = null;

/**
 * The order of names a person gave, as the file manager of the computer lists them: numbers go by their size
 * ("Box 2" before "Box 10"), letters as the language sorts them. Names that are equal that way ("1" and "01")
 * go by their spelling, so a list never changes its order by itself.
 */
export function compareNames(a: string, b: string): number {
  const locale = numberLocale();
  if (collator?.locale !== locale) collator = { locale, compare: new Intl.Collator(locale, { numeric: true }).compare };
  return collator.compare(plainDigits(a), plainDigits(b)) || (a < b ? -1 : a > b ? 1 : 0);
}

/** The order of folder paths: each folder by its name, and what is in it right below it. Blanks round the slash do not count. */
export function comparePaths(a: string, b: string): number {
  const left = a.split("/").map((name) => name.trim());
  const right = b.split("/").map((name) => name.trim());
  for (let index = 0; index < Math.min(left.length, right.length); index += 1) {
    const order = compareNames(left[index], right[index]);
    if (order) return order;
  }
  return left.length - right.length;
}
