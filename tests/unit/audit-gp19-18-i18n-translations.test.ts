import { describe, expect, it } from "vitest";
import { GUIDE_LANGUAGE_TEXTS } from "@/lib/guideLanguageTexts";
import { MESSAGES_AR } from "@/lib/messages.ar";
import { MESSAGES_CS } from "@/lib/messages.cs";
import { MESSAGES_DA } from "@/lib/messages.da";
import { MESSAGES_ES } from "@/lib/messages.es";
import { MESSAGES_FR } from "@/lib/messages.fr";
import { MESSAGES_HE } from "@/lib/messages.he";
import { MESSAGES_HU } from "@/lib/messages.hu";
import { MESSAGES_IT } from "@/lib/messages.it";
import { MESSAGES_JA } from "@/lib/messages.ja";
import { MESSAGES_PL } from "@/lib/messages.pl";
import { MESSAGES_PT_BR } from "@/lib/messages.pt-br";
import { MESSAGES_PT_PT } from "@/lib/messages.pt-pt";
import { MESSAGES_RO } from "@/lib/messages.ro";
import { MESSAGES_RU } from "@/lib/messages.ru";
import { MESSAGES_SL } from "@/lib/messages.sl";
import { MESSAGES_TR } from "@/lib/messages.tr";
import { MESSAGES_UK } from "@/lib/messages.uk";
import { MESSAGES_ZH_CN } from "@/lib/messages.zh-cn";
import { MESSAGES_ZH_TW } from "@/lib/messages.zh-tw";

describe("audit gp19-18: missing clauses, untranslated terms, and bare mm units", () => {
  it("keeps Slovenian guide and export messages complete without contradicting Stroke", () => {
    expect(MESSAGES_SL["guide.sketch.draw"]).not.toMatch(/^Črte, krivulje in že pripravljene oblike\. Samo /);
    expect(MESSAGES_SL["guide.sketch.draw"]).toContain("Poteza");
    expect(MESSAGES_SL["guide.edges.undo"]).toContain("Razveljavi obdelavo robov");
    expect(MESSAGES_SL["guide.edges.undo"]).toContain("Uredi");
    expect(MESSAGES_SL["guide.view.projection"]).toContain("X, Y");
    expect(MESSAGES_SL["export.stl.note"]).toContain("Chrome");
    expect(MESSAGES_SL["export.stl.note"]).toContain("Edge");
    expect(MESSAGES_SL["confirm.deleteSharedBody"]).toContain("brskalniku");
  });

  it("includes missing formats and thread specs in hu, fr, it, and da", () => {
    expect(MESSAGES_HU["thread.hint.bottle"]).toContain("S60x6 (IBC)");
    expect(MESSAGES_FR["import.dropZone"]).toContain("PNG");
    expect(MESSAGES_FR["import.dropZone"]).toContain("JPG");
    expect(MESSAGES_IT["import.dropZone"]).toContain("DXF");
    expect(MESSAGES_DA["iconTag.hint"]).toContain("PNG");
    expect(MESSAGES_DA["iconTag.hint"]).toContain("JPG");
    expect(MESSAGES_DA["error.svgExternal"]).toContain("PNG");
    expect(MESSAGES_DA["error.svgExternal"]).toContain("JPG");
    expect(MESSAGES_DA["scale.studs"]).toBe("1:1 (knopper)");
  });

  it("explains that a wider layer shrinks the icon in every language where that clause was missing", () => {
    expect(MESSAGES_AR["iconTag.iconWidthHint"]).toContain("أصغر");
    expect(MESSAGES_DA["iconTag.iconWidthHint"]).toContain("mindre");
    expect(MESSAGES_ES["iconTag.iconWidthHint"]).toContain("más pequeño");
    expect(MESSAGES_HE["iconTag.iconWidthHint"]).toContain("קטן יותר");
    expect(MESSAGES_IT["iconTag.iconWidthHint"]).toContain("più piccola");
    expect(MESSAGES_JA["iconTag.iconWidthHint"]).toContain("小さく");
    expect(MESSAGES_PL["iconTag.iconWidthHint"]).toContain("mniejsz");
    expect(MESSAGES_PT_BR["iconTag.iconWidthHint"]).toContain("menor");
    expect(MESSAGES_PT_PT["iconTag.iconWidthHint"]).toContain("mais pequeno");
    expect(MESSAGES_TR["iconTag.iconWidthHint"]).toContain("küçültür");
    expect(MESSAGES_ZH_CN["iconTag.iconWidthHint"]).toContain("更小");
    expect(MESSAGES_ZH_TW["iconTag.iconWidthHint"]).toContain("更小");
  });

  it("translates Thai print-all guide chrome text", () => {
    expect(GUIDE_LANGUAGE_TEXTS.th.printAllLead).not.toContain("Headers and footers");
    expect(GUIDE_LANGUAGE_TEXTS.th.printAllLead).toContain("หัวกระดาษและท้ายกระดาษ");
  });

  it("uses localized mm abbreviations in he, ar, and ru messages", () => {
    const bareMm = (text: string) => /\bmm\b/.test(text.replace(/\{[^}]+\}/g, ""));
    // The drawer note for a second plate keeps "mm": its size is typed back into the field, which reads only "mm".
    expect(MESSAGES_HE["gridfinity.drawerRoomSecondPlate"]).toContain("{size} mm");
    expect(bareMm(MESSAGES_AR["split.dovetailMadeSmaller"])).toBe(false);
    expect(bareMm(MESSAGES_AR["vaseCheck.wallRailTooSmall"])).toBe(false);
    expect(bareMm(MESSAGES_RU["layerCheck.coarsened"])).toBe(false);
    expect(bareMm(MESSAGES_RU["vaseCheck.wallRailTooSmall"])).toBe(false);
  });

  it("uses count-invariant wording for status.lidGrip across multi-plural languages", () => {
    for (const [lang, catalogue] of [
      ["ar", MESSAGES_AR],
      ["cs", MESSAGES_CS],
      ["he", MESSAGES_HE],
      ["pl", MESSAGES_PL],
      ["ro", MESSAGES_RO],
      ["ru", MESSAGES_RU],
      ["sl", MESSAGES_SL],
    ] as const) {
      expect(catalogue["status.lidGrip"], `${lang}:status.lidGrip`).toContain("({count})");
    }
    // Ukrainian puts the number behind a colon.
    expect(MESSAGES_UK["status.lidGrip"]).toContain("Виїмок для пальців навколо ковпачка: {count},");
  });
});
