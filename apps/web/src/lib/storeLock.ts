import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";

/**
 * The lock files of the shared project store, kept apart from the route so they can be tested.
 * store.php does the same with the same names and the same age, since both may serve one data folder.
 */

/** A lock older than this is a leftover of a request that died (a crash, a server stopped mid-save), as store.php has it. */
export const STALE_LOCK_MS = 60_000;

/** A lock this request holds: the file and the token written into it, which says whose it is. */
export type HeldStoreLock = { lockPath: string; token: string };

/** Creates the lock file with its owner's token in it, or says false when there already is one. */
async function writeLock(lockPath: string, token: string) {
  let handle: Awaited<ReturnType<typeof fs.open>>;
  try {
    handle = await fs.open(lockPath, "wx");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    return false;
  }
  try {
    await handle.writeFile(token);
  } catch (error) {
    await handle.close().catch(() => undefined);
    await fs.unlink(lockPath).catch(() => undefined);
    throw error;
  }
  await handle.close();
  return true;
}

/**
 * Takes a lock that looked stale. Two requests can both have seen the old lock: deleting it by its path
 * let the second one delete the lock the first had just taken, and both went on. Moving it aside under a
 * name of our own has one winner only, and what was moved is looked at again: if it is a fresh lock after
 * all (another request replaced the old one in between), it is put back and this request gives way.
 */
export async function takeOverStaleLock(lockPath: string, token: string) {
  const asidePath = path.join(path.dirname(lockPath), `.${path.basename(lockPath)}.${token}.stale`);
  try {
    await fs.rename(lockPath, asidePath);
  } catch {
    return false;
  }
  const aside = await fs.stat(asidePath).catch(() => null);
  if (aside && Date.now() - aside.mtimeMs <= STALE_LOCK_MS) {
    const theirs = await fs.readFile(asidePath, "utf8").catch(() => "");
    if (await writeLock(lockPath, theirs).catch(() => false)) {
      await fs.utimes(lockPath, aside.atime, aside.mtime).catch(() => undefined);
    }
    await fs.unlink(asidePath).catch(() => undefined);
    return false;
  }
  await fs.unlink(asidePath).catch(() => undefined);
  return writeLock(lockPath, token);
}

/** The lock on a file of the store, or null while somebody else holds it. */
export async function acquireStoreLock(filePath: string): Promise<HeldStoreLock | null> {
  const lockPath = `${filePath}.lock`;
  const token = randomUUID();
  if (await writeLock(lockPath, token)) return { lockPath, token };
  // Without this a project whose save was cut off stayed "being changed by someone else" for good.
  const lockStat = await fs.stat(lockPath).catch(() => null);
  if (lockStat && Date.now() - lockStat.mtimeMs > STALE_LOCK_MS && (await takeOverStaleLock(lockPath, token))) {
    return { lockPath, token };
  }
  return null;
}

/** Lets the locks go, the last taken first. A lock that was taken over as stale meanwhile is somebody else's and stays. */
export async function releaseStoreLocks(...locks: Array<HeldStoreLock | null>) {
  for (const lock of locks.reverse()) {
    if (!lock) continue;
    const owner = await fs.readFile(lock.lockPath, "utf8").catch(() => null);
    if (owner === lock.token) await fs.unlink(lock.lockPath).catch(() => undefined);
  }
}
