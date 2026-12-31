import { afterEach, describe, expect, it, vi } from "vitest";
import { createCatalogueStore, type Catalogue } from "@/lib/i18n";

describe("audit gp48-37: late language rest delivery and redraw", () => {
  const startKey = "common.cancel";
  const restKey = "prop.width";

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
    vi.doUnmock("@/lib/messages.de");
    vi.doUnmock("@/lib/messages.de?part=rest");
    vi.doUnmock("@/lib/messages.en?part=rest");
  });

  it("signals missing and notifies completion when a non-English rest arrives after English rest", async () => {
    let resolveDeRest!: (value: Catalogue) => void;
    const missed: number[] = [];
    const completed: string[] = [];

    const store = createCatalogueStore(
      { en: { [startKey]: "Cancel" } as Catalogue },
      { de: async () => ({ [startKey]: "Abbrechen" }) as Catalogue },
      {
        en: async () => ({ [restKey]: "Width", "prop.height": "Height" }) as Catalogue,
        de: () => new Promise<Catalogue>((resolve) => { resolveDeRest = resolve; }),
      },
      () => missed.push(1),
      (language) => completed.push(language),
    );

    // Start page loaded German start half, then English rest arrives first.
    await store.load("de");
    await store.loadWhole(["en"]);
    expect(completed).toEqual(["en"]);

    // While German rest is still missing, reading a rest key in German returns English stand-in AND triggers onMissing.
    expect(store.text("de", restKey)).toBe("Width");
    expect(missed).toHaveLength(1);

    // Start fetching German rest, then resolve it (no error - just slower than English rest).
    const loadingDe = store.loadWhole(["de"]);
    resolveDeRest({ [restKey]: "Breite" } as Catalogue);
    await loadingDe;

    expect(store.text("de", restKey)).toBe("Breite");
    expect(completed).toEqual(["en", "de"]);

    // Once German is whole, a genuinely untranslated key falls back to English without firing onMissing again.
    expect(store.text("de", "prop.height")).toBe("Height");
    expect(missed).toHaveLength(1);

    // Calling loadWhole again for an already-whole language does not fire onRestLoaded again.
    await store.loadWhole(["de"]);
    expect(completed).toEqual(["en", "de"]);
  });

  it("retries a failed language rest once and recovers automatically on the online event", async () => {
    vi.stubEnv("LAYERLING_SENTENCES_SPLIT", "true");
    const onlineListeners: Array<() => void> = [];
    const events: string[] = [];
    vi.stubGlobal("window", {
      localStorage: { getItem: () => null, setItem: () => undefined },
      navigator: { language: "en", languages: ["en"] },
      addEventListener: (type: string, fn: () => void) => {
        if (type === "online") onlineListeners.push(fn);
      },
      removeEventListener: () => undefined,
      dispatchEvent: (event: { type?: string }) => {
        if (event?.type) events.push(event.type);
        return true;
      },
    });
    let restFails = 2;
    vi.resetModules();
    vi.doMock("@/lib/messages.en?part=rest", () => ({ MESSAGES_EN: { [restKey]: "Width" } }));
    vi.doMock("@/lib/messages.de", () => ({ MESSAGES_DE: { [startKey]: "Abbrechen" } }));
    vi.doMock("@/lib/messages.de?part=rest", () => {
      if (restFails > 0) {
        restFails -= 1;
        throw new Error("offline");
      }
      return { MESSAGES_DE: { [restKey]: "Breite" } };
    });

    const mod = await import("@/lib/i18n");
    await mod.setLanguage("de", false);
    expect(mod.t(startKey)).toBe("Abbrechen");

    // Both initial attempt and immediate retry fail while offline -> English fallback, online listener armed.
    const revBefore = mod.getSentencesRevision();
    await mod.loadAllSentences();
    expect(restFails).toBe(0);
    expect(onlineListeners).toHaveLength(1);
    expect(mod.t(restKey)).toBe("Width");

    // Connection returns -> online listener reloads German rest and bumps sentencesRevision for redraw.
    const revAfterOffline = mod.getSentencesRevision();
    onlineListeners.pop()!();
    for (let i = 0; i < 30 && mod.t(restKey) !== "Breite"; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(mod.t(restKey)).toBe("Breite");
    expect(mod.getSentencesRevision()).toBeGreaterThan(revAfterOffline);
    expect(revAfterOffline).toBeGreaterThan(revBefore);
  });
});
