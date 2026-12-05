// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LANGUAGE_LIST_STORAGE_KEY, visibleLanguages, writeLanguageList } from "@/lib/languageList";
import { LANGUAGES } from "@/lib/languages";

describe("the languages the list shows (Discussion #2432)", () => {
  beforeEach(() => window.localStorage.clear());

  it("shows all of them until a choice is made", () => {
    expect(visibleLanguages()).toBeNull();
  });

  it("keeps a choice in the order of the list and drops what is not a language", () => {
    window.localStorage.setItem(LANGUAGE_LIST_STORAGE_KEY, JSON.stringify(["de", "xx", "en"]));
    expect(visibleLanguages()).toEqual(LANGUAGES.filter((code) => code === "en" || code === "de"));
  });

  it("counts an empty or complete choice and broken storage as all", () => {
    writeLanguageList([]);
    expect(visibleLanguages()).toBeNull();
    writeLanguageList([...LANGUAGES]);
    expect(window.localStorage.getItem(LANGUAGE_LIST_STORAGE_KEY)).toBeNull();
    window.localStorage.setItem(LANGUAGE_LIST_STORAGE_KEY, "{not json");
    expect(visibleLanguages()).toBeNull();
    window.localStorage.setItem(LANGUAGE_LIST_STORAGE_KEY, JSON.stringify(["xx"]));
    expect(visibleLanguages()).toBeNull();
  });

  it("writes a choice and removes it again for all", () => {
    writeLanguageList(["en", "de"]);
    expect(visibleLanguages()).toEqual(["en", "de"]);
    writeLanguageList(null);
    expect(visibleLanguages()).toBeNull();
  });

  it("keeps the choice for the visit when the browser refuses to store it", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    writeLanguageList(["en", "de"]);
    expect(visibleLanguages()).toEqual(["en", "de"]);
    setItem.mockRestore();
    writeLanguageList(null);
    expect(visibleLanguages()).toBeNull();
  });
});
