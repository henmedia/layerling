import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { acquireStoreLock, releaseStoreLocks, STALE_LOCK_MS, takeOverStaleLock } from "@/lib/storeLock";

let folder = "";

beforeEach(async () => {
  folder = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp11-06-lock-"));
});

afterEach(async () => {
  await fs.rm(folder, { recursive: true, force: true });
});

describe("audit gp11-06: stale-lock takeover never disrupts an active lock", () => {
  it("never leaves an orphaned lock when the active holder releases while a latecomer runs takeOverStaleLock", async () => {
    for (let r = 0; r < 40; r += 1) {
      const filePath = path.join(folder, `rel-${r}.lyl`);
      const lockPath = `${filePath}.lock`;
      const holder = await acquireStoreLock(filePath);
      expect(holder).not.toBeNull();

      await Promise.all([
        takeOverStaleLock(lockPath, `late-${r}`),
        releaseStoreLocks(holder),
      ]);

      await expect(fs.stat(lockPath)).rejects.toThrow();
    }
  });

  it("never grants a second concurrent lock while a latecomer runs takeOverStaleLock against a fresh holder", async () => {
    for (let r = 0; r < 60; r += 1) {
      const filePath = path.join(folder, `excl-${r}.lyl`);
      const lockPath = `${filePath}.lock`;
      const holder = await acquireStoreLock(filePath);
      expect(holder).not.toBeNull();

      const [took, third] = await Promise.all([
        takeOverStaleLock(lockPath, `late-${r}`),
        acquireStoreLock(filePath),
      ]);
      expect(took).toBe(false);
      expect(third).toBeNull();

      await releaseStoreLocks(holder, third);
      await expect(fs.stat(lockPath)).rejects.toThrow();
    }
  });

  it("still takes over a genuinely stale lock with exactly one winner", async () => {
    const filePath = path.join(folder, "stale.lyl");
    const lockPath = `${filePath}.lock`;
    await fs.writeFile(lockPath, "dead-owner");
    const old = new Date(Date.now() - STALE_LOCK_MS - 30_000);
    await fs.utimes(lockPath, old, old);

    const results = await Promise.all(Array.from({ length: 8 }, () => acquireStoreLock(filePath)));
    const winners = results.filter((lock) => lock !== null);
    expect(winners).toHaveLength(1);
    await releaseStoreLocks(...results);
    expect(await fs.readdir(folder)).toEqual([]);
  });
});
