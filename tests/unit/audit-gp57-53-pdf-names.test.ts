import { describe, expect, it } from "vitest";
import { ensureLanguageLoaded, translate } from "@/lib/i18n";
import { LANGUAGES } from "@/lib/languages";
import { readGuideUi } from "../../scripts/pdf-guides/load.mjs";

/** What each guide names, by the key of the editor's own word for it. */
const NAMED: Record<string, string[]> = {
  "3dprint": ["editor.tool.layFlat", "editor.tool.clearance", "editor.tool.printCheck", "editor.tool.layerCheck", "supportRib.title"],
  sketch: ["sketch.extrude", "sketch.revolve", "sketch.sweep", "camera.sketchFromFace", "sketch.line", "sketch.arc", "sketch.smooth", "sketch.finishSketch"],
  quickstart: ["shape.box", "shape.cylinder", "inspector.hole", "editor.tool.align", "editor.tool.group", "editor.tool.fillet", "editor.tool.chamfer", "workspace.simpleMode", "workspace.appearance", "editor.tool.printCheck"],
};

/** Other words for these things that the guides used once, as they stood in them. */
const FORMER: Record<string, string[]> = {
  fr: ["en Perçage", "Pavé", "Vérification d’impression", "Courbe lisse"],
  es: ["Hueco", "Modo simple", "Apariencia", "forma Gota", "Línea auxiliar"],
  it: ["Parallelepipedo", "Raccordo", "Controllo stampa"],
  nl: ["Kubus", "Printcontrole"],
  "pt-br": ["(Furo)", "Modo simples", "Linha auxiliar"],
  "pt-pt": ["Orifício", "Boleado", "Caixa", "Linha auxiliar"],
  pl: ["Kontrola druku", "(Faza)", "Linia pomocnicza"],
  cs: ["(Otvor)", "Seskupit", " skici", " skicu", "Kontrola tisku"],
  da: ["Printkontrol", "Afrunding", "Blød kurve"],
  sv: ["Låda", "Avsluta skiss", "Hjälplinje"],
  nb: ["Dråpehull", "Myk kurve", "Hjelpelinje"],
  fi: ["Pehmeä käyrä", "Pisarareikä"],
  hu: ["(Kivágás)", "Téglatest", "Lágy görbe"],
  ro: ["Decupare", "Racordare", "Curbă lină"],
  sl: ["Preverjanje tiska", "Pomožna črta", "Dokončaj skico"],
  tr: ["kaburgası", "Ekstrüzyon"],
  ru: ["(Вырез)", "Плавная кривая", "Проверка печати"],
  uk: ["(Виріз)", "Куб", "→ Вигляд"],
  ar: ["ثقب القطرة", "الوضع البسيط", "منحنى ناعم"],
  he: ["שרטוט", "תיבה", "פאזה"],
  ja: ["印刷チェック", "シンプルモード", "ボックス"],
  ko: ["출력 검사", "필렛", "지지 리브", "寸"],
  "zh-cn": ["孔洞", "水滴孔", "简洁模式"],
  "zh-tw": ["孔洞", "水滴孔", "歷程"],
  th: ["รูเจาะ", "ลบเหลี่ยม", "ครีบค้ำ"],
  ms: ["Semakan cetakan", "Lengkung lembut", "Tamat lakaran"],
};

const plain = (text: string) => text.replace(/’/g, "'").toLowerCase();

describe("audit gp57-53: the printable guides use the editor's own names", () => {
  it.each(LANGUAGES.map((language) => [language]))("%s", async (language) => {
    await ensureLanguageLoaded(language);
    const ui = readGuideUi(language);
    for (const [guide, keys] of Object.entries(NAMED)) {
      const text = plain(JSON.stringify(ui[guide]));
      for (const key of keys) {
        // Arabic adds the English word in brackets to two names; the guides leave it out.
        const name = translate(language, key as never).replace(/ \((?:Fillet|Chamfer)\)$/, "");
        expect(text.includes(plain(name)), `${guide}: ${key} = ${name}`).toBe(true);
      }
    }
    const all = JSON.stringify(ui);
    for (const former of FORMER[language] ?? []) expect(all.includes(former), former).toBe(false);
  });
});
