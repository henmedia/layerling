import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { FILE_BACKUPS_CHANGED_EVENT } from "@/lib/fileBackups";
import { shareFileBackupChanges } from "@/lib/fileBackupsAcrossTabs";

/** A tab: its window, and how often it was told that the automatic backups changed. */
function openTab() {
  const target = new EventTarget();
  const told: unknown[] = [];
  target.addEventListener(FILE_BACKUPS_CHANGED_EVENT, (event) => told.push((event as CustomEvent).detail));
  return { target, told, close: shareFileBackupChanges(target) };
}

describe("Audit gp33-22: automatic backups with two tabs open", () => {
  it("tells the other tabs of a change once, and does not send it back", async () => {
    const [first, second, third] = [openTab(), openTab(), openTab()];
    try {
      first.target.dispatchEvent(new CustomEvent(FILE_BACKUPS_CHANGED_EVENT, { detail: { folderChanged: true } }));
      await vi.waitFor(() => expect([second.told.length, third.told.length]).toEqual([1, 1]));
      // Time enough for an echo.
      await new Promise((done) => setTimeout(done, 60));
      expect([first.told.length, second.told.length, third.told.length]).toEqual([1, 1, 1]);
      third.close();
      second.target.dispatchEvent(new CustomEvent(FILE_BACKUPS_CHANGED_EVENT));
      await vi.waitFor(() => expect(first.told.length).toBe(2));
      await new Promise((done) => setTimeout(done, 60));
      expect([first.told.length, second.told.length, third.told.length]).toEqual([2, 2, 1]);
    } finally {
      [first, second, third].forEach((tab) => tab.close());
    }
  });

  it("passes on that another backup folder was chosen, and only that", async () => {
    const [first, second] = [openTab(), openTab()];
    try {
      first.target.dispatchEvent(new CustomEvent(FILE_BACKUPS_CHANGED_EVENT, { detail: { folderChanged: true } }));
      await vi.waitFor(() => expect(second.told).toEqual([{ otherTab: true, folderChanged: true }]));
      first.target.dispatchEvent(new CustomEvent(FILE_BACKUPS_CHANGED_EVENT));
      await vi.waitFor(() => expect(second.told).toEqual([{ otherTab: true, folderChanged: true }, { otherTab: true }]));
    } finally {
      [first, second].forEach((tab) => tab.close());
    }
  });

  it("a channel that cannot send does not stop the tab's own work", async () => {
    const send = vi.spyOn(BroadcastChannel.prototype, "postMessage").mockImplementation(() => { throw new Error("closed"); });
    const tab = openTab();
    // What a listener throws, Node hands to the process a moment later.
    const thrown: unknown[] = [];
    const note = (error: unknown) => { thrown.push(error); };
    process.once("uncaughtException", note);
    try {
      tab.target.dispatchEvent(new CustomEvent(FILE_BACKUPS_CHANGED_EVENT));
      expect(send).toHaveBeenCalledTimes(1);
      expect(send.mock.results[0].type).toBe("throw");
      expect(tab.told.length).toBe(1);
      await new Promise((done) => setTimeout(done, 20));
      expect(thrown).toEqual([]);
    } finally {
      process.off("uncaughtException", note);
      send.mockRestore();
      tab.close();
    }
  });

  it("the start page, which stands behind the editor too, does so", () => {
    expect(readFileSync(resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8")).toContain("useEffect(() => shareFileBackupChanges(), []);");
  });
});
