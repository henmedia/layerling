// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { helpNameOf } from "@/lib/guideHelp";
import { COLLAPSED_GROUP_WIDTH } from "@/lib/toolbarCollapse";
import { ribbonLabel, withoutBreaks } from "@/lib/ribbonLabel";

const FILES = import.meta.glob("../../apps/web/src/lib/messages.*.ts", { eager: true }) as Record<string, Record<string, Record<string, string>>>;
const css = readFileSync("apps/web/src/app/globals.css", "utf8").replace(/\r\n/g, "\n");

/** The groups that fold into one button, by the names over them. */
const KEYS = [
  "editor.group.clipboard", "editor.group.history", "editor.group.visibility", "editor.group.combine",
  "editor.section.mirrorPattern", "editor.section.splitShape", "editor.section.edgesWalls", "editor.section.surface",
  "editor.group.arrange", "editor.group.print", "editor.group.file", "favorites.title",
];

/** How wide Arial Bold draws each capital, in thousandths of its size. */
const WIDTHS: Record<number, string> = {
  278: " IÍÎİІ",
  333: "-",
  556: "J",
  610: "К",
  611: "FLTZŁŽȚТ",
  622: "У",
  626: "З",
  667: "EPSVYÉÊĘĚŚŞŠȘЕРХ",
  702: "Л",
  703: "Ч",
  711: "Є",
  712: "Д",
  719: "БИЙПЬЯ",
  722: "&ABCDHKNRUÀÁÃÄÇÜĂĄĆČŘАВНС",
  778: "GOQÓÕÖØŐО",
  833: "MМ",
  854: "Ф",
  870: "Ъ",
  904: "Ж",
  944: "W",
  1000: "Æ",
  1005: "Ш",
  1031: "Ю",
};
const widthOf = new Map(Object.entries(WIDTHS).flatMap(([width, letters]) => [...letters].map((letter) => [letter, Number(width)] as const)));

/** The type of a folded label as the stylesheet sets it: the plain rule, and over it the step of `fit`. */
function typeOf(fit: string | undefined) {
  const plain = ".toolbar-section[data-collapsed] > .toolbar-section-label";
  const value = (name: string) => {
    for (const selector of [...(fit ? [`${plain}[data-fit="${fit}"]`] : []), plain]) {
      const start = css.indexOf(`\n${selector} {`);
      expect(start, selector).toBeGreaterThan(-1);
      const found = css.slice(start, css.indexOf("}", start)).match(new RegExp(`\\n  ${name}: ([^;]+);`));
      if (found) return found[1]!;
    }
    return "0";
  };
  return {
    size: parseFloat(value("font-size")), spacing: parseFloat(value("letter-spacing")), lines: Number(value("-webkit-line-clamp")),
    lineHeight: parseFloat(value("line-height")), top: parseFloat(value("(?:padding|padding-top)")), height: parseFloat(value("height")),
  };
}

/** The lines a label takes at that type, or null where a word is wider than the label. */
function linesOf(text: string, language: string, type: ReturnType<typeof typeOf>): string[] | null {
  const room = COLLAPSED_GROUP_WIDTH - 4;
  const wide = (part: string) => [...part.toLocaleUpperCase(language)].reduce((sum, c) => {
    const width = c === "\u200b" ? 0 : c >= "\u3000" ? 1000 : widthOf.get(c);
    if (width === undefined) throw new Error(`no width for ${c} (${language})`);
    return sum + (width / 1000 + type.spacing) * type.size;
  }, 0);
  const lines: string[] = [];
  let line = "";
  // A place to part at ends each piece: a space, a soft hyphen (drawn only at the end of a line) or an unseen break. A hyphen alone is none in Firefox.
  for (const piece of text.match(/[^ \u00ad\u200b]+[ \u00ad\u200b]?/g) ?? []) {
    const shown = (value: string) => value.replace(/\u00ad(?!$)/g, "").replace(/\u00ad$/, "-").trimEnd();
    if (line && wide(shown(line + piece)) > room) { lines.push(shown(line)); line = ""; }
    line += piece;
    if (wide(shown(line)) > room) return null;
  }
  return [...lines, line];
}

const codeOf = (path: string) => path.match(/messages\.(.+)\.ts$/)![1]!;
// Arabic and Thai letters join and stack, and with Hebrew they come from other fonts; their names were measured in the browser and fit.
const languages = Object.entries(FILES).filter(([path]) => !["ar", "he", "th"].includes(codeOf(path)));
const names = (messages: Record<string, Record<string, string>>) => KEYS.map((key) => Object.values(messages).find((value) => value && typeof value === "object" && key in value)![key]!);

describe("the names over the ribbon's folded groups", () => {
  it("breaks no word in its middle and cuts none off, in any language", () => {
    expect(languages.length).toBe(25);
    for (const [path, messages] of languages) for (const name of names(messages)) {
      const { children, "data-fit": fit } = ribbonLabel(name);
      const type = typeOf(fit);
      const lines = linesOf(children, codeOf(path), type);
      expect(lines, `${codeOf(path)}: ${name} is wider than its group`).not.toBeNull();
      expect(lines!.length, `${codeOf(path)}: ${lines!.join(" / ")}`).toBeLessThanOrEqual(type.lines);
      // No taller than before.
      expect(type.top + type.lines * type.lineHeight).toBeLessThanOrEqual(type.height);
    }
  });

  it("sees the words that broke at the plain type", () => {
    const plain = typeOf(undefined);
    for (const word of ["Zwischenablage", "Sichtbarkeit", "Oberfläche", "Geschiedenis", "Розташування"]) expect(linesOf(word, "de", plain)).toBeNull();
    expect(linesOf("Verlauf", "de", plain)).toEqual(["Verlauf"]);
  });

  it("leaves the name itself as it is, for its tooltip and whoever reads it from the page", () => {
    for (const messages of Object.values(FILES)) for (const name of names(messages)) expect(withoutBreaks(ribbonLabel(name).children)).toBe(name);
    document.body.innerHTML = '<div data-group="clipboard" id="g"><div class="toolbar-section-label"></div></div>';
    document.querySelector(".toolbar-section-label")!.textContent = ribbonLabel("Zwischenablage").children;
    expect(helpNameOf(document.getElementById("g")!)).toBe("Zwischenablage");
  });
});
