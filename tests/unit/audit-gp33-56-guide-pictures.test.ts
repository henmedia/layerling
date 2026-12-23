import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { scenes } from "../../scripts/guide-scenes.mjs";

const GUIDE = resolve(__dirname, "../../docs/guide");
const LANGUAGES = readdirSync(GUIDE).filter((name) => name !== "images" && statSync(join(GUIDE, name)).isDirectory());

/** The pictures of each chapter number, in the order they come. */
function picturesByChapter(language: string) {
  const chapters: Record<string, string[]> = {};
  for (const file of readdirSync(join(GUIDE, language)).filter((name) => name.endsWith(".md"))) {
    chapters[file.slice(0, 2)] = [...readFileSync(join(GUIDE, language, file), "utf8").matchAll(/\]\(shot:([a-z0-9-]+)\)/g)].map((match) => match[1]);
  }
  return chapters;
}

describe("audit gp33-56: guide pictures", () => {
  it("shows the five new pictures in the same chapters, in the same order, in every language", () => {
    expect(LANGUAGES).toHaveLength(28);
    const english = picturesByChapter("en");
    expect(english["02"]).toContain("space-mouse-report");
    expect(english["03"]).toEqual(expect.arrayContaining(["arrow-shape", "wrap-together"]));
    expect(english["08"]).toContain("name-tag-cable");
    expect(english["09"]).toContain("u-channel-lid");
    for (const language of LANGUAGES) {
      const own = picturesByChapter(language);
      for (const chapter of ["02", "03", "08", "09"]) expect({ language, chapter, pictures: own[chapter] }).toEqual({ language, chapter, pictures: english[chapter] });
    }
  });

  it("types the pattern's layers into their own field, not into the window's first one", async () => {
    // The Pattern window's sliders as EdgeModifierSlider builds them: without a unit the whole row has the name's text, with one only the name has.
    const slider = (name: string, unit = "") => `<label class="range-property"><span class="range-property-header"><span class="range-property-name">${name}</span>` +
      `<span class="range-value-control"><input type="text" id="${name}" value="1">${unit && `<span class="range-value-unit">${unit}</span>`}</span></span>` +
      `<div class="range-control"><input type="range"></div></label>`;
    const rows = [slider("array.count"), slider("array.layers"), slider("array.layerSpacing", "mm")];
    const { window } = new JSDOM(`<div class="array-panel">${rows.join("")}</div>`, { runScripts: "outside-only" });
    window.Element.prototype.getBoundingClientRect = () => ({ x: 0, y: 0, width: 10, height: 10 }) as DOMRect;
    const ctx = {
      t: (key: string) => key,
      async evaluate(expression: string) {
        return window.eval(expression) as unknown;
      },
      async goto() {},
      async clearScene() {},
      async click() {},
      async mcp() {
        return { object: { id: "s1" }, id: "s1" };
      },
      async wait() {},
      async shot() {},
    };
    await scenes["pattern-tool"](ctx);
    const value = (id: string) => (window.document.getElementById(id) as HTMLInputElement).value;
    expect([value("array.count"), value("array.layers"), value("array.layerSpacing")]).toEqual(["10", "2", "16"]);
  });
});
