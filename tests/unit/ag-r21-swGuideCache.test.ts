import { webcrypto } from "node:crypto";
import { describe, expect, it } from "vitest";
import { contentHash, isGuidePath, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";

/*
 * Antigravity, round 21, point 11: every deploy fetched all of the guide (544 pages and 27 search indexes, about
 * 76 MB) again and kept it once per kept version. The guide is now one copy under each page's content hash, and an
 * install takes what a kept copy already holds with the same content.
 */
const ORIGIN = "https://layerling.test";
type Handler = (event: Record<string, unknown>) => void;

function browser(server: Map<string, string>) {
  const stores = new Map<string, Map<string, string>>();
  const network: string[] = [];
  let online = true;
  const cacheFor = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      async match(key: string) {
        return store.has(key) ? new Response(store.get(key)) : undefined;
      },
      async put(key: string, response: Response) {
        store.set(key, await response.text());
      },
      async keys() {
        return [...store.keys()].map((key) => ({ url: ORIGIN + key }));
      },
      async delete(request: { url: string }) {
        return store.delete(request.url.slice(ORIGIN.length));
      },
    };
  };
  const caches = {
    open: async (name: string) => cacheFor(name),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    async match(key: string, options?: { cacheName?: string }) {
      const names = options?.cacheName ? [options.cacheName] : [...stores.keys()];
      for (const name of names) {
        const store = stores.get(name);
        if (store?.has(key)) return new Response(store.get(key));
      }
      return undefined;
    },
  };
  const fetchFromServer = async (request: string | { url: string }) => {
    const url = typeof request === "string" ? request : request.url;
    const path = url.startsWith(ORIGIN) ? url.slice(ORIGIN.length) : url;
    if (!online) throw new TypeError("Failed to fetch");
    network.push(path);
    return server.has(path) ? new Response(server.get(path)) : new Response("missing", { status: 404 });
  };
  class FakeRequest {
    url: string;
    constructor(url: string) {
      this.url = url;
    }
  }
  let handlers = new Map<string, Handler>();
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
    skipWaiting: async () => undefined,
    clients: { claim: async () => undefined },
  };
  const lifecycle = async (type: string) => {
    const waits: Promise<unknown>[] = [];
    handlers.get(type)?.({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
    await Promise.all(waits);
  };
  return {
    stores,
    network,
    setOnline(value: boolean) {
      online = value;
    },
    async install(version: string) {
      handlers = new Map();
      const paths = [...server.keys()].sort();
      const hashes = Object.fromEntries(paths.map((path) => [path, contentHash(server.get(path)!)]));
      new Function("self", "caches", "fetch", "Request", "Response", "crypto", serviceWorkerSource(version, paths, hashes))(self, caches, fetchFromServer, FakeRequest, Response, webcrypto);
      await lifecycle("install");
      await lifecycle("activate");
    },
    async request(path: string, mode = "no-cors") {
      let answer: Promise<Response> | undefined;
      handlers.get("fetch")?.({
        request: { method: "GET", url: ORIGIN + path, mode },
        respondWith: (promise: Promise<Response>) => {
          answer = promise;
        },
      });
      const response = await (answer ?? fetchFromServer(path));
      return { status: response.status, body: await response.text() };
    },
  };
}

function site(guideShapes = "<p>Shapes</p>") {
  return new Map([
    ["/", "<app>"],
    ["/manifold.wasm", "wasm-1"],
    ["/_next/static/chunks/main.aaa.js", "main-a"],
    ["/occt/5.25.0/occt-wasm.wasm", "kernel"],
    ["/guide/index.html", "<p>Guide</p>"],
    ["/guide/shapes.html", guideShapes],
    ["/guide/search-index.json", "[1,2,3]"],
    ["/guide/de/shapes.html", "<p>Formen</p>"],
  ]);
}

describe("the guide in the offline copy (Antigravity, round 21)", () => {
  it("tells the guide's pages and indexes from the program's files", () => {
    expect(isGuidePath("/guide/shapes.html")).toBe(true);
    expect(isGuidePath("/guide/de/search-index.json")).toBe(true);
    expect(isGuidePath("/guide/de/tool-cards.json")).toBe(true);
    expect(isGuidePath("/support.html")).toBe(false);
    expect(isGuidePath("/")).toBe(false);
    expect(isGuidePath("/_next/static/chunks/a.html")).toBe(false);
    expect(isGuidePath("/assets/editor/x.html")).toBe(false);
    expect(isGuidePath("/occt/5.25.0/occt-wasm.wasm")).toBe(false);
  });

  it("keeps the guide once and fetches on the next deploy only what changed", async () => {
    const server = site();
    const client = browser(server);
    await client.install("v1");
    expect([...client.stores.get("layerling-guide")!.keys()].length).toBe(4);
    expect(client.stores.get("layerling-v1")!.has("/guide/shapes.html")).toBe(false);

    // A deploy: one guide page, the app's page and a chunk change; the rest stays as it was.
    server.set("/guide/shapes.html", "<p>Shapes, new</p>");
    server.set("/", "<app v2>");
    server.delete("/_next/static/chunks/main.aaa.js");
    server.set("/_next/static/chunks/main.bbb.js", "main-b");
    client.network.length = 0;
    await client.install("v2");
    expect(client.network.sort()).toEqual(["/", "/_next/static/chunks/main.bbb.js", "/guide/shapes.html"]);
    // One copy of the guide, the changed page in its new state only.
    const guide = client.stores.get("layerling-guide")!;
    expect(guide.size).toBe(4);
    expect([...guide.values()]).toContain("<p>Shapes, new</p>");
    expect([...guide.values()]).not.toContain("<p>Shapes</p>");
  });

  it("serves the guide's pages and search index offline", async () => {
    const client = browser(site());
    await client.install("v1");
    client.setOnline(false);
    expect((await client.request("/guide/", "navigate")).body).toBe("<p>Guide</p>");
    expect((await client.request("/guide/shapes", "navigate")).body).toBe("<p>Shapes</p>");
    expect((await client.request("/guide/de/shapes.html", "navigate")).body).toBe("<p>Formen</p>");
    expect((await client.request("/guide/search-index.json")).body).toBe("[1,2,3]");
    expect((await client.request("/editor", "navigate")).body).toBe("<app>");
  });

  it("takes the guide from a copy an older service worker kept, when its content is the same", async () => {
    const server = site();
    const client = browser(server);
    // The worker before kept the guide inside its version's copy.
    client.stores.set("layerling-before", new Map([...server].filter(([path]) => path !== "/guide/shapes.html").map(([path, body]) => [path, body])));
    client.stores.get("layerling-before")!.set("/guide/shapes.html", "<p>Shapes, older</p>");
    await client.install("v1");
    // Only the page whose content differs comes from the server.
    expect(client.network).toEqual(["/guide/shapes.html"]);
  });

  it("keeps three versions besides the guide when no list was kept yet (review round 1)", async () => {
    const client = browser(site());
    client.stores.set("layerling-v1", new Map([["/", "<app v1>"]]));
    client.stores.set("layerling-v2", new Map([["/", "<app v2>"]]));
    await client.install("v3");
    expect(client.stores.has("layerling-v1")).toBe(true);
    expect(client.stores.has("layerling-guide")).toBe(true);
    const versions = await client.stores.get("layerling-meta")!.get("/__layerling-versions");
    expect(JSON.parse(versions!)).toEqual(["layerling-v1", "layerling-v2", "layerling-v3"]);
  });

  it("does not take over when a file cannot be stored, as cache.addAll did", async () => {
    const server = site();
    const client = browser(server);
    server.delete("/guide/index.html");
    const paths = [...site().keys()];
    // The list still names the page the server no longer has.
    await expect((async () => {
      const handlers = new Map<string, Handler>();
      const self = { location: { origin: ORIGIN }, addEventListener: (type: string, handler: Handler) => handlers.set(type, handler), skipWaiting: async () => undefined, clients: { claim: async () => undefined } };
      const caches = { open: async () => ({ match: async () => undefined, put: async () => undefined }), keys: async () => [] };
      const fetch = async (request: { url: string }) => (server.has(request.url) ? new Response(server.get(request.url)) : new Response("missing", { status: 404 }));
      new Function("self", "caches", "fetch", "Request", "Response", "crypto", serviceWorkerSource("v1", paths, {}))(self, caches, fetch, class { constructor(public url: string) {} }, Response, webcrypto);
      const waits: Promise<unknown>[] = [];
      handlers.get("install")?.({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
      await Promise.all(waits);
    })()).rejects.toThrow(/guide\/index\.html/);
    expect(client.network).toEqual([]);
  });
});
