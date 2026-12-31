import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GUIDE_LANGUAGE_TEXTS } from "@/lib/guideLanguageTexts";
import { catalogueOf } from "./everyLanguage.fixtures";

/*
 * These languages speak to the reader in one form throughout: French vous, Czech vy, Russian вы and
 * Turkish siz, Ukrainian ви, Slovenian ti, German du. New texts slipped in with the other one, and a page then changed its
 * tone in the middle. OTHER_FORM holds words that can only be the other form. A word that also means
 * something else stays out of it (French "ton", Slovenian "vas" for a village, Turkish "dursun"), so
 * a list here never forbids a right sentence; where only the sentence tells, see MIXED_ONCE.
 */
const word = (words: string, flags = "giu") => new RegExp(`(?<![\\p{L}])(?:${words})(?![\\p{L}])`, flags);

const OTHER_FORM = {
  // "Sie" is also "they", so only behind a verb that tells the reader what to do
  de: [word("\\p{Lu}\\p{L}*en Sie", "gu")],
  fr: [
    word("tu|te|toi|ta|tes|t['’](?=\\p{L})\\p{L}+"),
    // in small letters these also follow "je"; at the start of a sentence they tell the reader what to do
    word("Prends|Fais|Mets|Remets|Tiens|Maintiens|Réduis|Écris|Rends|Refais|Soustrais", "gu"),
  ],
  cs: [
    word(
      "tě|tebe|tobě|tebou|tv(?:ůj|é|á|oje|ého|ému|ém|ým|ou|oji|ých|ými|í)|jsi|sis|ses|bys|abys|kdybys|máš|víš|dáš|chceš|můžeš|musíš|vidíš|potřebuješ|najdeš|klikneš|vybereš|uděláš|použiješ|nastavíš|otevřeš|zavřeš|uložíš|zadáš|přidáš|změníš|stiskneš|podržíš|přetáhneš|posuneš|zvolíš|vytvoříš|smažeš|odstraníš|zrušíš|zapneš|vypneš|vytiskneš",
    ),
    word(
      "vyber|zvol|klikni|klikej|vezmi|zkus|vyzkoušej|vypni|zapni|otevři|zavři|tiskni|vytiskni|natoč|udělej|zaškrtni|zadej|napiš|polož|zatlač|stiskni|podrž|táhni|přetáhni|posuň|přesuň|vlož|ulož|zvětši|zmenši|změň|nastav|přidej|použij|smaž|odstraň|zruš|zkontroluj|označ|najdi|ukaž|spusť|vrať",
    ),
  ],
  ru: [
    word(
      "ты|теб[яе]|тобой|тво(?:й|я|ё|е|и|его|ей|ему|им|их|ими|ю|ём|ем)|можешь|сможешь|хочешь|знаешь|увидишь|получишь|найд[её]шь|нажм[её]шь|выберешь|сделаешь|откроешь|используешь",
    ),
    word(
      "выбери|возьми|нажми|нажимай|поверни|выдели|попробуй|включи|выключи|щёлкни|щёлкай|поставь|задай|отметь|проверь|открой|закрой|введи|примени|сохрани|перетащи|наведи|увеличь|уменьши|измени|положи|нарисуй|напечатай|печатай|посмотри|оставь|добавь|используй|потяни|удерживай",
    ),
  ],
  sl: [
    // "VI" is a number
    word("vi|Vi", "gu"),
    word("vam|vami|vaš(?:a|e|i|o|ega|emu|em|im|ih|imi)?|ste|boste|niste|(?!\\p{L}*bajte)\\p{L}{2,}[ae]jte"),
    word(
      "izberite|izberete|kliknite|kliknete|spremenite|potisnite|povlecite|povlečete|postavite|natisnite|nastavite|pritisnite|vklopite|izklopite|zavrtite|želite|odstranite|združite|uporabite|položite|naredite|premaknete|premaknite|držite|izbrišite|označite|shranite|tapnite|vnesite|vstavite|pustite|vidite|vpišite|odprite|zaprite|dvignite|dvignete|izmerite|vrnite|najdete|imate|vtaknete|zataknete|vzamete|snamete",
    ),
  ],
  tr: [
    word("sen|seni|sana|sende|senden|senin(?:ki\\p{L}*)?|kendin|geldin|beğendin|musun|misin|mısın|müsün"),
    word("\\p{L}+(?:yorsun|[ae]caks[ıi]n|[ae]ceksin|m[ae]zs[ıi]n|[ae]bilirsin|yors[ae]n|m[ae]zs[ae]n|[ae]bilirs[ae]n)|istersen"),
    // without a case these cannot be "his" or "its"; "yaptığında" can, and is left to the sentence
    word("(?:oldu|bildi|düşündü|istedi|tıkladı|yaptı|ayarladı|seçti|gördü|kullandı|kaydetti|sürükledi|indirdi|çalıştırdı|aradı|açtı|geçirdi|bağladı)ğ[ıiuü]n"),
    word("(?:bil|gör|geç|çöz|değiştir|tut|\\p{L}+[ae]bil)m[ae]n[aeıi]?"),
    // "tarayıcısında" is its browser, "tarayıcının" of the browser, "tarayıcında" only yours
    word("(?:tarayıcı|yazıcı|dilimleyici)n(?:[ıiae]|d[ae]n?)?"),
  ],
  he: [
    word("אתה|שלך|משלך|עבורך|אצלך|אותך|ממך|בך|אליך|עליך|באחריותך|במקומך|לעצמך|בעצמך|בידך|לפניך|איתך|לך"),
    word("גרור|הזן|הקלד|השתמש|הפעל|הדפס|החזק|הגדל|הזז|בדוק|הגדר|קבע"),
  ],
  "pt-pt": [
    word("você|vocês"),
    word("a sua impressora|o seu navegador|o seu computador|o seu projeto|os seus projetos|os seus designs|o seu design"),
    // uppercase sentence-initial você imperatives (excluding nouns like Clique, Ajuste, Passe, Toque)
    word(
      "Escolha|Selecione|Arraste|Digite|Escreva|Abra|Feche|Guarde|Salve|Use|Utilize|Tente|Experimente|Ative|Desative|Rode|Gire|Mova|Mude|Altere|Adicione|Acrescente|Apague|Elimine|Remova|Cancele|Verifique|Marque|Imprima|Segure|Mantenha|Coloque|Ponha|Insira|Aumente|Diminua|Reduza|Defina|Configure|Prima|Pressione|Carregue|Deixe|Veja|Crie|Faça|Puxe|Vire|Inverta|Volte|Comece|Termine",
      "gu",
    ),
  ],
  uk: [
    word(
      "ти|тебе|тобі|тобою|тв(?:ій|оя|оє|ої|ого|оєї|оєму|оїй|оїм|оїх|оїми|ою|оєю)|можеш|зможеш|хочеш|знаєш|маєш|побачиш|отримаєш|знайдеш|натиснеш|вибереш|зробиш|відкриєш|використовуєш",
    ),
    word(
      "вибери|візьми|натисни|натискай|поверни|спробуй|увімкни|вимкни|клацни|задай|познач|перевір|відкрий|закрий|введи|застосуй|збережи|перетягни|наведи|збільш|зменш|намалюй|надрукуй|додай",
    ),
  ],
} as const;

/*
 * Wordings that did slip in and that no single word gives away: the same words are right in another
 * sentence ("yaptığında" is also "when it does"). Slovenian also has a third person that was written
 * where the reader is meant, and a plural participle.
 */
const MIXED_ONCE: Partial<Record<keyof typeof OTHER_FORM, string[]>> = {
  fr: ["détoure d'abord une photo", "sauvegarde d'abord le design"],
  sl: [
    "po tisku odlomi.",
    "tako preveri mere",
    "z isto buciko jo spet izpusti;",
    "hitro preveri na papirju",
    "namesto da bi jo prenesli",
    "bi ga lahko centrirali",
    "ne da bi zajeli",
    "bi lahko premaknili projekt",
    "bi lahko naredili modelček",
    "bi lahko razdelili pokrov",
    "ki bi jo pustili odprto",
    "ki bi ga obdržali",
    "bi lahko vstavili podstavek",
    "bi lahko shranjevali",
    "v katero bi premaknili",
    "kot bi domnevali",
    "bi jih sicer morali",
    "po kateri bi se ravnali",
    "da bi jih obesili v luknje",
    "z tvojimi",
  ],
  tr: [
    "özel şekilleri ve ayarlarını",
    "gibi tasarla",
    "Son ziyaretinden",
    "Esc ile çık.",
    "göre aynala: ardından",
    "yakalama adımların da",
    "adın bu tarayıcıda",
    "Kendi ölçülerin",
    "milinde say;",
    "Kendi değerini",
    "Kendi yazı tiplerini kapat",
    "kendi yazı tipin yok",
    "düşündüğünden fazlasına",
    "kendi pimini kullan",
    "içe aktardığında Bambu",
    "buradakilere ekle -",
    "nasıl başlayacağını özelleştir.",
    "seçim yaptığında",
    "küçülttüğünde veya taşıdığında",
    "Kendi ayarların sonrası",
    "Kendi ölçün",
    "varsayılanın olarak",
    "kendi sunucunun güncellenmesi",
    "ters çevir ki",
    "Kendi şeklin",
    "Biçimi değiştirdiğinde",
    "Kendi yaprağın",
    "Kendi figürün",
    "tutamaçlarla değiştirdiğinde",
    "taşıdığında ya da döndürdüğünde",
    "Kendi eğrin",
    "seçmeni sağlar",
    "panolarının vida delikleri",
    "iki çapın",
    "işlem profillerinin yerine",
    "nereden başlayacağına",
    "Eskizi düzenlediğinde",
    "ZIP dosyasına kaydet -",
    "yazı tiplerinizi kapat",
  ],
};

type Checked = keyof typeof OTHER_FORM;

/** Sentences that keep the other form, with the reason. */
const KEPT: Record<Checked, RegExp[]> = {
  de: [],
  fr: [
    // the heading's link stays what it is
    /^## Quand tu es prêt$/,
  ],
  cs: [],
  ru: [],
  sl: [
    // the heading's link stays what it is, and the FAQ names the heading
    /Vaši projekti, vaša varnostna kopija/,
  ],
  tr: [],
  he: [],
  "pt-pt": [],
  uk: [],
};

/** What the reader is told to say to an AI assistant speaks to the assistant. */
const PROMPT_TO_THE_AI = /[„«“"][^„«»“”"]*[“»”"]/g;

const libRoot = join(__dirname, "..", "..", "apps", "web", "src", "lib");
const guideRoot = join(__dirname, "..", "..", "docs", "guide");

/** Every text of one language in the what's new cards, wherever it stands in them. */
function cardTexts(node: unknown, language: string, path = "whatsNew.json"): Array<[string, string]> {
  if (!node || typeof node !== "object") return [];
  return Object.entries(node).flatMap(([key, value]): Array<[string, string]> => {
    if (typeof value === "string") return key === language ? [[path, value]] : [];
    return cardTexts(value, language, `${path} ${key}`);
  });
}

function textsOf(language: Checked): Array<[string, string]> {
  const texts: Array<[string, string]> = Object.entries(catalogueOf(language));
  for (const file of readdirSync(join(guideRoot, language)).filter((name) => name.endsWith(".md"))) {
    readFileSync(join(guideRoot, language, file), "utf8")
      .split(/\r?\n/)
      .forEach((line, index) => texts.push([`${file}:${index + 1}`, file.startsWith("14-") ? line.replace(PROMPT_TO_THE_AI, " ") : line]));
  }
  for (const [key, text] of Object.entries(GUIDE_LANGUAGE_TEXTS[language])) texts.push([`guideLanguageTexts ${key}`, text]);
  const support = /var TEXTS = (\{[\s\S]*?\n\});/.exec(readFileSync(join(__dirname, "..", "..", "apps", "web", "public", "support.html"), "utf8"));
  for (const [key, text] of Object.entries(JSON.parse(support![1])[language] as Record<string, string>)) texts.push([`support.html ${key}`, text]);
  const cards = cardTexts(JSON.parse(readFileSync(join(libRoot, "whatsNew.json"), "utf8")), language);
  // Ukrainian, Hebrew and European Portuguese came later, the older cards are not translated into them
  if (language !== "uk" && language !== "he" && language !== "pt-pt") expect(cards.length).toBeGreaterThan(30);
  return [...texts, ...cards];
}

/** The text without names of buttons, placeholders, links' targets, keys and code. */
const spoken = (text: string) => text.replace(/\{\{?[^}]*\}\}?|\]\([^)]*\)|`[^`]*`|\[\[[^\]]*\]\]/g, " ");

function otherForm(language: Checked, text: string): string[] {
  const said = KEPT[language].reduce((rest, kept) => rest.replace(kept, " "), spoken(text));
  const once = (MIXED_ONCE[language] ?? []).filter((wording) => new RegExp(`${wording.replace(/[.]/g, "\\.")}(?!\\p{L})`, "u").test(said));
  return [...OTHER_FORM[language].flatMap((words) => [...said.matchAll(words)].map((match) => match[0])), ...once];
}

describe("one form of address in a language", () => {
  it.each(Object.keys(OTHER_FORM) as Checked[])("%s speaks to the reader in one form, in the interface, the guide, the cards and the support page", (language) => {
    const texts = textsOf(language);
    expect(texts.length).toBeGreaterThan(8000);
    expect(texts.flatMap(([where, text]) => otherForm(language, text).map((found) => `${where}: ${found}`))).toEqual([]);
  });

  it("leaves words alone that are right in a sentence to the reader", () => {
    const right: Record<Checked, string> = {
      de: "Sie liegen in diesem Browser, und ihre Wand ist dünn: Sie muss dicker sein. Dann liegen sie flach.",
      fr: "Le ton est clair. Le bouton dégroupe la pièce, réessaie, et un doigt clique. Je peux, je veux, je prends, je fais, je vois, je mets, j'écris, je tiens.",
      cs: "Nejspíš spíš ne. Faleš, otěš, myš, příliš, váš výběr.",
      ru: "Брешь и плешь, мышь, лишь; что видишь, то и есть; прочными их не назовёшь.",
      sl: "Henrik VI. in vaški trg: vas ob reki. Kilobajte in megabajte.",
      tr: "Otursun, dursun, versin, girsin, değiştirsin, döndürsün, oluştursun, birleştirsin, çıkarsın, göstersin, götürsün. Zaman, katman, tarayıcının penceresi.",
      he: "לחצו על הכפתור ובחרו צורה משלכם. הקו סובב והפך למקביל, הכלי כבה כשבוחרים צורה, והחלק הקטן נשאר.",
      "pt-pt": "Escolhe uma forma e clica no botão. Clique direito, Ajuste fino, Toque: todos os controlos, Passe-partout. Um contorno cruza-se consigo próprio.",
      uk: "Ці зміни лежать у файлі: миш, лише, більш твердий, тиск і ваш вибір. Інші програми видали помилку, перед вами постав вибір, поклади.",
    };
    for (const language of Object.keys(right) as Checked[]) expect(otherForm(language, right[language]), language).toEqual([]);
  });
});
