import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/languages";
import { MESSAGES_HU } from "@/lib/messages.hu";
import { MESSAGES_PT_BR } from "@/lib/messages.pt-br";

const FILES = import.meta.glob("../../apps/web/src/lib/messages.*.ts", { eager: true }) as Record<
  string,
  Record<string, Record<string, string>>
>;

function catalogueOf(language: string) {
  const entry = Object.entries(FILES).find(([path]) => path.endsWith(`/messages.${language}.ts`));
  return entry ? entry[1][`MESSAGES_${language.toUpperCase().replace(/-/g, "_")}`] : undefined;
}

describe("audit gp2-04: Hungarian copy-paste slip and remaining plural-only (s)/slash forms", () => {
  it("translates edge.concave in Hungarian to match Homorú sibling keys and chapter 06", () => {
    expect(MESSAGES_HU["edge.concave"]).toBe("Homorú (kivájás)");
  });

  it("formats Brazilian Portuguese editor.attachmentsCount consistently with all other catalogues", () => {
    expect(MESSAGES_PT_BR["editor.attachmentsCount"]).toBe("Anexos ({count})");
  });

  it("leaves no parenthesized or slash singular/plural suffixes in the 10 gp-21 plural-only keys across all 27 languages", () => {
    const keys = [
      "status.importSvgSkipped",
      "status.drawingDimensionsDropped",
      "status.carryPlaced",
      "newFromSelection.body",
      "selectionSets.saved",
      "selectionSets.selected",
      "status.lidBolts",
      "status.lidSnapHooks",
      "status.lidTurnButtons",
      "status.lidHookClasps",
    ];
    for (const language of LANGUAGES) {
      const cat = catalogueOf(language)!;
      for (const key of keys) {
        const val = cat[key];
        expect(val, `${language}:${key}`).toBeTruthy();
        expect(val, `${language}:${key}`).not.toMatch(/\p{L}\((?:s|es|e|er|en|oane|oare|a|tta|ים)\)(?!\p{L})/iu);
        expect(val, `${language}:${key}`).not.toMatch(/(?:formă\/forme|cotă\/cote|parte\/părți|סגר\/י)/u);
      }
    }
  });
});
