import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const lib = resolve(process.cwd(), "apps/web/src/lib");
/** "tool window" in each language, as the hints of the section view's own buttons say it. */
const TOOL_WINDOW: Record<string, string> = {
  ar: "نافذة أداة", cs: "okno nástroje", da: "værktøjsvindue", de: "Werkzeugfenster", en: "tool window", es: "ventana de herramienta",
  fi: "työkaluikkuna", fr: "fenêtre d'outil", he: "חלון הכלי", hu: "eszközablak", it: "finestra dello strumento", ja: "ツールウィンドウ",
  ko: "도구 창", ms: "tetingkap alat", nb: "verktøyvinduet", nl: "gereedschapsvenster", pl: "okno narzędzia", "pt-br": "janela de ferramenta",
  "pt-pt": "painel", ro: "fereastra uneltei", ru: "окно инструмента", sl: "okno orodja", sv: "verktygsfönster", th: "หน้าต่างเครื่องมือ",
  tr: "araç pencere", uk: "вікно інструмента", "zh-cn": "工具窗口", "zh-tw": "工具視窗",
};

describe("Audit gp33-42: Escape closes the window of the section view, not the cut", () => {
  it("is what the list of keys says in every language", () => {
    const languages = readdirSync(lib).flatMap((name) => /^messages\.([a-z-]+)\.ts$/.exec(name)?.[1] ?? []);
    expect(languages.sort()).toEqual(Object.keys(TOOL_WINDOW).sort());
    const wrong = languages.filter((language) => {
      const source = readFileSync(resolve(lib, `messages.${language}.ts`), "utf8");
      const text = /"shortcuts\.leaveMode": "((?:[^"\\]|\\.)*)"/.exec(source)?.[1] ?? "";
      return !text.includes(TOOL_WINDOW[language]) || !/[（(].+[)）]$/.test(text);
    });
    expect(wrong).toEqual([]);
  });

  it("is what the view does: the measuring first, then the window, and the cut is left on", () => {
    const viewport = readFileSync(resolve(process.cwd(), "apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const start = viewport.indexOf("escapeViewToolRef.current = () => {");
    const body = viewport.slice(start, viewport.indexOf("return true;", start));
    const measuring = body.indexOf("setSectionMeasureMode(false);");
    const window = body.indexOf("setSectionViewOpen(false);");
    expect(measuring).toBeGreaterThan(0);
    expect(window).toBeGreaterThan(measuring);
    expect(body.includes("setSectionSettings") || body.includes("onSectionChange")).toBe(false);
  });
});
