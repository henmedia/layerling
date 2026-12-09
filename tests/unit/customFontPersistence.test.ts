import { readFileSync } from "node:fs";
import { join } from "node:path";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { checkedTypefaceData, sanitizeStoredTypefaceData, typefaceFromFontFile } from "@/lib/customFonts";
import { loadStoredCustomFonts, storedCustomFonts } from "@/lib/customFontStore";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { SURFACE_TEXTURE_DEFAULTS } from "@/lib/surfaceTexture";
import { surfaceTextOutline } from "@/lib/surfaceTextOutline";
import { customFontEntry, loadTextFonts, registerCustomFont, resetCustomFontsForTests } from "@/lib/textFonts";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const pixelPath = join(process.cwd(), "node_modules/three/examples/fonts/ttf/kenpixel.ttf");
const fileBytes = (path: string) => {
  const buffer = readFileSync(path);
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
};

type StoredRow = { id: string; name: string; addedAt: number; data: FontData };

function createMemoryFontIndexedDb(rows = new Map<string, StoredRow>(), options: { failNextOpen?: boolean } = {}) {
  let puts = 0;
  const factory = {
    get puts() {
      return puts;
    },
    rows,
    open: () => {
      const openReq: {
        result?: unknown;
        error: Error | null;
        onupgradeneeded?: () => void;
        onsuccess?: () => void;
        onerror?: () => void;
        onblocked?: () => void;
      } = { error: null };
      queueMicrotask(() => {
        if (options.failNextOpen) {
          options.failNextOpen = false;
          openReq.error = new Error("The font list is busy in another tab");
          openReq.onblocked?.();
          return;
        }
        const db = {
          objectStoreNames: { contains: () => true },
          createObjectStore: () => ({}),
          close: () => undefined,
          transaction: () => {
            const tx: {
              error: Error | null;
              oncomplete?: () => void;
              onerror?: () => void;
              onabort?: () => void;
              objectStore: () => unknown;
            } = {
              error: null,
              objectStore: () => ({
                getAll: () => {
                  const req: { result?: StoredRow[]; onsuccess?: () => void } = {};
                  queueMicrotask(() => {
                    req.result = [...rows.values()];
                    req.onsuccess?.();
                    tx.oncomplete?.();
                  });
                  return req;
                },
                put: (value: StoredRow) => {
                  const req: { result?: string; onsuccess?: () => void } = {};
                  puts += 1;
                  rows.set(value.id, value);
                  queueMicrotask(() => {
                    req.result = value.id;
                    req.onsuccess?.();
                    tx.oncomplete?.();
                  });
                  return req;
                },
                delete: (id: string) => {
                  const req: { onsuccess?: () => void } = {};
                  rows.delete(id);
                  queueMicrotask(() => {
                    req.onsuccess?.();
                    tx.oncomplete?.();
                  });
                  return req;
                },
              }),
            };
            return tx;
          },
        };
        openReq.result = db;
        openReq.onsuccess?.();
      });
      return openReq;
    },
  };
  return factory;
}

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  await loadTextFonts();
});

beforeEach(() => resetCustomFontsForTests());
afterEach(() => vi.unstubAllGlobals());

describe("stored custom font persistence and self-healing", () => {
  it("keeps punctuation like ' and ! in a saved browser font even when an unused glyph is oversized or has NaN metrics", async () => {
    const clean = await typefaceFromFontFile(fileBytes(pixelPath), "kenpixel.ttf", runtime);
    registerCustomFont(clean, true);
    const expectedPunctuation = await surfaceTextOutline({ content: "It's!", font: clean.id, size: 4 });
    const sansPunctuation = await surfaceTextOutline({ content: "It's!", font: "Sans", size: 4 });
    expect(expectedPunctuation).not.toEqual(sansPunctuation);

    // Day 1 design used only plain letters ("HELLO"), so its embedded .lyl subset has A-Z and a-z without ' or !.
    const dayOnePart: WorkplaneShape = {
      id: "b1",
      name: "Box",
      kind: "box",
      color: "#888888",
      x: 0,
      z: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 5,
      rotation: 0,
      surfaceTexture: { ...SURFACE_TEXTURE_DEFAULTS, pattern: "text", textContent: "HELLO", textFont: clean.id, textSize: 4 },
    } as WorkplaneShape;
    const dayOneBytes = await exportLylProject({
      projectName: "Day 1",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [dayOnePart],
      history: [editorHistoryEntry([dayOnePart], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });

    // Poison the browser-stored full font with an oversized ornament outline (> 400,000 chars) and NaN metrics,
    // reproducing a font that worked in memory right after import but failed checkedTypefaceData on startup reload.
    const hugeOutline = "m 0 0" + " l 10 10".repeat(55_000);
    expect(hugeOutline.length).toBeGreaterThan(400_000);
    const rawGlyphs = {
      ...(clean.data.glyphs as Record<string, unknown>),
      "✦": { ha: 600, x_min: 0, x_max: 600, o: hugeOutline },
      "§": { ha: Number.NaN, x_min: Number.NaN, x_max: Number.NaN, o: "m 0 0 l 40 0 l 40 80" },
    };
    const poisonedData = {
      ...clean.data,
      ascender: Number.NaN,
      glyphs: rawGlyphs,
    } as unknown as FontData;
    expect(() => checkedTypefaceData(poisonedData, clean.name)).toThrow();

    const db = createMemoryFontIndexedDb(
      new Map([[clean.id, { id: clean.id, name: clean.name, addedAt: 1_700_000_000_000, data: poisonedData }]]),
    );
    vi.stubGlobal("indexedDB", db);

    // Day 2 session: start clean, open Day 1's subset project, and reload stored browser fonts.
    resetCustomFontsForTests();
    await importLylProject(dayOneBytes);
    expect(customFontEntry(clean.id)?.complete).toBe(false);

    await loadStoredCustomFonts();
    const loaded = customFontEntry(clean.id);
    expect(loaded?.complete).toBe(true);
    const loadedGlyphs = loaded!.data.glyphs as Record<string, { ha: number; x_min: number; x_max: number; o: string }>;
    expect(loadedGlyphs["✦"]).toBeUndefined();
    expect(Number.isFinite(loadedGlyphs["§"].ha)).toBe(true);
    expect(loadedGlyphs["'"]?.o.length).toBeGreaterThan(0);
    expect(loadedGlyphs["!"]?.o.length).toBeGreaterThan(0);

    // Embossed text with apostrophe and exclamation mark still draws in the custom font instead of falling back to Sans.
    const dayTwoPunctuation = await surfaceTextOutline({ content: "It's!", font: clean.id, size: 4 });
    expect(dayTwoPunctuation).toEqual(expectedPunctuation);

    // The healed typeface is written back to IndexedDB so future startups pass checkedTypefaceData straight away.
    await vi.waitFor(() => expect(db.puts).toBe(1));
    const healedStored = db.rows.get(clean.id)!.data;
    expect(() => checkedTypefaceData(healedStored, clean.name)).not.toThrow();
  });

  it("recovers a stored font when opening the font list after a transient startup database block", async () => {
    const clean = await typefaceFromFontFile(fileBytes(pixelPath), "kenpixel.ttf", runtime);
    const db = createMemoryFontIndexedDb(
      new Map([[clean.id, { id: clean.id, name: clean.name, addedAt: 1_700_000_000_000, data: clean.data }]]),
      { failNextOpen: true },
    );
    vi.stubGlobal("indexedDB", db);

    await loadStoredCustomFonts();
    expect(customFontEntry(clean.id)).toBeNull();

    const listed = await storedCustomFonts();
    expect(listed.map((font) => font.id)).toEqual([clean.id]);
    await vi.waitFor(() => expect(customFontEntry(clean.id)?.complete).toBe(true));
  });

  it("drops malformed glyph entries while still rejecting a record with no drawable glyphs", () => {
    const repaired = sanitizeStoredTypefaceData({
      resolution: -5,
      ascender: Number.NaN,
      descender: Number.POSITIVE_INFINITY,
      underlineThickness: Number.NaN,
      boundingBox: null,
      glyphs: {
        "!": { ha: 300, x_min: 10, x_max: 90, o: "m 10 0 l 90 0 l 90 500" },
        AB: { ha: 500, o: "m 0 0 l 10 0 l 10 10" },
        badCmd: { ha: 500, o: "m 0 0 <script>" },
        infCoord: { ha: 500, o: "m 1e400 0 l 10 10" },
      },
    });
    expect(() => checkedTypefaceData(repaired, "repaired")).not.toThrow();
    expect(Object.keys(repaired.glyphs as object)).toEqual(["!"]);

    expect(() =>
      sanitizeStoredTypefaceData({
        resolution: 1000,
        boundingBox: { xMin: 0, yMin: 0, xMax: 1000, yMax: 1000 },
        glyphs: {
          " ": { ha: 300, o: "" },
          X: { ha: 500, o: "m 0 0 <invalid>" },
        },
      }),
    ).toThrow();
  });
});
