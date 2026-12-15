import { webcrypto } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { contentHash, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";

const ORIGIN = "https://layerling.test";
type Handler = (event: Record<string, unknown>) => void;

describe("audit gp3-02: service worker navigation timeout does not double-fetch", () => {
  it("awaits the in-flight navigation fetch instead of sending a second request when cache is empty", async () => {
    const server = new Map([["/", "<app>"]]);
    const stores = new Map<string, Map<string, string>>();
    const network: string[] = [];
    let resolveSlow: ((response: Response) => void) | null = null;
    let slowMode = false;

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

    const fetchFromServer = (request: string | { url: string }) => {
      const url = typeof request === "string" ? request : request.url;
      const path = url.startsWith(ORIGIN) ? url.slice(ORIGIN.length) : url;
      network.push(path);
      if (slowMode) {
        return new Promise<Response>((resolve) => {
          resolveSlow = resolve;
        });
      }
      return Promise.resolve(new Response(server.get(path) ?? "missing"));
    };

    class FakeRequest {
      url: string;
      constructor(url: string) {
        this.url = url;
      }
    }

    const handlers = new Map<string, Handler>();
    const self = {
      location: { origin: ORIGIN },
      addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
      skipWaiting: async () => undefined,
      clients: { claim: async () => undefined },
    };

    const paths = [...server.keys()];
    const hashes = Object.fromEntries(paths.map((p) => [p, contentHash(server.get(p)!)]));
    new Function("self", "caches", "fetch", "Request", "Response", "crypto", serviceWorkerSource("v1", paths, hashes))(
      self,
      caches,
      fetchFromServer,
      FakeRequest,
      Response,
      webcrypto,
    );
    for (const step of ["install", "activate"]) {
      const waits: Promise<unknown>[] = [];
      handlers.get(step)?.({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
      await Promise.all(waits);
    }

    // Evict cached pages and simulate a slow navigation that finishes after the 4s timeout.
    stores.clear();
    network.length = 0;
    slowMode = true;

    vi.useFakeTimers();
    try {
      let answer: Promise<Response> | undefined;
      handlers.get("fetch")?.({
        request: { method: "GET", url: ORIGIN + "/", mode: "navigate" },
        respondWith: (promise: Promise<Response>) => {
          answer = promise;
        },
      });
      await vi.advanceTimersByTimeAsync(4000);
      expect(network).toEqual(["/"]);
      resolveSlow?.(new Response("<slow-app>"));
      const res = await answer!;
      expect(res.status).toBe(200);
      expect(await res.text()).toBe("<slow-app>");
      expect(network).toEqual(["/"]);
    } finally {
      vi.useRealTimers();
    }
  });
});
