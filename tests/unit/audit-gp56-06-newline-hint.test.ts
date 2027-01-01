import { readFileSync } from "node:fs";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_LANGUAGE, LANGUAGES } from "@/lib/languages";
import { loadAllSentences, setLanguage, t, translate } from "@/lib/i18n";
import { comboLabel } from "@/lib/keyNames";

beforeAll(async () => {
  await loadAllSentences();
});

afterEach(async () => {
  await setLanguage(DEFAULT_LANGUAGE, false);
});

describe("prop.textNewLineHint key label across platforms and languages (GP56-06)", () => {
  it("uses {key} placeholder in all 28 languages with no hardcoded Alt+Enter or Alt+Intro", () => {
    expect(LANGUAGES).toHaveLength(28);
    for (const lang of LANGUAGES) {
      const text = translate(lang, "prop.textNewLineHint");
      expect(text, `${lang} should contain {key}`).toContain("{key}");
      expect(text, `${lang} should not hardcode Alt+Enter`).not.toContain("Alt+Enter");
      expect(text, `${lang} should not hardcode Alt+Intro`).not.toContain("Alt+Intro");
    }
  });

  it("formats Alt+Enter as Option+Enter on Apple and keeps localized Enter names on non-Apple", async () => {
    await setLanguage("en", false);
    expect(t("prop.textNewLineHint", { key: comboLabel("Alt+Enter", true) })).toContain("Option+Enter");
    expect(t("prop.textNewLineHint", { key: comboLabel("Alt+Enter", false) })).toContain("Alt+Enter");

    await setLanguage("es", false);
    expect(t("prop.textNewLineHint", { key: comboLabel("Alt+Enter", false) })).toContain("Alt+Intro");
    expect(t("prop.textNewLineHint", { key: comboLabel("Alt+Enter", true) })).toContain("Option+Enter");

    await setLanguage("de", false);
    expect(t("prop.textNewLineHint", { key: comboLabel("Alt+Enter", false) })).toContain("Alt+Enter");
    expect(t("prop.textNewLineHint", { key: comboLabel("Alt+Enter", true) })).toContain("Option+Enter");
  });

  it("passes comboLabel('Alt+Enter') to prop.textNewLineHint in ShapeInspector", () => {
    const source = readFileSync("apps/web/src/components/workplane/ShapeInspector.tsx", "utf8");
    expect(source).toContain('t("prop.textNewLineHint", { key: comboLabel("Alt+Enter") })');
  });
});
