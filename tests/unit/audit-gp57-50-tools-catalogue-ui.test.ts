import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getLanguage, setLanguage, t } from "@/lib/i18n";
import { LANGUAGES, type Language } from "@/lib/languages";

const root = path.resolve(__dirname, "../..");
const uiDir = path.join(root, "docs/tools-catalogue");

type UiJson = {
  howTo: [string, string][];
  shortcutsMacNote: string;
};

describe("audit gp57-50: tools catalogue UI translations across all 28 languages", () => {
  it("matches exact workspace.makeDefault button labels, updated wheel-step text, and consistent form of address", async () => {
    const before = getLanguage();
    try {
      for (const lang of LANGUAGES) {
        await setLanguage(lang as Language, false);
        const ui = JSON.parse(readFileSync(path.join(uiDir, `ui.${lang}.json`), "utf8")) as UiJson;
        const makeDefault = t("workspace.makeDefault");

        // 1. howTo[1] must quote the exact workspace.makeDefault button label from messages.<lang>.ts.
        expect(ui.howTo[1][1], `${lang}: howTo[1] missing exact workspace.makeDefault "${makeDefault}"`).toContain(makeDefault);

        // 2. howTo[2] must not keep the stale pre-68deb7dc1c "10×" hardcoded wheel-step claim.
        expect(ui.howTo[2][1], `${lang}: howTo[2] still claims hardcoded 10× wheel step`).not.toContain("10×");
      }

      // 3. Slovenian and European Portuguese must keep the informal form of address used in messages.*.ts.
      const sl = JSON.stringify(JSON.parse(readFileSync(path.join(uiDir, "ui.sl.json"), "utf8")));
      expect(sl).not.toMatch(/\b(kliknite|izvozite|vnesite|uporabite)\b/i);

      const ptPt = JSON.stringify(JSON.parse(readFileSync(path.join(uiDir, "ui.pt-pt.json"), "utf8")));
      expect(ptPt).not.toMatch(/\b(Clique|exporte-as|escreva|utilize)\b/);
    } finally {
      await setLanguage(before, false);
    }
  }, 60_000);
});
