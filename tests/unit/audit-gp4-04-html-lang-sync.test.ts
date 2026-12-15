import { afterEach, describe, expect, it } from "vitest";
import { getLanguage, setLanguage } from "@/lib/i18n";

describe("audit gp4-04: <html lang> stays in sync when keeping current language", () => {
  const originalDocument = globalThis.document;

  afterEach(async () => {
    if (originalDocument === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      Object.defineProperty(globalThis, "document", {
        value: originalDocument,
        configurable: true,
        writable: true,
      });
    }
    await setLanguage("en", false);
  });

  it("resets documentElement.lang when setLanguage selects the already-active language", async () => {
    await setLanguage("en", false);
    expect(getLanguage()).toBe("en");

    // Simulate LANGUAGE_BOOT_SCRIPT having painted "de" while the detected
    // German catalogue was still loading, before the user explicitly picks English.
    const documentElement = { lang: "de" };
    Object.defineProperty(globalThis, "document", {
      value: { documentElement },
      configurable: true,
      writable: true,
    });

    await setLanguage("en", false);

    expect(getLanguage()).toBe("en");
    expect(documentElement.lang).toBe("en");
  });
});
