import { afterEach, describe, expect, it, vi } from "vitest";
import { writeLylFile, type LylFileHandle } from "@/lib/lylFileAccess";

/**
 * A file as Chrome keeps it: each writable is a swap file of its own, and close() puts it in the file's place.
 * `closeGate(n)` holds the n-th close until it resolves; `handle()` is another handle to the same file.
 */
function fakeFile(closeGate: (n: number) => Promise<void> = () => Promise.resolve()) {
  const file = { size: 0 };
  let writables = 0;
  const log: string[] = [];
  const handle = (): LylFileHandle & { file: typeof file } => ({
    file,
    name: "a.lyl",
    getFile: async () => ({ size: file.size, lastModified: 1 }) as File,
    createWritable: async () => {
      const n = ++writables;
      log.push(`open${n}`);
      let swap = 0;
      return {
        write: async (data) => { swap = (data as Uint8Array).byteLength; },
        close: async () => { await closeGate(n); file.size = swap; log.push(`close${n}`); },
        abort: async () => { log.push(`abort${n}`); },
      };
    },
    isSameEntry: async (other) => (other as { file?: unknown }).file === file,
  });
  return { handle, log, size: () => file.size };
}

const outcome = (write: Promise<void>) => write.then(() => "ok", (error: Error) => error.message);

afterEach(() => vi.useRealTimers());

describe("writing into a file, one write at a time (audit round 10, item 24)", () => {
  it("two writes started together go one after the other, and both find their own bytes in the file", async () => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const file = fakeFile(() => gate);
    const handle = file.handle();
    const first = outcome(writeLylFile(handle, new Uint8Array(100)));
    const second = outcome(writeLylFile(handle, new Uint8Array(120)));
    await new Promise((resolve) => setTimeout(resolve, 5));
    // The second has not touched the file while the first is closing. It used to read 120 bytes back and call the save failed.
    expect(file.log).toEqual(["open1"]);
    release();
    expect([await first, await second]).toEqual(["ok", "ok"]);
    expect(file.log).toEqual(["open1", "close1", "open2", "close2"]);
    expect(file.size()).toBe(120);
  });

  it("a close that hangs keeps the file: a later save fails instead of being written over when the old close lands", async () => {
    vi.useFakeTimers();
    let release = () => {};
    const hangs = new Promise<void>((resolve) => { release = resolve; });
    const file = fakeFile((n) => (n === 1 ? hangs : Promise.resolve()));
    const stuck = outcome(writeLylFile(file.handle(), new Uint8Array(100)));
    await vi.advanceTimersByTimeAsync(25_000);
    expect(await stuck).toBe("The file did not answer in time");
    // Saved again, through a handle of its own as after picking the file anew: nothing is written, and it says so.
    const later = outcome(writeLylFile(file.handle(), new Uint8Array(300)));
    await vi.advanceTimersByTimeAsync(25_000);
    expect(await later).toBe("The file did not answer in time");
    expect(file.log).toEqual(["open1"]);
    // The old close lets go and lands; after it the file takes a save again.
    release();
    await vi.advanceTimersByTimeAsync(10);
    expect(file.size()).toBe(100);
    const after = outcome(writeLylFile(file.handle(), new Uint8Array(300)));
    await vi.advanceTimersByTimeAsync(10);
    expect(await after).toBe("ok");
    expect(file.log).toEqual(["open1", "close1", "open2", "close2"]);
    expect(file.size()).toBe(300);
  });

  it("another file is written while one hangs", async () => {
    vi.useFakeTimers();
    const hanging = fakeFile(() => new Promise<void>(() => {}));
    const stuck = outcome(writeLylFile(hanging.handle(), new Uint8Array(10)));
    const other = fakeFile();
    const fine = outcome(writeLylFile(other.handle(), new Uint8Array(20)));
    await vi.advanceTimersByTimeAsync(10);
    expect(await fine).toBe("ok");
    expect(other.size()).toBe(20);
    await vi.advanceTimersByTimeAsync(25_000);
    expect(await stuck).toBe("The file did not answer in time");
  });
});
