import { describe, expect, it } from "vitest";
import {
  activeAnnouncements,
  announcementClock,
  announcementInlines,
  announcementsFileUrl,
  bundledAnnouncementList,
  fetchAnnouncements,
  isDismissibleAt,
  parseAnnouncements,
} from "@/lib/announcements";
import bundledFile from "@/lib/announcements.json";
import { LANGUAGES } from "@/lib/languages";
import { whatsNewBlocks } from "@/lib/whatsNew";

const entry = (id: string, from: string, until: string) => ({
  id,
  from,
  until,
  title: { en: `${id} title`, de: `${id} Titel` },
  text: { en: `${id} text`, de: `${id} Text` },
});

describe("parseAnnouncements", () => {
  it("keeps complete entries and drops broken ones", () => {
    const list = parseAnnouncements({
      announcements: [
        entry("ok", "2026-11-13T00:00:00+01:00", "2026-11-23T00:00:00+01:00"),
        entry("", "2026-11-13T00:00:00+01:00", "2026-11-23T00:00:00+01:00"),
        entry("backwards", "2026-11-23T00:00:00+01:00", "2026-11-13T00:00:00+01:00"),
        entry("no-date", "soon", "2026-11-23T00:00:00+01:00"),
        { ...entry("no-english", "2026-11-13T00:00:00+01:00", "2026-11-23T00:00:00+01:00"), title: { de: "nur deutsch" } },
        "rubbish",
      ],
    });
    expect(list.map((item) => item.id)).toEqual(["ok"]);
  });

  it("reads nothing out of a file that is not a list", () => {
    expect(parseAnnouncements(null)).toEqual([]);
    expect(parseAnnouncements({ announcements: "x" })).toEqual([]);
  });

  it("keeps dismissible: false when set, and omits it otherwise", () => {
    const list = parseAnnouncements({
      announcements: [
        { ...entry("sticky", "2026-12-22T00:00:00+01:00", "2027-01-01T00:00:00+01:00"), dismissible: false },
        { ...entry("normal", "2026-12-22T00:00:00+01:00", "2027-01-01T00:00:00+01:00"), dismissible: true },
      ],
    });
    expect(list[0].dismissible).toBe(false);
    expect(list[1]).not.toHaveProperty("dismissible");
  });

  it("keeps the day from which a fixed one can be hidden, and drops one that is no date or not needed", () => {
    const fixed = { ...entry("fixed", "2026-12-22T00:00:00+01:00", "2027-01-01T00:00:00+01:00"), dismissible: false };
    const list = parseAnnouncements({
      announcements: [
        { ...fixed, dismissibleFrom: "2026-12-26T00:00:00+01:00" },
        { ...fixed, dismissibleFrom: "soon" },
        { ...fixed, dismissible: true, dismissibleFrom: "2026-12-26T00:00:00+01:00" },
      ],
    });
    expect(list.map((item) => item.dismissibleFrom)).toEqual(["2026-12-26T00:00:00+01:00", undefined, undefined]);
    const before = Date.parse("2026-12-25T23:59:59+01:00");
    const from = Date.parse("2026-12-26T00:00:00+01:00");
    expect(list.map((item) => isDismissibleAt(item, before))).toEqual([false, false, true]);
    expect(list.map((item) => isDismissibleAt(item, from))).toEqual([true, false, true]);
  });

  it("a day from which a built-in one can be hidden lies within its window, and stays fixed for older copies", () => {
    for (const item of bundledFile.announcements as { from: string; until: string; dismissible?: boolean; dismissibleFrom?: string }[]) {
      if (!item.dismissibleFrom) continue;
      expect(item.dismissible).toBe(false);
      expect(Date.parse(item.dismissibleFrom)).toBeGreaterThan(Date.parse(item.from));
      expect(Date.parse(item.dismissibleFrom)).toBeLessThan(Date.parse(item.until));
    }
  });
});

describe("announcement pictures", () => {
  const withImage = (image: unknown) => parseAnnouncements({
    announcements: [{ ...entry("pic", "2026-12-11T00:00:00+01:00", "2026-12-22T00:00:00+01:00"), image }],
  })[0];

  it("keeps a picture from the site's own announcement folder, with its link and size", () => {
    const announcement = withImage({ src: "/assets/announcements/talk.webp", href: "https://www.youtube.com/watch?v=x", width: 960, height: 540, alt: { en: "Two people" } });
    expect(announcement.image).toEqual({ src: "/assets/announcements/talk.webp", href: "https://www.youtube.com/watch?v=x", width: 960, height: 540, alt: { en: "Two people" } });
  });

  it("supports side layout, frameless cutouts, captions, and local announcement file downloads", () => {
    const announcement = withImage({
      src: "/assets/announcements/scene.webp",
      href: "/assets/announcements/scene.lyl",
      width: 600,
      height: 600,
      layout: "side",
      frameless: true,
      caption: { en: "Built with layerling — [Download .lyl](/assets/announcements/scene.lyl)" },
    });
    expect(announcement.image).toEqual({
      src: "/assets/announcements/scene.webp",
      href: "/assets/announcements/scene.lyl",
      width: 600,
      height: 600,
      layout: "side",
      frameless: true,
      caption: { en: "Built with layerling — [Download .lyl](/assets/announcements/scene.lyl)" },
    });
  });

  it("drops pictures from other places and links that are not web addresses", () => {
    expect(withImage({ src: "https://tracker.example/pixel.png" }).image).toBeUndefined();
    expect(withImage({ src: "/assets/announcements/../secret.png" }).image).toBeUndefined();
    expect(withImage({ src: "/assets/other/talk.webp" }).image).toBeUndefined();
    expect(withImage({ src: "/assets/announcements/talk.webp", href: "javascript:alert(1)" }).image).toEqual({ src: "/assets/announcements/talk.webp", width: 16, height: 9 });
  });

  it("leaves an announcement without a picture as it was", () => {
    expect(withImage(undefined)).not.toHaveProperty("image");
  });

  it("names only pictures that exist in the built-in list", async () => {
    const { existsSync } = await import("node:fs");
    const { join } = await import("node:path");
    for (const announcement of await bundledAnnouncementList()) {
      if (announcement.image) expect(existsSync(join(process.cwd(), "apps/web/public", announcement.image.src))).toBe(true);
    }
  });
});

describe("activeAnnouncements", () => {
  const list = parseAnnouncements({
    announcements: [
      entry("break", "2026-11-13T00:00:00+01:00", "2026-11-23T00:00:00+01:00"),
      entry("later", "2026-11-20T00:00:00+01:00", "2026-11-21T00:00:00+01:00"),
    ],
  });

  it("shows one only inside its window, the end not included", () => {
    expect(activeAnnouncements(list, Date.parse("2026-11-12T23:59:59+01:00"))).toEqual([]);
    expect(activeAnnouncements(list, Date.parse("2026-11-13T00:00:00+01:00")).map((a) => a.id)).toEqual(["break"]);
    expect(activeAnnouncements(list, Date.parse("2026-11-22T23:59:59+01:00")).map((a) => a.id)).toEqual(["break"]);
    expect(activeAnnouncements(list, Date.parse("2026-11-23T00:00:00+01:00"))).toEqual([]);
  });

  it("puts the one that started last first", () => {
    expect(activeAnnouncements(list, Date.parse("2026-11-20T12:00:00+01:00")).map((a) => a.id)).toEqual(["later", "break"]);
  });
});

describe("announcementInlines", () => {
  it("turns web addresses, local announcement files, and the support page into links and leaves the rest as text", () => {
    expect(announcementInlines("Ask in the [Discussions](https://github.com/x/y/discussions), [download](/assets/announcements/scene.lyl) or [support](support)!")).toEqual([
      { kind: "text", text: "Ask in the " },
      { kind: "link", label: "Discussions", href: "https://github.com/x/y/discussions" },
      { kind: "text", text: ", " },
      { kind: "link", label: "download", href: "/assets/announcements/scene.lyl" },
      { kind: "text", text: " or " },
      { kind: "link", label: "support", href: "support" },
      { kind: "text", text: "!" },
    ]);
  });

  it("does not make a link of anything else", () => {
    expect(announcementInlines("[click](javascript:alert(1)) and [x](http://plain)")).toEqual([
      { kind: "text", text: "[click](javascript:alert(1)) and [x](http://plain)" },
    ]);
  });
});

describe("announcementsFileUrl and fetchAnnouncements", () => {
  it("reads the list from the main branch on GitHub, and not at all elsewhere", () => {
    expect(announcementsFileUrl("https://github.com/henmedia/layerling")).toBe(
      "https://raw.githubusercontent.com/henmedia/layerling/main/apps/web/src/lib/announcements.json",
    );
    expect(announcementsFileUrl("https://gitlab.com/someone/layerling")).toBeNull();
  });

  it("gives the live list, or null when it cannot be had", async () => {
    const body = { announcements: [entry("live", "2026-11-13T00:00:00+01:00", "2026-11-23T00:00:00+01:00")] };
    const ok = (async () => ({ ok: true, json: async () => body }) as Response) as unknown as typeof fetch;
    const missing = (async () => ({ ok: false, json: async () => ({}) }) as Response) as unknown as typeof fetch;
    const offline = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    const source = "https://github.com/henmedia/layerling";
    expect((await fetchAnnouncements({ fetchFn: ok, sourceCodeUrl: source }))?.map((a) => a.id)).toEqual(["live"]);
    expect(await fetchAnnouncements({ fetchFn: missing, sourceCodeUrl: source })).toBeNull();
    expect(await fetchAnnouncements({ fetchFn: offline, sourceCodeUrl: source })).toBeNull();
  });
});

describe("announcementClock", () => {
  it("takes a day or a moment from the address, and the real time otherwise", () => {
    const now = Date.parse("2026-11-12T18:00:00+01:00");
    expect(announcementClock("", now)).toBe(now);
    expect(announcementClock("?announcementAt=nonsense", now)).toBe(now);
    expect(announcementClock("?announcementAt=2026-11-13T00:00:00%2B01:00", now)).toBe(Date.parse("2026-11-13T00:00:00+01:00"));
    expect(new Date(announcementClock("?announcementAt=2026-11-13", now)).getDate()).toBe(13);
  });
});

describe("the built-in announcements", async () => {
  const list = await bundledAnnouncementList();

  it("all read and have ids of their own", () => {
    // The list may be empty between announcements; every entry it holds has to read.
    expect(list.length).toBe((bundledFile as { announcements: unknown[] }).announcements.length);
    expect(new Set(list.map((a) => a.id)).size).toBe(list.length);
  });

  it("say the same in every language they are written in: paragraphs, points and links", () => {
    for (const announcement of list) {
      const shape = (text: string) => whatsNewBlocks(text).map((block) => (block.kind === "list" ? block.items.length : 0));
      const links = (text: string) =>
        announcementInlines(text).flatMap((part) => (part.kind === "link" ? [part.href.replace(/&cc_[^&]*/g, "")] : []));
      // For one bound to languages this is the first of them.
      const english = announcement.text.en;
      for (const language of LANGUAGES) {
        const text = announcement.text[language];
        if (!text) continue;
        expect(announcement.title[language], `${announcement.id} ${language} title`).toBeTruthy();
        expect(shape(text!), `${announcement.id} ${language}`).toEqual(shape(english));
        expect(links(text!), `${announcement.id} ${language}`).toEqual(links(english));
      }
    }
  });
});
