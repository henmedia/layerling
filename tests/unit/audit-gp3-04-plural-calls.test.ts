import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ensureLanguageLoaded, translatePlural } from "@/lib/i18n";
import { MESSAGES_RU } from "@/lib/messages.ru";
import { MESSAGES_SL } from "@/lib/messages.sl";

const EDITOR_SOURCE = readFileSync(
  resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"),
  "utf8",
);

describe("audit gp3-04: CLDR plural call sites in LayerlingEditor", () => {
  it("routes status.centeredMany and deleteFace.countMany through tPlural instead of direct t()", () => {
    expect(EDITOR_SOURCE).not.toContain('t("status.centeredMany"');
    expect(EDITOR_SOURCE).not.toContain('t("deleteFace.countMany"');
    expect(EDITOR_SOURCE).toContain('tPlural(movable.length, "status.centeredOne", "status.centeredMany")');
    expect(EDITOR_SOURCE).toContain('tPlural(count, "deleteFace.countOne", "deleteFace.countMany")');
  });

  it("selects language-specific CLDR plural variants for status.centeredMany and deleteFace.countMany", async () => {
    await ensureLanguageLoaded("ru");
    await ensureLanguageLoaded("sl");

    expect(translatePlural("ru", 2, "status.centeredOne", "status.centeredMany")).toBe(
      MESSAGES_RU["status.centeredMany.few"]!.replace("{count}", "2"),
    );
    expect(translatePlural("ru", 21, "status.centeredOne", "status.centeredMany")).toBe(
      MESSAGES_RU["status.centeredMany.one"]!.replace("{count}", "21"),
    );
    expect(translatePlural("ru", 2, "deleteFace.countOne", "deleteFace.countMany")).toBe(
      MESSAGES_RU["deleteFace.countMany.few"]!.replace("{count}", "2"),
    );
    expect(translatePlural("sl", 2, "deleteFace.countOne", "deleteFace.countMany")).toBe(
      MESSAGES_SL["deleteFace.countMany.two"]!.replace("{count}", "2"),
    );
  });
});
