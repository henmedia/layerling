import { comparedName, duplicateName, type DuplicateNamePatterns } from "@/lib/duplicateName";
import { sliceStartSafe } from "@/lib/exportNames";
import { signatureFromSerialized } from "@/lib/resourceSignature";
import { designPartsOf, sameFiles, sameNotes, type HeldDesignState } from "@/lib/serverDesignParts";
import { notesSignature } from "@/lib/workplaneNotes";

const timeFormatters = new Map<string, Intl.DateTimeFormat>();

function localTimeZoneKey() {
  const now = new Date();
  const year = now.getFullYear();
  return `${new Date(year, 0, 1).getTimezoneOffset()}|${new Date(year, 6, 1).getTimezoneOffset()}|${now.getTimezoneOffset()}`;
}

/** Clock time (`HH:MM` in the interface locale) for the name of a rescued unsaved copy. */
export function formatUnsavedCopyTime(timestamp: number, locale: string): string {
  const date = new Date(Number.isFinite(timestamp) ? timestamp : Date.now());
  if (Number.isNaN(date.getTime())) return "00:00";
  try {
    const key = `${locale}|${localTimeZoneKey()}`;
    let formatter = timeFormatters.get(key);
    if (!formatter) {
      if (timeFormatters.size > 64) timeFormatters.clear();
      formatter = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });
      timeFormatters.set(key, formatter);
    }
    return formatter.format(date);
  } catch {
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
}

function fillNamePattern(pattern: string, name: string, time: string): string {
  return pattern.replace(/\{name\}/g, () => name).replace(/\{time\}/g, () => time);
}

/**
 * Builds a unique design name from the i18n unsaved-copy pattern (e.g. `"{name} (unsaved, {time})"`).
 * When the combined name exceeds `limit`, the base name is shortened safely so the unsaved+time suffix stays intact.
 * If another design already carries that name (e.g. two lost states within the same minute), falls back to `duplicateName`.
 */
export function unsavedCopyName(
  sourceName: string,
  time: string,
  pattern: string,
  taken: Iterable<string>,
  duplicatePatterns: DuplicateNamePatterns,
  limit = 80,
): string {
  const trimmedSource = sourceName.trim();
  const base = trimmedSource || "Design";
  let candidate = fillNamePattern(pattern, base, time);
  if (candidate.length > limit) {
    const suffixLength = fillNamePattern(pattern, "", time).length;
    const room = Math.max(1, limit - suffixLength);
    candidate = fillNamePattern(pattern, sliceStartSafe(base, room).trim() || sliceStartSafe(base, 1), time);
  }
  const takenList = [...taken];
  const takenLower = new Set(takenList.map(comparedName));
  if (!takenLower.has(comparedName(candidate))) return candidate;
  return duplicateName(candidate, takenList, duplicatePatterns, limit);
}

/** Whether two design states differ in bodies, notes, or attached files (ignoring timestamps and revisions). */
export function unsavedStateDiffers(unsaved: HeldDesignState, incoming: HeldDesignState): boolean {
  if (unsaved.bodies !== incoming.bodies) return true;
  const left = designPartsOf(unsaved);
  const right = designPartsOf(incoming);
  return !sameNotes(left.notes, right.notes) || !sameFiles(left.attachments, right.attachments);
}

/**
 * Stable content key for an unsaved design state (bodies + notes + attachments), used to deduplicate
 * rescue copies across repeated syncs, Strict Mode, view switches, and retries.
 */
export function unsavedContentKey(state: HeldDesignState): string {
  const parts = designPartsOf(state);
  const sortedNotes = [...parts.notes].sort((a, b) => a.id.localeCompare(b.id));
  const sortedFiles = [...parts.attachments]
    .map((file) => [file.id, file.name, file.mediaType, file.sha256])
    .sort((a, b) => a[0].localeCompare(b[0]));
  return signatureFromSerialized(JSON.stringify([state.bodies, notesSignature(sortedNotes), sortedFiles])).fingerprint;
}

export type RescueSourceCard = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  shapes: number;
  accent: "cyan" | "green" | "gold" | "red";
  thumbnailUrl?: string | null;
  thumbnailVersion?: number;
  revision?: number;
  folderId?: string | null;
  cardAt?: number;
  sharedProject?: { fileName: string; revision: string; path?: string };
  sharedAt?: number;
};

/**
 * Creates the local card metadata for a rescued unsaved state:
 * - gets its own id and unsaved+time name,
 * - stays in the same local folder (`folderId`),
 * - strips `sharedProject` so it is always a purely local browser design and never writes to any server file.
 */
export function buildUnsavedRescueCard<T extends RescueSourceCard>(
  source: T,
  options: { id: string; name: string; now: number; shapesCount: number; folderId: string | null },
): T {
  const { sharedProject: _detached, cardAt: _cardAt, thumbnailVersion: _thumbVer, ...carried } = source;
  return {
    ...carried,
    id: options.id,
    name: options.name,
    createdAt: options.now,
    updatedAt: options.now,
    revision: options.now,
    shapes: options.shapesCount,
    folderId: source.sharedProject ? null : options.folderId,
    thumbnailUrl: null,
    thumbnailVersion: undefined,
    sharedProject: undefined,
    sharedAt: 0,
  } as T;
}

export type EditorRescueHold = {
  /** Active pointer drag or inspector input hold. */
  dragging: boolean;
  /** Async CAD computation (geometry worker, boolean, group close, sketch finish, rebuild, body tool, split, edge modifier). */
  cadBusy: boolean;
  /** Open group editing session. */
  openGroup: boolean;
  /** Open sketch drawing/editing session. */
  sketchOpen: boolean;
  /** Editor has uncommitted/pending shapes still waiting to flush to the page. */
  pendingSync: boolean;
  /** Whether the editor view is currently visible (not hidden behind the start page). */
  editorVisible: boolean;
};

/**
 * Whether replacing an active unsaved design with another tab's newer state must wait
 * so no half-finished CAD computation, open group/sketch, or in-progress drag is copied or torn down.
 */
export function shouldDeferUnsavedTakeover(hold: EditorRescueHold): boolean {
  if (hold.cadBusy) return true;
  if (!hold.editorVisible) return false;
  return hold.dragging || hold.openGroup || hold.sketchOpen || hold.pendingSync;
}

const MAX_CLAIMED_KEYS = 512;

/**
 * Deduplication guard guaranteeing at most ONE rescue copy per lost unsaved state,
 * even across React Strict Mode double-effects, repeated storage events, view switches, and retries.
 * A later, newer unsaved revision of the same design gets its own claim.
 */
export function createUnsavedRescueTracker() {
  const lastRevisionByProject = new Map<string, number>();
  const claimedKeys = new Set<string>();

  return {
    claim(projectId: string, revision: number, contentKey: string): boolean {
      const prevRevision = lastRevisionByProject.get(projectId) ?? 0;
      if (revision <= prevRevision) return false;
      const key = `${projectId}\u0000${revision}\u0000${contentKey}`;
      if (claimedKeys.has(key)) return false;
      lastRevisionByProject.set(projectId, revision);
      claimedKeys.add(key);
      if (claimedKeys.size > MAX_CLAIMED_KEYS) {
        const oldest = claimedKeys.values().next().value;
        if (oldest !== undefined) claimedKeys.delete(oldest);
      }
      return true;
    },
    forget(projectId: string) {
      lastRevisionByProject.delete(projectId);
    },
  };
}

/**
 * Finds inactive (not currently open in the editor) unsaved designs whose card revision
 * in another tab's list has overtaken the unsaved revision cached in this tab.
 */
export function inactiveOvertakenUnsavedIds(params: {
  listed: ReadonlyArray<{ id: string; revision?: number }>;
  activeProjectId: string | null;
  unsaved: ReadonlyMap<string, number>;
  cachedRevisions: Readonly<Record<string, { revision: number } | undefined>>;
  storedRevisions?: ReadonlyMap<string, number>;
  isDeleted: (id: string) => boolean;
}): string[] {
  const { listed, activeProjectId, unsaved, cachedRevisions, storedRevisions, isDeleted } = params;
  if (unsaved.size === 0) return [];
  const overtaken: string[] = [];
  for (const project of listed) {
    if (project.id === activeProjectId || !unsaved.has(project.id) || isDeleted(project.id)) continue;
    const cached = cachedRevisions[project.id];
    if (!cached) continue;
    const baseRevision = storedRevisions?.get(project.id) ?? cached.revision;
    if ((project.revision ?? 0) > baseRevision) overtaken.push(project.id);
  }
  return overtaken;
}
