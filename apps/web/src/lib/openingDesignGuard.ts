/**
 * Guards against a design that takes the page down while it opens (#1157).
 *
 * The address of an open design (`?editor=1&project=…`) brings it straight back when the page is
 * reloaded. A design so large that the browser runs out of memory opening it would then crash the
 * page again on every reload, and the start page with "Open without history" would be out of
 * reach. So opening leaves a per-tab mark (keyed by a tab id kept in sessionStorage) that is taken
 * away once the design has opened or the tab leaves normally (`pagehide`). Another tab's live
 * opening never bounces this tab on reload; a mark left behind by this tab's own crash, a stale
 * mark, or a dead tab from before a browser restart still keeps the start page up.
 */
export const OPENING_DESIGN_KEY = "layerling.openingDesign";
export const OPENING_DESIGN_TAB_KEY = "layerling.openingDesignTab";
/** Past this age, an unclosed foreign mark belongs to a crashed tab even without a live-tab reply. */
export const OPENING_MARK_STALE_MS = 25_000;

const CHANNEL = "layerling-opening-design";
const ALIVE_WAIT_MS = 300;
const DEFAULT_TAB = "_";
const MAX_TABS = 32;

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type OpeningMark = { id: string; at: number };
type OpeningMarks = Record<string, OpeningMark>;

function randomTabId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // Fall back below when crypto.randomUUID is unavailable.
  }
  return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Returns this tab's persistent opening-guard identifier (kept in `sessionStorage` across reloads
 * of the same tab, fresh on a new tab or browser restart without session restore).
 */
export function resolveOpeningTab(tabStorage: StorageLike | null | undefined): { tabId: string; isNewTab: boolean } {
  try {
    const existing = tabStorage?.getItem(OPENING_DESIGN_TAB_KEY);
    if (existing) return { tabId: existing, isNewTab: false };
    const created = randomTabId();
    tabStorage?.setItem(OPENING_DESIGN_TAB_KEY, created);
    return { tabId: created, isNewTab: true };
  } catch {
    return { tabId: randomTabId(), isNewTab: true };
  }
}

function readMarks(storage: StorageLike | null | undefined): OpeningMarks {
  try {
    const raw = storage?.getItem(OPENING_DESIGN_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { id?: unknown; at?: unknown; tabs?: unknown } | null;
    if (!parsed || typeof parsed !== "object") return {};
    if (parsed.tabs && typeof parsed.tabs === "object" && !Array.isArray(parsed.tabs)) {
      const result: OpeningMarks = {};
      for (const [tab, entry] of Object.entries(parsed.tabs as Record<string, unknown>)) {
        if (!entry || typeof entry !== "object") continue;
        const { id, at } = entry as { id?: unknown; at?: unknown };
        if (typeof id === "string") {
          result[tab] = { id, at: typeof at === "number" && Number.isFinite(at) ? at : 0 };
        }
      }
      return result;
    }
    // Legacy single-tab mark written by older builds: `{ id, at }`.
    if (typeof parsed.id === "string") {
      return {
        [DEFAULT_TAB]: {
          id: parsed.id,
          at: typeof parsed.at === "number" && Number.isFinite(parsed.at) ? parsed.at : 0,
        },
      };
    }
    return {};
  } catch {
    return {};
  }
}

function writeMarks(storage: StorageLike | null | undefined, marks: OpeningMarks) {
  try {
    const entries = Object.entries(marks);
    if (entries.length === 0) {
      storage?.removeItem(OPENING_DESIGN_KEY);
      return;
    }
    const bounded = entries.length > MAX_TABS
      ? Object.fromEntries(entries.sort((a, b) => a[1].at - b[1].at).slice(-MAX_TABS))
      : marks;
    storage?.setItem(OPENING_DESIGN_KEY, JSON.stringify({ tabs: bounded }));
  } catch {
    // Without storage there is no guard; the design opens as before.
  }
}

/** The design is about to be read and opened in `tabId`. */
export function markDesignOpening(
  storage: StorageLike | null | undefined,
  projectId: string,
  tabId = DEFAULT_TAB,
  now = Date.now(),
) {
  const marks = readMarks(storage);
  marks[tabId] = { id: projectId, at: now };
  writeMarks(storage, marks);
}

/** The design has opened; only this tab's own mark for `projectId` is taken away. */
export function clearDesignOpening(storage: StorageLike | null | undefined, projectId: string, tabId = DEFAULT_TAB) {
  const marks = readMarks(storage);
  if (marks[tabId]?.id !== projectId) return;
  delete marks[tabId];
  writeMarks(storage, marks);
}

/**
 * The page is left in the usual way (closed, reloaded, navigated away): whatever was opening in this
 * tab did not crash it. Other tabs' marks stay untouched. A page the browser killed for running out
 * of memory never gets here, so its mark stays.
 */
export function forgetDesignOpening(storage: StorageLike | null | undefined, tabId = DEFAULT_TAB) {
  const marks = readMarks(storage);
  if (!(tabId in marks)) return;
  delete marks[tabId];
  writeMarks(storage, marks);
}

/**
 * Whether an opening of this design never finished:
 * - this tab's own mark (`tabId`) is still present (reload or crash session restore),
 * - a legacy mark from an older build is still present, or
 * - another tab's mark is stale (`now - at >= staleAfterMs`, i.e. crashed well past the open window).
 * Consumes the matching mark so a second try from the start page opens the design as usual.
 */
export function takeUnfinishedOpening(
  storage: StorageLike | null | undefined,
  projectId: string,
  tabId = DEFAULT_TAB,
  options?: { now?: number; staleAfterMs?: number },
): boolean {
  const marks = readMarks(storage);
  if (marks[tabId]?.id === projectId) {
    delete marks[tabId];
    writeMarks(storage, marks);
    return true;
  }
  if (tabId !== DEFAULT_TAB && marks[DEFAULT_TAB]?.id === projectId) {
    delete marks[DEFAULT_TAB];
    writeMarks(storage, marks);
    return true;
  }
  const now = options?.now ?? Date.now();
  const staleAfter = options?.staleAfterMs ?? OPENING_MARK_STALE_MS;
  const staleTabs = Object.entries(marks)
    .filter(([otherTab, mark]) => otherTab !== tabId && mark.id === projectId && now - mark.at >= staleAfter)
    .map(([otherTab]) => otherTab);
  if (staleTabs.length === 0) return false;
  for (const otherTab of staleTabs) delete marks[otherTab];
  writeMarks(storage, marks);
  return true;
}

/** Fresh marks belonging to other tabs that are currently recorded as opening `projectId`. */
export function pendingForeignOpeningTabs(storage: StorageLike | null | undefined, projectId: string, tabId: string): string[] {
  const marks = readMarks(storage);
  return Object.entries(marks)
    .filter(([otherTab, mark]) => otherTab !== tabId && otherTab !== DEFAULT_TAB && mark.id === projectId)
    .map(([otherTab]) => otherTab);
}

/** Consumes marks of foreign tabs confirmed to be dead (e.g. after a browser restart). */
export function takeDeadForeignOpening(
  storage: StorageLike | null | undefined,
  projectId: string,
  deadTabs: Iterable<string>,
): boolean {
  const marks = readMarks(storage);
  let removed = false;
  for (const otherTab of deadTabs) {
    if (marks[otherTab]?.id === projectId) {
      delete marks[otherTab];
      removed = true;
    }
  }
  if (removed) writeMarks(storage, marks);
  return removed;
}

type PingMessage = { kind: "ping" | "alive"; tab: string };
const isPingMessage = (value: unknown): value is PingMessage => {
  const msg = value as Partial<PingMessage> | null;
  return typeof msg?.tab === "string" && (msg.kind === "ping" || msg.kind === "alive");
};

function openOpeningChannel(): BroadcastChannel | null {
  try {
    return typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CHANNEL);
  } catch {
    return null;
  }
}

/** Answers live-tab probes from newly opened tabs so a live opening never looks like a crash. */
export function answerForOpeningTab(tabId: string): () => void {
  const channel = openOpeningChannel();
  if (!channel) return () => undefined;
  channel.onmessage = ({ data }: MessageEvent<unknown>) => {
    if (isPingMessage(data) && data.kind === "ping" && data.tab === tabId) {
      try {
        channel.postMessage({ kind: "alive", tab: tabId } satisfies PingMessage);
      } catch {
        // Ignore closed channel races during teardown.
      }
    }
  };
  return () => channel.close();
}

/** Checks whether any of `tabIds` is still alive in the same browser session. */
export function anyOpeningTabAlive(tabIds: readonly string[], waitMs = ALIVE_WAIT_MS): Promise<boolean> {
  if (tabIds.length === 0) return Promise.resolve(false);
  const channel = openOpeningChannel();
  if (!channel) return Promise.resolve(false);
  const wanted = new Set(tabIds);
  return new Promise((resolve) => {
    let done = false;
    const finish = (alive: boolean) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      channel.close();
      resolve(alive);
    };
    const timer = setTimeout(() => finish(false), waitMs);
    channel.onmessage = ({ data }: MessageEvent<unknown>) => {
      if (isPingMessage(data) && data.kind === "alive" && wanted.has(data.tab)) {
        finish(true);
      }
    };
    for (const tab of wanted) {
      try {
        channel.postMessage({ kind: "ping", tab } satisfies PingMessage);
      } catch {
        finish(false);
        return;
      }
    }
  });
}
