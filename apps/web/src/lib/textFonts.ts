import { FontLoader, type Font, type FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { isCustomFontId, type CustomTypeface } from "@/lib/customFonts";
import { chineseFilesFor, type ChineseFile } from "@/lib/chineseText";
import { textNeedsJapanese, textNeedsJapaneseLevel2 } from "@/lib/japaneseText";

/**
 * The typefaces the text shape offers, loaded on demand.
 *
 * Together the six typeface files are about 1.6 MB of JSON (0.5 MB gzipped).
 * Imported statically they sat in the first page load of every visitor - the
 * dashboard included - and were parsed twice, once by the viewport and once by
 * the boolean path. Now each file is its own chunk, fetched once the editor
 * starts, and parsed a single time for both.
 *
 * Text geometry is built synchronously all over the editor, so the editor waits
 * for `loadTextFonts()` before it renders; after that `textFont()` is plain
 * lookup.
 */

// The faces came with three.js until r185, which left its example fonts out of the package; they are kept in
// src/fonts/three with their licences (MgOpen, Droid: Apache 2.0, Kenney: CC0).
const fontLoaders = {
  Multilanguage: () => import("@/fonts/three/helvetiker_bold.typeface.json"),
  Sans: () => import("@/fonts/three/droid/droid_sans_bold.typeface.json"),
  Serif: () => import("@/fonts/three/droid/droid_serif_bold.typeface.json"),
  Script: () => import("@/fonts/three/gentilis_bold.typeface.json"),
  Monospace: () => import("@/fonts/three/droid/droid_sans_mono_regular.typeface.json"),
  Rounded: () => import("@/fonts/three/optimer_bold.typeface.json"),
  // Stencil is drawn from the Multilanguage face with straight segments.
  Stencil: () => import("@/fonts/three/helvetiker_bold.typeface.json"),
} satisfies Record<string, () => Promise<{ default: unknown }>>;

let loadedFonts: Record<string, Font> | null = null;
let fontsPromise: Promise<void> | null = null;

export function textFontsLoaded() {
  return loadedFonts !== null;
}

type GlyphData = { x_min?: number; x_max?: number; ha: number; o?: string };

/**
 * The typeface with every character it lacks taken from `fallback`, scaled to
 * its units. The Multilanguage face (helvetiker) has no umlauts, no ß, no é and
 * no €, and three.js draws "?" for a missing character - "Grüße" came out as
 * "Gr??e". Sans has them all; a borrowed letter looks a little different, but
 * it is the letter. Characters the face has are never touched.
 */
export function withFallbackGlyphs(data: FontData, fallback: FontData): FontData {
  const own = data.glyphs as Record<string, GlyphData>;
  const borrowed = fallback.glyphs as Record<string, GlyphData>;
  const missing = Object.keys(borrowed).filter((char) => !own[char]);
  if (missing.length === 0) return data;
  const scale = (data.resolution ?? 1000) / (fallback.resolution ?? 1000);
  const glyphs: Record<string, GlyphData> = { ...own };
  for (const char of missing) {
    const glyph = borrowed[char];
    // Same units: the glyph itself is shared, nothing is copied (3,672 kanji and kana per face otherwise).
    if (scale === 1) {
      glyphs[char] = glyph;
      continue;
    }
    glyphs[char] = scaledGlyph(glyph, scale);
  }
  return { ...data, glyphs } as FontData;
}

/** A glyph in another face's units: its widths and every number of its outline times `scale`. */
function scaledGlyph(glyph: GlyphData, scale: number): GlyphData {
  const scaled = (value: number | undefined) => (value === undefined ? undefined : value * scale);
  return {
    x_min: scaled(glyph.x_min),
    x_max: scaled(glyph.x_max),
    ha: glyph.ha * scale,
    o: glyph.o
      ?.split(" ")
      .map((token) => (token === "" || Number.isNaN(Number(token)) ? token : String(Number(token) * scale)))
      .join(" "),
  };
}

/**
 * Faces that miss common letters borrow them from Sans. Script lacks the whole Cyrillic and Greek
 * alphabets and 37 letters of Latin Extended-A, among them the Polish ą and ę, which came out as "?".
 */
const BORROWS_FROM_SANS = new Set(["Multilanguage", "Stencil", "Rounded", "Script"]);

/** The slash of Multilanguage's file, also Stencil's (see GLYPH_REPAIRS). */
const HELVETIKER_REPAIRS = { "/": { from: "m 632 1040 l 289 -128 l 196 -128 l 538 1040 l 632 1040", to: "m 632 1040 l 399 -128 l 196 -128 l 429 1040 l 632 1040" } };

/**
 * Mistakes in the outlines of the built-in typefaces, mended where the typeface is loaded. The "f" of
 * Rounded (optimer) leaves the end of its crossbar for a point 4 units above it and comes back
 * (`l 425 669`), so its outline touches itself and, 40 mm wide, a triangle of 0.1 mm hangs there in a
 * DXF or SVG export. The curve now ends at the crossbar's own edge.
 *
 * The "/" of Multilanguage, Serif and Rounded is less than half as thick as their other strokes
 * (0.34 mm across in Multilanguage at capitals 3.8 mm high), which a 0.4 mm nozzle leaves out
 * (Discussion #2023). Its two inner corners move out until it is as thick as the "l"; its outer
 * corners stay, so its box does not change.
 */
const GLYPH_REPAIRS: Record<string, Record<string, { from: string; to: string }>> = {
  // One file, repaired once under whichever of the two names comes first: both need the same repairs.
  Multilanguage: HELVETIKER_REPAIRS,
  Stencil: HELVETIKER_REPAIRS,
  Serif: { "/": { from: "m 99 -170 l 0 -168 l 302 1055 l 400 1055 l 99 -170", to: "m 213 -170 l 0 -168 l 187 1055 l 400 1055 l 213 -170" } },
  Rounded: {
    f: { from: "q 428 665 372 659 l 425 669 l 425 641", to: "q 425 665 372 659 l 425 641" },
    "/": { from: "m 339 1023 l 420 1024 l 47 -126 l -32 -126 l 339 1023", to: "m 210 1023 l 420 1024 l 178 -126 l -32 -126 l 210 1023" },
  },
};

export function withGlyphRepairs(name: string, data: FontData): FontData {
  const repairs = GLYPH_REPAIRS[name];
  if (!repairs) return data;
  const glyphs = { ...(data.glyphs as Record<string, GlyphData>) };
  for (const [char, { from, to }] of Object.entries(repairs)) {
    const glyph = glyphs[char];
    // A glyph that is not what it was when the repair was written is left alone.
    if (glyph?.o?.includes(from)) glyphs[char] = { ...glyph, o: glyph.o.replace(from, to) };
  }
  return { ...data, glyphs } as FontData;
}

/**
 * The Romanian letters with a comma below, which the built-in faces lack in part ("Ț" in all of them): the letter with
 * a cedilla stands in, as old Romanian texts are written, where a "?" was drawn before.
 */
const COMMA_BELOW_STAND_INS = { "Ș": "Ş", "ș": "ş", "Ț": "Ţ", "ț": "ţ" };

export function withCommaBelow(data: FontData): FontData {
  const own = data.glyphs as Record<string, GlyphData>;
  const lent = Object.entries(COMMA_BELOW_STAND_INS).filter(([char, standIn]) => !own[char] && own[standIn]);
  if (!lent.length) return data;
  return { ...data, glyphs: { ...own, ...Object.fromEntries(lent.map(([char, standIn]) => [char, own[standIn]])) } } as FontData;
}

export function loadTextFonts(): Promise<void> {
  if (loadedFonts) return Promise.resolve();
  fontsPromise ??= Promise.all(
    Object.entries(fontLoaders).map(async ([name, load]) => [name, (await load()).default as FontData] as const),
  )
    .then((entries) => {
      const loader = new FontLoader();
      const parsed = new Map<FontData, Font>();
      // Repaired once per typeface file, as it is filled below.
      const repaired = new Map<FontData, FontData>();
      entries = entries.map(([name, data]) => {
        let fixed = repaired.get(data);
        if (!fixed) {
          fixed = withCommaBelow(withGlyphRepairs(name, data));
          repaired.set(data, fixed);
        }
        return [name, fixed] as const;
      });
      const sans = entries.find(([name]) => name === "Sans")?.[1];
      sansData = sans ?? null;
      // Filled once per typeface file, so Multilanguage and Stencil keep sharing one.
      const filled = new Map<FontData, FontData>();
      entries = entries.map(([name, data]) => {
        if (!sans || !BORROWS_FROM_SANS.has(name)) return [name, data] as const;
        let complete = filled.get(data);
        if (!complete) {
          complete = withFallbackGlyphs(data, sans);
          filled.set(data, complete);
        }
        return [name, complete] as const;
      });
      loadedFonts = Object.fromEntries(entries.map(([name, data]) => {
        let font = parsed.get(data);
        if (!font) {
          font = loader.parse(data);
          parsed.set(data, font);
        }
        return [name, font];
      }));
      // If Japanese or Chinese files arrived before the built-in faces finished loading, lend them now
      // and give the Japanese face its Greek/Cyrillic fallbacks from Sans.
      if (japaneseData) {
        if (japaneseFont && sansData) japaneseFont = loader.parse(withFallbackGlyphs(japaneseFont.data as FontData, sansData));
        const borrowed = japaneseData.glyphs as Record<string, GlyphData>;
        for (const font of new Set(Object.values(loadedFonts))) lend(font, borrowed, japaneseData.resolution);
      }
    })
    .catch((error) => {
      // A failed fetch must not poison every later attempt.
      fontsPromise = null;
      throw error;
    });
  return fontsPromise;
}

/** The typeface for a text shape; unknown names fall back to Multilanguage. */
export function textFont(name: string | undefined): Font {
  if (!loadedFonts) {
    throw new Error("Text fonts are not loaded yet - await loadTextFonts() first");
  }
  if (isCustomFontId(name)) {
    const entry = customFonts.get(name);
    if (entry) {
      // Letters the font lacks - or a design did not bring along - come from Sans, as for the built-in faces.
      if (!entry.font) {
        let data = sansData ? withFallbackGlyphs(entry.data, sansData) : entry.data;
        if (japaneseData) data = withFallbackGlyphs(data, japaneseData);
        // Its own glyph table: the Japanese or Chinese letters lent later (lend) go into the parsed face, never into
        // entry.data, which a font that already had every letter handed through unchanged - the saved font then
        // carried thousands of borrowed kanji (Antigravity, round 31).
        if (data === entry.data) data = { ...data, glyphs: { ...(data.glyphs as object) } } as FontData;
        entry.font = new FontLoader().parse(data);
      }
      return entry.font;
    }
  }
  if (name === JAPANESE_FONT) {
    if (japaneseFont) return japaneseFont;
    // Chosen before it arrived: Multilanguage meanwhile, and the text is drawn again when it is here.
    loadJapaneseTypeface().catch(() => undefined);
  }
  return loadedFonts[name ?? "Multilanguage"] ?? loadedFonts.Multilanguage;
}

/*
 * Japanese. The built-in faces have no kana and no kanji; Zen Maru Gothic, cut down to what
 * Japanese text needs (scripts/build-japanese-typeface.mjs), is a face of its own and lends those
 * characters to every other face. It comes in two files under /fonts/japanese/<version>/, plain
 * files and not chunks, which the service worker keeps out of the install download and stores
 * on first use: `base` (about 2.6 MB gzipped: Latin, kana, symbols and the 2,965 level-1 kanji) and
 * `level2` (the rare kanji of names and places: 澤, 槇, 檜). Each is fetched the first time a text
 * needs it - `ensureJapaneseGlyphs` - or, for base, the face is chosen, never before: most
 * visitors never write Japanese. Until it is here such a text shows "?" for them; when it
 * arrives, every text is drawn again (`onCustomFontsChanged`, `customFontRevision`).
 */
export const JAPANESE_FONT = "Japanese";

/*
 * Chinese (Issue #1757): the Japanese face lacks most simplified hanzi (说, 书) and many traditional
 * ones. Four more files beside it (zh1, zh2, zht1, zht2; chineseText.ts says which characters each
 * holds) are fetched the first time a text needs one of their characters, and lend them like the
 * level-2 kanji: to the Japanese face, to every face and to fonts of one's own.
 */
type JapaneseFile = "base" | "level2" | ChineseFile;

async function fetchJapaneseFile(file: JapaneseFile): Promise<FontData> {
  const response = await fetch(`/fonts/japanese/${process.env.NEXT_PUBLIC_JAPANESE_FONT_VERSION ?? ""}/${file}.typeface.json`);
  if (!response.ok) throw new Error(`Japanese typeface ${file}: HTTP ${response.status}`);
  return (await response.json()) as FontData;
}

let japaneseFetcher: (file: JapaneseFile) => Promise<FontData> = fetchJapaneseFile;
let japaneseData: FontData | null = null;
let japaneseFont: Font | null = null;
let japanesePromise: Promise<void> | null = null;
let japaneseLevel2Promise: Promise<void> | null = null;
let japaneseLevel2Done = false;
const chinesePromises = new Map<ChineseFile, Promise<void>>();
const chineseDone = new Set<ChineseFile>();
let japaneseRevision = 0;
/** Counts every change to the letters of any font (one's own or the Japanese face), for whoever draws text. */
let fontChanges = 0;

export function japaneseTypefaceLoaded() {
  return japaneseFont !== null;
}

export function japaneseLevel2Loaded() {
  return japaneseLevel2Done;
}

/** Adds the characters a font lacks, in place: the parsed Font reads its glyphs at drawing time, so nothing is parsed again. */
function lend(font: { data: unknown }, borrowed: Record<string, GlyphData>, borrowedResolution: number | undefined) {
  const data = font.data as FontData;
  const glyphs = data.glyphs as Record<string, GlyphData>;
  // In the font's own units, as withFallbackGlyphs does: a font of one's own drawn on 2,048 units showed the
  // characters, drawn on 1,000, at less than half their size.
  const scale = (data.resolution ?? 1000) / (borrowedResolution ?? 1000);
  for (const char of Object.keys(borrowed)) if (!glyphs[char]) glyphs[char] = scale === 1 ? borrowed[char] : scaledGlyph(borrowed[char], scale);
}

/** Fetches the Japanese face once and lends its characters to every face the editor has. */
export function loadJapaneseTypeface(): Promise<void> {
  if (japaneseFont) return Promise.resolve();
  japanesePromise ??= japaneseFetcher("base")
    .then((data) => {
      japaneseData = data;
      // Its own Latin is complete; the Greek and Cyrillic it lacks come from Sans like everywhere.
      japaneseFont = new FontLoader().parse(sansData ? withFallbackGlyphs(data, sansData) : data);
      const borrowed = data.glyphs as Record<string, GlyphData>;
      for (const font of new Set(Object.values(loadedFonts ?? {}))) lend(font, borrowed, data.resolution);
      for (const entry of customFonts.values()) if (entry.font) lend(entry.font, borrowed, data.resolution);
      japaneseRevision += 1;
      fontChanges += 1;
      customFontListeners.forEach((listener) => listener());
    })
    .catch((error) => {
      japanesePromise = null;
      throw error;
    });
  return japanesePromise;
}

/**
 * Fetches the level-2 kanji once, after the base face, and adds them to it, to every face the
 * editor has and to `japaneseData`, so a font of one's own parsed later has them too.
 */
/** Adds a later file's characters to the Japanese face, its data, every face and every font of one's own. */
function lendEverywhere(data: FontData) {
  const borrowed = data.glyphs as Record<string, GlyphData>;
  if (japaneseData) lend({ data: japaneseData }, borrowed, data.resolution);
  if (japaneseFont) lend(japaneseFont, borrowed, data.resolution);
  for (const font of new Set(Object.values(loadedFonts ?? {}))) lend(font, borrowed, data.resolution);
  for (const entry of customFonts.values()) if (entry.font) lend(entry.font, borrowed, data.resolution);
  japaneseRevision += 1;
  fontChanges += 1;
  customFontListeners.forEach((listener) => listener());
}

export function loadJapaneseLevel2(): Promise<void> {
  if (japaneseLevel2Done) return Promise.resolve();
  japaneseLevel2Promise ??= loadJapaneseTypeface()
    .then(() => japaneseFetcher("level2"))
    .then((data) => {
      japaneseLevel2Done = true;
      lendEverywhere(data);
    })
    .catch((error) => {
      japaneseLevel2Promise = null;
      throw error;
    });
  return japaneseLevel2Promise;
}

/**
 * Called with every text that is drawn: one with kana or kanji starts the fetch of the Japanese
 * face if it has not happened yet, and one with a level-2 kanji the fetch of the second file.
 * Returns at once; the text is drawn again when the face is here.
 */
export function ensureJapaneseGlyphs(text: string) {
  if (!textNeedsJapanese(text)) return;
  const ignore = () => {
    // Without it the text keeps its question marks, as before - the next text tries again.
  };
  if (!japaneseFont && !japanesePromise) loadJapaneseTypeface().catch(ignore);
  if (!japaneseLevel2Done && !japaneseLevel2Promise && textNeedsJapaneseLevel2(text)) loadJapaneseLevel2().catch(ignore);
  for (const file of chineseFilesFor(text)) if (!chineseDone.has(file) && !chinesePromises.has(file)) loadChineseFile(file).catch(ignore);
}

export function chineseFileLoaded(file: ChineseFile) {
  return chineseDone.has(file);
}

/** Fetches one Chinese file once, after the Japanese face, and lends its characters everywhere. */
export function loadChineseFile(file: ChineseFile): Promise<void> {
  if (chineseDone.has(file)) return Promise.resolve();
  let promise = chinesePromises.get(file);
  if (!promise) {
    promise = loadJapaneseTypeface()
      .then(() => japaneseFetcher(file))
      .then((data) => {
        chineseDone.add(file);
        lendEverywhere(data);
      })
      .catch((error) => {
        chinesePromises.delete(file);
        throw error;
      });
    chinesePromises.set(file, promise);
  }
  return promise;
}

/** Waits for every file a text needs - the Japanese face, its level-2 kanji, the Chinese files - for code that draws once and cannot draw again. */
export async function loadGlyphsForText(text: string, font?: string): Promise<void> {
  if (font !== JAPANESE_FONT && !textNeedsJapanese(text)) return;
  const ignore = () => undefined;
  await loadJapaneseTypeface().catch(ignore);
  if (!textNeedsJapanese(text)) return;
  const waits: Promise<void>[] = [];
  if (textNeedsJapaneseLevel2(text)) waits.push(loadJapaneseLevel2().catch(ignore));
  for (const file of chineseFilesFor(text)) waits.push(loadChineseFile(file).catch(ignore));
  await Promise.all(waits);
}

/*
 * Fonts of one's own (customFonts.ts), by their id ("custom:<hash of the file>"). A font read
 * from a file or from the computer is complete; one a design brought along holds only A to Z,
 * a to z and the other letters its texts use. A complete one always wins; the letters of several designs add up.
 */
type CustomFontEntry = { id: string; name: string; data: FontData; complete: boolean; font: Font | null; revision: number; passing: boolean };

let sansData: FontData | null = null;
const customFonts = new Map<string, CustomFontEntry>();
const customFontListeners = new Set<() => void>();

/** `passing`: only for as long as a design is read and stored without being opened (readingPassingFonts). */
export function registerCustomFont(typeface: CustomTypeface, complete: boolean, passing = false) {
  const existing = customFonts.get(typeface.id);
  if (existing?.complete && !complete) return;
  let data = typeface.data;
  if (existing && !existing.complete && !complete) {
    data = { ...existing.data, glyphs: { ...(existing.data.glyphs as object), ...(typeface.data.glyphs as object) } } as FontData;
  }
  customFonts.set(typeface.id, { id: typeface.id, name: existing && (existing.complete || (passing && !existing.passing)) ? existing.name : typeface.name, data, complete, font: null, revision: (existing?.revision ?? 0) + 1, passing: passing && (existing?.passing ?? true) });
  fontChanges += 1;
  customFontListeners.forEach((listener) => listener());
}

/**
 * Forgets a font of one's own, for one removed from the browser that no text of the open design uses: it stayed in
 * the list as "from this design" and could not be removed again (Antigravity, round 31). A font a text still uses must
 * stay, or the text falls back and the next save leaves it out.
 */
export function unregisterCustomFont(id: string) {
  if (!customFonts.delete(id)) return;
  fontChanges += 1;
  customFontListeners.forEach((listener) => listener());
}

/**
 * Forgets the letters designs brought along that were only read and stored, as when a backup is put in: they stayed for
 * the session, and every design opened later offered them as "from this design", with the letters missing that no text
 * of theirs used. A font an opened design has brought too stays.
 */
export function forgetPassingFonts() {
  const passing = [...customFonts.values()].filter((entry) => entry.passing);
  if (!passing.length) return;
  passing.forEach(({ id }) => customFonts.delete(id));
  fontChanges += 1;
  customFontListeners.forEach((listener) => listener());
}

/** How many are reading designs in passing now: a backup can be put in while another one is written. */
let passingReaders = 0;

/**
 * To be called before designs are read in passing; the answer ends it. The letters go with the last reader only: they are
 * the same store for all, and one that packs a design without them loses its texts' font.
 */
export function readingPassingFonts() {
  let reading = true;
  passingReaders += 1;
  return () => {
    if (!reading) return;
    reading = false;
    passingReaders -= 1;
    if (passingReaders === 0) forgetPassingFonts();
  };
}

/** Every font of one's own the editor offers now, by name. Not those that go again in a moment: a text given one would lose it. */
export function customFontList() {
  return [...customFonts.values()]
    .filter((font) => !font.passing)
    .map(({ id, name, complete }) => ({ id, name, complete }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function customFontEntry(id: string) {
  const entry = customFonts.get(id);
  return entry ? { id: entry.id, name: entry.name, data: entry.data, complete: entry.complete } : null;
}

/** The font saved as a default, or undefined where it is one of one's own this browser does not have (any more) or that goes again in a moment. */
export function availableTextFont(id: string | undefined) {
  if (!isCustomFontId(id)) return id;
  const font = customFonts.get(id);
  return font && !font.passing ? id : undefined;
}

/** Changes whenever a font's letters change - a font of one's own, or the Japanese face arriving for all - so cached text shapes are drawn again. */
export function customFontRevision(id: string | undefined) {
  return (id ? customFonts.get(id)?.revision ?? 0 : 0) + japaneseRevision * 1000;
}

/** Goes up whenever customFontRevision may give another number for any font: the 3D view then looks at its texts again. */
export function fontChangeCount() {
  return fontChanges;
}

/** The display name of a text's font: a built-in name, a font of one's own, or null when it is missing or goes again in a moment. */
export function textFontLabel(id: string | undefined) {
  if (!isCustomFontId(id)) return id ?? "Multilanguage";
  const font = customFonts.get(id);
  return font && !font.passing ? font.name : null;
}

/** Forgets every font of one's own - for tests, which share this module's state. */
export function resetCustomFontsForTests() {
  customFonts.clear();
  fontChanges += 1;
}

/** Forgets the Japanese face - for tests. */
export function resetJapaneseTypefaceForTests() {
  japaneseData = null;
  japaneseFont = null;
  japanesePromise = null;
  japaneseLevel2Promise = null;
  japaneseLevel2Done = false;
  chinesePromises.clear();
  chineseDone.clear();
  japaneseRevision = 0;
  fontChanges += 1;
  japaneseFetcher = fetchJapaneseFile;
}

/** Replaces the fetch of the Japanese files - for tests, which read them from disk. */
export function setJapaneseTypefaceFetcherForTests(fetcher: (file: JapaneseFile) => Promise<FontData>) {
  japaneseFetcher = fetcher;
}

export function onCustomFontsChanged(listener: () => void) {
  customFontListeners.add(listener);
  return () => {
    customFontListeners.delete(listener);
  };
}

/**
 * A text whose accents came as characters of their own (pasted from a Mac or a PDF), put together where the typeface draws
 * it only that way. A letter whose parts it has all of stays as typed, and so does a sign it has a drawing of its own for:
 * those were drawn right before, in Script with accents of its own.
 */
export function textAsDrawn(text: string, fontName: string | undefined): string {
  if (!loadedFonts || text.normalize("NFC") === text) return text;
  const glyphs = (textFont(fontName).data as { glyphs?: Record<string, unknown> }).glyphs ?? {};
  const missing = (part: string) => Array.from(part).filter((char) => !glyphs[char]).length;
  return text.replace(/[^\p{M}]\p{M}*/gu, (cluster) => {
    const composed = cluster.normalize("NFC");
    return composed !== cluster && missing(composed) < missing(cluster) ? composed : cluster;
  });
}
