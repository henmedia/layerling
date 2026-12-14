/**
 * The languages layerling speaks, and everything about each one that is not a translated
 * sentence: how it names itself, how it writes numbers, where its community meets, and which
 * folder holds its guide. The build-only guide page chrome texts live in `guideLanguageTexts.ts`. One entry per language is all the code has to know; the sentences
 * themselves live in `messages.<code>.ts` and the guide in `docs/guide/<code>/`.
 *
 * Plain data on purpose, with no imports: the interface reaches it, and so does the guide builder
 * (scripts/build-guide.mjs) and the translation status script, which read it as a module in Node.
 * Keep it to what Node can run as it stands: types and constants, nothing else.
 *
 * To add a language, see docs/TRANSLATING.md.
 */
/*
 * The order of the language menu. English comes first, as the language everything falls back to;
 * then the languages written in the Latin alphabet, sorted by the name each one gives itself
 * (Čeština, Dansk, Deutsch, Français, ...); then the others, by the name in their own script.
 * A new language goes in at its place, not at the end.
 */
export const LANGUAGES = ["en", "ms", "cs", "da", "de", "es", "fr", "it", "hu", "nl", "nb", "pl", "pt-pt", "pt-br", "ro", "sl", "fi", "sv", "tr", "ru", "he", "ar", "th", "ko", "ja", "zh-cn", "zh-tw"] as const;
export type Language = (typeof LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = "en";

/**
 * Tags that name a script, region, or macrolanguage before a language entry of their own:
 * browsers write zh-Hans, zh-Hant, zh-HK, zh-MO and zh-SG instead of zh-CN and zh-TW, and
 * generic no / no-NO for Norwegian Bokmål (nb).
 */
export const LANGUAGE_TAG_ALIASES: Readonly<Record<string, Language>> = {
  no: "nb",
  "zh-hans": "zh-cn",
  "zh-hant": "zh-tw",
  "zh-hk": "zh-tw",
  "zh-mo": "zh-tw",
  "zh-sg": "zh-cn",
};

export type LanguageInfo = {
  /** The language's own name, as the language list shows it. */
  name: string;
  /** The tag for the `lang` attribute and for hreflang. */
  htmlLang: string;
  /** The locale numbers are written in (separators, grouping). */
  numberLocale: string;
  /** Opening and closing quotation marks. */
  quotes: readonly [string, string];
  /** Folder of its guide pages under the site root. */
  guideDir: string;
  /** Where its community meets: the forum or the project's discussions. */
  communityUrl: string;
  /** The README that explains the project in this language, as a file name in the repository. */
  readme: string;
  /** The anchor of the Windows quickstart section in that README. */
  quickstartAnchor: string;
  /** The built-in labels of the legal links in the footer. */
  legal: { imprint: string; privacy: string };
  /**
   * Whether people write "ae", "oe" and "ue" for the letters ä, ö and ü, as German does when the
   * keyboard has none; the guide search then finds one for the other.
   */
  asciiUmlauts: boolean;
  /** Names of keys and mouse actions where the language does not use the English ones. */
  keyNames: Readonly<Record<string, string>>;
  /**
   * Whether the language has every sentence of the interface. A complete language is held to it by
   * a test; any other shows the English sentence where its own is missing.
   */
  complete: boolean;
};

const GITHUB_DISCUSSIONS = "https://github.com/henmedia/layerling/discussions";
const DRUCKTIPPS_FORUM = "https://forum.drucktipps3d.de/forum/board/127-layerling/";

export const LANGUAGE_INFO: Readonly<Record<Language, LanguageInfo>> = {
  cs: {
    name: "Čeština",
    htmlLang: "cs",
    numberLocale: "cs-CZ",
    quotes: ["„", "“"],
    guideDir: "prirucka",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Údaje o provozovateli", privacy: "Ochrana osobních údajů" },
    keyNames: { Space: "Mezerník", Shift: "Shift", Delete: "Delete", Home: "Home", Click: "Kliknutí", RightClick: "Pravé tlačítko", MiddleClick: "Prostřední tlačítko", Drag: "Tažení" },
    asciiUmlauts: false,
    complete: true,
  },
  en: {
    name: "English",
    htmlLang: "en",
    numberLocale: "en-US",
    quotes: ["“", "”"],
    guideDir: "guide",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Imprint", privacy: "Privacy Policy" },
    keyNames: { RightClick: "Right click", MiddleClick: "Middle click" },
    asciiUmlauts: false,
    complete: true,
  },
  ms: {
    name: "Bahasa Melayu",
    htmlLang: "ms",
    numberLocale: "ms-MY",
    quotes: ["“", "”"],
    guideDir: "guide-ms",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Notis undang-undang", privacy: "Dasar privasi" },
    keyNames: { RightClick: "Klik kanan", MiddleClick: "Klik tengah" },
    asciiUmlauts: false,
    complete: true,
  },
  th: {
    name: "ไทย",
    htmlLang: "th",
    numberLocale: "th-TH",
    quotes: ["“", "”"],
    guideDir: "guide-th",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "ข้อมูลทางกฎหมาย", privacy: "นโยบายความเป็นส่วนตัว" },
    keyNames: { RightClick: "คลิกขวา", MiddleClick: "คลิกกลาง" },
    asciiUmlauts: false,
    complete: true,
  },
  de: {
    name: "Deutsch",
    htmlLang: "de",
    numberLocale: "de-DE",
    quotes: ["„", "“"],
    guideDir: "anleitung",
    communityUrl: DRUCKTIPPS_FORUM,
    readme: "README.de.md",
    quickstartAnchor: "schnellstart-unter-windows",
    legal: { imprint: "Impressum", privacy: "Datenschutz" },
    keyNames: { Ctrl: "Strg", Shift: "Umschalt", Delete: "Entf", Backspace: "Rücktaste", Home: "Pos1", End: "Ende", "Page Up": "Bild↑", "Page Down": "Bild↓", Space: "Leertaste", Click: "Klick", RightClick: "Rechtsklick", MiddleClick: "Mittelklick", Drag: "Ziehen" },
    asciiUmlauts: true,
    complete: true,
  },
  // Spanish as written in Spain: the whole interface and the 17 chapters of the guide, informal ("tú") like the German
  // "du". A browser that asks for the Spanish of Latin America (es-MX, es-AR, ...) gets it too, rather than English.
  // Not marked complete on purpose, like Hungarian: sentences added later show in English until the Spanish ones follow
  // in a small pull request, so a release never waits for them. The README stays English.
  es: {
    name: "Español",
    htmlLang: "es-ES",
    numberLocale: "es-ES",
    quotes: ["«", "»"],
    guideDir: "guia-es",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.es.md",
    quickstartAnchor: "inicio-rápido-en-windows",
    legal: { imprint: "Aviso legal", privacy: "Política de privacidad" },
    // The labels of a Spanish keyboard.
    keyNames: {
      Space: "Espacio",
      Ctrl: "Ctrl",
      Shift: "Mayús",
      Delete: "Supr",
      Backspace: "Retroceso",
      Home: "Inicio",
      End: "Fin",
      "Page Up": "Re Pág",
      "Page Down": "Av Pág",
      Enter: "Intro",
      Click: "Clic",
      RightClick: "Clic derecho", MiddleClick: "Clic central",
      Drag: "Arrastrar",
    },
    asciiUmlauts: false,
    complete: true,
  },
  // Norwegian Bokmål: the whole interface and the 18 chapters of the guide. Informal "du" like the German "du". Not marked
  // complete on purpose, like Finnish: sentences added later show in English until the Norwegian ones follow, so a release never
  // waits for them. The README stays English, so readme and quickstartAnchor point at the English one.
  nb: {
    name: "Norsk bokmål",
    htmlLang: "nb",
    numberLocale: "nb-NO",
    quotes: ["«", "»"],
    guideDir: "veiledning",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Utgiverinformasjon", privacy: "Personvern" },
    // Norwegian keyboards label the keys in English; only the mouse actions get Norwegian names.
    keyNames: { Space: "Mellomrom", Click: "Klikk", RightClick: "Høyreklikk", MiddleClick: "Midtklikk", Drag: "Dra" },
    asciiUmlauts: false,
    complete: true,
  },
  nl: {
    name: "Nederlands",
    htmlLang: "nl",
    numberLocale: "nl-NL",
    quotes: ["“", "”"],
    guideDir: "handleiding",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.nl.md",
    quickstartAnchor: "snelstart-op-windows",
    legal: { imprint: "Colofon", privacy: "Privacybeleid" },
    keyNames: { Space: "Spatie", Click: "Klik", RightClick: "Rechtsklik", MiddleClick: "Middelklik", Drag: "Slepen" },
    asciiUmlauts: false,
    complete: true,
  },
  fr: {
    name: "Français",
    htmlLang: "fr",
    numberLocale: "fr-FR",
    quotes: ["« ", " »"],
    guideDir: "guide-fr",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Mentions légales", privacy: "Politique de confidentialité" },
    keyNames: {
      Space: "Espace",
      Ctrl: "Ctrl",
      Shift: "Maj",
      Delete: "Suppr",
      Backspace: "Retour arrière",
      Home: "Début",
      Click: "Clic",
      RightClick: "Clic droit", MiddleClick: "Clic milieu",
      Drag: "Glisser",
    },
    asciiUmlauts: false,
    complete: true,
  },
  // Polish: added as a language that is fetched when chosen, not complete yet (missing sentences show in English).
  pl: {
    name: "Polski",
    htmlLang: "pl",
    numberLocale: "pl-PL",
    // Polish quotation marks: low opening, high closing (the same pair German uses).
    quotes: ["„", "”"],
    guideDir: "instrukcja",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.pl.md",
    quickstartAnchor: "szybki-start-w-windows",
    legal: { imprint: "Nota prawna", privacy: "Polityka prywatności" },
    // Polish keyboards label most keys in English; only the mouse actions get Polish names.
    keyNames: { Space: "Spacja", Click: "Klik", RightClick: "Prawy klik", MiddleClick: "Środkowy klik", Drag: "Przeciągnij" },
    asciiUmlauts: false,
    complete: true,
  },
  tr: {
    name: "Türkçe",
    htmlLang: "tr",
    numberLocale: "tr-TR",
    // Turkish uses the plain double quotation marks.
    quotes: ["“", "”"],
    guideDir: "kilavuz",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Künye", privacy: "Gizlilik" },
    // Turkish keyboards label the keys in English; only the mouse actions get Turkish names.
    keyNames: { Space: "Boşluk", Click: "Tık", RightClick: "Sağ tık", MiddleClick: "Orta tık", Drag: "Sürükle" },
    asciiUmlauts: false,
    complete: true,
  },
  ru: {
    name: "Русский",
    htmlLang: "ru",
    numberLocale: "ru-RU",
    quotes: ["«", "»"],
    guideDir: "ru",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Выходные данные", privacy: "Политика конфиденциальности" },
    keyNames: { Space: "Пробел", Ctrl: "Ctrl", Shift: "Shift", Delete: "Del", Backspace: "Backspace", Home: "Home", Click: "Щёлчок", RightClick: "Правый клик", MiddleClick: "Средний клик", Drag: "Перетаскивание" },
    asciiUmlauts: false,
    complete: true,
  },
  // Brazilian Portuguese: fetched when chosen, not complete yet (missing sentences show in English).
  // The code carries the region so it is never taken for the Portuguese of Portugal. It stays a
  // valid language tag, as every code here is; its export swaps the hyphen (MESSAGES_PT_BR).
  // The README and the guide stay English until they are translated.
  "pt-br": {
    name: "Português do Brasil",
    htmlLang: "pt-BR",
    numberLocale: "pt-BR",
    quotes: ["“", "”"],
    guideDir: "guia",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Informações legais", privacy: "Política de privacidade" },
    keyNames: { Space: "Espaço", Click: "Clique", RightClick: "Clique direito", MiddleClick: "Clique do meio", Drag: "Arraste" },
    asciiUmlauts: false,
    complete: true,
  },
  // European Portuguese: partial interface; missing sentences fall back to English.
  "pt-pt": {
    name: "Português de Portugal",
    htmlLang: "pt-PT",
    numberLocale: "pt-PT",
    quotes: ["«", "»"],
    guideDir: "guia-pt-pt",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Informações legais", privacy: "Política de privacidade" },
    keyNames: { Space: "Espaço", Click: "Clique", RightClick: "Clique com o botão direito", MiddleClick: "Clique com o botão do meio", Drag: "Arrastar" },
    asciiUmlauts: false,
    complete: true,
  },
  // Finnish: the whole interface and the 18 chapters of the guide. Informal "sinä" form like the German "du". Not marked complete
  // on purpose, like Korean: sentences added later show in English until the Finnish ones follow, so a release never waits for
  // them. The README stays English, so readme and quickstartAnchor point at the English one.
  fi: {
    name: "Suomi",
    htmlLang: "fi",
    numberLocale: "fi-FI",
    // Finnish quotation marks: the same mark on both sides.
    quotes: ["”", "”"],
    guideDir: "opas",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Yhteystiedot", privacy: "Tietosuoja" },
    // Finnish keyboards label the keys in English; only the mouse actions get Finnish names.
    keyNames: { Space: "Välilyönti", Click: "Napsautus", RightClick: "Oikea napsautus", MiddleClick: "Keskinapsautus", Drag: "Vedä" },
    asciiUmlauts: false,
    complete: true,
  },
  // Romanian: the whole interface and the 18 chapters of the guide. Informal "tu", like the German "du". Not marked complete
  // on purpose, like Finnish and Norwegian: sentences added later show in English until the Romanian ones follow, so a release
  // never waits for them. The README stays English, so readme and quickstartAnchor point at the English one.
  ro: {
    name: "Română",
    htmlLang: "ro",
    numberLocale: "ro-RO",
    quotes: ["„", "”"],
    guideDir: "ghid",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Informații legale", privacy: "Confidențialitate" },
    // Romanian keyboards label the keys in English; only the mouse actions get Romanian names.
    keyNames: { Space: "Spațiu", Click: "Clic", RightClick: "Clic dreapta", MiddleClick: "Clic mijloc", Drag: "Trage" },
    asciiUmlauts: false,
    complete: true,
  },
  sl: {
    name: "Slovenščina",
    htmlLang: "sl",
    numberLocale: "sl-SI",
    quotes: ["„", "“"],
    guideDir: "navodila",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Odtis", privacy: "Zasebnost" },
    keyNames: { Space: "Preslednica", Click: "Klik", RightClick: "Desni klik", MiddleClick: "Srednji klik", Drag: "Vlečenje" },
    asciiUmlauts: false,
    complete: true,
  },
  sv: {
    name: "Svenska",
    htmlLang: "sv",
    numberLocale: "sv-SE",
    quotes: ["”", "”"],
    guideDir: "handbok",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.sv.md",
    quickstartAnchor: "snabbstart-i-windows",
    legal: { imprint: "Juridisk information", privacy: "Integritetspolicy" },
    keyNames: {
      Space: "Mellanslag",
      Ctrl: "Ctrl",
      Shift: "Skift",
      Delete: "Delete",
      Backspace: "Backsteg",
      Home: "Home",
      End: "End",
      "Page Up": "Page Up",
      "Page Down": "Page Down",
      Enter: "Enter",
      Click: "Klick",
      RightClick: "Högerklick",
      MiddleClick: "Mellanklick",
      Drag: "Dra",
    },
    asciiUmlauts: false,
    complete: true,
  },
  // Hungarian: the whole interface and the 16 chapters of the guide, informal ("te") like the German "du". Not marked
  // complete on purpose: sentences added later show in English until the Hungarian ones follow in a small pull request,
  // so a release never waits for them. The README stays English, so readme and quickstartAnchor point at the English one.
  hu: {
    name: "Magyar",
    htmlLang: "hu",
    numberLocale: "hu-HU",
    // Hungarian quotation marks: low opening, high closing.
    quotes: ["„", "”"],
    guideDir: "utmutato",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Impresszum", privacy: "Adatvédelem" },
    // Hungarian keyboards label the keys in English; only the mouse actions get Hungarian names.
    keyNames: { Space: "Szóköz", Click: "Kattintás", RightClick: "Jobb kattintás", MiddleClick: "Középső kattintás", Drag: "Húzás" },
    asciiUmlauts: false,
    complete: true,
  },
  // Danish: the whole interface and the 16 chapters of the guide (PR #411). Not marked complete on purpose, like Hungarian:
  // sentences added later show in English until the Danish ones follow in a small pull request. The README stays English.
  da: {
    name: "Dansk",
    htmlLang: "da",
    numberLocale: "da-DK",
    quotes: ["“", "”"],
    guideDir: "vejledning",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Impressum", privacy: "Privatlivspolitik" },
    keyNames: { Space: "Mellemrum", RightClick: "Højreklik", MiddleClick: "Midterklik" },
    asciiUmlauts: false,
    complete: true,
  },
  // Italiano: interfaccia e guida utente in corso di traduzione. Non viene contrassegnata
  // come completa intenzionalmente. Le frasi aggiunte successivamente rimangono in inglese
  // finché non vengono tradotte in un aggiornamento successivo, così una nuova versione
  // del programma non deve attendere il completamento della traduzione. Il README rimane
  // in inglese, quindi readme e quickstartAnchor puntano a quelli inglesi.
  it: {
    name: "Italiano",
    htmlLang: "it",
    numberLocale: "it-IT",
    quotes: ["«", "»"],
    guideDir: "it",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "Note legali", privacy: "Informativa sulla privacy" },
    keyNames: {
      Space: "Spazio",
      Ctrl: "Ctrl",
      Shift: "Maiusc",
      Delete: "Canc",
      Backspace: "Backspace",
      Home: "Home",
      Click: "Clic",
      RightClick: "Clic destro", MiddleClick: "Clic centrale",
      Drag: "Trascina",
    },
    asciiUmlauts: false,
    complete: true,
  }, 
  // Hebrew: modern Israeli Hebrew, with the 3D-printing and CAD words Israeli makers use. Buttons
  // are in the infinitive, the way Hebrew software speaks; the layout is not mirrored, as with Arabic.
  // The whole interface and the 18 chapters of the guide (they build under madrich) are there; not marked complete on
  // purpose, so a release never waits for it.
  he: {
    name: "עברית",
    htmlLang: "he",
    // he-IL: Western digits and a decimal point, as measurements are typed in a CAD program.
    numberLocale: "he-IL",
    quotes: ["«", "»"],
    guideDir: "madrich",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "פרטי המפעיל", privacy: "מדיניות פרטיות" },
    keyNames: { Space: "רווח", Click: "לחיצה", RightClick: "לחיצה ימנית", MiddleClick: "לחיצה אמצעית", Drag: "גרירה" },
    asciiUmlauts: false,
    complete: true,
  },
  // Arabic (Modern Standard Arabic): in progress, not complete. The interface is not mirrored for
  // right-to-left yet; the sentences come first, the layout is a separate change.
  ar: {
    name: "العربية",
    htmlLang: "ar",
    // ar-AE: Western digits (1, 2, 3) and a decimal point, the way measurements are typed in a CAD program.
    numberLocale: "ar-AE",
    quotes: ["«", "»"],
    guideDir: "dalil",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.ar.md",
    quickstartAnchor: "البدء-السريع-على-windows",
    legal: { imprint: "بيانات الناشر", privacy: "سياسة الخصوصية" },
    keyNames: { Space: "مسافة", Click: "نقرة", RightClick: "نقرة بالزر الأيمن", MiddleClick: "نقرة بالزر الأوسط", Drag: "سحب" },
    asciiUmlauts: false,
    complete: true,
  },
  // Korean: the whole interface, the 18 chapters of the guide and a README of its own. Polite formal register (합쇼체) for
  // sentences, short noun phrases on buttons, Tinkercad's and Fusion's Korean CAD terms. Not marked complete on purpose, like
  // Japanese: sentences added later show in English until the Korean ones follow, so a release never waits for them.
  ko: {
    name: "한국어",
    htmlLang: "ko",
    numberLocale: "ko-KR",
    quotes: ["“", "”"],
    guideDir: "guide-ko",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.ko.md",
    quickstartAnchor: "windows-quickstart",
    legal: { imprint: "운영자 정보", privacy: "개인정보 처리방침" },
    // Korean keyboards label the keys in English; only the mouse actions get Korean names.
    keyNames: { Space: "스페이스바", Click: "클릭", RightClick: "오른쪽 클릭", MiddleClick: "가운데 클릭", Drag: "드래그" },
    asciiUmlauts: false,
    complete: true,
  },
  // Japanese: written for upper primary school children and their teachers, with Tinkercad's
  // Japanese terms where Tinkercad has one. The whole interface, the 18 chapters of the guide and the README are there;
  // not marked complete on purpose, so a release never waits for it.
  ja: {
    name: "日本語",
    htmlLang: "ja",
    numberLocale: "ja-JP",
    quotes: ["「", "」"],
    guideDir: "guide-ja",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.ja.md",
    quickstartAnchor: "windows-クイックスタート",
    legal: { imprint: "運営者情報", privacy: "プライバシーポリシー" },
    keyNames: { Space: "スペース", Click: "クリック", RightClick: "右クリック", MiddleClick: "中クリック", Drag: "ドラッグ" },
    asciiUmlauts: false,
    complete: true,
  },
  // Simplified Chinese: the whole interface, the 17 chapters of the guide and a README of its own.
  // The code carries the region, as Brazilian Portuguese does, so a browser that asks for zh-CN or
  // zh-Hans-CN is served it; other Chinese variants stay on English until a translation exists.
  "zh-cn": {
    name: "简体中文",
    htmlLang: "zh-CN",
    numberLocale: "zh-CN",
    quotes: ["“", "”"],
    guideDir: "zh-cn",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.zh-cn.md",
    quickstartAnchor: "windows-快速上手",
    legal: { imprint: "版本说明", privacy: "隐私政策" },
    // Chinese keyboards label the keys in English; only the mouse actions get Chinese names.
    keyNames: { Space: "空格键", Ctrl: "Ctrl", Shift: "Shift", Delete: "Delete", Backspace: "Backspace", Home: "Home", End: "End", "Page Up": "Page Up", "Page Down": "Page Down", Enter: "Enter", Click: "单击", RightClick: "右键单击", MiddleClick: "中键单击", Drag: "拖动" },
    asciiUmlauts: false,
    complete: true,
  },
  // Traditional Chinese as written in Taiwan: the whole interface, the 17 chapters of the guide
  // and a README of its own. zh-TW, zh-Hant and the Hong Kong and Macau tags are matched to it.
  "zh-tw": {
    name: "繁體中文",
    htmlLang: "zh-TW",
    numberLocale: "zh-TW",
    quotes: ["「", "」"],
    guideDir: "zh-tw",
    communityUrl: GITHUB_DISCUSSIONS,
    readme: "README.zh-tw.md",
    quickstartAnchor: "windows-快速上手",
    legal: { imprint: "版本說明", privacy: "隱私權政策" },
    // Chinese keyboards label the keys in English; only the mouse actions get Chinese names.
    keyNames: { Space: "空白鍵", Ctrl: "Ctrl", Shift: "Shift", Delete: "Delete", Backspace: "Backspace", Home: "Home", End: "End", "Page Up": "Page Up", "Page Down": "Page Down", Enter: "Enter", Click: "點擊", RightClick: "右鍵點擊", MiddleClick: "中鍵點擊", Drag: "拖曳" },
    asciiUmlauts: false,
    complete: true,
  },
};

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
}

/**
 * The language a browser asks for, as far as we can serve it. `de-AT` and plain `de` both mean
 * German; anything layerling does not speak falls back to English. A language kept apart by its
 * region is matched on both: `pt-BR` is `pt-br`.
 */
export function languageFromTag(tag: string | undefined | null): Language | null {
  const subtags = tag?.trim().toLowerCase().replace(/_/g, "-").split("-") ?? [];
  const withRegion = subtags.slice(0, 2).join("-");
  if (isLanguage(withRegion)) return withRegion;
  if (Object.prototype.hasOwnProperty.call(LANGUAGE_TAG_ALIASES, withRegion)) {
    return LANGUAGE_TAG_ALIASES[withRegion];
  }
  if (subtags.length >= 3 && subtags[1].length === 4) {
    const withoutScript = `${subtags[0]}-${subtags[2]}`;
    if (isLanguage(withoutScript)) return withoutScript;
    if (Object.prototype.hasOwnProperty.call(LANGUAGE_TAG_ALIASES, withoutScript)) {
      return LANGUAGE_TAG_ALIASES[withoutScript];
    }
  }
  const primary = subtags[0];
  if (isLanguage(primary)) return primary;
  if (primary && Object.prototype.hasOwnProperty.call(LANGUAGE_TAG_ALIASES, primary)) {
    return LANGUAGE_TAG_ALIASES[primary];
  }
  return null;
}
