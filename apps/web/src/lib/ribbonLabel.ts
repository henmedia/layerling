/**
 * The names of the ribbon's groups that do not fit over a folded group's one button (64 px, two lines of 9 px type), so
 * that no word is broken in its middle there: "ZWISCHENA/BLAGE", "SICHTBARKE/IT". In order of preference a name is set a
 * little smaller ("tight" 8.5 px, "small" 8 px), or a long word gets the syllable it may part at, or, where a name needs
 * a third line, the lines move together ("three"). The steps are in globals.css beside the folded label; an open group
 * is as wide as its name and shows none of this. ribbonLabel.test.ts measures every name in every language.
 */
export type RibbonLabelFit = "tight" | "small" | "three";

/** Where a word may part: with a hyphen, and without one (Japanese). */
const SOFT_HYPHEN = "\u00ad";
const BREAK = "\u200b";

/** By the name as it stands in the messages; "|" is a soft hyphen, "/" a break without one. */
const LONG_LABELS: Readonly<Record<string, { fit?: RibbonLabelFit; parts?: string }>> = {
  // cs
  "Uspořádání": { fit: "tight" },
  "Zrcadlení a opakování": { fit: "tight" },
  // da, nb
  "Udklipsholder": { parts: "Udklips|holder" },
  "Utklippstavle": { parts: "Utklipps|tavle" },
  // de
  "Zwischenablage": { parts: "Zwischen|ablage" },
  "Sichtbarkeit": { fit: "small" },
  "Oberfläche": { fit: "tight" },
  // es, pt
  "Portapapeles": { parts: "Porta|papeles" },
  "Área de transferência": { fit: "three", parts: "Área de transfe|rência" },
  "Espelhamento e padrões": { fit: "three", parts: "Espelha|mento e padrões" },
  // fr: with word-break "keep-all" Firefox does not part after a hyphen by itself
  "Presse-papiers": { parts: "Presse-/papiers" },
  // hu
  "Előzmények": { fit: "tight" },
  "Láthatóság": { fit: "tight" },
  "Elrendezés": { fit: "tight" },
  // it
  "Cronologia": { fit: "tight" },
  "Dividi e modifica forma": { fit: "three" },
  // nl
  "Geschiedenis": { fit: "small" },
  "Zichtbaarheid": { parts: "Zichtbaar|heid" },
  "Combineren": { fit: "tight" },
  // pl
  "Widoczność": { fit: "tight" },
  "Powierzchnia": { parts: "Powierz|chnia" },
  // ro
  "Oglindire și model repetat": { fit: "three" },
  // sl
  "Združevanje": { fit: "small" },
  "Razporeditev": { parts: "Razpore|ditev" },
  "Priljubljeni": { fit: "tight" },
  // tr
  "Görünürlük": { fit: "small" },
  "Kenarlar ve duvarlar": { fit: "tight" },
  // ru, uk
  "Объединение": { parts: "Объеди|нение" },
  "Разделение и форма": { fit: "tight" },
  "Поверхность": { parts: "Поверх|ность" },
  "Расположение": { parts: "Располо|жение" },
  "Розташування": { parts: "Розташу|вання" },
  // ja
  "クリップボード": { fit: "tight" },
  "ミラーとパターン": { parts: "ミラーと/パターン" },
};

/** A group's name for its label in the ribbon: what the label shows, and how it is set while the group is folded. */
export function ribbonLabel(name: string): { children: string; "data-fit"?: RibbonLabelFit } {
  const long = Object.prototype.hasOwnProperty.call(LONG_LABELS, name) ? LONG_LABELS[name]! : null;
  if (!long) return { children: name };
  return { children: long.parts?.replace(/\|/g, SOFT_HYPHEN).replace(/\//g, BREAK) ?? name, "data-fit": long.fit };
}

/** The text of a label without the places it may part at, for whoever reads it from the page. */
export const withoutBreaks = (text: string) => text.replace(/[\u00ad\u200b]/g, "");
