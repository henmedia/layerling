import { describe, expect, it } from "vitest";
import { precachePaths, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";

describe("offline copy of layerling", () => {
  it("stores the program but not server scripts, crawler files or the duplicate kernel", () => {
    const paths = precachePaths([
      "index.html",
      "_next/static/chunks/app/page-abc.js",
      "_next/static/media/occt-wasm.6db3513f.wasm",
      "occt/5.3.5-layerling.1/occt-wasm.wasm",
      "fonts/japanese/0123456789ab/base.typeface.json",
      "fonts/japanese/0123456789ab/level2.typeface.json",
      "fonts/japanese/version.txt",
      "manifold.wasm",
      "liblouis/liblouis.js",
      "liblouis/liblouis.wasm",
      "liblouis/tables/en-ueb-g2.ctb",
      "store.php",
      "kontakt.php",
      "robots.txt",
      "sitemap.xml",
      "index.txt",
      "404.html",
      "404/index.html",
      "sw.js",
      "downloads/layerling-shapes.pdf",
      "downloads/layerling-tools.pdf",
      "downloads/layerling-tools-de.pdf",
      "downloads/layerling-cheatsheet.pdf",
      "downloads/layerling-hardware-de.pdf",
      "_next/static/chunks/main.js.map",
    ]);
    expect(paths).toEqual([
      "/",
      "/_next/static/chunks/app/page-abc.js",
      "/liblouis/liblouis.js",
      "/liblouis/liblouis.wasm",
      "/liblouis/tables/en-ueb-g2.ctb",
      "/manifold.wasm",
      "/occt/5.3.5-layerling.1/occt-wasm.wasm",
    ]);
  });

  it("writes a service worker that is valid JavaScript and carries its version", () => {
    const source = serviceWorkerSource("abc123", ["/", "/manifold.wasm"]);
    expect(() => new Function(source)).not.toThrow();
    expect(source).toContain("layerling-fonts");
    expect(source).toContain('"abc123"');
    expect(source).toContain('["/","/manifold.wasm"]');
  });

  it("keeps the guide's pages for offline use but not its pictures", () => {
    const paths = precachePaths([
      "guide/de/index.html",
      "guide/de/shapes.html",
      "guide/de/img/editor-overview.webp",
      "guide/shapes.html",
      "guide/img/editor-overview.webp",
    ]);
    expect(paths).toEqual(["/guide/de/index.html", "/guide/de/shapes.html", "/guide/shapes.html"]);
    // The page for printing the whole guide is big and opened by few.
    expect(precachePaths(["guide/de/print-all.html", "guide/print-all.html", "guide/nl/print-all.html", "guide/shapes.html"])).toEqual(["/guide/shapes.html"]);
    // Every language's folder, not only the first three (the Arabic pictures and 16 print pages went in, 28.10.2026).
    expect(precachePaths(["guide/ar/img/editor-overview.webp", "guide/ar/print-all.html", "guide/zh-cn/print-all.html", "guide/zh-cn/index.html"])).toEqual(["/guide/zh-cn/index.html"]);
  });

  /*
   * A page left open across an update loads some files only when it needs
   * them, such as the CAD workers. The new version's service worker took over
   * and deleted the old copy, and the server no longer had the files either:
   * "worker failed to start" (discussion #88).
   */
  describe("across an update", () => {
    type Handler = (event: Record<string, unknown>) => void;
    const ORIGIN = "https://layerling.test";

    function browser(server: Set<string>) {
      const stores = new Map<string, Map<string, string>>();
      const network: string[] = [];
      let statusOverride: number | null = null;
      const cacheFor = (name: string) => {
        if (!stores.has(name)) stores.set(name, new Map());
        const store = stores.get(name)!;
        return {
          async addAll(requests: Array<{ url: string }>) {
            for (const request of requests) store.set(request.url, `${name}:${request.url}`);
          },
          async match(path: string) {
            return store.has(path) ? new Response(store.get(path)) : undefined;
          },
          async put(path: string, response: Response) {
            store.set(path, await response.text());
          },
          async keys() {
            return [...store.keys()].map((path) => ({ url: ORIGIN + path }));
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
        async match(path: string, options?: { cacheName?: string }) {
          const names = options?.cacheName ? [options.cacheName] : [...stores.keys()];
          for (const name of names) {
            const hit = await stores.get(name)?.has(path) ? new Response(stores.get(name)!.get(path)) : undefined;
            if (hit) return hit;
          }
          return undefined;
        },
      };
      const fetchFromServer = async (request: string | { url: string }) => {
        const url = typeof request === "string" ? request : request.url;
        const path = url.startsWith(ORIGIN) ? url.slice(ORIGIN.length) : url;
        network.push(path);
        if (statusOverride !== null) return new Response(`err:${statusOverride}`, { status: statusOverride });
        return server.has(path) ? new Response(`server:${path}`) : new Response("missing", { status: 404 });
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
        async install(version: string, paths: string[]) {
          handlers = new Map();
          new Function("self", "caches", "fetch", "Request", "Response", serviceWorkerSource(version, paths))(self, caches, fetchFromServer, FakeRequest, Response);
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
        setStatus(status: number | null) {
          statusOverride = status;
        },
      };
    }

    it("still serves an open page of the previous version its worker", async () => {
      const server = new Set(["/", "/_next/static/chunks/233.old.js"]);
      const client = browser(server);
      await client.install("v1", ["/", "/_next/static/chunks/233.old.js"]);
      // The deploy replaces the files on the server, and the new worker takes over.
      server.clear();
      ["/", "/_next/static/chunks/233.new.js"].forEach((path) => server.add(path));
      await client.install("v2", ["/", "/_next/static/chunks/233.new.js"]);

      // Stored per file on install (cache.put), so the body is what the server sent then; the old file is gone from
      // the server and still answers, from the copy of version 1.
      client.network.length = 0;
      const old = await client.request("/_next/static/chunks/233.old.js");
      expect(old.status).toBe(200);
      expect(old.body).toBe("server:/_next/static/chunks/233.old.js");
      expect(client.stores.get("layerling-v1")?.has("/_next/static/chunks/233.old.js")).toBe(true);
      const fresh = await client.request("/_next/static/chunks/233.new.js");
      expect(fresh.body).toBe("server:/_next/static/chunks/233.new.js");
      expect(client.network).toEqual([]);
    });

    it("stores the Japanese typeface on first use, keeps it across versions and drops other cuts", async () => {
      const server = new Set(["/", "/fonts/japanese/aaa/base.typeface.json", "/fonts/japanese/bbb/base.typeface.json"]);
      const client = browser(server);
      await client.install("v1", ["/"]);
      expect(client.stores.get("layerling-fonts")).toBeUndefined();
      expect((await client.request("/fonts/japanese/aaa/base.typeface.json")).body).toBe("server:/fonts/japanese/aaa/base.typeface.json");
      // The second request comes from the computer, also after the server has lost the file and a new version took over.
      server.delete("/fonts/japanese/aaa/base.typeface.json");
      await client.install("v2", ["/"]);
      client.network.length = 0;
      expect((await client.request("/fonts/japanese/aaa/base.typeface.json")).body).toBe("server:/fonts/japanese/aaa/base.typeface.json");
      expect(client.network).toEqual([]);
      // A new cut replaces the old one.
      await client.request("/fonts/japanese/bbb/base.typeface.json");
      expect([...client.stores.get("layerling-fonts")!.keys()]).toEqual(["/fonts/japanese/bbb/base.typeface.json"]);
    });

    it("keeps the copy an older service worker left without a list", async () => {
      const client = browser(new Set(["/"]));
      client.stores.set("layerling-before", new Map([["/_next/static/chunks/233.before.js", "layerling-before:/_next/static/chunks/233.before.js"]]));
      await client.install("v1", ["/"]);
      expect((await client.request("/_next/static/chunks/233.before.js")).status).toBe(200);
    });

    it("keeps the last three versions and lets older ones go", async () => {
      const client = browser(new Set(["/"]));
      for (const version of ["v1", "v2", "v3", "v4"]) await client.install(version, ["/"]);
      expect([...client.stores.keys()].filter((name) => name !== "layerling-meta" && name !== "layerling-guide").sort()).toEqual(["layerling-v2", "layerling-v3", "layerling-v4"]);
      // Installing the same version again does not push the others out.
      await client.install("v4", ["/"]);
      expect([...client.stores.keys()].filter((name) => name !== "layerling-meta" && name !== "layerling-guide").sort()).toEqual(["layerling-v2", "layerling-v3", "layerling-v4"]);
    });

    it("leaves the shape catalogue to the browser: not stored, and never answered with the editor's page", async () => {
      expect(precachePaths(["index.html", "downloads/layerling-shapes.pdf"])).toEqual(["/"]);
      const client = browser(new Set(["/"]));
      await client.install("v1", ["/"]);
      client.setStatus(503);
      expect(await client.request("/", "navigate")).toEqual({ status: 200, body: "server:/" });
      expect(await client.request("/downloads/layerling-shapes.pdf", "navigate")).toEqual({ status: 503, body: "err:503" });
    });

    it("falls back to the stored page on 5xx navigation errors, keeps 4xx, and returns 5xx when nothing is stored", async () => {
      const client = browser(new Set(["/", "/guide/shapes.html"]));
      await client.install("v1", ["/", "/guide/shapes.html"]);

      // 5xx falls back to stored copy when present (both app root and guide page).
      client.setStatus(503);
      expect(await client.request("/", "navigate")).toEqual({ status: 200, body: "server:/" });
      expect(await client.request("/guide/shapes", "navigate")).toEqual({ status: 200, body: "server:/guide/shapes.html" });

      // 4xx is returned unchanged from the server, never replaced by the stored copy.
      client.setStatus(404);
      expect(await client.request("/does-not-exist", "navigate")).toEqual({ status: 404, body: "err:404" });
      expect(await client.request("/guide/shapes", "navigate")).toEqual({ status: 404, body: "err:404" });

      // 5xx with no stored copy returns the 5xx response directly without a second fetch.
      client.stores.clear();
      client.network.length = 0;
      client.setStatus(502);
      expect(await client.request("/", "navigate")).toEqual({ status: 502, body: "err:502" });
      expect(client.network).toEqual(["/"]);
    });
  });
});
