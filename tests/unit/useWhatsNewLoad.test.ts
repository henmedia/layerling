// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SHOW_WHATS_NEW_EVENT, useWhatsNew, useWhatsNewEntries, type WhatsNewEntries, type WhatsNewView } from "@/lib/useWhatsNew";
import { latestWhatsNew, loadWhatsNew, whatsNewSince } from "@/lib/whatsNew";
import { WHATS_NEW } from "@/lib/whatsNewEntries";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The list of updates is fetched when it is needed instead of riding along in the first load of the start page and
// the editor: what the start page shows has to stay the same as when the entries were there from the start.
let root: Root | null = null;
let container: HTMLDivElement | null = null;
let seen: WhatsNewView | null = null;

function Probe({ current }: { current: string }) {
  seen = useWhatsNew(current).view;
  return null;
}

async function mount(current: string) {
  container = document.createElement("div");
  root = createRoot(container);
  await act(async () => {
    root!.render(createElement(Probe, { current }));
  });
  await act(async () => {
    await loadWhatsNew();
  });
}

beforeEach(() => {
  window.localStorage.clear();
  seen = null;
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container = null;
});

describe("useWhatsNew with the entries fetched on demand", () => {
  it("loads the same entries the module holds", async () => {
    expect(await loadWhatsNew()).toBe(WHATS_NEW);
  });

  it("shows what came since the last visit, as before", async () => {
    const versions = WHATS_NEW.map((entry) => entry.version);
    const current = versions[0]!;
    const from = versions[Math.min(3, versions.length - 1)]!;
    window.localStorage.setItem("layerling.lastSeenVersion", from);
    await mount(current);
    expect(seen).toEqual({ entries: whatsNewSince(from, current, WHATS_NEW), from });
    expect(window.localStorage.getItem("layerling.lastSeenVersion")).toBe(from);
  });

  it("remembers the version when nothing new came, and tells a first visitor nothing", async () => {
    window.localStorage.setItem("layerling.lastSeenVersion", "0.0.1");
    await mount("0.0.2");
    expect(seen).toBeNull();
    expect(window.localStorage.getItem("layerling.lastSeenVersion")).toBe("0.0.2");
    act(() => root?.unmount());
    window.localStorage.clear();
    await mount(WHATS_NEW[0]!.version);
    expect(seen).toBeNull();
    expect(window.localStorage.getItem("layerling.lastSeenVersion")).toBe(WHATS_NEW[0]!.version);
  });

  it("opened by hand lists the latest versions", async () => {
    const current = WHATS_NEW[0]!.version;
    window.localStorage.setItem("layerling.lastSeenVersion", current);
    await mount(current);
    expect(seen).toBeNull();
    await act(async () => {
      window.dispatchEvent(new Event(SHOW_WHATS_NEW_EVENT));
      await loadWhatsNew();
    });
    expect(seen).toEqual({ entries: latestWhatsNew(current, WHATS_NEW), from: null });
  });

  it("follows a newer version with the entries since the last visit", async () => {
    const versions = WHATS_NEW.map((entry) => entry.version);
    const from = versions[Math.min(4, versions.length - 1)]!;
    window.localStorage.setItem("layerling.lastSeenVersion", from);
    await mount(versions[2]!);
    expect(seen?.entries.map((entry) => entry.version)).toEqual(whatsNewSince(from, versions[2]!, WHATS_NEW).map((entry) => entry.version));
    await act(async () => {
      root!.render(createElement(Probe, { current: versions[0]! }));
    });
    await act(async () => {
      await loadWhatsNew();
    });
    expect(seen).toEqual({ entries: whatsNewSince(from, versions[0]!, WHATS_NEW), from });
  });

  it("gives the entries on the first draw once they were fetched", async () => {
    await loadWhatsNew();
    let first: WhatsNewEntries | null = null;
    function Entries() {
      const state = useWhatsNewEntries();
      first ??= state;
      return null;
    }
    container = document.createElement("div");
    root = createRoot(container);
    act(() => {
      root!.render(createElement(Entries));
    });
    expect(first).toEqual({ all: WHATS_NEW, status: "ready" });
  });
});
