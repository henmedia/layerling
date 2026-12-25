// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { contentHash, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";
import { createCatalogueStore } from "@/lib/i18n";
import { loadProgramPart } from "@/lib/lazyPanel";
import { damagedProgramFile, repairProgramFile } from "@/lib/programFileRepair";

const CHUNK = "/_next/static/chunks/4184.d215663b56a109f8.js";
const WHOLE = "self.webpackChunk.push([[4184],{}]);";
const CUT = WHOLE.slice(0, 12);
const script = (body: string) => new Response(body, { headers: { "content-type": "text/javascript" } });

/** The browser's stores, by name and path. */
function cacheStorage(start: Record<string, Record<string, string>> = {}) {
  const stores = new Map(Object.entries(start).map(([name, files]) => [name, new Map(Object.entries(files))]));
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      match: async (path: string) => (store.has(path) ? script(store.get(path)!) : undefined),
      put: async (path: string, response: Response) => void store.set(path, await response.text()),
      delete: async (path: string | { url: string }) => store.delete(typeof path === "string" ? path : new URL(path.url).pathname),
      keys: async () => [...store.keys()].map((path) => ({ url: `https://layerling.test${path}` })),
    };
  };
  const caches = {
    open,
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (path: string, options?: { cacheName?: string }) => {
      for (const [name, store] of stores) if ((!options?.cacheName || options.cacheName === name) && store.has(path)) return script(store.get(path)!);
      return undefined;
    },
  };
  return { caches, text: (name: string, path = CHUNK) => stores.get(name)?.get(path) };
}

/** Installs a version whose files are `built`, from a server that gives `answers` one after the other (the last one stays). */
async function install(storage: ReturnType<typeof cacheStorage>, version: string, built: Record<string, string>, answers: Record<string, string[]>) {
  const handlers = new Map<string, (event: unknown) => void>();
  const asked: string[] = [];
  class FakeRequest {
    cache: string;
    constructor(public url: string, init: { cache: string }) {
      this.cache = init.cache;
    }
  }
  const fetchFile = async (request: FakeRequest) => {
    asked.push(`${request.cache} ${request.url}`);
    const left = answers[request.url];
    return script(left.length > 1 ? left.shift()! : left[0]);
  };
  const hashes = Object.fromEntries(Object.entries(built).map(([path, body]) => [path, contentHash(Buffer.from(body))]));
  const self = { location: { origin: "https://layerling.test" }, addEventListener: (type: string, handler: (event: unknown) => void) => handlers.set(type, handler), skipWaiting: async () => {}, clients: { claim: async () => {} } };
  new Function("self", "caches", "fetch", "Request", "Response", serviceWorkerSource(version, Object.keys(built), hashes))(self, storage.caches, fetchFile, FakeRequest, Response);
  for (const type of ["install", "activate"]) {
    const waits: Promise<unknown>[] = [];
    handlers.get(type)!({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
    await Promise.all(waits);
  }
  return asked;
}

describe("the offline copy never keeps a damaged program file (#3036)", () => {
  it("asks again for a file that arrived cut short, past the browser's cache", async () => {
    const storage = cacheStorage();
    const asked = await install(storage, "v1", { [CHUNK]: WHOLE }, { [CHUNK]: [CUT, WHOLE] });
    expect(asked).toEqual([`no-cache ${CHUNK}`, `reload ${CHUNK}`]);
    expect(storage.text("layerling-v1")).toBe(WHOLE);
  });

  it("does not take over a damaged file from the version before", async () => {
    const storage = cacheStorage({ "layerling-v1": { [CHUNK]: CUT } });
    await install(storage, "v2", { [CHUNK]: WHOLE }, { [CHUNK]: [WHOLE] });
    expect(storage.text("layerling-v2")).toBe(WHOLE);
  });

  it("takes over a whole one without asking the server", async () => {
    const storage = cacheStorage({ "layerling-v1": { [CHUNK]: WHOLE } });
    expect(await install(storage, "v2", { [CHUNK]: WHOLE }, { [CHUNK]: [CUT] })).toEqual([]);
    expect(storage.text("layerling-v2")).toBe(WHOLE);
  });

  it("replaces a damaged file already in its own store", async () => {
    const storage = cacheStorage({ "layerling-v1": { [CHUNK]: CUT } });
    await install(storage, "v1", { [CHUNK]: WHOLE }, { [CHUNK]: [WHOLE] });
    expect(storage.text("layerling-v1")).toBe(WHOLE);
  });

  it("does not take over from the version before while the server only has it damaged", async () => {
    const storage = cacheStorage();
    await expect(install(storage, "v1", { [CHUNK]: WHOLE }, { [CHUNK]: [CUT] })).rejects.toThrow(/damaged/);
    expect(storage.text("layerling-v1")).toBeUndefined();
  });

  it("keeps a page that a server in between has added to", async () => {
    const storage = cacheStorage();
    await install(storage, "v1", { "/": "<p>page</p>" }, { "/": ["<p>page</p><i></i>"] });
    expect(storage.text("layerling-v1", "/")).toBe("<p>page</p><i></i>");
  });
});

describe("a damaged program file is replaced when it is needed (#3036)", () => {
  afterEach(() => vi.unstubAllGlobals());
  const chunkError = (kind: string, address = window.location.origin + CHUNK) =>
    Object.assign(new Error(`Loading chunk 4184 failed.\n(${kind}: ${address})`), { name: "ChunkLoadError" });

  it("tells a damaged file of its own from every other error", () => {
    const origin = window.location.origin;
    expect(damagedProgramFile(String(chunkError("missing")), origin)).toBe(CHUNK);
    expect(damagedProgramFile(String(chunkError("error")), origin)).toBeNull();
    expect(damagedProgramFile(String(chunkError("missing", `https://elsewhere.test${CHUNK}`)), origin)).toBeNull();
    expect(damagedProgramFile(String(chunkError("missing", `${origin}/index.html`)), origin)).toBeNull();
    expect(damagedProgramFile("Failed to fetch", origin)).toBeNull();
  });

  it("puts the server's file in every store that had the damaged one, then loads again", async () => {
    const storage = cacheStorage({ "layerling-v1": { [CHUNK]: CUT }, "layerling-v2": { [CHUNK]: CUT }, "layerling-v3": {}, other: { [CHUNK]: CUT } });
    const fetchFile = vi.fn(async () => script(WHOLE));
    vi.stubGlobal("caches", storage.caches);
    vi.stubGlobal("fetch", fetchFile);
    const load = vi.fn(async () => {
      if (storage.text("layerling-v2") !== WHOLE) throw chunkError("missing");
      return "editor";
    });
    await expect(loadProgramPart(load)).resolves.toBe("editor");
    expect(load).toHaveBeenCalledTimes(2);
    expect(fetchFile).toHaveBeenCalledWith(CHUNK, expect.objectContaining({ cache: "reload" }));
    expect(storage.text("layerling-v1")).toBe(WHOLE);
    expect(storage.text("layerling-v3")).toBeUndefined();
    expect(storage.text("other")).toBe(CUT);
  });

  it("replaces one damaged file after the other, and gives up on one that stays damaged", async () => {
    const paths = Array.from({ length: 12 }, (_, i) => `/_next/static/chunks/${i}.a.js`);
    const storage = cacheStorage({ "layerling-v1": Object.fromEntries(paths.map((path) => [path, CUT])) });
    vi.stubGlobal("caches", storage.caches);
    vi.stubGlobal("fetch", async () => script(WHOLE));
    const load = vi.fn(async () => {
      const bad = paths.find((path) => storage.text("layerling-v1", path) !== WHOLE);
      if (bad) throw chunkError("missing", window.location.origin + bad);
      return "editor";
    });
    await expect(loadProgramPart(load)).resolves.toBe("editor");
    expect(load).toHaveBeenCalledTimes(13);
    const never = vi.fn(async () => Promise.reject(chunkError("missing")));
    await expect(loadProgramPart(never)).rejects.toThrow(/4184/);
    expect(never).toHaveBeenCalledTimes(3);
  });

  it("repairs a file once when two loads miss it at the same time", async () => {
    const storage = cacheStorage({ "layerling-v1": { [CHUNK]: CUT } });
    const fetchFile = vi.fn(async () => script(WHOLE));
    vi.stubGlobal("caches", storage.caches);
    vi.stubGlobal("fetch", fetchFile);
    expect(await Promise.all([repairProgramFile(chunkError("missing")), repairProgramFile(chunkError("missing"))])).toEqual([true, true]);
    expect(fetchFile).toHaveBeenCalledTimes(1);
    expect(storage.text("layerling-v1")).toBe(WHOLE);
  });

  it("repairs a language's file too, so the language comes at once", async () => {
    const storage = cacheStorage({ "layerling-v1": { [CHUNK]: CUT } });
    vi.stubGlobal("caches", storage.caches);
    vi.stubGlobal("fetch", async () => script(WHOLE));
    const store = createCatalogueStore({}, {
      xx: async () => {
        if (storage.text("layerling-v1") !== WHOLE) throw chunkError("missing");
        return {};
      },
    });
    await store.load("xx");
    expect(store.isLoaded("xx")).toBe(true);
  });

  it("stores no login page, and an unreachable server leaves the first error", async () => {
    const storage = cacheStorage({ "layerling-v1": { [CHUNK]: CUT } });
    vi.stubGlobal("caches", storage.caches);
    vi.stubGlobal("fetch", async () => new Response("<html>", { headers: { "content-type": "text/html" } }));
    expect(await repairProgramFile(chunkError("missing"))).toBe(false);
    // The damaged copy stays: only that error names the file, so the next start with a connection replaces it.
    expect(storage.text("layerling-v1")).toBe(CUT);
    vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("Failed to fetch")));
    await expect(loadProgramPart(async () => Promise.reject(chunkError("missing")))).rejects.toThrow(/4184/);
  });

  it("replaces a file offline had to leave damaged as soon as the server answers, for the next offline start too", async () => {
    const storage = cacheStorage({ "layerling-v1": { [CHUNK]: CUT } });
    vi.stubGlobal("caches", storage.caches);
    let online = false;
    vi.stubGlobal("fetch", async () => (online ? script(WHOLE) : Promise.reject(new TypeError("Failed to fetch"))));
    // As the service worker answers: the stored copy, else the server.
    const load = async () => {
      const text = storage.text("layerling-v1") ?? (online ? WHOLE : null);
      if (text === null) throw chunkError("error");
      if (text !== WHOLE) throw chunkError("missing");
      return "editor";
    };
    await expect(loadProgramPart(load)).rejects.toThrow(/4184/);
    online = true;
    await expect(loadProgramPart(load)).resolves.toBe("editor");
    online = false;
    await expect(loadProgramPart(load)).resolves.toBe("editor");
  });

  it("two tabs that repair one file at once leave the server's file, also when the server fails for one of them", async () => {
    const storage = cacheStorage({ "layerling-v1": { [CHUNK]: CUT } });
    vi.stubGlobal("caches", storage.caches);
    // The browser's locks: one after the other, over all tabs.
    let last: Promise<unknown> = Promise.resolve();
    vi.stubGlobal("navigator", { locks: { request: (_name: string, work: () => Promise<unknown>) => (last = last.then(work)) } });
    let asked = 0;
    // The first answer fails, and later than the second one arrives.
    vi.stubGlobal("fetch", () => new Promise((resolve, reject) => {
      if (++asked === 1) setTimeout(() => reject(new TypeError("Failed to fetch")), 30);
      else setTimeout(() => resolve(script(WHOLE)), 5);
    }));
    // Another tab has the code a second time.
    vi.resetModules();
    const otherTab = await import("@/lib/programFileRepair");
    expect(await Promise.all([repairProgramFile(chunkError("missing")), otherTab.repairProgramFile(chunkError("missing"))])).toEqual([false, true]);
    expect(storage.text("layerling-v1")).toBe(WHOLE);
  });

  it("asks for nothing when a file merely did not arrive", async () => {
    const fetchFile = vi.fn();
    vi.stubGlobal("fetch", fetchFile);
    expect(await repairProgramFile(chunkError("error"))).toBe(false);
    expect(fetchFile).not.toHaveBeenCalled();
  });
});
