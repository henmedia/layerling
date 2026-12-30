// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TabPresenceNotice } from "@/components/TabPresenceNotice";
import {
  META_CACHE,
  VERSIONS_KEY,
  releaseOfflineCopy,
  resetOfflineCopyReleaseForTests,
} from "@/lib/offlineCopyRelease";

const ORIGIN = "https://layerling.test";

class FakeBroadcastChannel {
  static instances: FakeBroadcastChannel[] = [];
  name: string;
  onmessage: ((event: MessageEvent) => void) | null = null;
  closed = false;

  constructor(name: string) {
    this.name = name;
    FakeBroadcastChannel.instances.push(this);
  }

  postMessage(data: unknown) {
    if (this.closed) return;
    for (const peer of FakeBroadcastChannel.instances) {
      if (peer === this || peer.closed || peer.name !== this.name) continue;
      peer.onmessage?.(new MessageEvent("message", { data }));
    }
  }

  close() {
    this.closed = true;
  }
}

function createFakeCaches(initial: Record<string, Record<string, string>>) {
  const stores = new Map<string, Map<string, string>>();
  for (const [name, entries] of Object.entries(initial)) {
    stores.set(name, new Map(Object.entries(entries)));
  }
  const cacheFor = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      async match(key: string | { url: string }) {
        const path = typeof key === "string" ? key : new URL(key.url).pathname + new URL(key.url).search;
        return store.has(path) ? new Response(store.get(path)) : undefined;
      },
      async put(key: string, response: Response) {
        store.set(key, await response.text());
      },
      async keys() {
        return [...store.keys()].map((path) => ({ url: ORIGIN + path }));
      },
      async delete(request: string | { url: string }) {
        const path = typeof request === "string" ? request : request.url.slice(ORIGIN.length);
        return store.delete(path);
      },
    };
  };
  return {
    stores,
    caches: {
      open: async (name: string) => cacheFor(name),
      keys: async () => [...stores.keys()],
      delete: async (name: string) => stores.delete(name),
    },
  };
}

describe("audit gp43-03: stage 2 protects open peer tab's older version cache", () => {
  const roots: Root[] = [];
  const hosts: HTMLElement[] = [];

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
    FakeBroadcastChannel.instances = [];
    resetOfflineCopyReleaseForTests();
    // Simulate Tab B running v2 scripts in document.scripts.
    document.head.innerHTML = "";
    const s = document.createElement("script");
    s.setAttribute("src", "/_next/static/chunks/app-v2.js");
    document.head.appendChild(s);
  });

  afterEach(() => {
    vi.useRealTimers();
    while (roots.length) {
      const r = roots.pop()!;
      act(() => r.unmount());
    }
    while (hosts.length) hosts.pop()!.remove();
    document.head.innerHTML = "";
    FakeBroadcastChannel.instances = [];
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("keeps v1 cache (and its lazy CAD worker chunks) when Tab B on v2 hits quota while Tab A on v1 is open, still clearing unused v0", async () => {
    vi.useFakeTimers();
    const fake = createFakeCaches({
      [META_CACHE]: { [VERSIONS_KEY]: JSON.stringify(["layerling-v0", "layerling-v1", "layerling-v2"]) },
      "layerling-v0": { "/_next/static/chunks/app-v0.js": "v0" },
      "layerling-v1": {
        "/_next/static/chunks/app-v1.js": "v1",
        "/_next/static/chunks/cad-worker-v1.js": "lazy-cad-worker-v1",
      },
      "layerling-v2": {
        "/_next/static/chunks/app-v2.js": "v2",
        "/_next/static/chunks/cad-worker-v2.js": "lazy-cad-worker-v2",
      },
    });
    vi.stubGlobal("caches", fake.caches);

    // Mount Tab B's TabPresenceNotice on v2.
    const host = document.createElement("div");
    document.body.appendChild(host);
    hosts.push(host);
    const root = createRoot(host);
    roots.push(root);
    act(() => root.render(createElement(TabPresenceNotice, { version: "1.219.0", projectId: "p-b" })));

    // Tab A (open on v1) announces itself over BroadcastChannel with its loaded script.
    const tabAChannel = new FakeBroadcastChannel("layerling-tabs");
    act(() => {
      tabAChannel.postMessage({
        kind: "here",
        tabId: "tab-a-v1",
        version: "1.218.0",
        projectId: "p-a",
        startedAt: 1000,
        scripts: ["/_next/static/chunks/app-v1.js"],
      });
    });

    // Tab B hits 300 MB quota and runs Stage 2.
    const res = await releaseOfflineCopy(2);
    expect(res).toMatchObject({ stage: 2, released: true, entries: 1, cachesCleared: 1 });
    // Unused v0 was freed.
    expect(fake.stores.get("layerling-v0")?.size).toBe(0);
    // Tab A's v1 cache and its lazy CAD worker chunk stayed intact (Discussion #88)!
    expect(fake.stores.get("layerling-v1")?.get("/_next/static/chunks/cad-worker-v1.js")).toBe("lazy-cad-worker-v1");
    // Newest v2 cache stayed intact.
    expect(fake.stores.get("layerling-v2")?.size).toBe(2);

    // Once Tab A closes (bye), a later Stage 2 (after cooldown) is allowed to free v1 too.
    act(() => {
      tabAChannel.postMessage({ kind: "bye", tabId: "tab-a-v1" });
    });
    await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
    const resAfterClose = await releaseOfflineCopy(2);
    expect(resAfterClose).toMatchObject({ stage: 2, released: true, entries: 2, cachesCleared: 1 });
    expect(fake.stores.get("layerling-v1")?.size).toBe(0);
  });

  it("also spares older caches when an older peer tab from before script announcements is open on a different version", async () => {
    const fake = createFakeCaches({
      [META_CACHE]: { [VERSIONS_KEY]: JSON.stringify(["layerling-v1", "layerling-v2"]) },
      "layerling-v1": {
        "/_next/static/chunks/app-v1.js": "v1",
        "/_next/static/chunks/cad-worker-v1.js": "lazy-cad-worker-v1",
      },
      "layerling-v2": { "/_next/static/chunks/app-v2.js": "v2" },
    });
    vi.stubGlobal("caches", fake.caches);

    const host = document.createElement("div");
    document.body.appendChild(host);
    hosts.push(host);
    const root = createRoot(host);
    roots.push(root);
    act(() => root.render(createElement(TabPresenceNotice, { version: "1.219.0", projectId: "p-b" })));

    // Older tab (e.g. 1.218.0) sends standard TabPresenceMessage without `scripts`.
    const tabAChannel = new FakeBroadcastChannel("layerling-tabs");
    act(() => {
      tabAChannel.postMessage({
        kind: "here",
        tabId: "tab-a-1218",
        version: "1.218.0",
        projectId: "p-a",
        startedAt: 1000,
      });
    });

    const res = await releaseOfflineCopy(2);
    expect(res.released).toBe(false);
    expect(fake.stores.get("layerling-v1")?.get("/_next/static/chunks/cad-worker-v1.js")).toBe("lazy-cad-worker-v1");
  });
});
