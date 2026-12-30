import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";
import { createCatalogueStore, type Catalogue } from "@/lib/i18n";
import { filesLoadedBy, importsOf, keysOf, partOfCatalogue, readStartPageSentences } from "../../scripts/start-page-sentences.mjs";

/*
 * The production build gives the start page only the sentences it can show and fetches the others with the editor. A
 * sentence in neither half, or one asked for before it is there, would show as its key.
 */
const lib = join(process.cwd(), "apps", "web", "src", "lib");
const source = (file: string) => readFileSync(file, "utf8");
const unixPath = (file: string) => file.replaceAll("\\", "/").replace(/.*\/apps\/web\/src\//, "");
const catalogues = readdirSync(lib).filter((name) => /^messages\.[a-z-]+\.ts$/.test(name));
const start = readStartPageSentences() as { keys: Set<string>; files: string[] };

describe("the two halves of a language's sentences", () => {
  it.each(catalogues)("%s: every sentence is in one of them, forms for counting beside their sentence", async (name) => {
    const text = source(join(lib, name));
    const whole = Object.keys(Object.values(await import(/* @vite-ignore */ `../../apps/web/src/lib/${name}`))[0] as object);
    // Each sentence has a line of its own; one over several lines would be cut apart.
    expect(keysOf(text)).toEqual(whole);
    const [first, rest] = ["start", "rest"].map((part) => keysOf(partOfCatalogue(text, part, start.keys)));
    expect([...first, ...rest].sort()).toEqual([...whole].sort());
    const inFirst = new Set(first);
    expect(rest.filter((key: string) => inFirst.has(key.replace(/\.(?:zero|one|two|few|many)$/, "")))).toEqual([]);
    expect(first.length).toBeGreaterThan(500);
  }, 30_000);

  it("the start page's half has what its files name, and stays small", () => {
    for (const key of ["dashboard.justNow", "welcome.teaserTitle", "offlineReady.title", "common.languageNotLoaded", "lazyPanel.failed", "newVersion.title", "crash.title", "error.outOfMemory", "dashboard.shapeCount"]) {
      expect(start.keys.has(key), key).toBe(true);
    }
    expect(start.keys.size).toBeLessThan(1500);
  });
});

describe("whoever needs the other half has it", () => {
  it("reads the languages' files nowhere but in lib/i18n.ts, and on the server in the layout", () => {
    const readers = filesLoadedBy(["app/page.tsx", "app/layout.tsx", "app/error.tsx", "components/LayerlingEditor.tsx"])
      .filter((file: string) => !/messages\.[a-z-]+\.ts$/.test(file) && importsOf(source(file)).some((name: string) => /\/messages\.[a-z-]+$/.test(name)));
    expect(readers.map(unixPath).sort()).toEqual(["app/layout.tsx", "lib/i18n.ts"]);
  });

  it("gives every worker that speaks all English sentences before anything else", () => {
    const workers = join(lib, "..", "workers");
    const speaking = readdirSync(workers).filter((name) => filesLoadedBy([`workers/${name}`]).some((file: string) => basename(file) === "i18n.ts"));
    expect(speaking.length).toBeGreaterThan(2);
    for (const name of speaking) expect(importsOf(source(join(workers, name)))[0], name).toBe("@/lib/allEnglishSentences");
  });

  it("loads the start page's later parts together with it", () => {
    // Loaded with loadAllSentences() beside them, or files without a text of the interface.
    const known = ["LayerlingEditor", "textFonts", "customFontStore", "editorMeshCore", "PenHoverTips", "whatsNewEntries", "designContent"];
    const alone = start.files.flatMap((file) => source(file).split("\n").flatMap((line) => {
      const part = /(?<!typeof )\bimport\((?:\/\*.*?\*\/ )?["']([^"']+)["']\)(?!\))?/.exec(line)?.[1];
      if (!part || /messages\./.test(part) || /loadRepairing\(|lazyPanel\(/.test(line) || /typeof import\(/.test(line)) return [];
      return known.includes(basename(part)) ? [] : [`${unixPath(file)}: ${part}`];
    }));
    expect(alone).toEqual([]);
    expect(source(join(lib, "..", "app", "page.tsx"))).toMatch(/import\("@\/components\/LayerlingEditor"\),\s*(?:\/\/[^\n]*\s*)*loadAllSentences\(\),/);
  });
});

describe("a store that has the start page's sentences first", () => {
  const key = "common.cancel";
  const later = "prop.width";
  const make = (rests: Partial<Record<string, () => Promise<Catalogue>>>) => {
    const missed: number[] = [];
    const store = createCatalogueStore(
      { en: { [key]: "Cancel" } as Catalogue },
      { de: async () => ({ [key]: "Abbrechen" }) as Catalogue },
      rests,
      () => missed.push(1),
    );
    return { store, missed };
  };
  const german = async () => ({ [later]: "Breite", "edge.preparing.few": "x" }) as unknown as Catalogue;

  it("fetches the rest only when it is asked for, and then for each language", async () => {
    let asked = 0;
    const { store } = make({ en: async () => ({ "layers.only": "Only" }) as unknown as Catalogue, de: async () => { asked += 1; return german(); } });
    await store.load("de");
    expect(store.isLoaded("de")).toBe(true);
    expect(asked).toBe(0);
    expect(store.hasSentence("de", "Breite")).toBe(false);
    const all = store.loadWhole(["en", "de"]);
    expect(store.isLoaded("de")).toBe(false);
    await Promise.all([all, store.load("de")]);
    expect(asked).toBe(1);
    expect(store.isLoaded("de")).toBe(true);
    expect(store.text("de", later)).toBe("Breite");
    expect(store.text("de", key)).toBe("Abbrechen");
    expect(store.ownText("de", "edge.preparing.few")).toBe("x");
    expect(store.hasSentence("de", "Breite")).toBe(true);
  });

  it("is not loaded with only one of its halves, and asks again after a failure", async () => {
    let fail = true;
    const { store } = make({ de: async () => { if (fail) throw new Error("no connection"); return german(); } });
    await expect(store.loadWhole(["de"])).rejects.toThrow("no connection");
    expect(store.isLoaded("de")).toBe(false);
    fail = false;
    await store.load("de");
    expect([store.isLoaded("de"), store.text("de", key), store.text("de", later)]).toEqual([true, "Abbrechen", "Breite"]);
  });

  it("shows nothing instead of a key while the English rest is on its way, and the key only when no one has it", async () => {
    const unknown = "nothing.has.this" as typeof key;
    const { store, missed } = make({ en: async () => ({}) });
    expect(store.text("en", unknown)).toBe("");
    expect(missed).toHaveLength(1);
    await store.loadWhole(["en"]);
    expect(store.text("en", unknown)).toBe(unknown);
    expect(missed).toHaveLength(1);
  });

  it("loads the start page's half while the whole is asked for: both end up there", async () => {
    let give = (_: Catalogue) => undefined as void;
    const store = createCatalogueStore({}, { de: () => new Promise<Catalogue>((resolve) => { give = resolve; }) }, { de: german });
    const first = store.load("de");
    const whole = store.loadWhole(["de"]);
    give({ [key]: "Abbrechen" } as Catalogue);
    await Promise.all([first, whole]);
    expect([store.text("de", key), store.text("de", later), store.isLoaded("de")]).toEqual(["Abbrechen", "Breite", true]);
  });
});
