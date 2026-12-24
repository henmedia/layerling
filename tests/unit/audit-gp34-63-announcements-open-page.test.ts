// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as announcements from "@/lib/announcements";
import { useAnnouncements } from "@/lib/useAnnouncements";

/* The start page stays open for days, in several tabs, and two announcements can run at once. */

const entry = (id: string, from: string, until: string, more: Partial<announcements.Announcement> = {}): announcements.Announcement =>
  ({ id, from: `2026-12-${from}T00:00:00+01:00`, until: `2026-12-${until}T00:00:00+01:00`, title: { en: id }, text: { en: "Text" }, ...more });

let roots: Root[] = [];
let list: announcements.Announcement[] = [];

/** Another tab with the start page, opened now. */
async function tab() {
  const page = { latest: null as unknown as ReturnType<typeof useAnnouncements>, drawn: 0 };
  const root = createRoot(document.createElement("div"));
  roots.push(root);
  const StartPage = () => {
    page.latest = useAnnouncements();
    page.drawn += 1;
    return null;
  };
  await act(async () => root.render(createElement(StartPage)));
  return page;
}
const pass = (hours: number) => act(async () => { await vi.advanceTimersByTimeAsync(hours * 60 * 60 * 1000); });

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-24T12:00:00+01:00"));
  window.localStorage.clear();
  vi.spyOn(announcements, "bundledAnnouncementList").mockImplementation(async () => list);
  vi.spyOn(announcements, "fetchAnnouncements").mockResolvedValue(null);
});
afterEach(async () => {
  await act(async () => roots.forEach((root) => root.unmount()));
  roots = [];
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("comes, can be hidden and goes on its day while the page stays open", async () => {
  list = [entry("new year", "30", "31"), entry("christmas", "22", "28", { dismissible: false, dismissibleFrom: "2026-12-26T00:00:00+01:00" })];
  const page = await tab();
  expect([page.latest.shown?.id, page.latest.dismissible]).toEqual(["christmas", false]);
  const drawn = page.drawn;
  await pass(35);
  // Looked at every hour, but the page is not drawn anew for it (React may ask once before it sees that).
  expect(page.drawn - drawn).toBeLessThanOrEqual(1);
  expect(page.latest.dismissible).toBe(false);
  await pass(1.1);
  expect([page.latest.shown?.id, page.latest.dismissible]).toEqual(["christmas", true]);
  await pass(48);
  expect(page.latest.shown).toBeNull();
  await pass(48);
  expect(page.latest.shown?.id).toBe("new year");
});

it("is looked at again when a computer that slept shows the page", async () => {
  list = [entry("christmas", "22", "28")];
  const page = await tab();
  vi.setSystemTime(new Date("2026-12-29T08:00:00+01:00"));
  await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
  expect(page.latest.shown).toBeNull();
});

it("shows the older of two once the newest is hidden, and the footer brings the newest back", async () => {
  list = [entry("greeting", "22", "30", { dismissible: false }), entry("break", "23", "28")];
  const page = await tab();
  expect(page.latest.shown?.id).toBe("break");
  await act(async () => page.latest.close());
  expect([page.latest.shown?.id, page.latest.dismissible]).toEqual(["greeting", false]);

  list = [entry("greeting", "22", "30"), entry("break", "23", "28")];
  const other = await tab();
  expect(other.latest.shown?.id).toBe("greeting");
  await act(async () => other.latest.close());
  expect([other.latest.shown, other.latest.closedButActive]).toEqual([null, true]);
  await act(async () => other.latest.reopen());
  expect(other.latest.shown?.id).toBe("break");
});

it("keeps what another tab has hidden", async () => {
  list = [entry("greeting", "22", "30"), entry("break", "23", "28")];
  const [first, second] = [await tab(), await tab()];
  await act(async () => first.latest.close());
  await act(async () => first.latest.close());
  await act(async () => second.latest.close());
  expect((await tab()).latest.shown).toBeNull();
});

it("opened again from the footer, only that one comes back, not the next one hidden before", async () => {
  list = [entry("greeting", "22", "30"), entry("break", "23", "25")];
  const page = await tab();
  await act(async () => page.latest.close());
  await act(async () => page.latest.close());
  await act(async () => page.latest.reopen());
  expect([page.latest.shown?.id, page.latest.reopened]).toEqual(["break", true]);
  await pass(13);
  expect([page.latest.shown, page.latest.reopened, page.latest.closedButActive]).toEqual([null, false, true]);
});

it("runs no timer while the address holds the time still", async () => {
  list = [entry("christmas", "22", "28")];
  window.history.replaceState(null, "", "/?announcementAt=2026-12-27T23:59:59.500%2B01:00");
  try {
    await tab();
    await pass(0.01);
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    window.history.replaceState(null, "", "/");
  }
});
