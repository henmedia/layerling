// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import whatsNew from "@/lib/whatsNew.json";
import { forLanguage } from "../../scripts/split-whats-new.mjs";
import { precachePaths } from "../../scripts/generate-service-worker.mjs";

type Entry = { version: string; items: Array<Record<string, unknown>> };
const entries = whatsNew as unknown as Entry[];

describe("What's new cut per language (Antigravity round 31, point 3)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("keeps every version and card, with English and the one language in each text", () => {
    const german = forLanguage(entries, "de") as Entry[];
    expect(german.map((entry) => entry.version)).toEqual(entries.map((entry) => entry.version));
    expect(german.map((entry) => entry.items.length)).toEqual(entries.map((entry) => entry.items.length));
    const first = entries.find((entry) => entry.items.some((item) => (item.title as Record<string, string>).fr))!;
    const index = first.items.findIndex((item) => (item.title as Record<string, string>).fr);
    const card = (forLanguage(entries, "fr") as Entry[]).find((entry) => entry.version === first.version)!.items[index];
    expect(card.title).toEqual({ en: (first.items[index].title as Record<string, string>).en, fr: (first.items[index].title as Record<string, string>).fr });
    expect(Object.keys(card.body as object).sort()).toEqual(Object.keys(card.body as object).filter((key) => key === "en" || key === "fr").sort());
  });

  it("is much smaller than the whole file for one language", () => {
    const whole = JSON.stringify(entries).length;
    expect(JSON.stringify(forLanguage(entries, "fr")).length).toBeLessThan(whole * 0.4);
  });

  it("takes the list of the one language from the server, and every language from the program's files when that fails", async () => {
    const french = forLanguage(entries, "fr");
    const fetchMock = vi.fn(async (url: string) => ({ ok: url.endsWith("/fr.json"), status: url.endsWith("/fr.json") ? 200 : 404, json: async () => french }));
    vi.stubGlobal("fetch", fetchMock);
    const { loadWhatsNew, loadedWhatsNewEntries } = await import("@/lib/whatsNew");
    const { WHATS_NEW } = await import("@/lib/whatsNewEntries");
    expect(await loadWhatsNew("fr")).toEqual(french);
    expect(fetchMock).toHaveBeenCalledWith("/whats-new/fr.json", { cache: "no-cache" });
    expect(loadedWhatsNewEntries("fr")).toEqual(french);
    expect(loadedWhatsNewEntries("de")).toBeNull();
    expect(await loadWhatsNew("de")).toBe(WHATS_NEW);
    await loadWhatsNew("fr");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps the per-language files out of the offline copy, and every build writes them", () => {
    expect(precachePaths(["whats-new/de.json", "assets/whats-new/egg-crack.jpg", "index.html"])).toEqual(["/"]);
    const scripts = JSON.parse(readFileSync("package.json", "utf8")).scripts as Record<string, string>;
    expect(scripts.predev).toContain("npm run whatsnew");
    expect(scripts.prebuild).toContain("npm run whatsnew");
    expect(readFileSync("scripts/build-static-export.mjs", "utf8")).toContain("scripts/split-whats-new.mjs");
    expect(readFileSync(".gitignore", "utf8")).toContain("apps/web/public/whats-new/");
  });
});
