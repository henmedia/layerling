import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { contentHash, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";

const ORIGIN = "https://layerling.test";
type Path = "/" | "/manifold.js" | "/manifold.wasm";

async function makeWorker(initialServer: Record<Path, string | null | (() => string)>, version = "v1", built: Record<Path, string> = { "/": "app 1", "/manifold.js": "js 1", "/manifold.wasm": "wasm 1" }) {
  const server: Record<Path, string | null | (() => string)> = { ...initialServer };
  const stores = new Map<string, Map<string, string>>();
  const liveClients = new Set<string>();

  const open = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      match: async (key: string) => (store.has(key) ? new Response(store.get(key)) : undefined),
      put: async (key: string, response: Response) => { store.set(key, await response.text()); },
      keys: async () => [...store.keys()].map((key) => ({ url: ORIGIN + key })),
      delete: async (request: string | { url: string }) => store.delete((typeof request === "string" ? request : request.url).replace(ORIGIN, "")),
    };
  };
  const caches = {
    open: async (name: string) => open(name),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (key: string, options?: { cacheName?: string }) => {
      for (const name of options?.cacheName ? [options.cacheName] : [...stores.keys()]) {
        if (stores.get(name)?.has(key)) return new Response(stores.get(name)!.get(key));
      }
      return undefined;
    },
  };
  const fetchFile = (request: string | { url: string }) => {
    const path = (typeof request === "string" ? request : request.url).replace(ORIGIN, "") as Path;
    const entry = server[path];
    const body = typeof entry === "function" ? entry() : entry;
    if (body === "offline") return Promise.reject(new TypeError("Failed to fetch"));
    if (body === "down") return Promise.resolve(new Response("down", { status: 503 }));
    return body === null ? new Promise<Response>(() => {}) : Promise.resolve(new Response(body));
  };
  const handlers = new Map<string, (event: Record<string, unknown>) => void>();
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, handler: never) => handlers.set(type, handler),
    skipWaiting: async () => undefined,
    clients: {
      claim: async () => undefined,
      get: async (id: string) => (liveClients.has(id) ? { id } : undefined),
      matchAll: async () => [...liveClients].map((id) => ({ id })),
    },
  };
  const crypto = { subtle: { digest: async (_name: string, data: ArrayBuffer) => createHash("sha256").update(new Uint8Array(data)).digest() } };
  class FakeRequest { constructor(readonly url: string) {} }

  const install = async (ver: string, spec: Record<Path, string>) => {
    const paths = Object.keys(spec) as Path[];
    const hashes = Object.fromEntries(paths.map((p) => [p, contentHash(spec[p])]));
    const source = serviceWorkerSource(ver, paths, hashes);
    new Function("self", "caches", "fetch", "Request", "Response", "crypto", source)(self, caches, fetchFile, FakeRequest, Response, crypto);
    for (const step of ["install", "activate"]) {
      const waits: Promise<unknown>[] = [];
      handlers.get(step)!({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
      await Promise.all(waits);
    }
  };
  await install(version, built);

  return {
    server,
    install,
    async get(path: Path, client = "page 1") {
      if (client) liveClients.add(client);
      let answer: Promise<Response> | undefined;
      const waits: Promise<unknown>[] = [];
      handlers.get("fetch")!({
        clientId: client,
        waitUntil: (promise: Promise<unknown>) => waits.push(promise),
        request: { method: "GET", url: ORIGIN + path, mode: "no-cors" },
        respondWith: (promise: Promise<Response>) => { answer = promise; },
      });
      try {
        const response = await answer!;
        await Promise.all(waits);
        if (response.type === "error") return "error";
        return response.ok ? await response.text() : `status ${response.status}`;
      } catch {
        await Promise.all(waits);
        return "no connection";
      }
    },
  };
}

describe("Audit gp38-18: service worker engineFile checks older caches and server script before unverified fallback", () => {
  it("uses the clean earlier version's wasm when the newest cache was stored mid-deploy", async () => {
    const sw = await makeWorker({ "/": "app 1", "/manifold.js": "js 1", "/manifold.wasm": "wasm 1" });
    expect(await sw.get("/manifold.js", "old-page")).toBe("js 1");

    // Mid-deploy: v2 installs while server has old js 1 and new wasm 2.
    sw.server["/"] = "app 2";
    sw.server["/manifold.wasm"] = "wasm 2";
    await sw.install("v2", { "/": "app 2", "/manifold.js": "js 2", "/manifold.wasm": "wasm 2" });

    // Server finishes deploying v2. old-page (still running js 1) must get wasm 1 from layerling-v1, both online and offline.
    sw.server["/manifold.js"] = "js 2";
    expect(await sw.get("/manifold.wasm", "old-page")).toBe("wasm 1");
    sw.server["/manifold.js"] = "offline";
    sw.server["/manifold.wasm"] = "offline";
    expect(await sw.get("/manifold.wasm", "old-page")).toBe("wasm 1");
  });

  it("refuses to pair a script from an unverified cache with a newer server wasm after the server moves on", async () => {
    // v1 installed mid-deploy with js 2 and wasm 1.
    const sw = await makeWorker({ "/": "app 1", "/manifold.js": "js 2", "/manifold.wasm": "wasm 1" });
    expect(await sw.get("/manifold.js", "page-1")).toBe("js 2");

    // Server now deploys v3 before page-1 asks for manifold.wasm.
    sw.server["/manifold.js"] = "js 3";
    sw.server["/manifold.wasm"] = "wasm 3";
    expect(await sw.get("/manifold.wasm", "page-1")).toBe("error");
  });

  it("refuses a newer server wasm when a consistent proxy transformed the cached script, while still working online and offline on the same version", async () => {
    const sw = await makeWorker({ "/": "app 1", "/manifold.js": "js 1 proxy", "/manifold.wasm": "wasm 1" });
    expect(await sw.get("/manifold.js", "page-1")).toBe("js 1 proxy");
    expect(await sw.get("/manifold.wasm", "page-1")).toBe("wasm 1");

    // Offline on v1 still falls back to stored wasm 1.
    sw.server["/manifold.js"] = "offline";
    sw.server["/manifold.wasm"] = "offline";
    expect(await sw.get("/manifold.wasm", "page-1")).toBe("wasm 1");

    // Server moves on to v2 while page-1 still runs js 1 proxy: must not hand wasm 2 to js 1 proxy.
    sw.server["/manifold.js"] = "js 2 proxy";
    sw.server["/manifold.wasm"] = "wasm 2";
    expect(await sw.get("/manifold.wasm", "page-1")).toBe("error");
  });
});
