import { FONT_MANAGER_OPTION } from "@/lib/fontManagerEvents";
import { t, tPlural } from "@/lib/i18n";
import { BUILT_IN_TEXT_FONTS } from "@/lib/textFontNames";
import { customFontList, ensureJapaneseGlyphs, textFontLabel } from "@/lib/textFonts";
import { missingFontCharacters } from "@/lib/textGeometry";

/**
 * The fonts a text can have, for a font list: the built-in ones, then the fonts of one's own this browser keeps or the open
 * design brought along, and "Your own fonts …" to add one. A font the design names but nobody has here shows as missing.
 */
export function textFontOptions(current: string): { value: string; label: string; group: string }[] {
  const builtIn = t("font.builtInGroup");
  const own = t("font.customGroup");
  const options = [
    ...BUILT_IN_TEXT_FONTS.map((value) => ({ value, label: value, group: builtIn })),
    ...customFontList().map((font) => ({ value: font.id, label: font.name, group: own })),
  ];
  if (!options.some((option) => option.value === current)) options.push({ value: current, label: textFontLabel(current) ?? t("font.missing"), group: own });
  options.push({ value: FONT_MANAGER_OPTION, label: t("font.manage"), group: own });
  return options;
}

/** A hint naming characters the font lacks and draws "?" for, or undefined when all are there. */
export function missingFontHint(
  text: string,
  fontName: string | undefined,
  options?: { vertical?: boolean; multiline?: boolean },
): string | undefined {
  if (!text.trim()) return undefined;
  ensureJapaneseGlyphs(text);
  const { characters, more } = missingFontCharacters(text, fontName, options);
  if (!characters.length) return undefined;
  const chars = `${characters.join(", ")}${more ? ", …" : ""}`;
  return tPlural(more ? characters.length + 1 : characters.length, "prop.textMissingChar", "prop.textMissingChars", { chars });
}

