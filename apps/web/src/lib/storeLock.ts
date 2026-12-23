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
 * Takes a lock that looked stale. Two requests can both have seen the old lock: coordinating through a short-lived
 * hidden takeover file ensures only one inspects and replaces the stale lock, and a fresh lock placed in between is
 * never moved aside (which would briefly leave the path unlocked for a third request or re-create a released lock).
 */
export async function takeOverStaleLock(lockPath: string, token: string) {
  const takeoverPath = path.join(path.dirname(lockPath), `.${path.basename(lockPath)}.takeover`);
  let tookGuard = await writeLock(takeoverPath, token).catch(() => false);
  if (!tookGuard) {
    const guardStat = await fs.stat(takeoverPath).catch(() => null);
    if (guardStat && Date.now() - guardStat.mtimeMs > STALE_LOCK_MS) {
      await fs.unlink(takeoverPath).catch(() => undefined);
      tookGuard = await writeLock(takeoverPath, token).catch(() => false);
    }
  }
  if (!tookGuard) return false;
  try {
    const current = await fs.stat(lockPath).catch(() => null);
    if (!current || Date.now() - current.mtimeMs <= STALE_LOCK_MS) {
      return false;
    }
    await fs.unlink(lockPath).catch(() => undefined);
    return await writeLock(lockPath, token);
  } finally {
    await releaseStoreLocks({ lockPath: takeoverPath, token });
  }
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

/**
 * Lets the locks go, the last taken first. A lock that was taken over as stale meanwhile is somebody else's and stays:
 * that is known only once another token has been read. Windows can refuse to read or to remove a file for a moment, and
 * a lock left behind for that kept its design from being saved for a minute, so it is tried again.
 */
export async function releaseStoreLocks(...locks: Array<HeldStoreLock | null>) {
  for (const lock of locks.reverse()) {
    if (!lock) continue;
    for (let attempt = 1; ; attempt += 1) {
      try {
        if ((await fs.readFile(lock.lockPath, "utf8")) === lock.token) await fs.unlink(lock.lockPath);
        break;
      } catch (error) {
        if (isGone(error)) break;
        if (attempt >= 25) {
          console.error("shared-projects: a lock stays behind,", error);
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    }
  }
}

function isGone(error: unknown) {
  return ["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException).code ?? "");
}

/*
 * Folders. One that is renamed, moved or removed is held by the lock of its place, a hidden file beside it. Whoever is
 * to change something in it, or below it, takes the lock for that first and only then asks for the folder's
 * (folderIsHeld); whoever is to change the folder takes the folder's first and only then looks through it for locks
 * (freshLocksIn). So the second of two that come at the same moment always sees the other, and gives way.
 */

/** The place of a folder: `.Name.dir` beside it, for whose lock is asked when the folder is to be changed as a whole. */
export function folderPlace(folder: string) {
  return path.join(path.dirname(folder), `.${path.basename(folder)}.dir`);
}

/** The files a request makes to hold a design, a file for a slicer or a folder's place, or to take a dead lock over. */
export function isStoreLockName(name: string) {
  return /\.(?:lyl|skf|stl|3mf|obj|step|stp|svg|dxf|png|pdf|dir)\.lock(?:\.takeover)?$/i.test(name);
}

/** Whether a lock is there and not a leftover. One that cannot be looked at counts: somebody may be at it right now. */
async function isFreshLock(lockPath: string) {
  try {
    return Date.now() - (await fs.lstat(lockPath)).mtimeMs <= STALE_LOCK_MS;
  } catch (error) {
    return !isGone(error);
  }
}

/** Whether `folder`, or one it lies in, is just being renamed, moved or removed. The store itself never is. */
export async function folderIsHeld(root: string, folder: string) {
  for (let at = folder; at !== root && at !== path.dirname(at); at = path.dirname(at)) {
    if (await isFreshLock(`${folderPlace(at)}.lock`)) return true;
  }
  return false;
}

/** Tries a step on the disk for up to a second: Windows refuses to rename or to remove what somebody is reading right now. */
export async function insist<T>(step: () => Promise<T>) {
  const until = Date.now() + 1000;
  for (;;) {
    try {
      return await step();
    } catch (error) {
      if (!["EPERM", "EACCES", "EBUSY"].includes((error as NodeJS.ErrnoException).code ?? "") || Date.now() > until) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

/**
 * The locks somebody holds in a folder and everything under it. The picture folders have none. A folder that is there
 * and cannot be read just now is named itself: somebody may be at work in it.
 */
export async function freshLocksIn(folder: string): Promise<string[]> {
  const entries = await insist(() => fs.readdir(folder, { withFileTypes: true })).catch(async (error: NodeJS.ErrnoException) => {
    if (isGone(error)) return null;
    if (error.code !== "EACCES" && error.code !== "EPERM") throw error;
    // Closed to this server for good (another program's folder on a NAS): then it holds nothing in there either.
    const closed = await fs.access(folder, fs.constants.R_OK).then(() => false, () => true);
    return closed ? null : folder;
  });
  if (entries === null) return [];
  if (typeof entries === "string") return [entries];
  const found = await Promise.all(entries.map(async (entry) => {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) return entry.name === ".thumbnails" ? [] : freshLocksIn(full);
    return entry.isFile() && isStoreLockName(entry.name) && await isFreshLock(full) ? [full] : [];
  }));
  return found.flat();
}
