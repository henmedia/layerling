import { afterEach, describe, expect, it, vi } from "vitest";
import { pickBackupFromFolder } from "@/lib/fileBackups";

/*
 * Discussion #2462: "Restore backup" opens its file dialog in the backup folder where the browser can, and falls back
 * to the usual file choice without a folder or in a browser without the dialog (Firefox, Safari).
 */

const folder = { name: "LAYERLING" };

/** Just enough of IndexedDB for the stored backup folder: every read gives `stored`. */
function fakeIndexedDb(stored: unknown) {
  return {
    open() {
      const request: { result?: unknown; onsuccess?: () => void; onupgradeneeded?: () => void; onerror?: () => void; onblocked?: () => void } = {};
      setTimeout(() => {
        request.result = {
          objectStoreNames: { contains: () => true },
          close: () => undefined,
          transaction() {
            const transaction: { oncomplete?: () => void; onerror?: () => void; onabort?: () => void; objectStore: () => unknown } = {
              objectStore: () => ({
                get() {
                  const read: { result?: unknown; onsuccess?: () => void } = {};
                  setTimeout(() => {
                    read.result = stored;
                    read.onsuccess?.();
                    transaction.oncomplete?.();
                  });
                  return read;
                },
              }),
            };
            return transaction;
          },
        };
        request.onsuccess?.();
      });
      return request;
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("restore backup from the backup folder", () => {
  it("leaves the usual file choice to the caller in a browser without the file dialog", async () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("indexedDB", fakeIndexedDb(folder));
    await expect(pickBackupFromFolder()).resolves.toBe("unavailable");
  });

  it("leaves the usual file choice to the caller when no folder was chosen", async () => {
    const picker = vi.fn();
    vi.stubGlobal("window", { showOpenFilePicker: picker });
    vi.stubGlobal("indexedDB", fakeIndexedDb(undefined));
    await expect(pickBackupFromFolder()).resolves.toBe("unavailable");
    expect(picker).not.toHaveBeenCalled();
  });

  it("opens the dialog in the backup folder, for a backup ZIP or a .lyl, and gives the file chosen", async () => {
    const file = { name: "layerling backup 2026-12-06 09-00-00.zip" } as File;
    const picker = vi.fn(async () => [{ name: file.name, getFile: async () => file }]);
    vi.stubGlobal("window", { showOpenFilePicker: picker });
    vi.stubGlobal("indexedDB", fakeIndexedDb(folder));
    await expect(pickBackupFromFolder()).resolves.toBe(file);
    const options = (picker.mock.calls[0] as unknown as [{ startIn: unknown; multiple: boolean; types: Array<{ accept: Record<string, string[]> }> }])[0];
    expect(options.startIn).toBe(folder);
    expect(options.multiple).toBe(false);
    expect(Object.values(options.types[0].accept).flat().sort()).toEqual([".lyl", ".zip"]);
  });

  it("does nothing more when the dialog is closed", async () => {
    vi.stubGlobal("window", { showOpenFilePicker: vi.fn(async () => { throw new DOMException("closed", "AbortError"); }) });
    vi.stubGlobal("indexedDB", fakeIndexedDb(folder));
    await expect(pickBackupFromFolder()).resolves.toBeNull();
  });

  it("leaves the usual file choice to the caller when the dialog cannot open in the folder", async () => {
    vi.stubGlobal("window", { showOpenFilePicker: vi.fn(async () => { throw new DOMException("gone", "NotFoundError"); }) });
    vi.stubGlobal("indexedDB", fakeIndexedDb(folder));
    await expect(pickBackupFromFolder()).resolves.toBe("unavailable");
  });
});
