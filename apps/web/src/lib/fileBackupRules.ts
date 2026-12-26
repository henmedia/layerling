import { sliceStartSafe } from "@/lib/exportNames";

/*
 * The rules of the automatic backups, without the browser storage they act on, so they can be tested on their own:
 * the settings, which backups go when there are too many, the names of the copies in a backup folder, and when the
 * notices about backing up grow more urgent.
 *
 * Three things are kept, all of them by themselves: the file as it was on the disk just before Save wrote over it
 * ("overwrite"), a state of the design taken every few minutes while it is worked on ("snapshot"), and, once an
 * hour, all designs together in one ZIP in the backup folder ("full backup"). None replaces a backup on another
 * drive: they live in the same browser, or the folder chosen for them, on the same computer.
 */


export type FileBackupKind = "overwrite" | "snapshot";

/** What is kept about a backup besides its bytes. */
export type FileBackupMeta = {
  id: string;
  kind: FileBackupKind;
  createdAt: number;
  /** The design it belongs to; a file opened again becomes a new design, so overwrites are grouped by file too. */
  projectId: string | null;
  projectName: string;
  /** The file written over, for an overwrite. */
  fileName: string | null;
  /** The group of backups: one file for overwrites, one design for snapshots. */
  groupKey: string;
  size: number;
  hash: string;
  /** The design's picture as a data URL, when the package has one. */
  thumbnail: string | null;
};

export type FileBackupSettings = {
  /** Minutes between snapshots of a design being worked on. They cannot be switched off. */
  snapshotMinutes: number;
  /** Days without "Back up all" before the reminders grow louder; 0 never reminds. */
  reminderDays: number;
};

/** Earlier versions of a file that Save keeps, for every file and without a setting: one, the previous one - each save replaces it. */
export const OVERWRITE_COUNT = 1;
export const SNAPSHOT_MINUTE_OPTIONS = [2, 5, 10, 15, 30] as const;
export const REMINDER_DAY_OPTIONS = [0, 3, 7, 14] as const;
/** Snapshots kept per design: one, like the recovery file of a word processor - each new one replaces the one before. */
export const SNAPSHOT_COUNT = 1;
/** All backups of this browser together stay under this; the oldest snapshots go first. */
export const BACKUP_STORE_LIMIT_BYTES = 500 * 1024 * 1024;
/** Days after which an old backup, or none with several designs, makes the notice on the start page urgent. */
export const URGENT_BACKUP_DAYS = 30;
/** Designs without any backup above which the start page's notice is urgent from the first day. */
export const URGENT_DESIGN_COUNT = 3;

export const DAY_MS = 24 * 60 * 60 * 1000;

/** All designs together go into the backup folder this often - when one of them changed since the last time. */
export const FULL_BACKUP_INTERVAL_MS = 60 * 60 * 1000;
/** Full backups kept in the backup folder, the oldest replaced first: one broken run never replaces the only good copy. */
export const FULL_BACKUP_KEEP = 3;

export const FILE_BACKUP_SETTINGS_STORAGE_KEY = "layerling.fileBackups.settings";
export const DEFAULT_FILE_BACKUP_SETTINGS: FileBackupSettings = { snapshotMinutes: 10, reminderDays: 7 };

function option(value: unknown, options: readonly number[], fallback: number): number {
  return typeof value === "number" && options.includes(value) ? value : fallback;
}

export function isValidFileBackupSettings(raw: unknown): raw is FileBackupSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const value = raw as Record<string, unknown>;
  return (
    typeof value.snapshotMinutes === "number"
    && (SNAPSHOT_MINUTE_OPTIONS as readonly number[]).includes(value.snapshotMinutes)
    && typeof value.reminderDays === "number"
    && (REMINDER_DAY_OPTIONS as readonly number[]).includes(value.reminderDays)
  );
}

export function normalizeFileBackupSettings(raw: unknown): FileBackupSettings {
  const value = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    snapshotMinutes: option(value.snapshotMinutes, SNAPSHOT_MINUTE_OPTIONS, DEFAULT_FILE_BACKUP_SETTINGS.snapshotMinutes),
    reminderDays: option(value.reminderDays, REMINDER_DAY_OPTIONS, DEFAULT_FILE_BACKUP_SETTINGS.reminderDays),
  };
}

/** How many backups a group keeps. */
export function backupsKeptFor(kind: FileBackupKind) {
  return kind === "overwrite" ? OVERWRITE_COUNT : SNAPSHOT_COUNT;
}

/**
 * The backups to delete after `added` came in: the oldest of its group beyond what the settings keep, then, while
 * all of them together are larger than `limitBytes`, the oldest anywhere - snapshots before files written over.
 * The one just added always stays.
 */
export function backupsToDrop(records: readonly FileBackupMeta[], added: FileBackupMeta, limitBytes = BACKUP_STORE_LIMIT_BYTES): string[] {
  const drop = new Set<string>();
  const keep = Math.max(1, backupsKeptFor(added.kind));
  const othersInGroup = records
    .filter((record) => record.groupKey === added.groupKey && record.kind === added.kind && record.id !== added.id)
    .sort((a, b) => b.createdAt - a.createdAt);
  othersInGroup.slice(keep - 1).forEach((record) => drop.add(record.id));
  let total = records.reduce((sum, record) => (drop.has(record.id) ? sum : sum + record.size), 0);
  if (total <= limitBytes) return [...drop];
  const oldestFirst = records
    .filter((record) => !drop.has(record.id) && record.id !== added.id)
    .sort((a, b) => (a.kind === b.kind ? a.createdAt - b.createdAt : a.kind === "snapshot" ? -1 : 1));
  for (const record of oldestFirst) {
    if (total <= limitBytes) break;
    drop.add(record.id);
    total -= record.size;
  }
  return [...drop];
}

/** The newest backup of a group, to leave out a copy that is the same as it. */
export function newestInGroup(records: readonly FileBackupMeta[], groupKey: string, kind: FileBackupKind) {
  return records
    .filter((record) => record.groupKey === groupKey && record.kind === kind)
    .reduce<FileBackupMeta | null>((newest, record) => (!newest || record.createdAt > newest.createdAt ? record : newest), null);
}

const pad = (value: number) => String(value).padStart(2, "0");

/** "2026-11-11 20-31-05": sorts by time and is allowed in a file name everywhere. */
export function backupStamp(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
}

/** A design's name as the start of a file name: without characters Windows or macOS refuse, never empty. */
export function backupNameStem(name: string) {
  const stem = name.replace(/\.(lyl|skf)$/i, "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "");
  return sliceStartSafe(stem, 120) || "layerling";
}

/** The copy in the backup folder: "Name 2026-11-11 20-31-05.lyl", a snapshot with " auto" before the ending. */
export function folderBackupName(name: string, date: Date, kind: FileBackupKind) {
  return `${backupNameStem(name)} ${backupStamp(date)}${kind === "snapshot" ? " auto" : ""}.lyl`;
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The pattern of one design's copies of one kind in the backup folder, its time stamp caught. */
function folderBackupPattern(name: string, kind: FileBackupKind) {
  return new RegExp(`^${escapeRegExp(backupNameStem(name))} (\\d{4}-\\d{2}-\\d{2} \\d{2}-\\d{2}-\\d{2})${kind === "snapshot" ? " auto" : ""}\\.lyl$`);
}

/** Whether a file in the backup folder is one of this design's copies of this kind. */
export function isFolderBackupOf(fileName: string, name: string, kind: FileBackupKind) {
  return folderBackupPattern(name, kind).test(fileName);
}

/** Two tabs may write within moments of each other; a time further ahead than this is that of a clock set back since. */
const CLOCK_SET_BACK_MS = 10 * 60 * 1000;
/** Every time zone lies within UTC-12..UTC+14; an mtime further from the name's time read as UTC is a copy time, not the backup's. */
const MAX_MTIME_STAMP_DRIFT_MS = 15 * 60 * 60 * 1000;
/** How long a copy may take to be written after its name was made. */
const MAX_WRITE_MS = 5 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

const stampTime = (stamp: string) => Date.parse(`${stamp.slice(0, 10)}T${stamp.slice(11).replaceAll("-", ":")}Z`);

/**
 * Newest first. When UTC `File.lastModified` (`modifiedAt`) is available for every copy and lies as far from the
 * filename's timestamp read as UTC as with the copy just written, or one hour off (clock change), it orders copies
 * across a DST fallback where local-time filenames jump back; otherwise (e.g. a copied/unpacked folder whose mtimes
 * are copy times) the filename stamp is used. In either case, a copy whose time is well after `written` was made before a clock rollback and counts as older
 * than all the others.
 */
function newestCopyFirst<T extends { fileName: string; stamp: string }>(
  copies: T[],
  written: string | undefined,
  modifiedAt?: ReadonlyMap<string, number>,
): T[] {
  const writtenCopy = written ? copies.find((copy) => copy.fileName === written) : undefined;
  const driftOf = (copy: T) => {
    const time = modifiedAt?.get(copy.fileName);
    return typeof time === "number" && time > 0 ? time - stampTime(copy.stamp) : Number.NaN;
  };
  const drift = copies.length ? driftOf(writtenCopy ?? copies[0]) : Number.NaN;
  const useModified = Math.abs(drift) <= MAX_MTIME_STAMP_DRIFT_MS && copies.every((copy) => {
    const off = Math.abs(driftOf(copy) - drift);
    return off <= MAX_WRITE_MS || Math.abs(off - HOUR_MS) <= MAX_WRITE_MS;
  });
  const timeOf = (copy: T) => (useModified ? modifiedAt!.get(copy.fileName)! : stampTime(copy.stamp));
  const latest = writtenCopy ? timeOf(writtenCopy) + CLOCK_SET_BACK_MS : Number.NaN;
  const before = (copy: T) => timeOf(copy) > latest;
  return copies.sort((a, b) => Number(before(a)) - Number(before(b)) || (useModified ? timeOf(b) - timeOf(a) : 0) || b.stamp.localeCompare(a.stamp));
}

/**
 * The copies of one design and kind in the backup folder that go, oldest first, so that `keep` stay. Only names
 * this very pattern made count: anything else in the folder is never touched. An empty file (`empty`, left by a
 * write that failed or never finished) is no copy: it neither keeps a place nor is removed here, so it never pushes
 * a good copy out (review of #2396). `written`, the copy just made, never goes.
 */
export function folderBackupsToRemove(
  fileNames: readonly string[],
  name: string,
  kind: FileBackupKind,
  keep: number,
  empty: ReadonlySet<string> = new Set(),
  written?: string,
  modifiedAt?: ReadonlyMap<string, number>,
) {
  const pattern = folderBackupPattern(name, kind);
  const ours = fileNames
    .filter((fileName) => !empty.has(fileName))
    .map((fileName) => ({ fileName, stamp: pattern.exec(fileName)?.[1] }))
    .filter((entry): entry is { fileName: string; stamp: string } => Boolean(entry.stamp));
  return newestCopyFirst(ours, written, modifiedAt).slice(Math.max(0, keep)).map((entry) => entry.fileName).filter((fileName) => fileName !== written);
}

/**
 * The copy of all designs in the backup folder: "layerling backup 2026-11-11 20-31-05.zip". One that lacks custom
 * shapes this browser could not read ends in " incomplete.zip": the name is what a later visit, another tab and the
 * user can tell it by.
 */
export function fullBackupFolderName(date: Date, complete = true) {
  return `layerling backup ${backupStamp(date)}${complete ? "" : " incomplete"}.zip`;
}

const FULL_BACKUP_NAME = /^layerling backup (\d{4}-\d{2}-\d{2} \d{2}-\d{2}-\d{2})( incomplete)?\.zip$/;

/** Whether a file in the backup folder is one of the full backups this page makes. */
export function isFullBackupFolderName(fileName: string) {
  return FULL_BACKUP_NAME.test(fileName);
}

/**
 * The full backups in the backup folder that go, oldest first, so that `keep` stay. Other files are never touched.
 * An empty file (`empty`) is no backup: it neither keeps a place nor is removed here (review of #2396).
 * The newest complete one stays even when `keep` newer ones are incomplete, as the only one that may still hold a shape
 * that cannot be read any more: at most one file more, until a complete one is written again. A name without the mark
 * counts as complete, so the backups made before there was one do. `written`, the backup just made, never goes.
 */
export function fullBackupsToRemove(
  fileNames: readonly string[],
  keep = FULL_BACKUP_KEEP,
  empty: ReadonlySet<string> = new Set(),
  written?: string,
  modifiedAt?: ReadonlyMap<string, number>,
) {
  const ours = newestCopyFirst(fileNames
    .filter((fileName) => !empty.has(fileName))
    .map((fileName) => FULL_BACKUP_NAME.exec(fileName))
    .filter((match): match is RegExpExecArray => match !== null)
    .map(([fileName, stamp, incomplete]) => ({ fileName, stamp, complete: !incomplete })), written, modifiedAt);
  const lastComplete = ours.find((entry) => entry.complete);
  return ours.slice(Math.max(0, keep)).filter((entry) => entry !== lastComplete && entry.fileName !== written).map((entry) => entry.fileName);
}

/**
 * Whether the designs go into the backup folder now: there are designs, and either no full backup was made yet or
 * the last one is an hour old and a design changed since. A quiet hour makes no new copy, so the copies kept are
 * not pushed out by ones that say the same.
 */
export function fullBackupDue(options: { lastFullBackup: number | null; designs: ReadonlyArray<{ updatedAt: number }>; now: number }) {
  const { lastFullBackup, designs, now } = options;
  if (designs.length === 0) return false;
  if (lastFullBackup === null) return true;
  return now - lastFullBackup >= FULL_BACKUP_INTERVAL_MS && designs.some((design) => design.updatedAt > lastFullBackup);
}

/**
 * The backup folder is chosen and allowed, but nothing has been written into it for a day although designs changed
 * since (a drive that is gone, full or read-only): the start page warns instead of showing the backup as active.
 * Only once a try of this visit has failed (`failed`): after a day away the backup due is simply written first. Before the first folder backup (`lastFolderBackup` null) the usual notices speak, not this one.
 */
export const FOLDER_BACKUP_STALE_MS = DAY_MS;

export function folderBackupStale(options: { lastFolderBackup: number | null; failed: boolean; designs: ReadonlyArray<{ updatedAt: number }>; now: number }) {
  const { lastFolderBackup, failed, designs, now } = options;
  if (!failed || lastFolderBackup === null) return false;
  return now - lastFolderBackup >= FOLDER_BACKUP_STALE_MS && designs.some((design) => design.updatedAt > lastFolderBackup);
}

/** Whole days between two moments, never below zero. */
export function daysBetween(from: number, to: number) {
  return Math.max(0, Math.floor((to - from) / DAY_MS));
}

/**
 * How loud the notice over the browser's designs is:
 * - "current": all in the last "Back up all", a calm grey line;
 * - "changed": not backed up yet, or changed since, as it always was;
 * - "overdue": changed since a backup older than the reminder's days - stronger, with a button;
 * - "urgent": no backup with more than a few designs, or none for a month - at the top, in red.
 * With reminders switched off it never grows past "changed".
 */
export type BackupUrgency = "current" | "changed" | "overdue" | "urgent";

export function backupUrgency(options: {
  lastFullBackup: number | null;
  /** When the designs were last changed, one entry per design. */
  designs: ReadonlyArray<{ updatedAt: number }>;
  now: number;
  reminderDays: number;
}): BackupUrgency {
  const { lastFullBackup, designs, now, reminderDays } = options;
  if (designs.length === 0) return "current";
  if (lastFullBackup === null) {
    return reminderDays > 0 && designs.length > URGENT_DESIGN_COUNT ? "urgent" : "changed";
  }
  if (!designs.some((design) => design.updatedAt > lastFullBackup)) return "current";
  if (reminderDays <= 0) return "changed";
  const days = daysBetween(lastFullBackup, now);
  if (days >= URGENT_BACKUP_DAYS) return "urgent";
  return days >= reminderDays ? "overdue" : "changed";
}

/** The day a moment falls on, as the editor's reminder counts them: once a day at most. */
export function localDay(at: number) {
  const date = new Date(at);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Whether the editor reminds of backing up now: reminders on, not yet today, the design changed since the last
 * "Back up all", and that backup - or, without one, the first day layerling was used here - at least the reminder's
 * days ago.
 */
export function editorBackupReminderDue(options: {
  lastFullBackup: number | null;
  firstUse: number;
  designModifiedAt: number;
  now: number;
  reminderDays: number;
  lastShownDay: string | null;
}) {
  const { lastFullBackup, firstUse, designModifiedAt, now, reminderDays, lastShownDay } = options;
  if (reminderDays <= 0 || lastShownDay === localDay(now)) return false;
  if (lastFullBackup !== null && designModifiedAt <= lastFullBackup) return false;
  return daysBetween(lastFullBackup ?? firstUse, now) >= reminderDays;
}

/** The picture a .lyl package carries; it is drawn anew on every save, so it says nothing about the design. */

/** The name a backup is shown and opened under: the file's, or the design's for a snapshot. */
export function fileBackupName(backup: FileBackupMeta) {
  return (backup.kind === "overwrite" && backup.fileName ? backup.fileName : backup.projectName).replace(/\.(lyl|skf)$/i, "");
}
