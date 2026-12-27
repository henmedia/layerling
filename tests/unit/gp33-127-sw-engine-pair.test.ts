import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { contentHash, serviceWorkerSource } from "../../scripts/generate-service-worker.mjs";

/*
 * manifold.js and manifold.wasm keep their names across versions and only work with each other. On a connection that
 * hangs, the stored pair of this version may step in, but never a stored .wasm for a .js of another version.
 */
const ORIGIN = "https://layerling.test";
const STORED = { "/": "<app>", "/manifold.js": "js 1", "/manifold.wasm": "wasm 1", "/liblouis/liblouis.wasm": "louis 1" };
type Path = keyof typeof STORED;

async function worker(installedFrom: Partial<typeof STORED> = {}, openPages: string[] = []) {
  const server: Record<string, string | null | (() => string)> = { ...STORED, ...installedFrom };
  const stores = new Map<string, Map<string, string>>();
  const open = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      match: async (key: string) => store.has(key) ? new Response(store.get(key)) : undefined,
      put: async (key: string, response: Response) => void store.set(key, await response.text()),
      keys: async () => [...store.keys()].map((key) => ({ url: ORIGIN + key })),
      delete: async (request: string | { url: string }) => store.delete((typeof request === "string" ? request : request.url).replace(ORIGIN, "")),
    };
  };
  const caches = {
    open: async (name: string) => open(name),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (key: string, options?: { cacheName?: string }) => {
      for (const name of options?.cacheName ? [options.cacheName] : [...stores.keys()]) if (stores.get(name)?.has(key)) return new Response(stores.get(name)!.get(key));
      return undefined;
    },
  };
  const asked: string[] = [];
  // A function: something else every time. null: the server never answers. "offline": no connection at all. "down": it answers with an error.
  const fetchFile = (request: string | { url: string }) => {
    const path = (typeof request === "string" ? request : request.url).replace(ORIGIN, "");
    asked.push(path);
    const entry = server[path];
    const body = typeof entry === "function" ? entry() : entry;
    if (body === "offline") return Promise.reject(new TypeError("Failed to fetch"));
    if (body === "down") return Promise.resolve(new Response("down", { status: 503 }));
    return body === null ? new Promise<Response>(() => {}) : Promise.resolve(new Response(body));
  };
  /** Pages that were closed meanwhile. */
  const gone = new Set<string>();
  const handlers = new Map<string, (event: Record<string, unknown>) => void>();
  const self = { location: { origin: ORIGIN }, addEventListener: (type: string, handler: never) => handlers.set(type, handler), skipWaiting: async () => undefined, clients: { claim: async () => undefined, get: async (id: string) => (gone.has(id) ? undefined : { id }), matchAll: async () => openPages.map((id) => ({ id })) } };
  // Worked out at once: on a real thread a hash can outlast the simulated minute when the computer is busy.
  const crypto = { subtle: { digest: async (_name: string, data: ArrayBuffer) => createHash("sha256").update(new Uint8Array(data)).digest() } };
  class FakeRequest { constructor(readonly url: string) {} }
  let version = "v1";
  let built: Record<string, string> = STORED;
  const start = () => {
    const paths = Object.keys(STORED) as Path[];
    const source = serviceWorkerSource(version, paths, Object.fromEntries(paths.map((path) => [path, contentHash(built[path])])));
    new Function("self", "caches", "fetch", "Request", "Response", "crypto", source)(self, caches, fetchFile, FakeRequest, Response, crypto);
  };
  const install = async () => {
    start();
    for (const step of ["install", "activate"]) {
      const waits: Promise<unknown>[] = [];
      handlers.get(step)!({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
      await Promise.all(waits);
    }
    asked.length = 0;
  };
  await install();
  return {
    server,
    asked,
    gone,
    stores,
    restart: start,
    /** A newer version arrives on the server and its service worker takes over. */
    async update(name: string, files: Partial<typeof STORED>) {
      version = name;
      built = { ...built, ...files };
      Object.assign(server, files);
      await install();
    },
    /** What `client` gets for `path`, or "waiting" when nothing came within a minute. */
    async get(path: Path, client = "page 1") {
      let answer: Promise<Response> | undefined;
      handlers.get("fetch")!({ clientId: client, waitUntil: () => undefined, request: { method: "GET", url: ORIGIN + path, mode: "no-cors" }, respondWith: (promise: Promise<Response>) => { answer = promise; } });
      const outcome = Promise.race([answer!.then((response) => response.ok ? response.text() : `error ${response.status}`, () => "no connection"), new Promise<string>((resolve) => { setTimeout(() => resolve("waiting"), 60_000); })]);
      // Reading an answer takes real turns: they come between the seconds.
      for (let second = 0; second < 60; second += 1) {
        for (let turn = 0; turn < 4; turn += 1) await new Promise((resolve) => { setImmediate(resolve); });
        await vi.advanceTimersByTimeAsync(1000);
      }
      return outcome;
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the boolean engine on a connection that hangs", () => {
  it("comes whole from the store when the server does not answer at all", async () => {
    const sw = await worker();
    sw.server["/manifold.js"] = null;
    sw.server["/manifold.wasm"] = null;
    expect(await sw.get("/manifold.js")).toBe("js 1");
    expect(await sw.get("/manifold.wasm")).toBe("wasm 1");
  });

  it("takes the stored .wasm for a fresh .js that is this version's own", async () => {
    const sw = await worker();
    expect(await sw.get("/manifold.js")).toBe("js 1");
    sw.server["/manifold.wasm"] = null;
    expect(await sw.get("/manifold.wasm")).toBe("wasm 1");
  });

  it("waits for the .wasm that belongs to a newer .js", async () => {
    const sw = await worker();
    sw.server["/manifold.js"] = "js 2";
    sw.server["/manifold.wasm"] = null;
    expect(await sw.get("/manifold.js")).toBe("js 2");
    expect(await sw.get("/manifold.wasm")).toBe("waiting");
  });

  it("keeps to the stored .wasm once the .js came from the store, also when the server is back with a newer one", async () => {
    const sw = await worker();
    sw.server["/manifold.js"] = null;
    expect(await sw.get("/manifold.js")).toBe("js 1");
    sw.server["/manifold.js"] = "js 2";
    sw.server["/manifold.wasm"] = "wasm 2";
    expect(await sw.get("/manifold.wasm")).toBe("wasm 1");
    // Another page started later runs the newer pair.
    expect(await sw.get("/manifold.js", "page 2")).toBe("js 2");
    expect(await sw.get("/manifold.wasm", "page 2")).toBe("wasm 2");
  });

  it("waits as before when it does not know which .js the page runs", async () => {
    const sw = await worker();
    sw.server["/manifold.wasm"] = null;
    expect(await sw.get("/manifold.wasm")).toBe("waiting");
    // A browser that does not say which page asks.
    sw.server["/manifold.js"] = null;
    expect(await sw.get("/manifold.js", "")).toBe("waiting");
  });

  it("still knows it after the browser stopped the service worker and started it again", async () => {
    const sw = await worker();
    expect(await sw.get("/manifold.js", "page 1")).toBe("js 1");
    sw.server["/manifold.js"] = "js 2";
    expect(await sw.get("/manifold.js", "page 2")).toBe("js 2");
    sw.restart();
    sw.server["/manifold.wasm"] = null;
    expect(await sw.get("/manifold.wasm", "page 1")).toBe("wasm 1");
    expect(await sw.get("/manifold.wasm", "page 2")).toBe("waiting");
    // The stored .wasm of the older version stood in here, for the newer script.
    sw.server["/manifold.wasm"] = "down";
    expect(await sw.get("/manifold.wasm", "page 2")).toBe("error 503");
    sw.server["/manifold.wasm"] = "offline";
    expect(await sw.get("/manifold.wasm", "page 2")).toBe("no connection");
  });

  it("gives a page left open over an update the .wasm of its own .js, not the new version's", async () => {
    const sw = await worker();
    expect(await sw.get("/manifold.js", "old page")).toBe("js 1");
    await sw.update("v2", { "/manifold.js": "js 2", "/manifold.wasm": "wasm 2" });
    expect(await sw.get("/manifold.wasm", "old page")).toBe("wasm 1");
    expect(await sw.get("/manifold.js", "new page")).toBe("js 2");
    expect(await sw.get("/manifold.wasm", "new page")).toBe("wasm 2");
    sw.server["/manifold.js"] = "offline";
    sw.server["/manifold.wasm"] = "offline";
    expect(await sw.get("/manifold.wasm", "old page")).toBe("wasm 1");
    expect(await sw.get("/manifold.js", "offline page")).toBe("js 2");
    expect(await sw.get("/manifold.wasm", "offline page")).toBe("wasm 2");
  });

  it("knows the .js of a page that was there before the first service worker, and of none that came past a later one", async () => {
    const pages = ["first-page"];
    const sw = await worker({}, pages);
    pages.push("reloaded-page");
    await sw.update("v2", { "/manifold.js": "js 2", "/manifold.wasm": "wasm 2" });
    expect(await sw.get("/manifold.wasm", "first-page")).toBe("wasm 1");
    sw.server["/manifold.wasm"] = "wasm 3";
    expect(await sw.get("/manifold.wasm", "reloaded-page")).toBe("wasm 3");
  });

  it("gives a page left open over more updates than are kept no .wasm at all rather than a newer one", async () => {
    const sw = await worker();
    expect(await sw.get("/manifold.js", "old-page")).toBe("js 1");
    for (const n of [2, 3, 4]) await sw.update(`v${n}`, { "/manifold.js": `js ${n}`, "/manifold.wasm": `wasm ${n}` });
    expect(await sw.get("/manifold.wasm", "old-page")).toMatch(/^error|no connection/);
    expect(await sw.get("/manifold.js", "new-page")).toBe("js 4");
    expect(await sw.get("/manifold.wasm", "new-page")).toBe("wasm 4");
  });

  it("forgets the pages that are gone", async () => {
    const sw = await worker();
    const written = () => [...sw.stores.get("layerling-meta")!.keys()].filter((key) => key.includes("engine"));
    await sw.get("/manifold.js", "page-1");
    await sw.get("/manifold.js", "page-2");
    expect(written()).toHaveLength(2);
    sw.restart();
    sw.gone.add("page-1");
    await sw.get("/manifold.js", "page-3");
    expect(written().map((key) => key.split("/").pop())).toEqual(["page-2", "page-3"]);
  });

  it("never hands the stored .wasm to a newer .js, also when the connection breaks off or the server is down in between", async () => {
    const sw = await worker();
    sw.server["/manifold.js"] = "js 2";
    expect(await sw.get("/manifold.js")).toBe("js 2");
    sw.server["/manifold.wasm"] = "offline";
    expect(await sw.get("/manifold.wasm")).toBe("no connection");
    sw.server["/manifold.wasm"] = "down";
    expect(await sw.get("/manifold.wasm")).toBe("error 503");
    sw.server["/manifold.wasm"] = "wasm 2";
    expect(await sw.get("/manifold.wasm")).toBe("wasm 2");
  });

  it("still starts offline, whether or not it knows which .js the page runs", async () => {
    const sw = await worker();
    expect(await sw.get("/manifold.js")).toBe("js 1");
    sw.server["/manifold.js"] = "offline";
    sw.server["/manifold.wasm"] = "offline";
    expect(await sw.get("/manifold.wasm", "never seen")).toBe("wasm 1");
    sw.restart();
    expect(await sw.get("/manifold.wasm")).toBe("wasm 1");
    expect(await sw.get("/manifold.js", "page 2")).toBe("js 1");
    expect(await sw.get("/manifold.wasm", "page 2")).toBe("wasm 1");
  });

  it("still starts offline where a server in between had added something to the stored .js", async () => {
    const sw = await worker({ "/manifold.js": "js 1 and a line of the provider" });
    sw.server["/manifold.js"] = "offline";
    sw.server["/manifold.wasm"] = "offline";
    expect(await sw.get("/manifold.js")).toBe("js 1 and a line of the provider");
    expect(await sw.get("/manifold.wasm")).toBe("wasm 1");
  });

  it("starts where a proxy writes something new into the .js every time", async () => {
    const sw = await worker();
    let count = 0;
    sw.server["/manifold.js"] = () => `js 1 and nonce ${(count += 1)}`;
    expect(await sw.get("/manifold.js")).toBe("js 1 and nonce 1");
    expect(await sw.get("/manifold.wasm")).toBe("wasm 1");
    sw.restart();
    expect(await sw.get("/manifold.wasm")).toBe("wasm 1");
  });

  it("does not take a pair stored in the middle of a new version arriving on the server for one", async () => {
    // The new .js was there already, the new .wasm not yet.
    const sw = await worker({ "/manifold.js": "js 2" });
    sw.server["/manifold.wasm"] = "wasm 2";
    expect(await sw.get("/manifold.js")).toBe("js 2");
    expect(await sw.get("/manifold.wasm")).toBe("wasm 2");
  });

  it("asks for the .js first while the server answers, and leaves the Braille files as they were", async () => {
    const sw = await worker();
    expect(await sw.get("/manifold.js")).toBe("js 1");
    expect(await sw.get("/manifold.wasm")).toBe("wasm 1");
    // This version's own script: its .wasm lies in the store.
    expect(sw.asked).toEqual(["/manifold.js"]);
    sw.server["/manifold.js"] = "js 2";
    sw.server["/manifold.wasm"] = "wasm 2";
    expect(await sw.get("/manifold.js", "page 2")).toBe("js 2");
    expect(await sw.get("/manifold.wasm", "page 2")).toBe("wasm 2");
    sw.server["/liblouis/liblouis.wasm"] = null;
    expect(await sw.get("/liblouis/liblouis.wasm")).toBe("waiting");
  });
});
