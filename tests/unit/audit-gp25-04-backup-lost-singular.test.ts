// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { BackupLostDialog } from "@/components/BackupLostDialog";
import { LANGUAGES, ensureLanguageLoaded, setLanguage, translatePlural } from "@/lib/i18n";
import { MESSAGES_EN } from "@/lib/messages.en";
import { analyseCatalogue } from "../../scripts/i18n-status.mjs";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MESSAGE_FILES = import.meta.glob("../../apps/web/src/lib/messages.*.ts", { eager: true }) as Record<
  string,
  Record<string, Record<string, string>>
>;

function catalogueOf(language: string) {
  const entry = Object.entries(MESSAGE_FILES).find(([path]) => path.endsWith(`/messages.${language}.ts`));
  return entry ? entry[1][`MESSAGES_${language.toUpperCase().replace(/-/g, "_")}`] : undefined;
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeAll(async () => {
  await Promise.all(LANGUAGES.filter((language) => language !== "en").map((language) => ensureLanguageLoaded(language)));
});

afterEach(async () => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  await setLanguage("en", false);
});

function mount(element: ReturnType<typeof createElement>) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => root!.render(element));
  return container;
}

describe("Audit gp25-04: BackupLostDialog singular and plural wording across all 28 languages", () => {
  it("renders the singular sentence for 1 design and keeps the plural sentence for 2+ designs", async () => {
    await setLanguage("en", false);
    const single = mount(createElement(BackupLostDialog, { names: ["Bracket"], onAnswer: () => {} }));
    expect(single.textContent).not.toContain("1 show shapes");
    expect(single.textContent).toContain("1 design shows shapes on its card, but this browser no longer holds its content. The backup would keep it as an empty design:");

    const multi = mount(createElement(BackupLostDialog, { names: ["Bracket", "Lid"], onAnswer: () => {} }));
    expect(multi.textContent).toContain("2 show shapes on their card, but this browser no longer holds their content. The backup would keep them as empty designs:");

    await act(async () => {
      await setLanguage("de", false);
    });
    const singleDe = mount(createElement(BackupLostDialog, { names: ["Halter"], onAnswer: () => {} }));
    expect(singleDe.textContent).toContain("1 Entwurf zeigt auf seiner Karte Formen, aber dieser Browser hat seinen Inhalt nicht mehr. Die Sicherung enthielte ihn als leeren Entwurf:");

    const multiDe = mount(createElement(BackupLostDialog, { names: ["Halter", "Deckel"], onAnswer: () => {} }));
    expect(multiDe.textContent).toContain("2 zeigen auf ihrer Karte Formen, aber dieser Browser hat ihren Inhalt nicht mehr. Die Sicherung enthielte sie als leere Entwürfe:");
  });

  it("defines backupLost.bodyOne with valid placeholders in all 28 languages and selects distinct singular vs plural text", () => {
    expect(LANGUAGES).toHaveLength(28);
    for (const language of LANGUAGES) {
      const catalogue = catalogueOf(language)!;
      expect(catalogue, language).toBeDefined();
      const bodyOne = catalogue["backupLost.bodyOne"];
      expect(typeof bodyOne, `${language}:backupLost.bodyOne`).toBe("string");
      expect(bodyOne.trim().length, `${language}:backupLost.bodyOne non-empty`).toBeGreaterThan(20);
      expect(bodyOne, `${language}:backupLost.bodyOne must not leave raw {count}`).not.toContain("{count}");

      const oneText = translatePlural(language, 1, "backupLost.bodyOne", "backupLost.body");
      const twoText = translatePlural(language, 2, "backupLost.bodyOne", "backupLost.body");
      expect(oneText, `${language}:1`).toBe(bodyOne);
      expect(twoText, `${language}:2`).not.toBe(oneText);
      expect(twoText, `${language}:2`).toContain("2");

      if (language !== "en") {
        const analysis = analyseCatalogue(MESSAGES_EN, catalogue);
        expect(analysis.unknown, `${language} unknown`).toEqual([]);
        expect(analysis.mismatched, `${language} mismatched`).toEqual([]);
        expect(analysis.empty, `${language} empty`).toEqual([]);
      }
    }
  });

  it("selects language-specific CLDR plural categories for backupLost.body", () => {
    const body = (language: (typeof LANGUAGES)[number], count: number) =>
      translatePlural(language, count, "backupLost.bodyOne", "backupLost.body");

    // Russian: 1, 2 (few), 5 (many), 21 (one)
    expect(body("ru", 1)).toContain("1 проект показывает");
    expect(body("ru", 2)).toContain("2 проекта показывают");
    expect(body("ru", 5)).toContain("5 проектов показывают");
    expect(body("ru", 21)).toContain("21 проект показывает");

    // Ukrainian: 1, 2 (few), 5 (many), 21 (one)
    expect(body("uk", 1)).toContain("На картці 1 проєкту");
    expect(body("uk", 2)).toContain("На картках 2 проєктів");
    expect(body("uk", 5)).toContain("На картках 5 проєктів");
    expect(body("uk", 21)).toContain("На картках 21 проєкту");

    // Polish: 1, 2 (few), 5 (many)
    expect(body("pl", 1)).toContain("1 projekt pokazuje");
    expect(body("pl", 2)).toContain("2 projekty pokazują");
    expect(body("pl", 5)).toContain("5 projektów pokazuje");

    // Czech: 1, 2 (few), 5 (other)
    expect(body("cs", 1)).toContain("1 návrh ukazuje");
    expect(body("cs", 2)).toContain("2 návrhy ukazují");
    expect(body("cs", 5)).toContain("5 návrhů ukazuje");

    // Slovenian: 1, 2 (two), 3 (few), 5 (other), 101 (one)
    expect(body("sl", 1)).toContain("1 načrt na svoji kartici kaže");
    expect(body("sl", 2)).toContain("2 načrta na svoji kartici kažeta");
    expect(body("sl", 3)).toContain("3 načrti na svoji kartici kažejo");
    expect(body("sl", 5)).toContain("5 načrtov na svoji kartici kaže");
    expect(body("sl", 101)).toContain("101 načrt na svoji kartici kaže");

    // Romanian: 1, 3 (few), 20 (other with "de")
    expect(body("ro", 1)).toContain("1 proiect arată");
    expect(body("ro", 3)).toContain("3 proiecte arată");
    expect(body("ro", 20)).toContain("20 de proiecte arată");

    // Arabic: 1, 2 (two), 3 (few), 11 (many), 100 (other neutral)
    expect(body("ar", 1)).toContain("تصميم واحد يعرض");
    expect(body("ar", 2)).toContain("تصميمان (2) يعرضان");
    expect(body("ar", 3)).toContain("3 تصاميم تعرض");
    expect(body("ar", 11)).toContain("11 تصميمًا تعرض");
    expect(body("ar", 100)).toContain("100 تعرض");

    // Hebrew: 1, 2 (two), 3 (other)
    expect(body("he", 1)).toContain("עיצוב אחד מציג");
    expect(body("he", 2)).toContain("שני עיצובים (2) מציגים");
    expect(body("he", 3)).toContain("3 מציגים");
  });
});
