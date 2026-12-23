// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnnouncementCard } from "@/components/AnnouncementCard";
import * as announcements from "@/lib/announcements";
import { useAnnouncements } from "@/lib/useAnnouncements";

/** A greeting that stands fixed for its first days and can be hidden from a day of its own on. */
const greeting: announcements.Announcement = {
  id: "greeting", from: "2026-12-22T00:00:00+01:00", until: "2026-12-30T00:00:00+01:00", title: { en: "Greeting" }, text: { en: "Text" },
  dismissible: false, dismissibleFrom: "2026-12-26T00:00:00+01:00",
};

let host: HTMLElement;
let root: Root;
let latest: ReturnType<typeof useAnnouncements>;

function StartPage() {
  latest = useAnnouncements();
  return latest.shown
    ? createElement(AnnouncementCard, { announcement: latest.shown, dismissible: latest.dismissible, reveal: latest.reopened, onClose: latest.close })
    : null;
}
/** A visit to the start page at `now`. */
const visit = async (now: string) => {
  await act(async () => root.unmount());
  vi.setSystemTime(new Date(now));
  root = createRoot(host);
  await act(async () => { root.render(createElement(StartPage)); });
};
const hideButton = () => host.querySelector<HTMLButtonElement>(".whats-new-done");

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  window.localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(announcements, "bundledAnnouncementList").mockResolvedValue([greeting]);
  vi.spyOn(announcements, "fetchAnnouncements").mockResolvedValue(null);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("a greeting that can be hidden from a day on", () => {
  it("has no cross and no button before that day", async () => {
    await visit("2026-12-25T23:59:00+01:00");
    expect(host.textContent).toContain("Greeting");
    expect(hideButton()).toBeNull();
    expect(host.querySelector(".whats-new-close")).toBeNull();
    await act(async () => latest.close());
    expect(latest.shown?.id).toBe("greeting");
  });

  it("can be hidden from that day on, stays away at the next visit, and the footer brings it back", async () => {
    await visit("2026-12-26T00:00:00+01:00");
    expect(hideButton()?.textContent).toBe("Hide");
    expect(host.querySelector(".whats-new-close")?.getAttribute("aria-label")).toBe("Hide");
    await act(async () => hideButton()!.click());
    expect(host.textContent).toBe("");

    await visit("2026-12-27T09:00:00+01:00");
    expect(host.textContent).toBe("");
    expect(latest.closedButActive).toBe(true);
    await act(async () => latest.reopen());
    expect(host.textContent).toContain("Greeting");
    await act(async () => hideButton()!.click());
    expect(host.textContent).toBe("");
  });
});
