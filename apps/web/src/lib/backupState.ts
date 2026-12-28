/*
 * When this browser's designs were last backed up as a whole (with "Back up all", not one folder or design), so the
 * notice over them says where they stand instead of the same warning every time (Jürgen Keller by mail, 10.11.2026):
 * not yet backed up, backed up but changed since, or all backed up.
 */
export const LAST_FULL_BACKUP_KEY = "layerling.lastFullBackupAt";

export function readLastFullBackup(): number | null {
  try {
    const value = Number(window.localStorage.getItem(LAST_FULL_BACKUP_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function rememberFullBackup(at: number) {
  try {
    window.localStorage.setItem(LAST_FULL_BACKUP_KEY, String(at));
  } catch {
    // Without storage the notice keeps saying "not backed up yet", which errs on the safe side.
    return;
  }
  // What was noted per design up to then is in this backup: it says no more than the backup does.
  const own = readDesignBackups();
  const later = (times: Record<string, number>) => Object.fromEntries(Object.entries(times).filter(([, time]) => time > at));
  writeDesignBackups({ copies: later(own.copies), seen: later(own.seen) });
}

/**
 * When all designs last went into the backup folder by themselves. Apart from "Back up all": a copy in a file the
 * user keeps does not say the folder holds one, and the other way round.
 */
export const LAST_FOLDER_BACKUP_KEY = "layerling.lastFolderBackupAt";

export function readLastFolderBackup(): number | null {
  try {
    const value = Number(window.localStorage.getItem(LAST_FOLDER_BACKUP_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

/** null forgets it: a new backup folder holds nothing yet, so the first copy goes there at once. */
export function rememberFolderBackup(at: number | null) {
  try {
    if (at === null) window.localStorage.removeItem(LAST_FOLDER_BACKUP_KEY);
    else window.localStorage.setItem(LAST_FOLDER_BACKUP_KEY, String(at));
  } catch {
    // Without storage the next full backup goes into the folder as soon as the page opens, which does no harm.
  }
}

/**
 * When each design last went into a file of the user's own other than with "Back up all": chosen designs, a folder, a
 * "Back up all" that had to leave another design out, or the design saved as a .lyl (issue #3148). `seen` is when a
 * design without any copy was first here: an imported one keeps the day it was made, maybe years ago.
 */
export type DesignBackups = { copies: Record<string, number>; seen: Record<string, number> };
export const DESIGN_BACKUPS_KEY = "layerling.designBackups";
export const NO_DESIGN_BACKUPS: DesignBackups = { copies: {}, seen: {} };

function timesOf(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1]) && entry[1] > 0));
}

export function readDesignBackups(): DesignBackups {
  try {
    const stored = JSON.parse(window.localStorage.getItem(DESIGN_BACKUPS_KEY) ?? "null") as { copies?: unknown; seen?: unknown } | null;
    return { copies: timesOf(stored?.copies), seen: timesOf(stored?.seen) };
  } catch {
    return { copies: {}, seen: {} };
  }
}

function writeDesignBackups(backups: DesignBackups) {
  try {
    window.localStorage.setItem(DESIGN_BACKUPS_KEY, JSON.stringify(backups));
  } catch {
    // Without storage these copies do not count, and the reminders come as if there were none.
  }
}

/** These designs went into a file as they were at `at`. */
export function rememberDesignBackups(ids: readonly string[], at: number) {
  if (ids.length === 0) return;
  const own = readDesignBackups();
  for (const id of ids) {
    own.copies[id] = Math.max(own.copies[id] ?? 0, at);
    delete own.seen[id];
  }
  writeDesignBackups(own);
}

/** Notes the designs that are here for the first time; true when there was one. */
export function noteDesignsSeen(ids: readonly string[], now: number) {
  const own = readDesignBackups();
  const fresh = ids.filter((id) => own.copies[id] === undefined && own.seen[id] === undefined);
  if (fresh.length === 0) return false;
  for (const id of fresh) own.seen[id] = now;
  writeDesignBackups(own);
  return true;
}

export type BackupNoteState =
  | { kind: "never" }
  /** `at`: the newest backup of any design; `since`: how long the oldest work in no backup has waited; oldest first. */
  | { kind: "changed"; at: number; since: number; missing: Array<{ name: string; since: number }> }
  | { kind: "current"; at: number };

export type BackupNoteDesign = { id: string; name: string; createdAt: number; updatedAt: number; revision?: number };

/**
 * Where the designs stand: a design whose content changed after its newest copy, or that has none, is in no backup.
 * What counts is `revision`, when the content was last stored: `updatedAt` moves as well when a design is only opened
 * or left. A design deleted since needs nothing.
 */
export function backupNoteState(designs: ReadonlyArray<BackupNoteDesign>, lastFullBackup: number | null, own: DesignBackups = NO_DESIGN_BACKUPS): BackupNoteState {
  const full = lastFullBackup ?? 0;
  let at = full;
  const missing: Array<{ name: string; since: number }> = [];
  for (const design of designs) {
    const copy = Math.max(full, own.copies[design.id] ?? 0);
    at = Math.max(at, copy);
    if ((design.revision ?? design.updatedAt) <= copy) continue;
    missing.push({ name: design.name, since: Math.max(copy, design.createdAt, own.copies[design.id] === undefined ? own.seen[design.id] ?? 0 : 0) });
  }
  if (at === 0) return { kind: "never" };
  if (missing.length === 0) return { kind: "current", at };
  missing.sort((a, b) => a.since - b.since);
  return { kind: "changed", at, since: missing[0].since, missing };
}

/**
 * The designs in no backup, for a notice: the first three by name, the others as a number. With `waited` only those
 * that have waited that long, as the loud notices name one number of days for all they list.
 */
export function backupMissingNames(missing: ReadonlyArray<{ name: string; since: number }>, waited?: (since: number) => boolean) {
  const names = missing.filter((design) => !waited || waited(design.since)).map((design) => design.name);
  return names.length > 3 ? `${names.slice(0, 3).join("; ")}; +${names.length - 3}` : names.join("; ");
}
