import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Language } from "@/lib/languages";
import { expectEveryLanguage } from "./everyLanguage.fixtures";

const guideLangs = readdirSync("docs/guide")
  .filter((name) => name !== "images" && statSync(join("docs/guide", name)).isDirectory())
  .sort();

// English and German are checked on their own; Ukrainian came later and never had the old sentences.
const NO_STALE_SENTENCE: readonly Language[] = ["en", "de", "uk"];

function chapter02(lang: string): string {
  const dir = join("docs/guide", lang);
  const file = readdirSync(dir).find((name) => name.startsWith("02-") && name.endsWith(".md"));
  if (!file) throw new Error(`Missing chapter 02 for ${lang}`);
  return readFileSync(join(dir, file), "utf8");
}

function paragraphWith(text: string, token: string): string {
  const line = text.split(/\r?\n/).find((entry) => entry.includes(token));
  if (!line) throw new Error(`Missing token ${token}`);
  return line;
}

describe("Audit gp29-10: chapter 02 view-centre, 3DxWare speed and favourites accuracy across 27 languages", () => {
  it("matches commit 782e67f76: viewCentredOnOpenArea keeps panel room while nothing is selected instead of gliding on open/close", () => {
    const en = paragraphWith(chapter02("en"), "{{ui:workspace.viewCentredOnOpenArea}}");
    expect(en).not.toContain("when the panel opens, closes");
    expect(en).toMatch(/nothing is selected|selecting/i);

    const de = paragraphWith(chapter02("de"), "{{ui:workspace.viewCentredOnOpenArea}}");
    expect(de).not.toContain("wenn das Feld auf- oder zugeht");
    expect(de).toMatch(/nichts ausgewählt|Auswählen/i);

    const staleFragments: Record<string, string> = {
      ar: "عندما تُفتح اللوحة أو تُغلق",
      cs: "když se panel otevře, zavře",
      da: "når panelet åbnes, lukkes",
      es: "cuando el panel se abre, se cierra",
      fi: "kun paneeli avautuu, sulkeutuu",
      fr: "quand le panneau s'ouvre, se ferme",
      he: "כשהחלונית נפתחת, נסגרת",
      hu: "amikor a panel megnyílik, bezárul",
      it: "quando il pannello si apre, si chiude",
      ja: "パネルを開く・閉じる",
      ko: "패널을 열거나 닫거나",
      ms: "apabila panel dibuka, ditutup",
      nb: "når panelet åpnes, lukkes",
      nl: "als het paneel opent, sluit",
      pl: "gdy panel się otwiera, zamyka",
      "pt-br": "quando o painel abre, fecha",
      "pt-pt": "quando o painel abre, fecha",
      ro: "când panoul se deschide, se închide",
      ru: "когда панель открывается, закрывается",
      sl: "ko se plošča odpre, zapre",
      sv: "när panelen öppnas, stängs",
      th: "เมื่อแผงเปิด ปิด",
      tr: "Panel açıldığında, kapandığında",
      "zh-cn": "面板打开、关闭",
      "zh-tw": "面板開啟、關閉",
    };
    expectEveryLanguage("staleFragments", staleFragments, NO_STALE_SENTENCE);
    for (const lang of guideLangs) {
      const para = paragraphWith(chapter02(lang), "{{ui:workspace.viewCentredOnOpenArea}}");
      if (staleFragments[lang]) {
        expect(para, lang).not.toContain(staleFragments[lang]);
      }
    }
  });

  it("does not claim spaceMouseSpeed is kept apart for 3DxWare (only reversed directions are per-way)", () => {
    const en = paragraphWith(chapter02("en"), "{{ui:workspace.spaceMouse3dx}}");
    expect(en).not.toContain("{{ui:workspace.spaceMouseSpeed}} work on top of 3DxWare's own settings and are kept apart");
    const de = paragraphWith(chapter02("de"), "{{ui:workspace.spaceMouse3dx}}");
    expect(de).not.toContain("{{ui:workspace.spaceMouseSpeed}} wirken zusätzlich zu den Einstellungen von 3DxWare und gelten für diesen Weg getrennt");

    const stale3dx: Record<string, string> = {
      ar: "فوق إعدادات 3DxWare نفسه، وتُحفظ لهذه الطريقة على حدة",
      cs: "k vlastnímu nastavení 3DxWare a pro tento způsob se ukládají zvlášť",
      da: "oven på 3DxWares egne indstillinger og holdes adskilt for denne måde",
      es: "sobre los ajustes propios de 3DxWare y se guardan aparte para esta vía",
      fi: "3DxWaren omien asetusten lisäksi, ja ne pidetään tälle tavalle erikseen",
      fr: "aux réglages de 3DxWare et sont gardées à part pour cette voie",
      he: "מעל ההגדרות של 3DxWare עצמו ונשמרים בנפרד לדרך הזו",
      hu: "a 3DxWare saját beállításain felül hatnak, és ehhez a módhoz külön tárolódnak",
      it: "alle impostazioni di 3DxWare e restano separate per questa via",
      ja: "3DxWare 自身の設定に上乗せで効き、この方法の分は別に保存されます",
      ko: "3DxWare 자체 설정 위에 더해져 적용되며, 이 방법용으로 따로 저장됩니다",
      ms: "di atas tetapan 3DxWare sendiri dan disimpan berasingan untuk cara ini",
      nb: "i tillegg til innstillingene i 3DxWare og holdes atskilt for denne måten",
      nl: "bovenop de instellingen van 3DxWare zelf en blijven voor deze manier apart",
      pl: "do ustawień samego 3DxWare i są zapamiętywane osobno dla tego sposobu",
      "pt-br": "do próprio 3DxWare e ficam guardadas à parte para este caminho",
      "pt-pt": "do próprio 3DxWare e são guardadas à parte para esta via",
      ro: "proprii ale 3DxWare și sunt păstrate separat pentru această cale",
      ru: "собственных настроек 3DxWare и хранятся для этого способа отдельно",
      sl: "nastavitev samega 3DxWare in se za ta način hranijo posebej",
      sv: "3DxWares egna inställningar och hålls isär för det här sättet",
      th: "ของ 3DxWare เอง และเก็บแยกไว้สำหรับวิธีนี้",
      tr: "3DxWare'in kendi ayarlarının üzerine etki eder ve bu yol için ayrı tutulur",
      "zh-cn": "叠加在 3DxWare 自己的设置之上，并为这种方式单独保存",
      "zh-tw": "疊加在 3DxWare 自己的設定之上，並為這種方式另外儲存",
    };
    expectEveryLanguage("stale3dx", stale3dx, NO_STALE_SENTENCE);
    for (const lang of guideLangs) {
      const para = paragraphWith(chapter02(lang), "{{ui:workspace.spaceMouse3dx}}");
      if (stale3dx[lang]) {
        expect(para, lang).not.toContain(stale3dx[lang]);
      }
    }
  });

  it("notes that unticking Show this group under Favourites hides the floating bar too", () => {
    const en = paragraphWith(chapter02("en"), "{{ui:favorites.title}}");
    const idxEn = en.indexOf("{{ui:workspace.ribbonGroupShown}}");
    expect(idxEn).toBeGreaterThan(-1);
    expect(en.slice(idxEn)).toMatch(/floating bar/i);

    const de = paragraphWith(chapter02("de"), "{{ui:favorites.title}}");
    const idxDe = de.indexOf("{{ui:workspace.ribbonGroupShown}}");
    expect(idxDe).toBeGreaterThan(-1);
    expect(de.slice(idxDe)).toMatch(/schwebende Leiste/i);

    // Every language's ribbonGroupShown sentence under Favourites must keep both UI tokens.
    for (const lang of guideLangs) {
      const para = paragraphWith(chapter02(lang), "{{ui:favorites.title}}");
      expect(para, lang).toContain("{{ui:workspace.ribbonGroupShown}}");
    }
  });
});
