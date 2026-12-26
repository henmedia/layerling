import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guideHref } from "@/lib/guideLinks";
import { LANGUAGES } from "@/lib/i18n";
import { headingIds } from "../../scripts/build-guide.mjs";

const modal = readFileSync("apps/web/src/components/workplane/WorkspaceSettingsModal.tsx", "utf8");

describe("the question mark of a settings tab", () => {
  it("opens the part of the guide about that tab, for the shape defaults and the saved history too", () => {
    expect(modal).toContain('shapes: "settingsShapes"');
    expect(modal).toContain('history: "settingsHistory"');
    // The first of the two parts about the controls, and the part about saving, not the chapter's one about the export window (audit gp37).
    expect(modal).toContain('controls: "settingsSelecting"');
    expect(modal).toContain('output: "settingsOutput"');
    const chapter = (language: string) => {
      const folder = `docs/guide/${language}`;
      return headingIds(readFileSync(`${folder}/${readdirSync(folder).find((name) => name.startsWith("02-"))}`, "utf8"));
    };
    const english = chapter("en");
    for (const language of LANGUAGES) {
      for (const [section, id] of [["settingsShapes", "shape-defaults"], ["settingsHistory", "saved-history"], ["settingsSelecting", "controls-selecting-and-moving"], ["settingsOutput", "saving-and-export"]] as const) {
        // The heading in the same place as the English one; a script without Latin letters has the English id.
        expect(guideHref(language, undefined, section).split("#")[1], `${language} ${section}`).toBe(chapter(language)[english.indexOf(id)] || id);
      }
    }
  });
});
