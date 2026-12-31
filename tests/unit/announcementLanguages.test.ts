// @vitest-environment jsdom
import { createElement, act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseAnnouncements } from "@/lib/announcements";
import { setLanguage } from "@/lib/i18n";

const window_ = { from: "2026-12-01T00:00:00+01:00", until: "2099-01-01T00:00:00+01:00" };
const everyone = { id: "everyone", ...window_, title: { en: "All" }, text: { en: "All" } };
const german = { id: "german", ...window_, languages: ["de"], title: { de: "Nur Deutsch" }, text: { de: "Text" } };

vi.mock("@/lib/announcements", async (original) => {
  const actual = await original<typeof import("@/lib/announcements")>();
  return {
    ...actual,
    bundledAnnouncementList: async () => actual.parseAnnouncements({ announcements: [everyone, german] }),
    fetchAnnouncements: async () => null,
  };
});

describe("announcements for some languages only", () => {
  it("read without English, which keeps them out of older copies, and need their own language", () => {
    const [read] = parseAnnouncements({ announcements: [german] });
    expect([read.languages, read.title.de]).toEqual([["de"], "Nur Deutsch"]);
    expect(parseAnnouncements({ announcements: [{ ...german, title: { en: "x" } }] })).toEqual([]);
    expect(parseAnnouncements({ announcements: [{ ...german, languages: ["xx"] }] })).toEqual([]);
    expect(parseAnnouncements({ announcements: [{ ...german, languages: undefined }] })).toEqual([]);
  });

  describe("on the start page", () => {
    let root: Root;
    let latest: ReturnType<typeof import("@/lib/useAnnouncements").useAnnouncements>;
    beforeEach(async () => {
      (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
      window.localStorage.clear();
      const { useAnnouncements } = await import("@/lib/useAnnouncements");
      function Page() {
        latest = useAnnouncements();
        return null;
      }
      root = createRoot(document.createElement("div"));
      await act(async () => root.render(createElement(Page)));
      await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    });
    afterEach(async () => {
      await act(async () => root.unmount());
      await act(async () => setLanguage("en"));
    });

    it("stand beside the other one, in their language alone, and hide and come back on their own", async () => {
      await act(async () => setLanguage("en"));
      expect([latest.shown?.id, latest.extras.length]).toEqual(["everyone", 0]);
      await act(async () => setLanguage("de"));
      expect([latest.shown?.id, latest.extras.map((extra) => extra.announcement.id)]).toEqual(["everyone", ["german"]]);
      await act(async () => latest.extras[0].close());
      expect([latest.shown?.id, latest.extras.length, latest.closedButActive]).toEqual(["everyone", 0, true]);
      await act(async () => latest.reopen());
      expect([latest.extras.length, latest.closedButActive]).toEqual([1, false]);
      // The card nobody had closed does not pull the page down to itself.
      expect([latest.extras[0].reopened, latest.reopened]).toEqual([true, false]);
    });
  });
});
