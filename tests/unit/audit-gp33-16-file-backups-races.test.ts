import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LylFileHandle } from "@/lib/lylFileAccess";

/*
 * Two saves at once, in one tab or in two, keep their backups as one after the other would: one group per file, one
 * backup per group, and the file a group stands for is still known afterwards. The database here keeps the rules of
 * the real one that matter for this: transactions that write wait for each other when they share a store, and one
 * ends as soon as nothing more is asked of it.
 */

const held = vi.hoisted(() => ({ gates: new Map<number, Promise<void>>() }));
vi.mock("@/lib/designContentOffThread", () => ({
  // The first byte names the design: a test holds the reading of one up while another goes ahead.
  designContentOffThread: async (bytes: Uint8Array) => {
    await held.gates.get(bytes[0]);
    return bytes;
  },
}));

import { addFileBackup, deleteFileBackups, listFileBackups, writeBackupFile, type DirectoryHandle } from "@/lib/fileBackups";

type Request = { result?: unknown; error?: unknown; onsuccess?: () => void; onerror?: (event: { preventDefault(): void; stopPropagation(): void }) => void };

function serialIndexedDb(options: { refuseHandle?: (value: unknown) => boolean } = {}) {
  const stores: Record<string, Map<string, unknown>> = { meta: new Map(), bytes: new Map(), handles: new Map() };
  const waiting: Array<{ names: string[]; mode: string; start: () => void }> = [];
  const running = new Set<{ names: string[]; mode: string }>();
  const clash = (a: { names: string[]; mode: string }, b: { names: string[]; mode: string }) =>
    (a.mode === "readwrite" || b.mode === "readwrite") && a.names.some((name) => b.names.includes(name));
  const pump = () => {
    for (let index = 0; index < waiting.length; index += 1) {
      const next = waiting[index];
      if ([...running].some((other) => clash(next, other)) || waiting.slice(0, index).some((other) => clash(next, other))) continue;
      waiting.splice(index, 1);
      index -= 1;
      running.add(next);
      next.start();
    }
  };
  const db = {
    objectStoreNames: { contains: () => true },
    close: () => undefined,
    transaction(names: string | string[], mode = "readonly") {
      const queue: Array<() => void> = [];
      const entry = {
        names: Array.isArray(names) ? names : [names],
        mode,
        start: () => {
          const step = () => {
            const work = queue.shift();
            if (!work) {
              running.delete(entry);
              tx.oncomplete?.();
              pump();
              return;
            }
            work();
            setImmediate(step);
          };
          setImmediate(step);
        },
      };
      const ask = (work: () => unknown): Request => {
        const request: Request = {};
        queue.push(() => {
          request.result = work();
          request.onsuccess?.();
        });
        return request;
      };
      const tx: { oncomplete?: () => void; objectStore(name: string): unknown } = {
        objectStore(name: string) {
          if (!entry.names.includes(name)) throw new Error(`${name} is not part of this transaction`);
          const map = stores[name];
          return {
            getAll: () => ask(() => [...map.values()]),
            get: (key: string) => ask(() => map.get(key)),
            put(value: unknown, key?: string) {
              if (name === "handles" && options.refuseHandle?.(value)) throw new DOMException("could not be cloned", "DataCloneError");
              return ask(() => { map.set(key ?? (value as { id: string }).id, value); });
            },
            delete: (key: string) => ask(() => { map.delete(key); }),
            openCursor() {
              // Read when its turn comes, not when it is asked for: the transaction may have to wait first.
              let keys: string[] | null = null;
              const request: Request = {};
              const next = () => queue.push(() => {
                keys ??= [...map.keys()].sort();
                const key = keys.shift();
                request.result = key === undefined ? null : { key, value: map.get(key), delete: () => { map.delete(key); }, continue: next };
                request.onsuccess?.();
              });
              next();
              return request;
            },
          };
        },
      };
      waiting.push(entry);
      setImmediate(pump);
      return tx;
    },
  };
  const indexedDB = {
    open() {
      const request: Request = {};
      setImmediate(() => {
        request.result = db;
        request.onsuccess?.();
      });
      return request;
    },
  };
  return { indexedDB, stores };
}

/** Each tab has a handle of its own to the same file; isSameEntry compares the files. */
function handleTo(file: string): LylFileHandle {
  return {
    name: file,
    getFile: async () => new File([], file),
    createWritable: async () => ({ write: async () => undefined, close: async () => undefined, abort: async () => undefined }),
    isSameEntry: async (other: unknown) => {
      await new Promise((resolve) => setImmediate(resolve));
      return (other as { name?: string }).name === file;
    },
  } as LylFileHandle;
}

function overwrite(file: string, bytes: number[], extra: Partial<Parameters<typeof addFileBackup>[0]> = {}) {
  return addFileBackup({ kind: "overwrite", bytes: new Uint8Array(bytes), projectId: "p1", projectName: "Design", fileName: file, fileHandle: handleTo(file), ...extra });
}

function hold(firstByte: number) {
  let letGo: () => void = () => undefined;
  held.gates.set(firstByte, new Promise((resolve) => { letGo = resolve; }));
  return () => letGo();
}

const pause = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms));
const fileKeys = (stores: Record<string, Map<string, unknown>>) => [...stores.handles.keys()].filter((key) => key.startsWith("file:"));

describe("gp33-16: backups made at the same time", () => {
  let database: ReturnType<typeof serialIndexedDb>;
  beforeEach(() => {
    held.gates.clear();
    database = serialIndexedDb();
    vi.stubGlobal("indexedDB", database.indexedDB);
    vi.stubGlobal("window", { dispatchEvent: () => true });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("keeps one group and one backup when two tabs save the same new file at once", async () => {
    const letGo = hold(1);
    const saves = [overwrite("box.lyl", [1, 1]), overwrite("box.lyl", [1, 2])];
    await pause();
    letGo();
    const results = await Promise.all(saves);
    expect(results.every((result) => result.backup !== null)).toBe(true);
    expect(await listFileBackups()).toHaveLength(1);
    expect(fileKeys(database.stores)).toEqual([(await listFileBackups())[0].groupKey]);
    expect(database.stores.bytes.size).toBe(1);
  });

  it("keeps the same state once, whoever saves it", async () => {
    const letGo = hold(1);
    const saves = [overwrite("box.lyl", [1, 1]), overwrite("box.lyl", [1, 1])];
    await pause();
    letGo();
    const results = await Promise.all(saves);
    expect(results.filter((result) => result.backup !== null)).toHaveLength(1);
    expect(await listFileBackups()).toHaveLength(1);
  });

  it("keeps one snapshot per design when two tabs take one at once", async () => {
    const letGo = hold(1);
    const saves = [1, 2, 3].map((last) => addFileBackup({ kind: "snapshot", bytes: new Uint8Array([1, last]), projectId: "p1", projectName: "Design" }));
    await pause();
    letGo();
    await Promise.all(saves);
    expect(await listFileBackups()).toHaveLength(1);
    expect(database.stores.bytes.size).toBe(1);
  });

  it("still knows the file of a backup when older backups were cleared away while it was made", async () => {
    const other = await overwrite("other.lyl", [9, 1]);
    // The first save of box.lyl is still reading the design when the other file's backup is deleted, which also
    // clears away files no backup stands for.
    const letGo = hold(1);
    const first = overwrite("box.lyl", [1, 1]);
    await pause();
    await deleteFileBackups([other.backup!.id]);
    letGo();
    const kept = (await first).backup!;
    expect(fileKeys(database.stores)).toEqual([kept.groupKey]);
    // So the next save of the file replaces that backup instead of starting a second group beside it.
    const second = await overwrite("box.lyl", [2, 2]);
    expect(second.backup!.groupKey).toBe(kept.groupKey);
    expect((await listFileBackups()).map((entry) => entry.id)).toEqual([second.backup!.id]);
  });

  it("keeps the backup when the browser will not keep the file's handle", async () => {
    vi.stubGlobal("indexedDB", serialIndexedDb({ refuseHandle: () => true }).indexedDB);
    expect((await overwrite("box.lyl", [1, 1])).backup).not.toBeNull();
    expect(await listFileBackups()).toHaveLength(1);
  });

  it("goes on as before for one save after the other", async () => {
    const first = await overwrite("box.lyl", [1, 1]);
    expect((await overwrite("box.lyl", [1, 1])).backup).toBeNull();
    const second = await overwrite("box.lyl", [2, 1]);
    const other = await overwrite("lid.lyl", [2, 1]);
    expect(second.backup!.groupKey).toBe(first.backup!.groupKey);
    expect(other.backup!.groupKey).not.toBe(first.backup!.groupKey);
    expect((await listFileBackups()).map((entry) => entry.id).sort()).toEqual([second.backup!.id, other.backup!.id].sort());
    expect(fileKeys(database.stores)).toHaveLength(2);
  });
});

/** A folder whose files hold real bytes. A writer's bytes are the file's once it closes, as in the browser. */
function byteFolder(options: { cutTo?: number } = {}) {
  const files = new Map<string, Blob>();
  const afterClose: Array<() => void> = [];
  const folder = {
    name: "backups",
    async getFileHandle(name: string, wanted?: { create?: boolean }) {
      if (!files.has(name)) {
        if (!wanted?.create) throw new DOMException("missing", "NotFoundError");
        files.set(name, new Blob([]));
      }
      return {
        name,
        getFile: async () => {
          const file = files.get(name);
          if (!file) throw new DOMException("missing", "NotFoundError");
          return file as File;
        },
        createWritable: async () => {
          let written = new Blob([]);
          return {
            write: async (data: Blob | Uint8Array) => { written = data instanceof Blob ? data : new Blob([data as unknown as ArrayBuffer]); },
            close: async () => {
              files.set(name, options.cutTo === undefined ? written : written.slice(0, options.cutTo));
              afterClose.shift()?.();
            },
            abort: async () => undefined,
          };
        },
      } as unknown as LylFileHandle;
    },
    async removeEntry(name: string) { files.delete(name); },
  } as DirectoryHandle;
  return { folder, files, afterClose };
}

describe("gp33-16: two tabs write a copy of the same name in the same second", () => {
  it("leaves the whole copy of the other tab where it is", async () => {
    for (const theirs of ["the other tab's copy", "x".repeat(200)]) {
      const { folder, files, afterClose } = byteFolder();
      // Right after this tab's write the other tab's one lands on the same name.
      afterClose.push(() => files.set("Box.lyl", new Blob([theirs])));
      await expect(writeBackupFile(folder, "Box.lyl", new Blob(["y".repeat(100)]))).rejects.toThrow();
      expect(await files.get("Box.lyl")?.text()).toBe(theirs);
    }
  });

  it("leaves a copy that cannot be read, or that changes while it is looked at", async () => {
    const data = new Blob(["y".repeat(100)]);
    // Replaced by the other tab after it was opened for the look: the browser refuses to read the old one.
    const unreadable = { size: 40, lastModified: 1, slice: () => ({ arrayBuffer: () => Promise.reject(new DOMException("changed", "NotReadableError")) }) } as unknown as Blob;
    // It answers with fewer bytes than it says it has.
    const short = { size: 40, lastModified: 1, slice: () => new Blob(["y"]) } as unknown as Blob;
    for (const left of [unreadable, short]) {
      const { folder, files } = byteFolder({ cutTo: 40 });
      const own = folder.getFileHandle.bind(folder);
      folder.getFileHandle = async (name, wanted) => {
        const handle = await own(name, wanted);
        let looks = 0;
        const getFile = handle.getFile.bind(handle);
        return { ...handle, getFile: async () => ((looks += 1) === 2 ? left as File : getFile()) } as typeof handle;
      };
      await expect(writeBackupFile(folder, "Box.lyl", data)).rejects.toThrow();
      expect([left === short, files.has("Box.lyl")]).toEqual([left === short, true]);
    }
    // Its own start when it was looked at, and the other tab's whole copy by the time it would go.
    const { folder, files, afterClose } = byteFolder({ cutTo: 40 });
    afterClose.push(() => {
      const cut = files.get("Box.lyl")!;
      const slice = cut.slice.bind(cut);
      cut.slice = (...args) => { files.set("Box.lyl", new Blob(["the other tab's whole copy"])); return slice(...args); };
    });
    await expect(writeBackupFile(folder, "Box.lyl", data)).rejects.toThrow();
    expect(await files.get("Box.lyl")?.text()).toBe("the other tab's whole copy");
  });

  it("still takes out its own copy the drive cut short", async () => {
    for (const data of [new Blob(["y".repeat(100)]), new TextEncoder().encode("y".repeat(100))]) {
      const { folder, files } = byteFolder({ cutTo: 40 });
      await expect(writeBackupFile(folder, "Box.lyl", data)).rejects.toThrow();
      expect(files.size).toBe(0);
    }
  });
});
