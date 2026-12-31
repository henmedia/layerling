import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isEmbedded, isSchoolEmbed, parseEmbedParam, resetEmbedModeForTests } from "@/lib/embedMode";
import { showStartAddress } from "@/lib/startPageHistory";

type MockStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

type MockWindow = {
  location: { search: string; pathname: string; hash: string };
  parent: unknown;
  sessionStorage: MockStorage;
  history: {
    state: unknown;
    replaceState: (state: unknown, unused: string, url?: string | URL | null) => void;
  };
};

const originalWindow = (globalThis as { window?: unknown }).window;

function createStorage(initial?: Record<string, string>, throwing = false): MockStorage {
  const map = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    getItem(key) {
      if (throwing) throw new Error("storage blocked");
      return map.get(key) ?? null;
    },
    setItem(key, value) {
      if (throwing) throw new Error("storage blocked");
      map.set(key, value);
    },
    removeItem(key) {
      if (throwing) throw new Error("storage blocked");
      map.delete(key);
    },
  };
}

function installWindow(url: string, options?: { framed?: boolean; storage?: MockStorage }): MockWindow {
  const parsed = new URL(url, "https://layerling.com");
  const mock: MockWindow = {
    location: { search: parsed.search, pathname: parsed.pathname, hash: parsed.hash },
    parent: null,
    sessionStorage: options?.storage ?? createStorage(),
    history: {
      state: null,
      replaceState(state, _unused, nextUrl) {
        mock.history.state = state;
        if (nextUrl != null) {
          const next = new URL(String(nextUrl), "https://layerling.com");
          mock.location.pathname = next.pathname;
          mock.location.search = next.search;
          mock.location.hash = next.hash;
        }
      },
    },
  };
  mock.parent = options?.framed ? {} : mock;
  (globalThis as { window?: unknown }).window = mock;
  resetEmbedModeForTests();
  return mock;
}

afterEach(() => {
  resetEmbedModeForTests();
  if (originalWindow === undefined) {
    delete (globalThis as { window?: unknown }).window;
  } else {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

describe("embedMode query parsing and detection", () => {
  it("parses the embed query parameter values", () => {
    expect(parseEmbedParam("")).toBeNull();
    expect(parseEmbedParam("?editor=1")).toBeNull();
    expect(parseEmbedParam("?editor=1&embed=0")).toBeNull();
    expect(parseEmbedParam("?editor=1&embed=false")).toBeNull();
    expect(parseEmbedParam("?editor=1&embed")).toBe("embed");
    expect(parseEmbedParam("?editor=1&embed=1")).toBe("embed");
    expect(parseEmbedParam("?editor=1&embed=true")).toBe("embed");
    expect(parseEmbedParam("?editor=1&embed=school")).toBe("school");
    expect(parseEmbedParam("?editor=1&embed=SCHOOL")).toBe("school");
  });

  it("is off in a normal top-level browser tab", () => {
    installWindow("https://layerling.com/?editor=1");
    expect(isEmbedded()).toBe(false);
    expect(isSchoolEmbed()).toBe(false);
  });

  it("detects ?embed without hiding Facebook", () => {
    installWindow("https://layerling.com/?editor=1&embed");
    expect(isEmbedded()).toBe(true);
    expect(isSchoolEmbed()).toBe(false);
  });

  it("detects &embed=school and implies embedded mode", () => {
    installWindow("https://layerling.com/?editor=1&embed=school");
    expect(isEmbedded()).toBe(true);
    expect(isSchoolEmbed()).toBe(true);
  });

  it("treats a framed page as embedded even without ?embed", () => {
    installWindow("https://layerling.com/?editor=1", { framed: true });
    expect(isEmbedded()).toBe(true);
    expect(isSchoolEmbed()).toBe(false);
  });

  it("latches &embed=school at module load before showStartAddress() clears the URL, even without sessionStorage", async () => {
    const win = installWindow("https://layerling.com/?editor=1&embed=school", {
      framed: true,
      storage: createStorage(undefined, true),
    });
    vi.resetModules();
    const fresh = await import("@/lib/embedMode");

    showStartAddress();
    expect(win.location.pathname).toBe("/");
    expect(win.location.search).toBe("");

    expect(fresh.isSchoolEmbed()).toBe(true);
    expect(fresh.isEmbedded()).toBe(true);
  });

  it("survives a page reload after showStartAddress() via sessionStorage", () => {
    const storage = createStorage();
    const win = installWindow("https://layerling.com/?editor=1&embed=school", { framed: true, storage });
    expect(isSchoolEmbed()).toBe(true);

    showStartAddress();
    expect(win.location.search).toBe("");

    // Simulate a full page reload on "/" with the same tab's sessionStorage.
    resetEmbedModeForTests();
    expect(isSchoolEmbed()).toBe(true);
    expect(isEmbedded()).toBe(true);
  });

  it("survives a page reload for plain &embed in a non-framed tab via sessionStorage", () => {
    const storage = createStorage();
    installWindow("https://layerling.com/?editor=1&embed=1", { storage });
    expect(isEmbedded()).toBe(true);

    showStartAddress();
    resetEmbedModeForTests();
    expect(isEmbedded()).toBe(true);
    expect(isSchoolEmbed()).toBe(false);
  });

  it("clears a stored embed mode when explicitly opened with ?embed=0", () => {
    const storage = createStorage({ "layerling.embedMode": "school" });
    installWindow("https://layerling.com/?editor=1&embed=0", { storage });
    expect(isEmbedded()).toBe(false);
    expect(isSchoolEmbed()).toBe(false);
    expect(storage.getItem("layerling.embedMode")).toBeNull();
  });
});

describe("embedMode UI wiring", () => {
  const src = resolve("apps/web/src/components");

  it("InstallAppHint suppresses the install banner when embedded", () => {
    const code = readFileSync(resolve(src, "InstallAppHint.tsx"), "utf8");
    expect(code).toContain("@/lib/embedMode");
    expect(code).toContain("isEmbedded()");
  });

  it("ServiceWorkerRegistration keeps registering the SW and gates only the offline-ready card on isEmbedded()", () => {
    const code = readFileSync(resolve(src, "ServiceWorkerRegistration.tsx"), "utf8");
    expect(code).toContain("@/lib/embedMode");
    expect(code).toContain("registerAndWatchOfflineReady");
    expect(code).toMatch(/!isEmbedded\(\)[^\n]*setReadyShown\(true\)/);
  });

  it("AppFooter gates only the Facebook link on isSchoolEmbed() and leaves all other footer links independent", () => {
    const code = readFileSync(resolve(src, "AppFooter.tsx"), "utf8");
    expect(code).toContain("isSchoolEmbed()");
    expect(code).toMatch(/!hideFacebook\s*\?\s*\(\s*<a href=\{FACEBOOK_GROUP_URL\}/);
    expect(code.match(/\bhideFacebook\b/g)).toHaveLength(2);
  });
});
