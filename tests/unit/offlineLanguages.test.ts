import { webcrypto } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KEPT_LANGUAGES, LANGUAGES_KEY, LANGUAGES_SIGNAL, languagesToKeep, noteLanguageInUse } from "@/lib/offlineLanguages";
import { META_CACHE } from "@/lib/offlineCopyRelease";
import { contentHash, languageFiles, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";

/*
 * The offline copy held the sentences of all 27 languages, a third of the program's download. It now holds those used
 * on this computer; the page writes them down, and whoever has no note yet keeps all of them.
 */
const ORIGIN = "https://layerling.test";
const chunk = (code: string, version = "a") => `/_next/static/chunks/language-${code}.${version}0123456789abcde.js`;
type Work = Promise<unknown>;

function computer(server: Map<string, string>) {
  const stores = new Map<string, Map<string, string>>();
  const network: string[] = [];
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
  let online = true;
  const fetchFile = async (request: string | { url: string }) => {
    const path = pathOf(request);
    if (!online) throw new TypeError("Failed to fetch");
    network.push(path);
    return server.has(path) ? new Response(server.get(path)) : new Response("missing", { status: 404 });
  };
  let handlers = new Map<string, (event: Record<string, unknown>) => void>();
  const fire = async (type: string, event: Record<string, unknown> = {}) => {
    const waits: Work[] = [];
    let answer: Promise<Response> | undefined;
    handlers.get(type)?.({ ...event, waitUntil: (work: Work) => waits.push(work), respondWith: (response: Promise<Response>) => { answer = response; } });
    const response = await answer;
    await Promise.all(waits);
    return response;
  };
  return {
    stores,
    network,
    caches: caches as unknown as CacheStorage,
    offline: () => { online = false; },
    async install(version: string) {
      handlers = new Map();
      const paths = [...server.keys()];
      const hashes = Object.fromEntries([...server].map(([path, body]) => [path, contentHash(Buffer.from(body))]));
      const self = { location: { origin: ORIGIN }, addEventListener: (type: string, handler: (event: Record<string, unknown>) => void) => handlers.set(type, handler), skipWaiting: async () => undefined, clients: { claim: async () => undefined } };
      new Function("self", "caches", "fetch", "Request", "Response", "crypto", serviceWorkerSource(version, paths, hashes, languageFiles(paths)))(
        self, caches, fetchFile, class { constructor(public url: string) {} }, Response, webcrypto,
      );
      await fire("install");
      await fire("activate");
    },
    ask: (path: string) => fire("fetch", { request: { method: "GET", url: ORIGIN + path, mode: "no-cors" }, clientId: "" }),
    tell: () => fire("message", { data: { type: LANGUAGES_SIGNAL } }),
    languages: (version: string) => [...(stores.get(`layerling-${version}`)?.keys() ?? [])].flatMap((path) => /language-([a-z-]+)\./.exec(path)?.[1] ?? []).sort(),
  };
}

const program = (version = "a") => new Map([
  ["/", `page ${version}`],
  ["/_next/static/chunks/main.js", "main"],
  ...["de", "fr", "it", "pt-br"].map((code) => [chunk(code, version), `${code} ${version}`] as [string, string]),
]);

describe("which languages the offline copy holds", () => {
  beforeEach(() => vi.unstubAllGlobals());

  it("keeps the one in use first, a short list that was picked, and those used before", () => {
    expect(languagesToKeep("de", null, [])).toEqual(["de"]);
    expect(languagesToKeep("en", null, ["de"])).toEqual(["de"]);
    expect(languagesToKeep("fr", ["de", "en", "fr"], ["it"])).toEqual(["fr", "de", "it"]);
    const many = ["ar", "cs", "da", "es", "fi", "it", "ja", "ko"];
    expect(languagesToKeep("de", many, [])).toEqual(["de"]);
    expect(languagesToKeep("de", null, many)).toHaveLength(KEPT_LANGUAGES);
  });

  it("finds each language's files and stops the export when one is missing", () => {
    expect(languageFiles([chunk("de"), chunk("pt-br"), "/_next/static/chunks/language-de-more.0a1b.js", "/_next/static/chunks/1234.0a.js"], ["de", "en", "pt-br"])).toEqual({
      de: [chunk("de"), "/_next/static/chunks/language-de-more.0a1b.js"],
      "pt-br": [chunk("pt-br")],
    });
    expect(() => languageFiles([chunk("de")], ["de", "fr"])).toThrow("fr");
  });

  it("stores only the language written down on a first visit", async () => {
    const pc = computer(program());
    await noteLanguageInUse("de", pc.caches);
    await pc.install("v1");
    expect(pc.languages("v1")).toEqual(["de"]);
    expect(pc.network).not.toContain(chunk("fr"));
  });

  it("stores all of them where no page wrote one down: after the update from a version that did not", async () => {
    const pc = computer(program());
    await pc.install("v1");
    expect(pc.languages("v1")).toEqual(["de", "fr", "it", "pt-br"]);
    // The next start of the page writes it down, and the others go.
    await noteLanguageInUse("fr", pc.caches);
    await pc.tell();
    expect(pc.languages("v1")).toEqual(["fr"]);
  });

  it("takes the language in use along to a new version, and keeps it offline", async () => {
    const pc = computer(program("a"));
    await noteLanguageInUse("pt-br", pc.caches);
    await pc.install("v1");
    const next = computer(program("b"));
    for (const [name, store] of pc.stores) next.stores.set(name, store);
    await next.install("v2");
    expect(next.languages("v2")).toEqual(["pt-br"]);
    next.offline();
    expect(await (await next.ask(chunk("pt-br", "b")))!.text()).toBe("pt-br b");
    // A tab still open on the version before finds its own file.
    expect(await (await next.ask(chunk("pt-br", "a")))!.text()).toBe("pt-br a");
  });

  it("stores a language when it is chosen, and answers from there without a connection", async () => {
    const pc = computer(program());
    await noteLanguageInUse("de", pc.caches);
    await pc.install("v1");
    expect(await (await pc.ask(chunk("it")))!.text()).toBe("it a");
    await noteLanguageInUse("it", pc.caches);
    await pc.tell();
    expect(pc.languages("v1")).toEqual(["de", "it"]);
    pc.offline();
    expect(await (await pc.ask(chunk("it")))!.text()).toBe("it a");
    await expect(pc.ask(chunk("fr"))).rejects.toThrow();
    // Nothing goes while something in use is missing.
    await noteLanguageInUse("fr", pc.caches);
    await pc.tell();
    expect(pc.languages("v1")).toEqual(["de", "it"]);
  });

  it("does not store a damaged file, and an unreadable note counts as none", async () => {
    const server = program();
    const pc = computer(server);
    await noteLanguageInUse("de", pc.caches);
    await pc.install("v1");
    server.set(chunk("fr"), "cut short");
    // The hashes of v1 were made from the whole file.
    expect(await (await pc.ask(chunk("fr")))!.text()).toBe("cut short");
    expect(pc.languages("v1")).toEqual(["de"]);
    pc.stores.get(META_CACHE)!.set(LANGUAGES_KEY, "{");
    await noteLanguageInUse("de", pc.caches);
    expect(pc.stores.get(META_CACHE)!.get(LANGUAGES_KEY)).toBe('["de"]');
  });
});
