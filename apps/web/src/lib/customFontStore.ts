import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { checkedTypefaceData, isCustomFontId, repairedTypefaceData, sanitizeStoredTypefaceData, type CustomTypeface } from "@/lib/customFonts";
import { customFontEntry, registerCustomFont } from "@/lib/textFonts";

/*
 * Fonts of one's own are kept in this browser's IndexedDB, already read into the typeface format,
 * so the editor starts without reading font files again. They stay with this browser profile:
 * another browser or computer has its own list. A design carries the letters it uses (see
 * lylProject.ts), so it opens anywhere; only typing new letters needs the font there too.
 */

const DB_NAME = "layerling-fonts";
const DB_VERSION = 1;
const STORE = "fonts";
const CHANGE_CHANNEL = "layerling-fonts";

type StoredFont = { id: string; name: string; addedAt: number; data: FontData };
type StoredFontMeta = { id: string; name: string; addedAt: number };
type StoreBroadcast = { type: "changed"; sender: string; id?: string };

const TAB_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

type StoreCache = {
  knownMeta: Map<string, StoredFontMeta>;
  unusableIds: Set<string>;
  ignoredIds: Set<string>;
};

/** Metadata and failure memory per IndexedDB instance so listings avoid deserializing multi-MB FontData blobs. */
const cacheByDb = new WeakMap<IDBFactory, StoreCache>();
const localStoreListeners = new Set<() => void>();

function currentStoreCache(): StoreCache | null {
  try {
    if (typeof indexedDB === "undefined" || !indexedDB) return null;
    let cache = cacheByDb.get(indexedDB);
    if (!cache) {
      cache = { knownMeta: new Map(), unusableIds: new Set(), ignoredIds: new Set() };
      cacheByDb.set(indexedDB, cache);
    }
    return cache;
  } catch {
    return null;
  }
}

function isOwnBroadcast(data: unknown) {
  return typeof data === "object" && data !== null && (data as Partial<StoreBroadcast>).sender === TAB_ID;
}

function invalidateCacheFromBroadcast(data: unknown) {
  const cache = currentStoreCache();
  if (!cache) return;
  const changedId = typeof data === "object" && data !== null && typeof (data as Partial<StoreBroadcast>).id === "string"
    ? (data as StoreBroadcast).id
    : undefined;
  if (changedId) {
    cache.knownMeta.delete(changedId);
    cache.unusableIds.delete(changedId);
    cache.ignoredIds.delete(changedId);
  } else {
    cache.knownMeta.clear();
    cache.unusableIds.clear();
    cache.ignoredIds.clear();
  }
}

function pruneCache(cache: StoreCache, present: ReadonlySet<string>) {
  for (const id of [...cache.knownMeta.keys()]) if (!present.has(id)) cache.knownMeta.delete(id);
  for (const id of [...cache.unusableIds]) if (!present.has(id)) cache.unusableIds.delete(id);
  for (const id of [...cache.ignoredIds]) if (!present.has(id)) cache.ignoredIds.delete(id);
}

const DB_OPEN_TIMEOUT_MS = 15_000;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser keeps no local database"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error("The font list is busy in another tab"));
    }, DB_OPEN_TIMEOUT_MS);
    const finish = (done: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      done();
    };
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => {
      if (settled) {
        request.result.close();
        return;
      }
      const db = request.result;
      db.onversionchange = () => db.close();
      finish(() => resolve(db));
    };
    request.onerror = () => finish(() => reject(request.error ?? new Error("Could not open the font list")));
    request.onblocked = () => finish(() => reject(new Error("The font list is busy in another tab")));
  });
}

async function withStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDatabase();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      let result: T | undefined;
      const request = work(transaction.objectStore(STORE));
      if (request) request.onsuccess = () => { result = request.result; };
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error ?? new Error("The font list could not be written"));
      transaction.onabort = () => reject(transaction.error ?? new Error("The font list could not be written"));
    });
  } finally {
    db.close();
  }
}

function announceChange(id?: string) {
  localStoreListeners.forEach((listener) => listener());
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(CHANGE_CHANNEL);
    const message: StoreBroadcast = id ? { type: "changed", sender: TAB_ID, id } : { type: "changed", sender: TAB_ID };
    channel.postMessage(message);
    channel.close();
  } catch {
    // Other tabs see the font the next time the editor starts.
  }
}

/** The fonts kept in this browser, lightest first: id, name and when they came. */
export async function storedCustomFonts(): Promise<Array<{ id: string; name: string; addedAt: number }>> {
  const cache = currentStoreCache();
  const read: { keys: string[] | null; fetched: StoredFont[] } = { keys: null, fetched: [] };
  const fetchedKeys: string[] = [];
  await withStore("readonly", (store) => {
    if (cache && typeof store.getAllKeys === "function" && typeof store.get === "function") {
      const keysReq = store.getAllKeys();
      keysReq.onsuccess = () => {
        const validKeys = ((keysReq.result ?? []) as unknown[]).filter(isCustomFontId);
        read.keys = validKeys;
        pruneCache(cache, new Set<string>(validKeys));
        for (const id of validKeys) {
          if (cache.ignoredIds.has(id)) continue;
          const needsMeta = !cache.knownMeta.has(id);
          const needsRegister = !customFontEntry(id)?.complete && !cache.unusableIds.has(id);
          if (!needsMeta && !needsRegister) continue;
          fetchedKeys.push(id);
          const req = store.get(id) as IDBRequest<StoredFont | undefined>;
          req.onsuccess = () => {
            if (req.result) read.fetched.push(req.result);
          };
        }
      };
      return;
    }
    const allReq = store.getAll() as IDBRequest<StoredFont[]>;
    allReq.onsuccess = () => {
      read.fetched = allReq.result ?? [];
    };
  });

  if (read.keys !== null && cache) {
    const validById = new Map<string, StoredFont>();
    for (const font of read.fetched) {
      if (isCustomFontId(font?.id) && typeof font.name === "string") {
        validById.set(font.id, font);
        cache.knownMeta.set(font.id, { id: font.id, name: font.name, addedAt: font.addedAt });
      }
    }
    for (const id of fetchedKeys) {
      if (!validById.has(id)) cache.ignoredIds.add(id);
    }
    if (validById.size > 0) registerFontRecords([...validById.values()], true, cache);
    const listed: StoredFontMeta[] = [];
    for (const id of read.keys) {
      const meta = cache.knownMeta.get(id);
      if (meta) listed.push({ id: meta.id, name: meta.name, addedAt: meta.addedAt });
    }
    return listed.sort((a, b) => a.name.localeCompare(b.name));
  }

  const valid = read.fetched.filter((font) => isCustomFontId(font?.id) && typeof font.name === "string");
  if (cache) {
    pruneCache(cache, new Set(valid.map((font) => font.id)));
    for (const font of valid) cache.knownMeta.set(font.id, { id: font.id, name: font.name, addedAt: font.addedAt });
  }
  if (valid.some((font) => !customFontEntry(font.id)?.complete && !cache?.unusableIds.has(font.id))) {
    registerFontRecords(valid, true, cache);
  }
  return valid
    .map(({ id, name, addedAt }) => ({ id, name, addedAt }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Registers every font kept in this browser with the text shape. Never fails: without a
 * database (a private window, say) there are simply none, and a damaged entry is skipped.
 */
export async function loadStoredCustomFonts() {
  followOtherTabs();
  await registerStoredFonts(false);
}

/** The same for a window that may open before the editor was loaded (the settings on the start page): registers only what is not here yet. */
export async function loadMissingCustomFonts() {
  followOtherTabs();
  await registerStoredFonts(true);
}

/** The BroadcastChannel constructor this tab already subscribed to for cross-tab font updates. */
let followedBroadcastChannel: typeof BroadcastChannel | null = null;

/**
 * A font another tab adds is registered here as well, so it is in the font lists and its texts draw without reopening
 * the editor. Only fonts this tab does not have complete yet: registering again would draw every text in it anew.
 */
function followOtherTabs() {
  if (typeof BroadcastChannel === "undefined" || followedBroadcastChannel === BroadcastChannel) return;
  followedBroadcastChannel = BroadcastChannel;
  try {
    const channel = new BroadcastChannel(CHANGE_CHANNEL);
    channel.onmessage = (event) => {
      if (isOwnBroadcast(event?.data)) return;
      invalidateCacheFromBroadcast(event?.data);
      void registerStoredFonts(true);
    };
  } catch {
    // Other tabs' fonts come the next time the editor starts.
  }
}

function registerFontRecords(records: readonly StoredFont[], onlyMissing: boolean, cache: StoreCache | null) {
  for (const font of records) {
    if (!isCustomFontId(font?.id) || typeof font.name !== "string") continue;
    cache?.knownMeta.set(font.id, { id: font.id, name: font.name, addedAt: font.addedAt });
    if (onlyMissing && (customFontEntry(font.id)?.complete || cache?.unusableIds.has(font.id))) continue;
    try {
      let checked: FontData;
      try {
        checked = checkedTypefaceData(font.data, font.name);
      } catch {
        // A single oversized ornament or NaN metric in one unused character previously discarded the whole
        // stored font, leaving only a project's embedded A–Z subset so punctuation fell back to Sans.
        checked = checkedTypefaceData(sanitizeStoredTypefaceData(font.data), font.name);
      }
      // A font read by an earlier version may have filled counters and lost marks; put right once and kept so.
      const data = repairedTypefaceData(checked);
      cache?.unusableIds.delete(font.id);
      registerCustomFont({ id: font.id, name: font.name, data }, true);
      if (data !== font.data) {
        void withStore("readwrite", (store) => store.put({ id: font.id, name: font.name, addedAt: font.addedAt, data } satisfies StoredFont)).catch(() => undefined);
      }
    } catch {
      // One damaged font must not keep the others away, and must not cause repeated full reloads.
      cache?.unusableIds.add(font.id);
    }
  }
}

async function registerStoredFonts(onlyMissing: boolean) {
  try {
    const cache = currentStoreCache();
    let fetched: StoredFont[] = [];
    await withStore("readonly", (store) => {
      if (onlyMissing && cache && typeof store.getAllKeys === "function" && typeof store.get === "function") {
        const keysReq = store.getAllKeys();
        keysReq.onsuccess = () => {
          const validKeys = ((keysReq.result ?? []) as unknown[]).filter(isCustomFontId);
          pruneCache(cache, new Set<string>(validKeys));
          for (const id of validKeys) {
            if (cache.ignoredIds.has(id) || cache.unusableIds.has(id) || customFontEntry(id)?.complete) continue;
            const req = store.get(id) as IDBRequest<StoredFont | undefined>;
            req.onsuccess = () => {
              if (req.result) fetched.push(req.result);
            };
          }
        };
        return;
      }
      const allReq = store.getAll() as IDBRequest<StoredFont[]>;
      allReq.onsuccess = () => {
        fetched = allReq.result ?? [];
      };
    });
    registerFontRecords(fetched, onlyMissing, cache);
  } catch {
    // No database here: the built-in fonts still work.
  }
}

/** Keeps a font in this browser and makes it usable at once. */
export async function storeCustomFont(typeface: CustomTypeface) {
  const addedAt = Date.now();
  await withStore("readwrite", (store) => store.put({ id: typeface.id, name: typeface.name, addedAt, data: typeface.data } satisfies StoredFont));
  const cache = currentStoreCache();
  cache?.knownMeta.set(typeface.id, { id: typeface.id, name: typeface.name, addedAt });
  cache?.unusableIds.delete(typeface.id);
  cache?.ignoredIds.delete(typeface.id);
  registerCustomFont(typeface, true);
  announceChange(typeface.id);
}

/**
 * Takes a font off this browser's list. Texts in the open design keep it until the design is
 * closed, and the design still carries their letters when it is saved.
 */
export async function deleteStoredCustomFont(id: string) {
  await withStore("readwrite", (store) => store.delete(id));
  const cache = currentStoreCache();
  cache?.knownMeta.delete(id);
  cache?.unusableIds.delete(id);
  cache?.ignoredIds.delete(id);
  announceChange(id);
}

/** Calls back when another tab (or this one) added or removed a font. */
export function onStoredCustomFontsChanged(listener: () => void) {
  localStoreListeners.add(listener);
  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(CHANGE_CHANNEL);
      channel.onmessage = (event) => {
        if (isOwnBroadcast(event?.data)) return;
        invalidateCacheFromBroadcast(event?.data);
        listener();
      };
    } catch {
      channel = null;
    }
  }
  return () => {
    localStoreListeners.delete(listener);
    channel?.close();
  };
}
