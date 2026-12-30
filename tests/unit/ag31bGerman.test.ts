import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createCatalogueStore, ensureLanguageLoaded, isLanguageLoaded, setLanguage, t, translate } from "@/lib/i18n";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";

const source = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");

describe("German is fetched like the other languages (Antigravity round 31, point 2)", () => {
  it("is no longer part of the module every visitor and worker loads", () => {
    const i18n = source("apps/web/src/lib/i18n.ts");
    expect(i18n).not.toMatch(/^import[^\n]*messages\.de/m);
    expect(i18n).toContain('de: () => import(/* webpackChunkName: "language-de" */ "@/lib/messages.de")');
    expect(i18n).toContain("createCatalogueStore({ en: MESSAGES_EN }, LOADERS)");
  });

  it("a store with English only has German after loading it, and falls back to English before", async () => {
    const store = createCatalogueStore({ en: MESSAGES_EN }, { de: async () => MESSAGES_DE });
    expect(store.isLoaded("de")).toBe(false);
    expect(store.text("de", "dashboard.faq")).toBe(MESSAGES_EN["dashboard.faq"]);
    await store.load("de");
    expect(store.isLoaded("de")).toBe(true);
    expect(store.text("de", "camera.sectionAxisZ")).toBe("Z (Höhe)");
  });

  it("switches to German once loaded, as the start page and the geometry worker ask for it", async () => {
    await ensureLanguageLoaded("de");
    expect(isLanguageLoaded("de")).toBe(true);
    await setLanguage("de", false);
    expect(t("camera.sectionAxisZ")).toBe("Z (Höhe)");
    expect(translate("de", "dashboard.designsCount", { count: 3 })).toBe("Entwürfe (3)");
    await setLanguage("en", false);
  });

  it("the start page waits for the language before it shows itself, at most a few seconds", () => {
    const page = source("apps/web/src/app/page.tsx");
    expect(page).toContain("setLanguage(detectLanguage(), false),");
    expect(page).toContain("void languageReady.then(() => setMounted(true));");
    expect(page).not.toContain('translate("de"');
  });

  it("the German text for search engines is written by the server's layout", () => {
    const layout = source("apps/web/src/app/layout.tsx");
    expect(layout).not.toMatch(/^"use client"/m);
    expect(layout).toContain('import { MESSAGES_DE } from "@/lib/messages.de";');
    expect(layout).toContain("<GermanStaticIntro />");
    expect(layout).toContain('<section lang="de">');
  });

  it("the geometry worker loads the language before it answers", () => {
    expect(source("apps/web/src/workers/geometry.worker.ts")).toContain("await setLanguage(request.language, false);");
  });
});
