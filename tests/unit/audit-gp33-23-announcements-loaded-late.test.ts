// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as announcements from "@/lib/announcements";
import { useAnnouncements } from "@/lib/useAnnouncements";

/*
 * Audit gp33-23: the built-in announcements, with every text in every language, were a good part of what the start page
 * loads first (39 KB packed). They come in a file of their own, after the page is there.
 */

const notice = (id: string): announcements.Announcement => ({
  id, from: "2020-01-01T00:00:00Z", until: "2100-01-01T00:00:00Z", title: { en: id }, text: { en: "Text" },
});

let root: Root;
/** The id shown by every render, in turn. */
let shown: (string | null)[];

function Probe() {
  shown.push(useAnnouncements().shown?.id ?? null);
  return null;
}
const open = () => act(async () => { root.render(createElement(Probe)); });
const last = () => shown[shown.length - 1];

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  window.localStorage.clear();
  shown = [];
  root = createRoot(document.createElement("div"));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("the built-in announcements load on their own (audit gp33-23)", () => {
  it("no part of the program takes the file in with the page", () => {
    for (const file of ["announcements.ts", "useAnnouncements.ts"]) {
      expect(readFileSync(join(process.cwd(), "apps/web/src/lib", file), "utf8")).not.toMatch(/^import[^;]*announcements\.json/m);
    }
  });

  it("keeps the live list when it was there first", async () => {
    let builtIn!: (list: announcements.Announcement[]) => void;
    vi.spyOn(announcements, "bundledAnnouncementList").mockReturnValue(new Promise((resolve) => { builtIn = resolve; }));
    vi.spyOn(announcements, "fetchAnnouncements").mockResolvedValue([notice("live")]);
    await open();
    expect(last()).toBe("live");
    await act(async () => builtIn([notice("built in")]));
    expect(last()).toBe("live");
    expect(shown).not.toContain("built in");
  });

  it("never shows one that was closed here, not for a single picture", async () => {
    window.localStorage.setItem("layerling.announcementsClosed", JSON.stringify(["closed"]));
    vi.spyOn(announcements, "bundledAnnouncementList").mockResolvedValue([notice("closed")]);
    vi.spyOn(announcements, "fetchAnnouncements").mockResolvedValue([notice("closed")]);
    await open();
    expect(shown.length).toBeGreaterThan(1);
    expect(shown.every((id) => id === null)).toBe(true);
  });

  it("shows nothing while the file does not load, and asks again later and when the connection is back", async () => {
    const load = vi.spyOn(announcements, "bundledAnnouncementList").mockRejectedValue(new Error("Loading chunk failed"));
    vi.spyOn(announcements, "fetchAnnouncements").mockResolvedValue(null);
    await open();
    expect(last()).toBeNull();
    expect(load).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
    expect(load).toHaveBeenCalledTimes(2);
    load.mockResolvedValue([notice("built in")]);
    await act(async () => { window.dispatchEvent(new Event("online")); });
    expect(load).toHaveBeenCalledTimes(3);
    expect(last()).toBe("built in");
    // There now: nothing asks any more.
    await act(async () => { window.dispatchEvent(new Event("online")); await vi.advanceTimersByTimeAsync(120_000); });
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("does not ask while there is no connection, and asks when it is back", async () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const load = vi.spyOn(announcements, "bundledAnnouncementList").mockRejectedValue(new Error("Loading chunk failed"));
    vi.spyOn(announcements, "fetchAnnouncements").mockResolvedValue(null);
    await open();
    await act(async () => { await vi.advanceTimersByTimeAsync(600_000); });
    expect(load).toHaveBeenCalledTimes(1);
    online.mockReturnValue(true);
    load.mockResolvedValue([notice("built in")]);
    await act(async () => { window.dispatchEvent(new Event("online")); });
    expect(load).toHaveBeenCalledTimes(2);
    expect(last()).toBe("built in");
  });

  it.each([["a live list has come", "live"], ["the page is left", null]])("asks no more once %s", async (_, live) => {
    const load = vi.spyOn(announcements, "bundledAnnouncementList").mockRejectedValue(new Error("Loading chunk failed"));
    vi.spyOn(announcements, "fetchAnnouncements").mockResolvedValue(live ? [notice(live)] : null);
    await open();
    expect(last()).toBe(live);
    if (!live) await act(async () => { root.render(null); });
    // At once, not only when the time is up.
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => { window.dispatchEvent(new Event("online")); await vi.advanceTimersByTimeAsync(120_000); });
    expect(load).toHaveBeenCalledTimes(1);
  });
});
