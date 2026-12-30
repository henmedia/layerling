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
  writeDesignBackups({ copies: Object.fromEntries(Object.entries(own.copies).filter(([, time]) => time > at)), seen: own.seen });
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
 * design was first here, for one that is in no backup: an imported one keeps the day it was made, maybe years ago.
 */
export type DesignBackups = { copies: Record<string, number>; seen: Record<string, number> };
export const DESIGN_BACKUPS_KEY = "layerling.designBackups";
export const NO_DESIGN_BACKUPS: DesignBackups = { copies: {}, seen: {} };

function timesOf(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1]) && entry[1] > 0));
}

/** What the browser would not keep (full storage): it counts until the page is left or merged back into storage. */
let notKept: DesignBackups | null = null;

function readStoredDesignBackups(): DesignBackups {
  try {
    const stored = JSON.parse(window.localStorage.getItem(DESIGN_BACKUPS_KEY) ?? "null") as { copies?: unknown; seen?: unknown } | null;
    return { copies: timesOf(stored?.copies), seen: timesOf(stored?.seen) };
  } catch {
    return { copies: {}, seen: {} };
  }
}

export function readDesignBackups(): DesignBackups {
  if (notKept) return { copies: { ...notKept.copies }, seen: { ...notKept.seen } };
  return readStoredDesignBackups();
}

/**
 * Merges any in-memory fallback (kept after a full-storage failure) with what another tab wrote to localStorage
 * (or after localStorage.clear()), keeping the newest copy time and earliest seen time per design, and retries writing.
 */
export function syncUnkeptDesignBackups(): DesignBackups {
  if (!notKept) return readStoredDesignBackups();
  const stored = readStoredDesignBackups();
  const copies: Record<string, number> = { ...stored.copies };
  for (const [id, time] of Object.entries(notKept.copies)) {
    copies[id] = Math.max(copies[id] ?? 0, time);
  }
  const seen: Record<string, number> = { ...stored.seen };
  for (const [id, time] of Object.entries(notKept.seen)) {
    if (time > 0) seen[id] = seen[id] && seen[id] > 0 ? Math.min(seen[id], time) : time;
  }
  const merged: DesignBackups = { copies, seen };
  writeDesignBackups(merged);
  return { copies: { ...merged.copies }, seen: { ...merged.seen } };
}

function writeDesignBackups(backups: DesignBackups) {
  try {
    window.localStorage.setItem(DESIGN_BACKUPS_KEY, JSON.stringify(backups));
    notKept = null;
  } catch {
    notKept = backups;
  }
}

/** These designs went into a file as they were at `at`. */
export function rememberDesignBackups(ids: readonly string[], at: number) {
  if (ids.length === 0) return;
  const own = readDesignBackups();
  for (const id of ids) own.copies[id] = Math.max(own.copies[id] ?? 0, at);
  writeDesignBackups(own);
}

export type RestoredBackupOutcome = "restored" | "same" | "unreadable" | "newerHere" | "skipped";

export type RestoredDesignForBackup = {
  id: string;
  revision?: number;
  updatedAt: number;
  shapes: number;
  sharedProject?: unknown;
};

/**
 * The revision to note for a design restored from (or found identical in) a backup file, or null when it must not
 * count as backed up: server designs need nothing here, and a design the backup holds empty (`shapes === 0`), one
 * that could not be read, or one that differed (`newerHere` / `skipped`) does not count. A shorter undo history alone
 * still leaves the design's current content whole (Discussion #3188).
 */
export function restoredBackupRevision(design: RestoredDesignForBackup, outcome: RestoredBackupOutcome = "restored"): number | null {
  if (outcome !== "restored" && outcome !== "same") return null;
  if (design.sharedProject) return null;
  if (design.shapes <= 0) return null;
  const revision = design.revision ?? design.updatedAt;
  return Number.isFinite(revision) && revision > 0 ? revision : null;
}

/** Notes a design that came whole from a backup file (or matched one already here), per design id at its revision. */
export function rememberRestoredDesignBackup(design: RestoredDesignForBackup, outcome: RestoredBackupOutcome = "restored"): boolean {
  const revision = restoredBackupRevision(design, outcome);
  if (revision === null) return false;
  rememberDesignBackups([design.id], revision);
  return true;
}

/**
 * These designs went into a ZIP begun at `startedAt`, all of the browser's (`full`) or some. A design's revision can lie
 * a little ahead of the clock (a restore numbers its designs on, a clock was set back): such a design is noted with its
 * own revision, never all of them with it, or later changes to the others would pass as backed up.
 */
export function rememberZipBackup(designs: ReadonlyArray<{ id: string; revision?: number; updatedAt: number }>, startedAt: number, full: boolean) {
  if (full) rememberFullBackup(startedAt);
  else rememberDesignBackups(designs.map((design) => design.id), startedAt);
  for (const design of designs) {
    const revision = design.revision ?? design.updatedAt;
    if (revision > startedAt) rememberDesignBackups([design.id], revision);
  }
}

/**
 * Notes the designs that are here for the first time. The first time of all, with a "Back up all" from before this was
 * noted, the designs were here all along: they wait from that backup on, not from now.
 */
export function noteDesignsSeen(ids: readonly string[], now: number) {
  const own = readDesignBackups();
  const fresh = ids.filter((id) => own.seen[id] === undefined);
  if (fresh.length === 0) return;
  const before = Object.keys(own.seen).length === 0 && readLastFullBackup() !== null;
  for (const id of fresh) own.seen[id] = before ? 1 : now;
  writeDesignBackups(own);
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
    missing.push({ name: design.name, since: Math.max(copy, design.createdAt, own.seen[design.id] ?? 0) });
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
