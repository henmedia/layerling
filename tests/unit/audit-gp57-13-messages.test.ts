import { describe, expect, it } from "vitest";
import { MESSAGES_HU } from "@/lib/messages.hu";
import { MESSAGES_JA } from "@/lib/messages.ja";
import { MESSAGES_MS } from "@/lib/messages.ms";
import { MESSAGES_PT_PT } from "@/lib/messages.pt-pt";
import { MESSAGES_RU } from "@/lib/messages.ru";
import { MESSAGES_SL } from "@/lib/messages.sl";

describe("Audit gp57-13: message meaning, unit, address and terminology fixes", () => {
  it("Japanese plates.chipHidden says click to look at it, not click to show/unhide", () => {
    expect(MESSAGES_JA["plates.chipHidden"]).toContain("クリックで見る");
    expect(MESSAGES_JA["plates.chipHidden"]).not.toContain("クリックで表示");
  });

  it("European Portuguese plates.exportHidden and plates.chipHidden use informal tu", () => {
    expect(MESSAGES_PT_PT["plates.exportHidden"]).toContain("mostra-a");
    expect(MESSAGES_PT_PT["plates.exportHidden"]).not.toContain("mostre-a");
    expect(MESSAGES_PT_PT["plates.chipHidden"]).toContain("Clica para a ver");
    expect(MESSAGES_PT_PT["plates.chipHidden"]).not.toContain("Clique para ver");
  });

  it("Russian cookieCutter.stampReliefHint does not hardcode millimetres", () => {
    expect(MESSAGES_RU["cookieCutter.stampReliefHint"]).not.toContain("миллиметр");
  });

  it("Hungarian, Malay and Slovenian cookie cutter stamp messages use consistent stamp terminology", () => {
    for (const key of [
      "cookieCutter.stampThicknessHint",
      "cookieCutter.stampHandleHint",
      "status.cookieCutterStampFlat",
    ] as const) {
      expect(MESSAGES_HU[key], `hu ${key}`).not.toContain("nyomda");
      expect(MESSAGES_HU[key], `hu ${key}`).toContain("bélyegző");

      expect(MESSAGES_MS[key], `ms ${key}`).not.toMatch(/\bcop\b/i);
      expect(MESSAGES_MS[key], `ms ${key}`).toMatch(/\bcap\b/i);

      expect(MESSAGES_SL[key], `sl ${key}`).not.toMatch(/\bžig\b/i);
      expect(MESSAGES_SL[key], `sl ${key}`).toMatch(/štampiljk/i);
    }
  });
});
