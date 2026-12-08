import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { acquireStoreLock, releaseStoreLocks, STALE_LOCK_MS, takeOverStaleLock } from "../../apps/web/src/lib/storeLock";

let folder = "";

beforeEach(async () => {
  folder = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-ag9-lock-"));
});

afterEach(async () => {
  await fs.rm(folder, { recursive: true, force: true });
});

/** Makes a lock file look as if its request died long ago. */
async function age(lockPath: string) {
  const old = new Date(Date.now() - STALE_LOCK_MS - 30_000);
  await fs.utimes(lockPath, old, old);
}

describe("lock files of the shared project store", () => {
  it("gives the lock to one request and turns the next one away", async () => {
    const filePath = path.join(folder, "box.lyl");
    const first = await acquireStoreLock(filePath);
    expect(first).not.toBeNull();
    expect(first?.lockPath).toBe(`${filePath}.lock`);
    expect(await acquireStoreLock(filePath)).toBeNull();
    await releaseStoreLocks(first);
    await expect(fs.stat(`${filePath}.lock`)).rejects.toThrow();
    const again = await acquireStoreLock(filePath);
    expect(again).not.toBeNull();
    await releaseStoreLocks(again);
  });

  it("lets exactly one of several requests take over a stale lock", async () => {
    for (let round = 0; round < 40; round += 1) {
      const filePath = path.join(folder, `race-${round}.lyl`);
      const lockPath = `${filePath}.lock`;
      await fs.writeFile(lockPath, "");
      await age(lockPath);
      const results = await Promise.all(Array.from({ length: 8 }, () => acquireStoreLock(filePath)));
      const winners = results.filter((lock) => lock !== null);
      expect(winners).toHaveLength(1);
      expect(await fs.readFile(lockPath, "utf8")).toBe(winners[0]?.token);
      await releaseStoreLocks(...results);
      await expect(fs.stat(lockPath)).rejects.toThrow();
    }
    // Nothing that was moved aside is left lying in the folder.
    expect((await fs.readdir(folder)).filter((name) => name.endsWith(".stale"))).toEqual([]);
  });

  it("puts a fresh lock back when a request that saw the old one comes too late", async () => {
    // The second request already found the lock stale; the first has replaced it with its own since.
    const filePath = path.join(folder, "late.lyl");
    const holder = await acquireStoreLock(filePath);
    expect(holder).not.toBeNull();
    const before = await fs.stat(`${filePath}.lock`);
    expect(await takeOverStaleLock(`${filePath}.lock`, "late-comer")).toBe(false);
    expect(await fs.readFile(`${filePath}.lock`, "utf8")).toBe(holder?.token);
    expect(Math.abs((await fs.stat(`${filePath}.lock`)).mtimeMs - before.mtimeMs)).toBeLessThan(2000);
    expect(await acquireStoreLock(filePath)).toBeNull();
    expect(await fs.readdir(folder)).toEqual(["late.lyl.lock"]);
    await releaseStoreLocks(holder);
    expect(await fs.readdir(folder)).toEqual([]);
  });

  it("leaves a lock alone that somebody else took over meanwhile", async () => {
    const filePath = path.join(folder, "slow.lyl");
    const slow = await acquireStoreLock(filePath);
    expect(slow).not.toBeNull();
    await age(`${filePath}.lock`);
    const next = await acquireStoreLock(filePath);
    expect(next).not.toBeNull();
    expect(next?.token).not.toBe(slow?.token);
    // The slow request ends: the lock in the folder is not its own any more.
    await releaseStoreLocks(slow);
    expect(await fs.readFile(`${filePath}.lock`, "utf8")).toBe(next?.token);
    expect(await acquireStoreLock(filePath)).toBeNull();
    await releaseStoreLocks(next);
    await expect(fs.stat(`${filePath}.lock`)).rejects.toThrow();
  });
});
