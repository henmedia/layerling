// @vitest-environment jsdom
import { act, createElement, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SETTINGS_SEARCH_ATTRIBUTES } from "@/lib/settingsSearch";
import { useTouchSecondTap } from "@/lib/touchSecondTap";
import { useAnnouncements } from "@/lib/useAnnouncements";
import { useSettingsSearch } from "@/lib/useSettingsSearch";
import { visibleWorkArea } from "@/lib/visibleWorkArea";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = "";
  window.localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("audit gp22-05: visibleWorkArea", () => {
  it("subtracts left camera-controls and right shape-inspector while ignoring hidden or outside panels", () => {
    expect(visibleWorkArea(null, 800, 600)).toEqual({ left: 0, right: 800, top: 0, bottom: 600 });

    const root = document.createElement("div");
    const cam = document.createElement("div");
    cam.className = "camera-controls";
    const inspector = document.createElement("div");
    inspector.className = "shape-inspector";
    const hidden = document.createElement("div");
    hidden.className = "shape-inspector";
    document.body.append(root, cam, inspector, hidden);

    root.getBoundingClientRect = () => ({ left: 100, right: 900, top: 50, bottom: 650, width: 800, height: 600, x: 100, y: 50, toJSON: () => ({}) });
    cam.getBoundingClientRect = () => ({ left: 100, right: 160, top: 60, bottom: 300, width: 60, height: 240, x: 100, y: 60, toJSON: () => ({}) });
    inspector.getBoundingClientRect = () => ({ left: 650, right: 900, top: 50, bottom: 650, width: 250, height: 600, x: 650, y: 50, toJSON: () => ({}) });
    hidden.getBoundingClientRect = () => ({ left: 550, right: 550, top: 50, bottom: 650, width: 0, height: 600, x: 550, y: 50, toJSON: () => ({}) });

    expect(visibleWorkArea(root, 800, 600)).toEqual({ left: 60, right: 550, top: 0, bottom: 600 });
  });
});

describe("audit gp22-05: touchSecondTap", () => {
  it("arms on first touch tap, accepts second tap on same key, and expires after waitMs", async () => {
    vi.useFakeTimers();
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    let latest!: ReturnType<typeof useTouchSecondTap>;
    function Probe() {
      latest = useTouchSecondTap(500);
      return null;
    }

    await act(async () => {
      root.render(createElement(Probe));
    });

    // Default pointer is mouse: passes immediately.
    let result = false;
    await act(async () => {
      result = latest.accept("w");
    });
    expect(result).toBe(true);
    expect(latest.armed).toBeNull();

    // Switch to touch via pointerdown event listened to by pointerReach.
    window.dispatchEvent(Object.assign(new Event("pointerdown"), { pointerType: "touch" }));
    await act(async () => {
      result = latest.accept("w");
    });
    expect(result).toBe(false);
    expect(latest.armed).toBe("w");

    // Second tap on same key accepts and disarms.
    await act(async () => {
      result = latest.accept("w");
    });
    expect(result).toBe(true);
    expect(latest.armed).toBeNull();

    // Re-arm and expire via timer.
    await act(async () => {
      result = latest.accept("h");
    });
    expect(result).toBe(false);
    expect(latest.armed).toBe("h");
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(latest.armed).toBeNull();

    await act(async () => {
      root.unmount();
    });
  });
});

describe("audit gp22-05: useSettingsSearch", () => {
  it("filters matching rows, reports counts and noHits, and clears when query is emptied", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    let latest!: ReturnType<typeof useSettingsSearch>;

    function Probe({ query }: { query: string }) {
      const api = useSettingsSearch(query);
      latest = api;
      return createElement(
        "div",
        { ref: api.bodyRef },
        createElement(
          "section",
          { "data-settings-section": "general" },
          createElement("div", { className: "workspace-section-heading" }, createElement("strong", null, "General")),
          createElement("label", { id: "row-grid" }, "Snap grid spacing"),
          createElement("label", { id: "row-theme" }, "Color theme"),
        ),
      );
    }

    await act(async () => {
      root.render(createElement(Probe, { query: "grid" }));
    });
    expect(latest.searching).toBe(true);
    expect(latest.noHits).toBe(false);
    expect(latest.counts.general).toBe(1);
    expect(host.querySelector("#row-grid")?.hasAttribute(SETTINGS_SEARCH_ATTRIBUTES.hit)).toBe(true);
    expect(host.querySelector("#row-theme")?.hasAttribute(SETTINGS_SEARCH_ATTRIBUTES.hidden)).toBe(true);

    await act(async () => {
      root.render(createElement(Probe, { query: "zzzznotfound" }));
    });
    expect(latest.noHits).toBe(true);

    await act(async () => {
      root.render(createElement(Probe, { query: "" }));
    });
    expect(latest.searching).toBe(false);
    expect(host.querySelector("#row-theme")?.hasAttribute(SETTINGS_SEARCH_ATTRIBUTES.hidden)).toBe(false);

    await act(async () => {
      root.unmount();
    });
  });
});

describe("audit gp22-05: useAnnouncements", () => {
  it("closes an active announcement, persists to localStorage, and allows reopening", async () => {
    const announcement = {
      id: "test-notice-1",
      from: "2020-01-01T00:00:00Z",
      until: "2030-01-01T00:00:00Z",
      title: { en: "Maintenance" },
      text: { en: "Details" },
    };
    const announcementsMod = await import("@/lib/announcements");
    vi.spyOn(announcementsMod, "bundledAnnouncementList").mockResolvedValue([announcement]);
    vi.spyOn(announcementsMod, "fetchAnnouncements").mockResolvedValue(null);

    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    let latest!: ReturnType<typeof useAnnouncements>;

    function Probe() {
      latest = useAnnouncements();
      useEffect(() => undefined, []);
      return null;
    }

    await act(async () => {
      root.render(createElement(Probe));
    });
    expect(latest.shown?.id).toBe("test-notice-1");
    expect(latest.closedButActive).toBe(false);

    await act(async () => {
      latest.close();
    });
    expect(latest.shown).toBeNull();
    expect(latest.closedButActive).toBe(true);
    expect(JSON.parse(window.localStorage.getItem("layerling.announcementsClosed") ?? "[]")).toEqual(["test-notice-1"]);

    await act(async () => {
      latest.reopen();
    });
    expect(latest.shown?.id).toBe("test-notice-1");
    expect(latest.reopened).toBe(true);

    await act(async () => {
      root.unmount();
    });
  });
});
