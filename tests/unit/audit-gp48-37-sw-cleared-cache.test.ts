import { webcrypto } from "node:crypto";
import { describe, expect, it } from "vitest";
import { LANGUAGES_SIGNAL, noteLanguageInUse } from "@/lib/offlineLanguages";
import { META_CACHE } from "@/lib/offlineCopyRelease";
import { contentHash, languageFiles, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";

const ORIGIN = "https://layerling.test";
const chunk = (code: string) => `/_next/static/chunks/language-${code}.a0123456789abcde.js`;

function makeSwComputer(server: Map<string, string>) {
  const stores = new Map<string, Map<string, string>>();
  const pathOf = (key: string | { url: string }) => (typeof key === "string" ? key : key.url).replace(ORIGIN, "");
  const cacheFor = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      match: async (key: string | { url: string }) => (store.has(pathOf(key)) ? new Response(store.get(pathOf(key))) : undefined),
      put: async (key: string, response: Response) => void store.set(key, await response.text()),
      keys: async () => [...store.keys()].map((path) => ({ url: ORIGIN + path })),
      delete: async (key: string | { url: string }) => store.delete(pathOf(key)),
    };
  };
  const caches = {
    open: async (name: string) => cacheFor(name),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (path: string, options?: { cacheName?: string }) => {
      for (const name of options?.cacheName ? [options.cacheName] : [...stores.keys()]) {
        if (stores.get(name)?.has(path)) return new Response(stores.get(name)!.get(path));
      }
      return undefined;
    },
  };
  let handlers = new Map<string, (event: Record<string, unknown>) => void>();
  const fire = async (type: string, event: Record<string, unknown> = {}) => {
    const waits: Promise<unknown>[] = [];
    let answer: Promise<Response> | undefined;
    handlers.get(type)?.({
      ...event,
      waitUntil: (work: Promise<unknown>) => waits.push(work),
      respondWith: (response: Promise<Response>) => { answer = response; },
    });
    const response = await answer;
    await Promise.all(waits);
    return response;
  };
  return {
    stores,
    caches: caches as unknown as CacheStorage,
    async install(version: string) {
      handlers = new Map();
      const paths = [...server.keys()];
      const hashes = Object.fromEntries([...server].map(([path, body]) => [path, contentHash(Buffer.from(body))]));
      const self = {
        location: { origin: ORIGIN },
        addEventListener: (type: string, handler: (event: Record<string, unknown>) => void) => handlers.set(type, handler),
        skipWaiting: async () => undefined,
        clients: { claim: async () => undefined },
      };
      const fetchFile = async (request: string | { url: string }) => {
        const path = pathOf(request);
        return server.has(path) ? new Response(server.get(path)) : new Response("missing", { status: 404 });
      };
      new Function("self", "caches", "fetch", "Request", "Response", "crypto", serviceWorkerSource(version, paths, hashes, languageFiles(paths)))(
        self, caches, fetchFile, class { constructor(public url: string) {} }, Response, webcrypto,
      );
      await fire("install");
      await fire("activate");
    },
    ask: (path: string) => fire("fetch", { request: { method: "GET", url: ORIGIN + path, mode: "no-cors" }, clientId: "" }),
    tell: () => fire("message", { data: { type: LANGUAGES_SIGNAL } }),
  };
}

describe("audit gp48-37: service worker cleared-cache guard for language files", () => {
  it("does not recreate a deleted version cache on LANGUAGES_SIGNAL or language fetch", async () => {
    const server = new Map([
      ["/", "page"],
      ["/_next/static/chunks/main.js", "main"],
      [chunk("de"), "de body"],
      [chunk("fr"), "fr body"],
    ]);
    const pc = makeSwComputer(server);
    await noteLanguageInUse("de", pc.caches);
    await pc.install("v1");
    expect(pc.stores.has("layerling-v1")).toBe(true);

    // Simulate user clearing site cache or quota cleanup removing the version cache while SW stays active.
    pc.stores.delete("layerling-v1");
    await noteLanguageInUse("fr", pc.caches);
    await pc.tell();
    expect(pc.stores.has("layerling-v1")).toBe(false);

    // Fetching a language chunk while the version cache is gone still serves the response without creating a partial cache.
    const res = await pc.ask(chunk("fr"));
    expect(await res!.text()).toBe("fr body");
    expect(pc.stores.has("layerling-v1")).toBe(false);
    expect(pc.stores.has(META_CACHE)).toBe(true);
  });
});
