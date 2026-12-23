import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fullBackupFolderName, fullBackupsToRemove, isFullBackupFolderName } from "@/lib/fileBackupRules";
import type { LylFileHandle } from "@/lib/lylFileAccess";

/*
 * The hourly backup of everything keeps three ZIPs. One that lacks custom shapes it could not read says so in its name,
 * and the newest complete one is not cleared away for it.
 */

const at = (hour: number) => new Date(2026, 11, 23, hour, 0, 0);
const plain = (hour: number) => fullBackupFolderName(at(hour));
const marked = (hour: number) => plain(hour).replace(".zip", " incomplete.zip");

/** The backup folder on the disk; `hold` keeps a write open after its file was made, empty. */
function memoryFolder(files: Map<string, number>) {
  const state = { hold: null as Promise<void> | null };
  const folder = {
    name: "backups",
    async getFileHandle(name: string, options?: { create?: boolean }) {
      if (!files.has(name)) {
        if (!options?.create) throw new DOMException("missing", "NotFoundError");
        files.set(name, 0);
      }
      return {
        name,
        getFile: async () => new File(["x".repeat(files.get(name) ?? 0)], name, { lastModified: 1 }),
        createWritable: async () => {
          let written = 0;
          return {
            write: async (data: Blob) => {
              if (state.hold) await state.hold;
              written = data.size;
            },
            close: async () => void files.set(name, written),
            abort: async () => undefined,
          };
        },
      } as unknown as LylFileHandle;
    },
    removeEntry: async (name: string) => void files.delete(name),
    async *keys() { yield* [...files.keys()]; },
  };
  return { folder, state };
}

/** The browser's store with the folder's handle, all that the hourly backup asks it for. */
function installHandles(folder: unknown) {
  const db = {
    close: () => undefined,
    transaction: () => {
      const tx: { error: null; oncomplete?: () => void; objectStore: () => unknown } = {
        error: null,
        objectStore: () => ({
          get: () => {
            const request: { result?: unknown; onsuccess?: () => void } = {};
            queueMicrotask(() => { request.result = folder; request.onsuccess?.(); tx.oncomplete?.(); });
            return request;
          },
        }),
      };
      return tx;
    },
  };
  vi.stubGlobal("indexedDB", { open: () => {
    const request: { result?: unknown; onsuccess?: () => void } = {};
    queueMicrotask(() => { request.result = db; request.onsuccess?.(); });
    return request;
  } });
}

/** The page as it is after a reload, or in another tab: nothing is remembered from before. */
async function freshPage() {
  vi.resetModules();
  return (await import("@/lib/fileBackups")).writeFullBackupIntoFolder;
}

const zip = new Blob(["zip"]);

describe("Audit gp33-42: the last complete hourly backup stays", () => {
  let files: Map<string, number>;
  let disk: ReturnType<typeof memoryFolder>;
  beforeEach(() => {
    files = new Map();
    disk = memoryFolder(files);
    installHandles(disk.folder);
  });
  afterEach(() => vi.unstubAllGlobals());
  const names = () => [...files.keys()].sort();

  it("in every order of complete and incomplete over ten hours", () => {
    for (let order = 0; order < 1024; order += 1) {
      let there: string[] = [];
      const made: Array<{ name: string; complete: boolean }> = [];
      for (let hour = 0; hour < 10; hour += 1) {
        const complete = Boolean(order & (1 << hour));
        const name = fullBackupFolderName(at(hour), complete);
        made.unshift({ name, complete });
        there.push(name);
        const gone = fullBackupsToRemove(there);
        there = there.filter((file) => !gone.includes(file));
        // The three newest, and besides them only the newest complete one.
        const expected = new Set(made.slice(0, 3).map((backup) => backup.name));
        const lastComplete = made.find((backup) => backup.complete);
        if (lastComplete) expected.add(lastComplete.name);
        expect(new Set(there), `order ${order}, hour ${hour}`).toEqual(expected);
        expect(there.length).toBeLessThanOrEqual(complete ? 3 : 4);
      }
    }
  });

  it("on the disk, with a reload before every hour, until a complete one is written again", async () => {
    const hourly = [true, true, true, true, false, false, false, false, false, false];
    for (const [hour, complete] of hourly.entries()) {
      expect(await (await freshPage())(zip, at(hour), complete)).toBe("written");
    }
    expect(names()).toEqual([plain(3), marked(7), marked(8), marked(9)]);
    await (await freshPage())(zip, at(10), true);
    expect(names()).toEqual([marked(8), marked(9), plain(10)]);
    await (await freshPage())(zip, at(11), true);
    await (await freshPage())(zip, at(12), true);
    expect(names()).toEqual([plain(10), plain(11), plain(12)]);
  });

  it("counts the backups made before there was a mark as complete, and takes no more than one of them", async () => {
    for (const hour of [1, 2, 3]) files.set(plain(hour), 3);
    for (let hour = 4; hour < 10; hour += 1) await (await freshPage())(zip, at(hour), false);
    expect(names()).toEqual([plain(3), marked(7), marked(8), marked(9)]);
  });

  it("never lets incomplete ones pile up when there was no complete one at all", async () => {
    const write = await freshPage();
    for (let hour = 0; hour < 10; hour += 1) await write(zip, at(hour), false);
    expect(names()).toEqual([marked(7), marked(8), marked(9)]);
  });

  it("with two tabs, of which one can read the shapes and the other cannot, also in the same second", async () => {
    const [one, two] = [await freshPage(), await freshPage()];
    for (let hour = 0; hour < 10; hour += 1) {
      await Promise.all([one(zip, at(hour), hour < 2), two(zip, at(hour), false)]);
      const complete = names().filter((name) => !name.includes("incomplete"));
      expect(complete).toContain(plain(Math.min(hour, 1)));
      expect(files.size).toBeLessThanOrEqual(4);
    }
    expect(names()).toEqual([plain(1), marked(7), marked(8), marked(9)]);
  });

  it("does not take a complete one for it that another tab is still writing", async () => {
    files.set(plain(1), 3);
    for (const hour of [2, 3, 4]) files.set(marked(hour), 3);
    const [one, two] = [await freshPage(), await freshPage()];
    let letGo: () => void = () => undefined;
    disk.state.hold = new Promise((resolve) => { letGo = resolve; });
    const writing = one(zip, at(6), true);
    await vi.waitFor(() => expect(files.get(plain(6))).toBe(0));
    disk.state.hold = null;
    await two(zip, at(5), false);
    expect(files.has(plain(1))).toBe(true);
    letGo();
    expect(await writing).toBe("written");
    expect(names()).toEqual([marked(4), marked(5), plain(6)]);
  });

  it("leaves everything else in the folder alone", async () => {
    const own = ["layerling backup 2026-12-01 10-00-00 incomplete (1).zip", "layerling backup 2026-12-01 10-00-00 (1).zip", "my layerling backup 2026-12-01 10-00-00 incomplete.zip", "Bracket 2026-12-01 10-00-00.lyl", "layerling backup.zip"];
    own.forEach((name) => files.set(name, 3));
    const write = await freshPage();
    for (let hour = 0; hour < 10; hour += 1) await write(zip, at(hour), hour === 0);
    expect(own.every((name) => files.has(name) && !isFullBackupFolderName(name))).toBe(true);
    expect(files.size).toBe(own.length + 4);
  });
});
