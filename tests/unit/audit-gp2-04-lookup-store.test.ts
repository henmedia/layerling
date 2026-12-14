import { describe, expect, it } from "vitest";
import {
  LANGUAGE_BOOT_SCRIPT,
  createCatalogueStore,
  languageFromTag,
  localizedText,
  translate,
} from "@/lib/i18n";
import { MESSAGES_EN } from "@/lib/messages.en";

describe("audit gp2-04: catalogue store prototype safety and BCP-47 script-region lookup", () => {
  it("keeps Object.prototype keys out of createCatalogueStore, translate and localizedText", async () => {
    const store = createCatalogueStore({ en: MESSAGES_EN }, { de: async () => ({ "common.save": "Speichern" }) });

    for (const protoKey of ["toString", "constructor", "valueOf", "hasOwnProperty", "__proto__"]) {
      expect(store.isLoaded(protoKey), protoKey).toBe(false);
      expect(store.hasSentence(protoKey, "Save"), protoKey).toBe(false);
      await expect(store.load(protoKey)).rejects.toThrow(`No catalogue for ${protoKey}`);
      expect(store.text("en", protoKey as never)).toBe(protoKey);
      expect(store.ownText("en", protoKey)).toBeUndefined();
      expect(translate("en", protoKey as never, { count: 2 })).toBe(protoKey);
      expect(localizedText({ en: "Fallback" }, protoKey as never)).toBe("Fallback");
    }
  });

  it("matches BCP-47 language-Script-Region and underscore locale tags in languageFromTag and LANGUAGE_BOOT_SCRIPT", () => {
    const painted = (languages: string[]) => {
      const documentElement = { lang: "" };
      const run = new Function("document", "navigator", "localStorage", LANGUAGE_BOOT_SCRIPT);
      run({ documentElement }, { languages, language: languages[0] }, { getItem: () => null });
      return documentElement.lang;
    };

    expect(languageFromTag("pt-Latn-BR")).toBe("pt-br");
    expect(languageFromTag("pt-Latn-PT")).toBe("pt-pt");
    expect(languageFromTag("pt_BR")).toBe("pt-br");
    expect(languageFromTag("zh_TW")).toBe("zh-tw");
    expect(languageFromTag("zh-Hans-HK")).toBe("zh-cn");
    expect(languageFromTag("zh-Hant-HK")).toBe("zh-tw");
    expect(languageFromTag("pt-Latn")).toBeNull();
    expect(languageFromTag("toString-Latn-toString")).toBeNull();

    expect(painted(["pt-Latn-BR"])).toBe("pt-BR");
    expect(painted(["pt-Latn-PT"])).toBe("pt-PT");
    expect(painted(["pt_BR"])).toBe("pt-BR");
    expect(painted(["zh_TW"])).toBe("zh-TW");
    expect(painted(["zh-Hans-HK"])).toBe("zh-CN");
    expect(painted(["pt-Latn"])).toBe("en");
    expect(painted(["toString-Latn-toString"])).toBe("en");
  });
});
