import { afterEach, describe, expect, it } from "vitest";
import { LANGUAGE_BOOT_SCRIPT, detectLanguage } from "@/lib/i18n";

describe("audit gp3-04: empty navigator.languages falls back to navigator.language", () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true, writable: true });
    }
  });

  it("uses navigator.language in detectLanguage when navigator.languages is empty", () => {
    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: { getItem: () => null },
        navigator: { languages: [], language: "de-DE" },
      },
      configurable: true,
      writable: true,
    });

    expect(detectLanguage()).toBe("de");
  });

  it("uses navigator.language in LANGUAGE_BOOT_SCRIPT when navigator.languages is empty", () => {
    const documentElement = { lang: "" };
    const run = new Function("document", "navigator", "localStorage", LANGUAGE_BOOT_SCRIPT);
    run(
      { documentElement },
      { languages: [], language: "pt-BR" },
      { getItem: () => null },
    );

    expect(documentElement.lang).toBe("pt-BR");
  });
});
